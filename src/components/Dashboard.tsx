"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import Header from "./Header";
import { supabase } from "@/lib/supabase";
import TelemetryCard from "./TelemetryCard";
import TimelineCard from "./TimelineCard";
import { groupHistoryIntoSessions, Session } from "@/lib/session";

// Dynamically import the Map component to prevent SSR "window is not defined" errors
const Map = dynamic(() => import("./Map"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[350px] bg-zinc-900 flex flex-col items-center justify-center text-zinc-500 gap-3 rounded-3xl border border-zinc-850">
      <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-500"></div>
      <p className="text-sm font-semibold">Loading Live Map...</p>
    </div>
  )
});

interface TelemetryData {
  latitude: number | null;
  longitude: number | null;
  timestamp: string | null;
}

export default function Dashboard() {
  const [mounted, setMounted] = useState(false);
  const [latestData, setLatestData] = useState<TelemetryData | null>(null);
  const [history, setHistory] = useState<TelemetryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [isTimelineCollapsed, setIsTimelineCollapsed] = useState(true);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  // Load initial theme from localStorage on client mount, and set desktop expand states
  useEffect(() => {
    const savedTheme = localStorage.getItem("field-tracker-theme") as "dark" | "light" | null;
    if (savedTheme) {
      setTheme(savedTheme);
    }
    // Default expanded on desktop width (>= 768px)
    if (typeof window !== "undefined") {
      const isDesktop = window.innerWidth >= 768;
      setIsCollapsed(!isDesktop);
      setIsTimelineCollapsed(!isDesktop);
    }
  }, []);

  const handleThemeToggle = () => {
    setTheme(prev => {
      const next = prev === "light" ? "dark" : "light";
      localStorage.setItem("field-tracker-theme", next);
      return next;
    });
  };

  // Fetch telemetry from API
  const fetchTelemetry = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/location?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch location data");
      const data: TelemetryData[] = await res.json();
      
      if (Array.isArray(data) && data.length > 0) {
        // Latest point is the last element in chronological order
        const latest = data[data.length - 1];
        setLatestData(latest);
        
        // Reverse array to keep history state descending (newest first)
        const trace = data.map(item => ({
          latitude: item.latitude,
          longitude: item.longitude,
          timestamp: item.timestamp
        })).reverse();
        
        setHistory(trace.slice(0, 500));
      } else {
        setLatestData({ latitude: null, longitude: null, timestamp: null });
        setHistory([]);
      }
      setError(null);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  // Initial load and Real-time WebSocket subscription
  useEffect(() => {
    setMounted(true);
    fetchTelemetry();

    // Subscribe to public.locations table changes in Supabase
    const channel = supabase
      .channel("supabase-realtime-locations")
      .on(
        "postgres_changes",
        {
          event: "*", // Listen to INSERT and DELETE events
          schema: "public",
          table: "locations",
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const newRecord = payload.new;
            const freshData = {
              latitude: newRecord.latitude,
              longitude: newRecord.longitude,
              timestamp: newRecord.created_at,
            };
            setLatestData(freshData);
            setHistory((prev) => {
              if (prev.length > 0 && prev[0].timestamp === freshData.timestamp) {
                return prev;
              }
              return [freshData, ...prev].slice(0, 30);
            });
          } else if (payload.eventType === "DELETE") {
            // Database cleared, reset local state
            setHistory([]);
            setLatestData({ latitude: null, longitude: null, timestamp: null });
            setElapsedSeconds(null);
            setSelectedSessionId(null); // Reset session selection
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // 1-second interval to compute elapsed time since the last timestamp
  useEffect(() => {
    if (!latestData || !latestData.timestamp) {
      setElapsedSeconds(null);
      return;
    }

    const updateElapsed = () => {
      const diffMs = Date.now() - new Date(latestData.timestamp!).getTime();
      setElapsedSeconds(Math.max(0, Math.floor(diffMs / 1000)));
    };

    updateElapsed(); // Run once immediately
    const secondTimer = setInterval(updateElapsed, 1000);

    return () => clearInterval(secondTimer);
  }, [latestData]);

  // Auto-clear logic removed to preserve coordinates list when transitioning from active to inactive

  // Clear Log (removes backend storage + client local timeline log)
  const handleClearLog = async () => {
    try {
      setHistory([]);
      setLatestData({ latitude: null, longitude: null, timestamp: null });
      setElapsedSeconds(null);
      setSelectedSessionId(null); // Reset session selection
      
      // Call DELETE on the server to clear location-store.json
      await fetch("/api/location", { method: "DELETE" });
    } catch (err) {
      console.error("Failed to clear location store on server:", err);
    }
  };

  const formatTime = (isoString?: string | null) => {
    if (!isoString) return "--:--:--";
    return new Date(isoString).toLocaleTimeString();
  };

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return "";
    return new Date(isoString).toLocaleDateString();
  };

  // Determine if the transmitter is active (last update was received less than 10 seconds ago)
  const isActive = elapsedSeconds !== null && elapsedSeconds < 10;

  // Compute sessions dynamically from history
  const sessions = groupHistoryIntoSessions(history, isActive);

  // Find the session to display on the map
  const displayedSession = sessions.find(s => s.id === selectedSessionId) || sessions[0];

  // Prepare center coordinates for map view based on the displayed session
  const displayedSessionPings = displayedSession ? displayedSession.pings : [];
  const latestDisplayedPing = displayedSessionPings.length > 0
    ? displayedSessionPings[displayedSessionPings.length - 1] // chronological, last is latest
    : null;

  const mapCenter: [number, number] = latestDisplayedPing && latestDisplayedPing.latitude !== null && latestDisplayedPing.longitude !== null
    ? [latestDisplayedPing.latitude, latestDisplayedPing.longitude]
    : (latestData && latestData.latitude !== null && latestData.longitude !== null
        ? [latestData.latitude, latestData.longitude]
        : [9.9312, 76.2673]); // Defaults to Kochi, Kerala, India

  // Format tracking path history for the displayed session (newest first for Map.tsx)
  const mapPath: [number, number][] = displayedSessionPings
    .filter(item => item.latitude !== null && item.longitude !== null)
    .map(item => [item.latitude!, item.longitude!] as [number, number])
    .reverse();

  const isLight = theme === "light";

  return (
    <div className={`h-screen w-screen flex flex-col transition-colors duration-300 overflow-hidden ${
      isLight 
        ? "bg-zinc-50 text-zinc-900 selection:bg-emerald-500/10 selection:text-emerald-900" 
        : "bg-zinc-950 text-zinc-100 selection:bg-emerald-500/30 selection:text-emerald-200"
    }`}>
      {/* Header */}
      <Header 
        isSimulating={isActive} 
        isStaffActive={isActive} 
        theme={theme} 
        onThemeToggle={handleThemeToggle} 
      />

      <main className="flex-1 w-full flex flex-col px-4 py-4 md:px-6 md:py-6 overflow-hidden" id="dashboard-main">
        {/* Map Container with Floating Coordinates Tile */}
        <div className={`relative w-full flex-1 rounded-3xl overflow-hidden border shadow-2xl transition-colors duration-300 ${
          isLight 
            ? "bg-zinc-100 border-zinc-200/80 shadow-lg" 
            : "glass-panel border-white/5 bg-zinc-900/5 shadow-2xl"
        }`}>
          
          {/* Fullscreen Interactive Map */}
          <div className="w-full h-full">
            <Map 
              center={mapCenter} 
              path={mapPath} 
              isActive={displayedSession ? displayedSession.isActive : false} 
              theme={theme} 
              hasData={displayedSession !== undefined && displayedSession.pings.length > 0}
              sessionId={displayedSession ? displayedSession.id : null}
            />
          </div>

          {/* Dashboard Controls Overlay wrapper */}
          <div className="absolute bottom-6 left-6 right-6 md:bottom-8 md:left-8 md:right-8 z-[1000] flex flex-col-reverse md:flex-row md:justify-between md:items-end gap-3 pointer-events-none">
            
            {/* Coordinates & Status Card */}
            <TelemetryCard
              latestData={latestData}
              isActive={isActive}
              elapsedSeconds={elapsedSeconds}
              isLight={isLight}
              isCollapsed={isCollapsed}
              onToggleCollapse={() => setIsCollapsed(!isCollapsed)}
              historyCount={history.length}
              onClearLog={handleClearLog}
              mounted={mounted}
            />

            {/* Timeline Card */}
            <TimelineCard
              sessions={sessions}
              selectedSessionId={selectedSessionId}
              onSelectSession={setSelectedSessionId}
              isActive={isActive}
              isLight={isLight}
              isTimelineCollapsed={isTimelineCollapsed}
              onToggleCollapse={() => setIsTimelineCollapsed(!isTimelineCollapsed)}
            />

          </div>
        </div>
      </main>
    </div>
  );
}

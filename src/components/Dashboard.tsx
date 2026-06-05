"use client";

import React, { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { 
  MapPin, 
  Clock, 
  RotateCcw, 
  Activity,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import Header from "./Header";
import { supabase } from "@/lib/supabase";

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

  // Prepare center coordinates for map view
  const mapCenter: [number, number] = latestData && latestData.latitude !== null && latestData.longitude !== null
    ? [latestData.latitude, latestData.longitude]
    : [9.9312, 76.2673]; // Defaults to Kochi, Kerala, India

  // Format tracking path history
  const mapPath: [number, number][] = history
    .filter(item => item.latitude !== null && item.longitude !== null)
    .map(item => [item.latitude!, item.longitude!]);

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
              isActive={isActive} 
              theme={theme} 
              hasData={latestData !== null && latestData.latitude !== null}
            />
          </div>

          {/* Dashboard Controls Overlay wrapper */}
          <div className="absolute bottom-6 left-6 right-6 md:bottom-8 md:left-8 md:right-8 z-[1000] flex flex-col-reverse md:flex-row md:justify-between md:items-end gap-3 pointer-events-none">
            
            {/* Coordinates & Status Card */}
            <div className={`w-full md:w-[360px] pointer-events-auto rounded-2xl p-4 md:p-5 border backdrop-blur-md transition-all duration-500 overflow-hidden relative ${
              isLight
                ? "bg-white/85 text-zinc-900 border-zinc-200/80 shadow-2xl"
                : "bg-zinc-950/85 text-zinc-100 border-white/10 shadow-2xl"
            } ${
              isActive 
                ? (isLight ? "border-emerald-500/40 shadow-[0_0_35px_rgba(16,185,129,0.12)]" : "border-emerald-500/20 shadow-[0_0_35px_rgba(16,185,129,0.12)]") 
                : ""
            }`}>
              {/* Card top banner reflection - corrected rounding corner bleed */}
              <div className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r transition-all duration-500 rounded-t-[14px] ${
                isActive ? "from-emerald-500 via-teal-500 to-emerald-500" : "from-zinc-800 to-zinc-700"
              }`} />

              {/* Header: Connection Status & Expand/Collapse Toggle */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full transition-all duration-300 ${
                    isActive ? "bg-emerald-500 animate-pulse" : "bg-red-500"
                  }`} />
                  <span className={`text-xs uppercase font-extrabold tracking-wider ${isLight ? "text-zinc-650" : "text-zinc-350"}`}>
                    {isActive ? "ACTIVE (LIVE)" : "INACTIVE (STOPPED)"}
                  </span>
                </div>
                
                <button
                  onClick={() => setIsCollapsed(!isCollapsed)}
                  className={`p-1.5 rounded-xl border transition-all duration-200 cursor-pointer hover:scale-105 active:scale-95 ${
                    isLight
                      ? "bg-zinc-100 hover:bg-zinc-200 border-zinc-200/80 text-zinc-700 shadow-sm"
                      : "bg-zinc-900 hover:bg-zinc-855 border-white/5 text-zinc-300"
                  }`}
                  title={isCollapsed ? "Expand coordinates panel" : "Collapse coordinates panel"}
                >
                  {isCollapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
              </div>

              {/* Display coordinates when collapsed */}
              {isCollapsed && (
                <div className="flex items-center gap-2 mt-3 select-all">
                  <MapPin className={`h-4 w-4 shrink-0 ${isLight ? "text-emerald-600" : "text-emerald-400"}`} />
                  <span className="font-mono text-sm font-black tracking-tight">
                    {latestData && latestData.latitude !== null && latestData.longitude !== null 
                      ? `${latestData.latitude.toFixed(6)}, ${latestData.longitude.toFixed(6)}`
                      : "Awaiting updates..."}
                  </span>
                </div>
              )}

              {/* Display Coordinates and Timestamps when expanded */}
              {!isCollapsed && (
                <div className="space-y-4 mt-4">
                  
                  {/* Coordinates Container */}
                  <div className={`p-4 rounded-xl border space-y-1 transition-colors duration-300 ${
                    isLight ? "bg-zinc-100/80 border-zinc-200/80" : "bg-zinc-900/40 border-white/5"
                  }`}>
                    <div className={`flex items-center gap-2 ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                      <MapPin className={`h-4 w-4 ${isLight ? "text-emerald-600" : "text-emerald-400"}`} />
                      <span className="text-xs uppercase font-bold tracking-wider">Current Location</span>
                    </div>
                    
                    <div className={`font-mono text-xl md:text-2xl lg:text-3xl font-black tracking-tight transition-colors duration-500 mt-1 select-all leading-tight ${
                      isActive 
                        ? (isLight ? "text-zinc-900" : "text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.1)]") 
                        : (isLight ? "text-zinc-400" : "text-zinc-500")
                    }`}>
                      {latestData && latestData.latitude !== null && latestData.longitude !== null 
                        ? (
                          <>
                            <div className="block">{latestData.latitude.toFixed(6)}</div>
                            <div className="block mt-0.5">{latestData.longitude.toFixed(6)}</div>
                          </>
                        )
                        : "Awaiting updates..."}
                    </div>
                  </div>

                  {/* Timestamps Container */}
                  <div className={`p-4 rounded-xl border space-y-1 transition-colors duration-300 ${
                    isLight ? "bg-zinc-100/80 border-zinc-200/80" : "bg-zinc-900/40 border-white/5"
                  }`}>
                    <div className={`flex items-center gap-2 ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                      <Clock className={`h-4 w-4 ${isLight ? "text-zinc-550" : "text-zinc-400"}`} />
                      <span className="text-xs uppercase font-bold tracking-wider">Latest Timestamp</span>
                    </div>
                    
                    <div className="font-mono mt-1">
                      {mounted && latestData && latestData.timestamp ? (
                        <div className="flex flex-col">
                          <span className={`text-xl font-extrabold ${isLight ? "text-zinc-900" : "text-zinc-100"}`}>
                            {formatTime(latestData.timestamp)}
                          </span>
                          <span className={`text-xs font-semibold mt-0.5 ${isLight ? "text-zinc-500" : "text-zinc-550"}`}>
                            {formatDate(latestData.timestamp)}
                          </span>
                        </div>
                      ) : (
                        <span className={`text-base block ${isLight ? "text-zinc-400" : "text-zinc-500"}`}>
                          Awaiting updates...
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Real-time Elapsed Time Indicator */}
                  {mounted && latestData && latestData.timestamp && (
                    <div className={`text-xs flex items-center justify-between px-1 pt-1 ${isLight ? "text-zinc-600" : "text-zinc-300"}`}>
                      <span className="flex items-center gap-1.5 font-medium">
                        <span className={`h-2 w-2 rounded-full ${isActive ? "bg-emerald-500 animate-ping" : "bg-red-500"}`} />
                        {isActive ? "Live signal sync active" : "Signal lost / paused"}
                      </span>
                      <span className={`font-mono font-bold ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                        {elapsedSeconds !== null 
                          ? (isActive 
                              ? `Received ${elapsedSeconds}s ago` 
                              : `Last update: ${elapsedSeconds}s ago (Offline)`)
                          : "Awaiting sync..."}
                      </span>
                    </div>
                  )}

                  {/* Clear Log & Info Footer */}
                  <div className={`mt-4 pt-4 border-t flex items-center justify-between transition-colors duration-300 ${
                    isLight ? "border-zinc-200" : "border-white/5"
                  }`}>
                    <span className={`text-xs font-mono font-bold select-none uppercase tracking-wider px-2.5 py-1 rounded-lg border transition-colors duration-300 ${
                      isLight 
                        ? "bg-zinc-100 text-zinc-650 border-zinc-200" 
                        : "bg-zinc-900/50 text-zinc-500 border-white/5"
                    }`}>
                      PINGS: {history.length}
                    </span>
                    <button 
                      id="clear-log-btn"
                      onClick={handleClearLog}
                      className={`text-xs flex items-center gap-1.5 transition-colors cursor-pointer border px-3 py-1.5 rounded-xl font-bold ${
                        isLight
                          ? "bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-700 shadow-sm"
                          : "bg-zinc-950/50 hover:bg-zinc-900 border-zinc-800 text-zinc-300"
                      }`}
                      title="Clear database on server & local timeline"
                    >
                      <RotateCcw className={`h-3.5 w-3.5 ${isLight ? "text-zinc-500" : "text-zinc-400"}`} /> Clear Log
                    </button>
                  </div>

                </div>
              )}
            </div>

            {/* Timeline Card */}
            <div className={`w-full md:w-[360px] pointer-events-auto rounded-2xl p-4 md:p-5 border backdrop-blur-md transition-all duration-500 overflow-hidden relative ${
              isLight
                ? "bg-white/85 text-zinc-900 border-zinc-200/80 shadow-2xl"
                : "bg-zinc-950/85 text-zinc-100 border-white/10 shadow-2xl"
            } ${
              isActive 
                ? (isLight ? "border-emerald-500/40 shadow-[0_0_35px_rgba(16,185,129,0.12)]" : "border-emerald-500/20 shadow-[0_0_35px_rgba(16,185,129,0.12)]") 
                : ""
            }`}>
              {/* Card top banner reflection */}
              <div className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r transition-all duration-500 rounded-t-[14px] ${
                isActive ? "from-emerald-500 via-teal-500 to-emerald-500" : "from-zinc-800 to-zinc-700"
              }`} />

              {/* Header: Title, Ping count, and Collapse toggle */}
              <div className="flex items-center justify-between">
                <span className={`text-xs uppercase font-extrabold tracking-wider ${isLight ? "text-zinc-550" : "text-zinc-350"}`}>
                  Real-Time Timeline
                </span>
                
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-extrabold flex items-center gap-1.5 border transition-all duration-300 ${
                    isActive 
                      ? (isLight 
                          ? "bg-emerald-50 text-emerald-600 border-emerald-200" 
                          : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20") 
                      : (isLight 
                          ? "bg-zinc-150 text-zinc-650 border-zinc-255" 
                          : "bg-zinc-900/30 text-zinc-500 border-white/5")
                  }`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${
                      isActive ? "bg-emerald-500 animate-pulse" : "bg-zinc-500"
                    }`} />
                    {history.length > 10 ? "10 PINGS" : `${history.length} PINGS`}
                  </span>
                  
                  <button
                    onClick={() => setIsTimelineCollapsed(!isTimelineCollapsed)}
                    className={`p-1.5 rounded-xl border transition-all duration-200 cursor-pointer hover:scale-105 active:scale-95 ${
                      isLight
                        ? "bg-zinc-100 hover:bg-zinc-200 border-zinc-200/80 text-zinc-700 shadow-sm"
                        : "bg-zinc-900 hover:bg-zinc-850 border-white/5 text-zinc-300"
                    }`}
                    title={isTimelineCollapsed ? "Expand timeline panel" : "Collapse timeline panel"}
                  >
                    {isTimelineCollapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Scrollable Timeline logs when expanded */}
              {!isTimelineCollapsed && (
                <div className="space-y-4 mt-4">
                  {history.length > 0 ? (
                    <div className="relative border-l border-zinc-200/50 dark:border-white/10 pl-7 ml-2 space-y-4 max-h-[180px] md:max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
                      {history.slice(0, 10).map((ping, idx) => (
                        <div key={ping.timestamp! + idx} className="relative group">
                          {/* Timeline dot */}
                          <div className={`absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 transition-all duration-300 ${
                            idx === 0
                              ? "bg-emerald-500 border-white dark:border-zinc-950 scale-110 shadow-md shadow-emerald-500/35"
                              : "bg-zinc-400 border-white dark:border-zinc-950 dark:bg-zinc-700"
                          }`} />
                          
                          <div className="flex items-center justify-between gap-3">
                            <span className={`font-mono text-xs font-bold ${
                              idx === 0 
                                ? (isLight ? "text-zinc-900" : "text-white") 
                                : (isLight ? "text-zinc-550" : "text-zinc-400")
                            }`}>
                              {ping.latitude!.toFixed(6)}, {ping.longitude!.toFixed(6)}
                            </span>
                            <span className={`text-[10px] font-mono ${
                              idx === 0 
                                ? "text-emerald-500 font-extrabold" 
                                : (isLight ? "text-zinc-450" : "text-zinc-550")
                            }`}>
                              {formatTime(ping.timestamp)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className={`py-12 text-center text-xs font-semibold ${isLight ? "text-zinc-400" : "text-zinc-550"}`}>
                      Awaiting coordinates...
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}

"use client";

import React, { useState, useEffect, Suspense } from "react";
import dynamic from "next/dynamic";
import Header from "./Header";
import { supabase } from "@/lib/supabase";
import TelemetryCard from "./TelemetryCard";
import TimelineCard from "./TimelineCard";
import { groupHistoryIntoSessions, Session } from "@/lib/session";
import { useSearchParams, useRouter } from "next/navigation";
import { User as UserIcon } from "lucide-react";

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
  user_id?: string | null;
}

interface User {
  id: string;
  name: string;
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialUserId = searchParams.get("userId");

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
  
  // User Filtering State
  const [users, setUsers] = useState<User[]>([]);
  const [activeUserId, setActiveUserId] = useState<string | null>(initialUserId);

  useEffect(() => {
    const savedTheme = localStorage.getItem("field-tracker-theme") as "dark" | "light" | null;
    if (savedTheme) {
      setTheme(savedTheme);
    }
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

  // Fetch registered users for the dropdown
  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/users");
      const data = await res.json();
      if (data.success) {
        setUsers(data.users);
      }
    } catch (err) {
      console.error("Failed to fetch users", err);
    }
  };

  // Fetch telemetry from API (filtered by user if activeUserId is set)
  const fetchTelemetry = async () => {
    try {
      setLoading(true);
      const url = activeUserId ? `/api/location?userId=${activeUserId}&t=${Date.now()}` : `/api/location?t=${Date.now()}`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch location data");
      const data: TelemetryData[] = await res.json();
      
      // Filter client-side just in case the API doesn't support the param yet
      let filteredData = data;
      if (activeUserId) {
        filteredData = data.filter(d => d.user_id === activeUserId);
      }

      if (Array.isArray(filteredData) && filteredData.length > 0) {
        const latest = filteredData[filteredData.length - 1];
        setLatestData(latest);
        
        const trace = filteredData.map(item => ({
          latitude: item.latitude,
          longitude: item.longitude,
          timestamp: item.timestamp,
          user_id: item.user_id
        })).reverse();
        
        setHistory(trace.slice(0, 500));
      } else {
        setLatestData({ latitude: null, longitude: null, timestamp: null, user_id: null });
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

  useEffect(() => {
    setMounted(true);
    fetchUsers();
  }, []);

  // Re-fetch telemetry and reset realtime subscription when activeUserId changes
  useEffect(() => {
    fetchTelemetry();

    let filterString = undefined;
    if (activeUserId) {
      // Setup Supabase filter string like `user_id=eq.uuid`
      filterString = `user_id=eq.${activeUserId}`;
    }

    const channel = supabase
      .channel(`supabase-realtime-locations-${activeUserId || 'all'}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "locations",
          filter: filterString
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const newRecord = payload.new;
            const freshData = {
              latitude: newRecord.latitude,
              longitude: newRecord.longitude,
              timestamp: newRecord.created_at,
              user_id: newRecord.user_id
            };
            
            // Extra client-side filter safety
            if (activeUserId && freshData.user_id !== activeUserId) return;

            setLatestData(freshData);
            setHistory((prev) => {
              if (prev.length > 0 && prev[0].timestamp === freshData.timestamp) return prev;
              return [freshData, ...prev].slice(0, 500);
            });
          } else if (payload.eventType === "DELETE") {
            setHistory([]);
            setLatestData({ latitude: null, longitude: null, timestamp: null, user_id: null });
            setElapsedSeconds(null);
            setSelectedSessionId(null);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeUserId]);

  // Handle User Change
  const handleUserSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    const newId = val === "all" ? null : val;
    setActiveUserId(newId);
    
    // Update URL without refresh
    if (newId) {
      router.push(`/?userId=${newId}`);
    } else {
      router.push(`/`);
    }
  };

  useEffect(() => {
    if (!latestData || !latestData.timestamp) {
      setElapsedSeconds(null);
      return;
    }
    const updateElapsed = () => {
      const diffMs = Date.now() - new Date(latestData.timestamp!).getTime();
      setElapsedSeconds(Math.max(0, Math.floor(diffMs / 1000)));
    };
    updateElapsed();
    const secondTimer = setInterval(updateElapsed, 1000);
    return () => clearInterval(secondTimer);
  }, [latestData]);

  const handleClearLog = async () => {
    try {
      setHistory([]);
      setLatestData({ latitude: null, longitude: null, timestamp: null, user_id: null });
      setElapsedSeconds(null);
      setSelectedSessionId(null);
      
      const url = activeUserId ? `/api/location?userId=${activeUserId}` : "/api/location";
      await fetch(url, { method: "DELETE" });
    } catch (err) {
      console.error("Failed to clear location store on server:", err);
    }
  };

  const isActive = elapsedSeconds !== null && elapsedSeconds < 10;
  const sessions = groupHistoryIntoSessions(history, isActive);
  const displayedSession = sessions.find(s => s.id === selectedSessionId) || sessions[0];
  
  const displayedSessionPings = displayedSession ? displayedSession.pings : [];
  const latestDisplayedPing = displayedSessionPings.length > 0
    ? displayedSessionPings[displayedSessionPings.length - 1]
    : null;

  const mapCenter: [number, number] = latestDisplayedPing && latestDisplayedPing.latitude !== null && latestDisplayedPing.longitude !== null
    ? [latestDisplayedPing.latitude, latestDisplayedPing.longitude]
    : (latestData && latestData.latitude !== null && latestData.longitude !== null
        ? [latestData.latitude, latestData.longitude]
        : [9.9312, 76.2673]);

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
      <Header 
        isSimulating={isActive} 
        isStaffActive={isActive} 
        theme={theme} 
        onThemeToggle={handleThemeToggle} 
      />

      <main className="flex-1 w-full flex flex-col px-4 py-4 md:px-6 md:py-6 overflow-hidden" id="dashboard-main">
        
        {/* User Filter Dropdown */}
        <div className="w-full flex justify-end mb-4 z-10 relative">
          <div className={`flex items-center gap-2 p-2 rounded-2xl border backdrop-blur-md shadow-lg ${
            isLight ? "bg-white/80 border-zinc-200/80" : "bg-zinc-900/50 border-white/10"
          }`}>
            <UserIcon className="h-4 w-4 ml-2 text-emerald-500" />
            <select
              value={activeUserId || "all"}
              onChange={handleUserSelect}
              className={`bg-transparent text-sm font-bold outline-none cursor-pointer pr-4 border-none focus:ring-0 ${
                isLight ? "text-zinc-700" : "text-zinc-300"
              }`}
            >
              <option value="all" className="bg-zinc-900 text-white">All Field Executives</option>
              {users.map(u => (
                <option key={u.id} value={u.id} className="bg-zinc-900 text-white">
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={`relative w-full flex-1 rounded-3xl overflow-hidden border shadow-2xl transition-colors duration-300 ${
          isLight 
            ? "bg-zinc-100 border-zinc-200/80 shadow-lg" 
            : "glass-panel border-white/5 bg-zinc-900/5 shadow-2xl"
        }`}>
          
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

          <div className="absolute bottom-6 left-6 right-6 md:bottom-8 md:left-8 md:right-8 z-[1000] flex flex-col-reverse md:flex-row md:justify-between md:items-end gap-3 pointer-events-none">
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

export default function Dashboard() {
  return (
    <Suspense fallback={<div className="h-screen w-screen bg-zinc-950 flex items-center justify-center text-emerald-500">Loading Dashboard...</div>}>
      <DashboardContent />
    </Suspense>
  );
}

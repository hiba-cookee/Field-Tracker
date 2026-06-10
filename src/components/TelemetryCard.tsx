"use client";

import React from "react";
import { MapPin, Clock, RotateCcw, ChevronUp, ChevronDown } from "lucide-react";

interface TelemetryData {
  latitude: number | null;
  longitude: number | null;
  timestamp: string | null;
}

interface TelemetryCardProps {
  latestData: TelemetryData | null;
  isActive: boolean;
  elapsedSeconds: number | null;
  isLight: boolean;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  historyCount: number;
  onClearLog: () => Promise<void>;
  mounted: boolean;
}

export default function TelemetryCard({
  latestData,
  isActive,
  elapsedSeconds,
  isLight,
  isCollapsed,
  onToggleCollapse,
  historyCount,
  onClearLog,
  mounted,
}: TelemetryCardProps) {
  const formatTime = (isoString?: string | null) => {
    if (!isoString) return "--:--:--";
    return new Date(isoString).toLocaleTimeString();
  };

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return "";
    return new Date(isoString).toLocaleDateString();
  };

  return (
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
          <span className={`text-xs uppercase font-extrabold tracking-wider ${isLight ? "text-zinc-600" : "text-zinc-400"}`}>
            {isActive ? "ACTIVE (LIVE)" : "INACTIVE (STOPPED)"}
          </span>
        </div>
        
        <button
          onClick={onToggleCollapse}
          className={`p-1.5 rounded-xl border transition-all duration-200 cursor-pointer hover:scale-105 active:scale-95 ${
            isLight
              ? "bg-zinc-100 hover:bg-zinc-200 border-zinc-200/80 text-zinc-700 shadow-sm"
              : "bg-zinc-900 hover:bg-zinc-800 border-white/5 text-zinc-300"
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
              <Clock className={`h-4 w-4 ${isLight ? "text-zinc-500" : "text-zinc-400"}`} />
              <span className="text-xs uppercase font-bold tracking-wider">Latest Timestamp</span>
            </div>
            
            <div className="font-mono mt-1">
              {mounted && latestData && latestData.timestamp ? (
                <div className="flex flex-col">
                  <span className={`text-xl font-extrabold ${isLight ? "text-zinc-900" : "text-zinc-100"}`}>
                    {formatTime(latestData.timestamp)}
                  </span>
                  <span className={`text-xs font-semibold mt-0.5 text-zinc-500`}>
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
                ? "bg-zinc-100 text-zinc-600 border-zinc-200" 
                : "bg-zinc-900/50 text-zinc-500 border-white/5"
            }`}>
              PINGS: {historyCount}
            </span>
            <button 
              id="clear-log-btn"
              onClick={onClearLog}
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
  );
}

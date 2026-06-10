"use client";

import React, { useState } from "react";
import { ChevronUp, ChevronDown, Clock, Activity, Calendar, Compass } from "lucide-react";
import { Session } from "@/lib/session";

interface TimelineCardProps {
  sessions: Session[];
  selectedSessionId: string | null;
  onSelectSession: (id: string | null) => void;
  isActive: boolean;
  isLight: boolean;
  isTimelineCollapsed: boolean;
  onToggleCollapse: () => void;
}

export default function TimelineCard({
  sessions,
  selectedSessionId,
  onSelectSession,
  isActive,
  isLight,
  isTimelineCollapsed,
  onToggleCollapse,
}: TimelineCardProps) {
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  const formatTime = (isoString?: string | null) => {
    if (!isoString) return "--:--:--";
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const getSessionDuration = (session: Session) => {
    const start = new Date(session.startTime).getTime();
    const end = session.endTime ? new Date(session.endTime).getTime() : Date.now();
    const diffSeconds = Math.max(0, Math.floor((end - start) / 1000));
    const mins = Math.floor(diffSeconds / 60);
    const secs = diffSeconds % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  };

  const totalPingsCount = sessions.reduce((acc, s) => acc + s.pings.length, 0);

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
      {/* Card top banner reflection */}
      <div className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r transition-all duration-500 rounded-t-[14px] ${
        isActive ? "from-emerald-500 via-teal-500 to-emerald-500" : "from-zinc-800 to-zinc-700"
      }`} />

      {/* Header: Title, Session Count, and Collapse toggle */}
      <div className="flex items-center justify-between">
        <span className={`text-xs uppercase font-extrabold tracking-wider flex items-center gap-1.5 ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
          <Compass className="h-3.5 w-3.5 text-emerald-500" /> Tracking Sessions
        </span>
        
        <div className="flex items-center gap-2">
          <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-extrabold flex items-center gap-1.5 border transition-all duration-300 ${
            isActive 
              ? (isLight 
                  ? "bg-emerald-50 text-emerald-600 border-emerald-200" 
                  : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20") 
              : (isLight 
                  ? "bg-zinc-100 text-zinc-600 border-zinc-200" 
                  : "bg-zinc-900/30 text-zinc-500 border-white/5")
          }`}>
            <span className={`h-1.5 w-1.5 rounded-full ${
              isActive ? "bg-emerald-500 animate-pulse" : "bg-zinc-500"
            }`} />
            {sessions.length} {sessions.length === 1 ? "SESSION" : "SESSIONS"}
          </span>
          
          <button
            onClick={onToggleCollapse}
            className={`p-1.5 rounded-xl border transition-all duration-200 cursor-pointer hover:scale-105 active:scale-95 ${
              isLight
                ? "bg-zinc-100 hover:bg-zinc-200 border-zinc-200/80 text-zinc-700 shadow-sm"
                : "bg-zinc-900 hover:bg-zinc-850 border-white/5 text-zinc-300"
            }`}
            title={isTimelineCollapsed ? "Expand sessions panel" : "Collapse sessions panel"}
          >
            {isTimelineCollapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Scrollable Sessions logs when expanded */}
      {!isTimelineCollapsed && (
        <div className="mt-4 space-y-3">
          {sessions.length > 0 ? (
            <div className="space-y-2.5 max-h-[200px] md:max-h-[320px] overflow-y-auto pr-1 custom-scrollbar">
              {sessions.map((session, idx) => {
                const isSelected = selectedSessionId === session.id || (selectedSessionId === null && idx === 0);
                const isExpanded = expandedSessionId === session.id;
                const sessionNum = sessions.length - idx;

                return (
                  <div 
                    key={session.id}
                    className={`rounded-xl border transition-all duration-300 overflow-hidden ${
                      isLight
                        ? (isSelected 
                            ? "bg-emerald-50/40 border-emerald-500/40 shadow-sm" 
                            : "bg-zinc-100/50 border-zinc-200/80 hover:bg-zinc-100 hover:border-zinc-300")
                        : (isSelected 
                            ? "bg-emerald-500/5 border-emerald-500/30 shadow-inner" 
                            : "bg-zinc-900/40 border-white/5 hover:bg-zinc-900/70 hover:border-white/10")
                    }`}
                  >
                    {/* Session Header Card */}
                    <div className="flex items-center justify-between p-3 select-none">
                      <button
                        onClick={() => onSelectSession(selectedSessionId === session.id ? null : session.id)}
                        className="flex-1 flex flex-col items-start text-left cursor-pointer pointer-events-auto mr-2 focus:outline-none"
                      >
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${
                            session.isActive 
                              ? "bg-emerald-500 animate-ping" 
                              : "bg-zinc-500 dark:bg-zinc-400"
                          }`} />
                          <span className={`text-xs font-black tracking-tight ${
                            isSelected 
                              ? (isLight ? "text-emerald-800" : "text-emerald-400") 
                              : (isLight ? "text-zinc-800" : "text-zinc-200")
                          }`}>
                            Session #{sessionNum} {session.isActive && "(Live)"}
                          </span>
                        </div>
                        
                        <div className="flex items-center gap-3 mt-1 text-[10px] font-semibold text-zinc-500 font-mono">
                          <span className="flex items-center gap-0.5">
                            <Clock className="h-3 w-3" /> {formatTime(session.startTime)}
                          </span>
                          <span>•</span>
                          <span>{getSessionDuration(session)}</span>
                          <span>•</span>
                          <span>{session.pings.length} {session.pings.length === 1 ? "ping" : "pings"}</span>
                        </div>
                      </button>

                      {/* Expand Chevron Toggle */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedSessionId(isExpanded ? null : session.id);
                        }}
                        className={`p-1.5 rounded-lg border transition-all duration-200 cursor-pointer hover:scale-105 active:scale-95 ${
                          isLight
                            ? "bg-white hover:bg-zinc-50 border-zinc-200 text-zinc-600 shadow-sm"
                            : "bg-zinc-950/60 hover:bg-zinc-900 border-zinc-800 text-zinc-400"
                        }`}
                        title={isExpanded ? "Hide logs" : "View session logs"}
                      >
                        {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
                      </button>
                    </div>

                    {/* Collapsible details for specific session */}
                    {isExpanded && (
                      <div className={`px-3 py-2 border-t font-mono text-[10px] space-y-1.5 max-h-[120px] overflow-y-auto custom-scrollbar ${
                        isLight ? "bg-white/40 border-zinc-200/50 text-zinc-700" : "bg-black/20 border-white/5 text-zinc-400"
                      }`}>
                        {session.pings.slice().reverse().map((ping, pIdx) => (
                          <div key={pIdx} className="flex items-center justify-between py-0.5 border-b border-zinc-100/50 dark:border-white/5 last:border-b-0">
                            <span className="font-bold">
                              {ping.latitude !== null && ping.longitude !== null 
                                ? `${ping.latitude.toFixed(6)}, ${ping.longitude.toFixed(6)}` 
                                : "No coords"}
                            </span>
                            <span className="text-[9px] text-zinc-500">
                              {formatTime(ping.timestamp)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className={`py-12 text-center text-xs font-semibold ${isLight ? "text-zinc-400" : "text-zinc-500"}`}>
              Awaiting coordinates...
            </div>
          )}

          {/* Reset selection helper footer */}
          {selectedSessionId !== null && (
            <div className="flex justify-end pt-1">
              <button
                onClick={() => onSelectSession(null)}
                className={`text-[10px] font-bold px-2 py-1 rounded-lg border transition-all hover:scale-105 cursor-pointer ${
                  isLight 
                    ? "bg-white hover:bg-zinc-100 border-zinc-200 text-emerald-600" 
                    : "bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-emerald-400"
                }`}
              >
                Reset to Live View
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import React from "react";
import { Compass, Sun, Moon, Users, Map } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface HeaderProps {
  isSimulating: boolean;
  isStaffActive: boolean;
  theme?: "dark" | "light";
  onThemeToggle?: () => void;
}

export default function Header({ 
  isSimulating, 
  isStaffActive, 
  theme = "dark", 
  onThemeToggle 
}: HeaderProps) {
  const isLight = theme === "light";
  
  return (
    <header className={`w-full backdrop-blur-md px-6 py-4 flex items-center justify-between sticky top-0 z-50 transition-colors duration-300 ${
      isLight 
        ? "bg-white/80 border-b border-zinc-200 text-zinc-900 shadow-sm" 
        : "bg-zinc-950/80 border-b border-zinc-900 text-zinc-100"
    }`}>
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg border transition-all duration-300 ${
          isLight 
            ? "bg-emerald-50/80 text-emerald-600 border-emerald-200" 
            : "bg-emerald-600/10 text-emerald-500 border-emerald-500/20"
        }`}>
          <Compass className="h-6 w-6 animate-pulse" />
        </div>
        <div>
          <h1 className={`text-lg font-bold tracking-tight flex items-center gap-2 ${
            isLight ? "text-zinc-900" : "text-white"
          }`}>
            FIELD<span className="text-emerald-500 font-medium">TRACKER</span>
          </h1>
          <p className="text-xs text-zinc-500">Real-Time Location Monitoring</p>
        </div>
      </div>

      {onThemeToggle && (
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all duration-300 hover:scale-105 active:scale-95 ${
              isLight
                ? "bg-zinc-100 hover:bg-zinc-200 text-zinc-700 shadow-sm"
                : "bg-zinc-900/50 hover:bg-zinc-800 text-zinc-300"
            }`}
          >
            <Map className="h-4 w-4" /> Live Map
          </Link>
          <Link
            href="/users"
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all duration-300 hover:scale-105 active:scale-95 ${
              isLight
                ? "bg-zinc-100 hover:bg-zinc-200 text-zinc-700 shadow-sm"
                : "bg-zinc-900/50 hover:bg-zinc-800 text-zinc-300"
            }`}
          >
            <Users className="h-4 w-4" /> Field Executives
          </Link>
          <button
            onClick={onThemeToggle}
            className={`p-2 rounded-xl border transition-all duration-300 cursor-pointer ${
              isLight
                ? "bg-zinc-100 hover:bg-zinc-200 border-zinc-200 text-zinc-800 shadow-sm"
                : "bg-zinc-900/50 hover:bg-zinc-800 border-zinc-800 text-zinc-300"
            }`}
            title={isLight ? "Switch to Dark Theme" : "Switch to Light Theme"}
          >
            {isLight ? (
              <Moon className="h-5 w-5" />
            ) : (
              <Sun className="h-5 w-5 text-amber-400 animate-spin-slow" />
            )}
          </button>
        </div>
      )}
    </header>
  );
}

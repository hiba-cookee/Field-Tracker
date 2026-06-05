import React, { useEffect, useState } from 'react'
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  CircleMarker,
  Tooltip,
  useMapEvents
} from 'react-leaflet'
import L from 'leaflet'
import { Map as MapIcon, Globe, Locate } from 'lucide-react'

// Component to capture manual map dragging/zooming/panning
function MapEventsHandler({ onMove }: { onMove: () => void }) {
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsReady(true)
    }, 1500) // 1.5 second delay to ignore map initialization events
    return () => clearTimeout(timer)
  }, [])

  useMapEvents({
    dragstart: () => {
      if (isReady) onMove()
    },
    zoomstart: (e) => {
      if (isReady && (e as any).originalEvent) onMove()
    }
  })
  return null
}

interface MapProps {
  center: [number, number]
  path: [number, number][]
  isActive: boolean
  theme?: 'dark' | 'light'
}

export default function Map({
  center,
  path,
  isActive,
  theme = 'dark'
}: MapProps) {
  const [map, setMap] = useState<L.Map | null>(null)
  const [mapType, setMapType] = useState<'osm' | 'satellite'>('osm')
  const [userHasMoved, setUserHasMoved] = useState(false)
  const isLight = theme === 'light'

  // Auto-recenter when active and user hasn't manually moved the map
  useEffect(() => {
    if (isActive && !userHasMoved && map && center && center[0] !== null && center[1] !== null) {
      map.panTo(center, { animate: true, duration: 1.0 })
    }
  }, [center, isActive, userHasMoved, map])

  const handleRecenter = () => {
    setUserHasMoved(false)
    if (map && center && center[0] !== null && center[1] !== null) {
      map.panTo(center, { animate: true, duration: 1.0 })
    }
  }

  // Custom pulsing icons using HTML/CSS classes from globals.css
  const customActiveIcon =
    typeof window !== 'undefined'
      ? L.divIcon({
          className: 'custom-leaflet-pulsing-active',
          html: `<div class="pulsing-marker" id="active-marker"></div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        })
      : null

  const customOfflineIcon =
    typeof window !== 'undefined'
      ? L.divIcon({
          className: 'custom-leaflet-pulsing-offline',
          html: `<div class="pulsing-marker-offline" id="offline-marker"></div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        })
      : null

  const currentIcon = isActive ? customActiveIcon : customOfflineIcon



  return (
    <div
      className="w-full h-full relative rounded-2xl overflow-hidden"
      id="map-frame"
    >
      {/* Floating Recenter Button */}
      <div className="absolute top-4 left-4 z-[1000]">
        <button
          onClick={handleRecenter}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer hover:scale-105 active:scale-95 border backdrop-blur-md shadow-xl ${
            isLight
              ? 'bg-white/80 border-zinc-200/80 text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 shadow-zinc-200/50'
              : 'bg-zinc-950/80 border-white/10 text-zinc-300 hover:text-zinc-100 hover:bg-white/5 shadow-black/80'
          }`}
          title="Recenter Map on Target"
        >
          <Locate className="h-3.5 w-3.5 text-emerald-500" />
          <span>Recenter</span>
        </button>
      </div>

      {/* Floating Map Type Selector */}
      <div
        className={`absolute top-4 right-4 z-[1000] flex gap-1.5 p-1.5 backdrop-blur-md border rounded-2xl shadow-xl transition-all duration-300 ${
          isLight
            ? 'bg-white/80 border-zinc-200/80 shadow-zinc-200/50'
            : 'bg-zinc-950/80 border-white/10 shadow-black/80'
        }`}
      >
        <button
          onClick={() => setMapType('osm')}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer hover:scale-105 active:scale-95 ${
            mapType === 'osm'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-500/20'
              : isLight
                ? 'text-zinc-650 hover:text-zinc-950 hover:bg-zinc-100'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/5'
          }`}
        >
          <MapIcon className="h-3.5 w-3.5" />
          <span>Street Map</span>
        </button>
        <button
          onClick={() => setMapType('satellite')}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer hover:scale-105 active:scale-95 ${
            mapType === 'satellite'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-500/20'
              : isLight
                ? 'text-zinc-650 hover:text-zinc-950 hover:bg-zinc-100'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/5'
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          <span>Satellite</span>
        </button>
      </div>

      <MapContainer
        center={center}
        zoom={18}
        maxZoom={21}
        scrollWheelZoom={true}
        zoomControl={false}
        className="w-full h-full"
        ref={setMap}
      >
        {/* Toggle TileLayer between OSM and Esri Satellite */}
        {mapType === 'satellite' ? (
          <TileLayer
            key="satellite-layer"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            attribution="Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community"
            maxZoom={21}
            maxNativeZoom={18}
          />
        ) : (
          <TileLayer
            key="osm-layer"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            maxZoom={21}
            maxNativeZoom={18}
          />
        )}

        {/* Draw the trace/trail of historical movement */}
        {path.length > 1 && (
          <Polyline
            positions={path}
            pathOptions={{
              color:
                mapType === 'satellite'
                  ? isActive
                    ? '#f59e0b'
                    : '#9ca3af' // Bright amber-yellow on satellite
                  : isActive
                    ? '#10b981'
                    : '#6b7280', // Emerald green on street map
              weight: 5,
              opacity: mapType === 'satellite' ? 0.9 : 0.85,
              dashArray: isActive ? undefined : '6, 8', // Dashed trail when offline
              lineCap: 'round',
              lineJoin: 'round'
            }}
          />
        )}

        {/* Detect user manual panning/zooming to pause auto-recenter */}
        <MapEventsHandler onMove={() => setUserHasMoved(true)} />

        {/* Previous path coordinate indicators */}
        {path.map((point, idx) => {
          const isStart = path.length > 1 && idx === path.length - 1;
          const isEnd = path.length > 1 && idx === 0 && !isActive;

          // Start: green/emerald (#10b981), End: rose-red (#f43f5e)
          const fillColor = isStart 
            ? '#10b981' 
            : isEnd 
              ? '#f43f5e' 
              : mapType === 'satellite' 
                ? '#f59e0b' 
                : '#10b981';

          const radius = (isStart || isEnd) ? 10 : 8;
          const weight = (isStart || isEnd) ? 3 : 2.5;

          return (
            <CircleMarker
              key={`node-${idx}-${point[0]}-${point[1]}`}
              center={point}
              radius={radius}
              pathOptions={{
                color: '#ffffff', // White border for high-contrast visibility
                fillColor: fillColor,
                fillOpacity: 1.0,
                weight: weight
              }}
            >
              {isStart && (
                <Tooltip
                  permanent
                  direction="top"
                  offset={[0, -5]}
                  className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider select-none border shadow-md font-mono ${
                    isLight
                      ? 'bg-white/95 border-zinc-200 text-zinc-800'
                      : 'bg-zinc-950/95 border-white/10 text-white'
                  }`}
                >
                  Start
                </Tooltip>
              )}
              {isEnd && (
                <Tooltip
                  permanent
                  direction="top"
                  offset={[0, -5]}
                  className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider select-none border shadow-md font-mono ${
                    isLight
                      ? 'bg-white/95 border-zinc-200 text-rose-600'
                      : 'bg-zinc-950/95 border-white/10 text-rose-400'
                  }`}
                >
                  End
                </Tooltip>
              )}
            </CircleMarker>
          );
        })}

        {/* Current position marker */}
        {currentIcon && <Marker position={center} icon={currentIcon} />}
      </MapContainer>
    </div>
  )
}

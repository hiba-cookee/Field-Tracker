import React, { useEffect, useState } from 'react'
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  CircleMarker,
  Tooltip,
  useMap,
  useMapEvents
} from 'react-leaflet'
import L from 'leaflet'
import { Map as MapIcon, Globe, Locate } from 'lucide-react'

// Helper to calculate bearing between two coordinates
function getBearing(from: [number, number], to: [number, number]): number {
  const lat1 = (from[0] * Math.PI) / 180;
  const lon1 = (from[1] * Math.PI) / 180;
  const lat2 = (to[0] * Math.PI) / 180;
  const lon2 = (to[1] * Math.PI) / 180;

  const dLon = lon2 - lon1;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
}

// Helper to create custom rotated arrow DivIcon
const createArrowIcon = (bearing: number, color: string, size: number = 20) => {
  return L.divIcon({
    className: 'custom-arrow-leaflet-icon',
    html: `
      <div style="transform: rotate(${bearing}deg); width: ${size}px; height: ${size}px; display: flex; align-items: center; justify-content: center; filter: drop-shadow(0px 1.5px 3px rgba(0,0,0,0.45));">
        <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 2L20 19L12 15L4 19L12 2Z" fill="${color}" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>
        </svg>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  });
};

// Component to capture manual map dragging/zooming/panning
function MapEventsHandler({ 
  onMove,
  onZoomChange
}: { 
  onMove: () => void;
  onZoomChange: (zoom: number) => void;
}) {
  const [isReady, setIsReady] = useState(false);
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsReady(true);
    }, 1500); // 1.5 second delay to ignore map initialization events
    return () => clearTimeout(timer);
  }, []);

  useMapEvents({
    dragstart: () => {
      if (isReady) onMove();
    },
    zoomstart: (e) => {
      if (isReady && (e as any).originalEvent) onMove();
    },
    zoomend: () => {
      if (isReady && map) onZoomChange(map.getZoom());
    }
  });
  return null;
}

interface MapProps {
  center: [number, number];
  path: [number, number][];
  isActive: boolean;
  theme?: 'dark' | 'light';
  hasData?: boolean;
  sessionId?: string | null;
}

export default function Map({
  center,
  path,
  isActive,
  theme = 'dark',
  hasData = false,
  sessionId = null
}: MapProps) {
  const [map, setMap] = useState<L.Map | null>(null);
  const [mapType, setMapType] = useState<'osm' | 'satellite'>('osm');
  const [userHasMoved, setUserHasMoved] = useState(false);
  const [initialCentered, setInitialCentered] = useState(false);
  const [zoom, setZoom] = useState(18);
  const isLight = theme === 'light';

  // Reset centering state when the active session changes
  useEffect(() => {
    setInitialCentered(false);
    setUserHasMoved(false);
  }, [sessionId]);

  // Auto-recenter when active and user hasn't manually moved, OR center initially on first loaded coordinate
  useEffect(() => {
    if (map && center && center[0] !== null && center[1] !== null) {
      if (hasData && !initialCentered) {
        map.panTo(center, { animate: true, duration: 1.0 });
        setInitialCentered(true);
      } else if (isActive && !userHasMoved) {
        map.panTo(center, { animate: true, duration: 1.0 });
      }
    }
  }, [center, isActive, userHasMoved, map, initialCentered, hasData]);

  const handleRecenter = () => {
    setUserHasMoved(false);
    if (map && center && center[0] !== null && center[1] !== null) {
      map.panTo(center, { animate: true, duration: 1.0 });
    }
  };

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
                ? 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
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
                ? 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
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

        {/* Detect user manual panning/zooming to pause auto-recenter and capture zoom changes */}
        <MapEventsHandler 
          onMove={() => setUserHasMoved(true)} 
          onZoomChange={(z) => setZoom(z)}
        />

        {/* Previous path coordinate indicators */}
        {path.map((point, idx) => {
          const isStart = path.length > 1 && idx === path.length - 1;
          const isEnd = path.length > 1 && idx === 0 && !isActive;

          // Determine if we should render this marker
          const isIntermediate = !isStart && !isEnd;
          const step = path.length > 30 ? Math.ceil(path.length / 15) : 1;
          const shouldRender = isStart || isEnd || (isIntermediate && (idx % step === 0));

          if (!shouldRender) return null;

          // Calculate bearing
          let bearing = 0;
          if (path.length > 1) {
            if (idx > 0) {
              bearing = getBearing(path[idx], path[idx - 1]);
            } else {
              bearing = getBearing(path[1], path[0]);
            }
          }

          // Start: green/emerald (#10b981), End: rose-red (#f43f5e)
          const fillColor = isStart 
            ? '#10b981' 
            : isEnd 
              ? '#f43f5e' 
              : mapType === 'satellite' 
                ? '#f59e0b' 
                : '#10b981';

          // Dynamic scaling of arrow sizes based on map zoom level
          const baseSize = (isStart || isEnd) ? 24 : 16;
          let size = baseSize;
          if (zoom < 18) {
            size = Math.max(12, Math.round(baseSize * Math.pow(0.86, 18 - zoom)));
          } else if (zoom > 18) {
            size = Math.min(32, Math.round(baseSize * Math.pow(1.15, zoom - 18)));
          }

          const arrowIcon = typeof window !== 'undefined'
            ? createArrowIcon(bearing, fillColor, size)
            : null;

          if (!arrowIcon) return null;

          // Dynamic tooltip offset based on the scaled icon size
          const tooltipOffset: [number, number] = [0, -Math.round(size / 2) - 2];

          return (
            <Marker
              key={`arrow-${idx}-${point[0]}-${point[1]}`}
              position={point}
              icon={arrowIcon}
            >
              {isStart && (
                <Tooltip
                  permanent
                  direction="top"
                  offset={tooltipOffset}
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
                  offset={tooltipOffset}
                  className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider select-none border shadow-md font-mono ${
                    isLight
                      ? 'bg-white/95 border-zinc-200 text-rose-600'
                      : 'bg-zinc-950/95 border-white/10 text-rose-400'
                  }`}
                >
                  End
                </Tooltip>
              )}
            </Marker>
          );
        })}

        {/* Current position marker */}
        {currentIcon && <Marker position={center} icon={currentIcon} />}
      </MapContainer>
    </div>
  )
}

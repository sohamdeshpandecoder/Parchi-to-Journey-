import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { AlertTriangle, LocateFixed, MapPin, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatMinutesTo12h } from '../lib/planner';
import type { MultimodalOption, PlaceLocation, TransportMode } from '../types/journey';

interface JourneyMapProps {
  origin: PlaceLocation | null;
  destination: PlaceLocation | null;
  options: MultimodalOption[];
  selectedOptionId: string | null;
  onSelectOption: (id: string) => void;
  timingSummary?: {
    recommendedLeaveMin: number | null;
    expectedArrivalMin: number | null;
    waitMinutes: number | null;
  } | null;
  loading?: boolean;
  nightMode?: boolean;
}

const DEFAULT_CENTER: [number, number] = [19.8762, 75.3433]; // Chhatrapati Sambhajinagar

function buildPopupContent(title: string, subtitle?: string): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.className = 'text-xs leading-snug text-slate-900';
  const strong = document.createElement('div');
  strong.className = 'font-bold text-[#0B1F3A]';
  strong.textContent = title;
  wrap.appendChild(strong);
  if (subtitle) {
    const sub = document.createElement('div');
    sub.className = 'mt-0.5 text-slate-600';
    sub.textContent = subtitle;
    wrap.appendChild(sub);
  }
  return wrap;
}

function createPinIcon(variant: 'origin' | 'destination' | 'stop' | 'transfer' | 'user'): L.DivIcon {
  if (variant === 'user') {
    return L.divIcon({
      className: '',
      iconSize: [22, 22],
      iconAnchor: [11, 11],
      html: `<div style="width:22px;height:22px;border-radius:9999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 0 0 6px rgba(37,99,235,0.22),0 2px 8px rgba(37,99,235,0.5);"></div>`,
    });
  }
  if (variant === 'origin') {
    return L.divIcon({
      className: '',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
      html: `<div style="width:20px;height:20px;border-radius:9999px;background:#0B1F3A;border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(11,31,58,0.45);"></div>`,
    });
  }
  if (variant === 'destination') {
    return L.divIcon({
      className: '',
      iconSize: [24, 24],
      iconAnchor: [12, 12],
      html: `<div style="width:24px;height:24px;border-radius:9999px;background:#059669;border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(5,150,105,0.5);"></div>`,
    });
  }
  if (variant === 'transfer') {
    return L.divIcon({
      className: '',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
      html: `<div style="width:16px;height:16px;border-radius:9999px;background:#D97706;border:2.5px solid #FFFFFF;box-shadow:0 1px 6px rgba(0,0,0,0.35);"></div>`,
    });
  }
  return L.divIcon({
    className: '',
    iconSize: [14, 14],
    iconAnchor: [7, 7],
    html: `<div style="width:14px;height:14px;border-radius:9999px;background:#0D7377;border:2.5px solid #FFFFFF;box-shadow:0 1px 6px rgba(13,115,119,0.45);"></div>`,
  });
}

function getSegmentStyle(mode: TransportMode, isSelected: boolean): L.PolylineOptions {
  if (!isSelected) {
    return {
      color: '#64748B',
      weight: 3,
      opacity: 0.28,
      dashArray: mode === 'walk' ? '4 6' : undefined,
    };
  }
  if (mode === 'walk') {
    return {
      color: '#334155',
      weight: 4,
      opacity: 0.92,
      dashArray: '6 8',
    };
  }
  if (mode === 'bus') {
    return {
      color: '#0D7377',
      weight: 6,
      opacity: 0.96,
    };
  }
  return {
    color: '#059669',
    weight: 5,
    opacity: 0.92,
  };
}

export function JourneyMap({
  origin,
  destination,
  options,
  selectedOptionId,
  onSelectOption,
  timingSummary = null,
  loading = false,
  nightMode = false,
}: JourneyMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const userLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const [tileError, setTileError] = useState(false);
  const [tileRetryKey, setTileRetryKey] = useState(0);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  const handleLocateMe = () => {
    setLocError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocError('Location is not supported in this browser. Search your origin manually.');
      return;
    }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocLoading(false);
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(coords);
        mapRef.current?.setView([coords.lat, coords.lng], 15);
      },
      (err) => {
        setLocLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocError('Location permission denied. Enter your starting place manually in From (Origin).');
        } else if (err.code === err.TIMEOUT) {
          setLocError('GPS request timed out. Try again in an open area or enter your origin manually.');
        } else {
          setLocError('Could not determine your GPS position right now. Enter your origin manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  };

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: DEFAULT_CENTER,
      zoom: 13,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    const group = L.layerGroup().addTo(map);
    const userGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;
    userLayerGroupRef.current = userGroup;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      userLayerGroupRef.current = null;
    };
  }, []);

  // Manage OSM tile layer with error detection and retry
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    let errorCount = 0;
    let cancelled = false;
    setTileError(false);

    const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    });

    tileLayer.on('tileerror', () => {
      errorCount += 1;
      if (!cancelled && errorCount >= 3) {
        setTileError(true);
      }
    });

    tileLayer.on('tileload', () => {
      if (!cancelled) {
        setTileError(false);
      }
    });

    tileLayer.addTo(map);

    return () => {
      cancelled = true;
      map.removeLayer(tileLayer);
    };
  }, [tileRetryKey]);

  // Draw pins, alternatives, and selected journey geometry
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: Array<[number, number]> = [];

    // 1. Draw unselected alternatives subtly underneath
    for (const opt of options) {
      if (opt.id === selectedOptionId) continue;
      for (const seg of opt.segments) {
        if (seg.coordinates.length < 2) continue;
        const poly = L.polyline(seg.coordinates, getSegmentStyle(seg.mode, false));
        poly.on('click', () => onSelectOption(opt.id));
        poly.addTo(group);
      }
    }

    // 2. Draw selected option prominently on top with exact stage timings
    const selected = options.find((o) => o.id === selectedOptionId) ?? options[0] ?? null;
    if (selected) {
      for (const seg of selected.segments) {
        if (seg.coordinates.length < 2) continue;
        const poly = L.polyline(seg.coordinates, getSegmentStyle(seg.mode, true));
        const timeRange =
          seg.departureMin !== undefined && seg.arrivalMin !== undefined
            ? ` · ${formatMinutesTo12h(seg.departureMin)} → ${formatMinutesTo12h(seg.arrivalMin)}`
            : '';
        poly.bindPopup(
          buildPopupContent(
            seg.routeCode ? `${seg.routeCode} · ${seg.label}` : seg.label,
            `${seg.fromName} → ${seg.toName} (${seg.durationMinutes} min${timeRange} · ${seg.dataBadge})`
          )
        );
        poly.addTo(group);
        for (const pt of seg.coordinates) {
          boundsPoints.push(pt);
        }
      }

      if (selected.boardingStop) {
        const b = selected.boardingStop;
        const depNote =
          selected.departureMin !== null ? `Dep: ${formatMinutesTo12h(selected.departureMin)}` : '';
        const waitNote =
          timingSummary?.waitMinutes !== null && timingSummary?.waitMinutes !== undefined
            ? `Wait ~${timingSummary.waitMinutes}m`
            : '';
        L.marker([b.lat, b.lng], { icon: createPinIcon('stop') })
          .bindPopup(
            buildPopupContent(
              `Board: ${b.name}`,
              [b.marathiName, depNote, waitNote, 'DEMO'].filter(Boolean).join(' · ')
            )
          )
          .addTo(group);
        boundsPoints.push([b.lat, b.lng]);
      }

      if (selected.transferStop) {
        const t = selected.transferStop;
        L.marker([t.lat, t.lng], { icon: createPinIcon('transfer') })
          .bindPopup(buildPopupContent(`Transfer: ${t.name}`, `${t.marathiName} · ${t.area} (DEMO)`))
          .addTo(group);
        boundsPoints.push([t.lat, t.lng]);
      }

      if (selected.exitStop) {
        const e = selected.exitStop;
        L.marker([e.lat, e.lng], { icon: createPinIcon('stop') })
          .bindPopup(buildPopupContent(`Get off: ${e.name}`, `${e.marathiName} · ${e.area} (DEMO)`))
          .addTo(group);
        boundsPoints.push([e.lat, e.lng]);
      }
    }

    // 3. Draw origin & destination markers with leave / expected arrival times
    if (origin) {
      const leaveNote =
        timingSummary?.recommendedLeaveMin !== null && timingSummary?.recommendedLeaveMin !== undefined
          ? `Leave: ${formatMinutesTo12h(timingSummary.recommendedLeaveMin)}`
          : origin.area;
      L.marker([origin.lat, origin.lng], { icon: createPinIcon('origin') })
        .bindPopup(buildPopupContent(`From: ${origin.name}`, leaveNote))
        .addTo(group);
      boundsPoints.push([origin.lat, origin.lng]);
    }
    if (destination) {
      const arrNote =
        timingSummary?.expectedArrivalMin !== null && timingSummary?.expectedArrivalMin !== undefined
          ? `Est. arrival: ${formatMinutesTo12h(timingSummary.expectedArrivalMin)}`
          : destination.area;
      L.marker([destination.lat, destination.lng], { icon: createPinIcon('destination') })
        .bindPopup(buildPopupContent(`To: ${destination.name}`, arrNote))
        .addTo(group);
      boundsPoints.push([destination.lat, destination.lng]);
    }
    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36], maxZoom: 15 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    } else {
      map.setView(DEFAULT_CENTER, 13);
    }

    map.invalidateSize();
  }, [origin, destination, options, selectedOptionId, onSelectOption, timingSummary]);

  // Keep user GPS pin in its own layer so locating never triggers route fitBounds reset
  useEffect(() => {
    const userGroup = userLayerGroupRef.current;
    if (!userGroup) return;
    userGroup.clearLayers();
    if (!userLocation) return;
    L.marker([userLocation.lat, userLocation.lng], { icon: createPinIcon('user') })
      .bindPopup(
        buildPopupContent(
          'Your current location',
          `${userLocation.lat.toFixed(5)}, ${userLocation.lng.toFixed(5)} (device GPS)`
        )
      )
      .addTo(userGroup);
  }, [userLocation]);

  const selectedOption = options.find((o) => o.id === selectedOptionId) ?? options[0] ?? null;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F1E35]">
      <div className="relative h-[320px] w-full sm:h-[380px] lg:h-[500px]">
        <div
          ref={containerRef}
          aria-label="Interactive journey map of Chhatrapati Sambhajinagar"
          className={`h-full w-full ${nightMode ? 'brightness-90 contrast-105' : ''}`}
        />

        {loading && (
          <div className="absolute inset-0 z-[500] flex items-center justify-center bg-white/75 backdrop-blur-[2px] dark:bg-[#071120]/75">
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B1F3A] shadow-md dark:border-slate-700 dark:bg-[#0F1E35] dark:text-white">
              <RefreshCw className="h-4 w-4 animate-spin text-[#0D7377] dark:text-teal-300" />
              <span>Calculating route path…</span>
            </div>
          </div>
        )}

        {tileError && (
          <div className="absolute inset-x-3 top-3 z-[500] flex items-start justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50/95 p-3 text-xs text-amber-950 shadow-sm dark:border-amber-600/60 dark:bg-amber-950/90 dark:text-amber-100">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                OpenStreetMap tiles could not load right now. Route lines and journey calculations remain available below.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTileRetryKey((k) => k + 1)}
              className="shrink-0 rounded-lg border border-amber-400 px-2.5 py-1 font-semibold hover:bg-amber-100 dark:hover:bg-amber-900"
            >
              Retry
            </button>
          </div>
        )}

        {/* Real GPS Locate Me control */}
        <button
          type="button"
          onClick={handleLocateMe}
          disabled={locLoading}
          aria-label="Show my current location on map"
          className="absolute right-3 top-3 z-[450] inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white/95 px-3 text-xs font-bold text-[#0B1F3A] shadow-sm hover:bg-white disabled:opacity-60 dark:border-slate-600 dark:bg-[#0F1E35]/95 dark:text-white"
        >
          <LocateFixed className={`h-4 w-4 text-blue-600 ${locLoading ? 'animate-pulse' : ''}`} />
          <span>{locLoading ? 'Locating…' : userLocation ? 'Update GPS' : 'My Location'}</span>
        </button>

        {locError && (
          <div
            role="status"
            className="absolute inset-x-3 bottom-3 z-[460] flex items-start justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50/95 px-3 py-2 text-xs text-amber-950 shadow-sm dark:border-amber-600/60 dark:bg-amber-950/90 dark:text-amber-100"
          >
            <span>{locError}</span>
            <button
              type="button"
              onClick={() => setLocError(null)}
              className="shrink-0 font-bold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {!origin && !destination && !loading && (
          <div className="pointer-events-none absolute inset-x-4 bottom-4 z-[450] flex items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 text-xs font-medium text-[#0B1F3A] shadow-sm dark:border-slate-700 dark:bg-[#0F1E35]/95 dark:text-slate-100">
            <MapPin className="h-4 w-4 shrink-0 text-[#0D7377] dark:text-teal-300" />
            <span>Select an origin and destination to preview routes on the map.</span>
          </div>
        )}
      </div>

      {/* Concise legend & honest map caption */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0B1F3A] ring-2 ring-slate-200 dark:ring-slate-600" />
            Origin
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
            Destination
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-[#0D7377]" />
            Bus (DEMO)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-b-2 border-dashed border-slate-600 dark:border-slate-300" />
            Walk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-[#059669]" />
            Auto / Taxi
          </span>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {selectedOption?.geometrySource === 'osrm'
            ? 'Road geometry: OSRM/OSM · No live GPS tracking'
            : 'Map: OpenStreetMap · No live GPS tracking'}
        </span>
      </div>
    </div>
  );
}

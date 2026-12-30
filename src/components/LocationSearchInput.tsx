import { Crosshair, Loader2, MapPin, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { searchLocalPlaces } from '../lib/multimodal';
import type { PlaceLocation } from '../types/journey';

interface LocationSearchInputProps {
  label: string;
  placeholder: string;
  value: PlaceLocation | null;
  onSelect: (place: PlaceLocation | null) => void;
  showGpsButton?: boolean;
  gpsLabel?: string;
}

const CATEGORY_LABEL: Record<PlaceLocation['category'], string> = {
  transit: 'Transit',
  hospital: 'Hospital',
  college: 'College',
  landmark: 'Landmark',
  address: 'Address',
  gps: 'Current GPS',
};

export function LocationSearchInput({
  label,
  placeholder,
  value,
  onSelect,
  showGpsButton = false,
  gpsLabel = 'Use My Location',
}: LocationSearchInputProps) {
  const inputId = useId();
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const [query, setQuery] = useState(value ? value.name : '');
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<PlaceLocation[]>(() => searchLocalPlaces(''));
  const [searchError, setSearchError] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Sync displayed text whenever parent updates value (e.g. Reverse or quick chip)
  useEffect(() => {
    setQuery(value ? value.name : '');
    if (value) {
      setSearchError(null);
    }
  }, [value]);

  // Close dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Immediate local search + debounced OpenStreetMap Nominatim lookup
  useEffect(() => {
    if (!open) return;

    const trimmed = query.trim();
    const localMatches = searchLocalPlaces(trimmed);
    setResults(localMatches);
    setSearchError(null);

    if (trimmed.length < 3) {
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`, {
          signal: AbortSignal.timeout(6500),
        });
        if (!res.ok) {
          throw new Error('geocode_unavailable');
        }
        const data = (await res.json()) as { results?: PlaceLocation[] };
        if (cancelled) return;
        const remote = Array.isArray(data.results) ? data.results : [];

        // Deduplicate remote entries whose names closely match local places
        const seen = new Set(localMatches.map((p) => p.name.toLowerCase()));
        const merged = [
          ...localMatches,
          ...remote.filter((r) => !seen.has(r.name.toLowerCase())),
        ].slice(0, 10);

        setResults(merged);
        if (merged.length === 0) {
          setSearchError(
            'Location not recognized in Chhatrapati Sambhajinagar. Try a landmark, hospital, college, or area name.'
          );
        }
      } catch {
        if (cancelled) return;
        setResults(localMatches);
        if (localMatches.length === 0) {
          setSearchError(
            'No matching place in the city directory, and online map search is currently unavailable.'
          );
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 380);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open]);

  const handleSelectPlace = (place: PlaceLocation) => {
    onSelect(place);
    setQuery(place.name);
    setSearchError(null);
    setGpsError(null);
    setOpen(false);
  };

  const handleUseGps = () => {
    setGpsError(null);
    setSearchError(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('Geolocation is not supported in this browser. Please search manually.');
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        let placeName = `My Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        let area = 'Chhatrapati Sambhajinagar';

        try {
          const res = await fetch(
            `/api/reverse-geocode?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`,
            { signal: AbortSignal.timeout(5500) }
          );
          if (res.ok) {
            const data = (await res.json()) as { place?: { name?: string; area?: string } };
            if (data.place?.name) placeName = data.place.name;
            if (data.place?.area) area = data.place.area;
          }
        } catch {
          // Keep coordinate fallback
        }

        const gpsPlace: PlaceLocation = {
          id: `gps-${Date.now()}`,
          name: placeName,
          area,
          category: 'gps',
          lat,
          lng,
          source: 'geolocation',
        };
        setGpsLoading(false);
        handleSelectPlace(gpsPlace);
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError('Location permission denied. Allow access in browser settings or search manually.');
        } else if (err.code === err.TIMEOUT) {
          setGpsError('Location request timed out. Please try again or type a landmark.');
        } else {
          setGpsError('Could not detect your current location. Please search manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  return (
    <div ref={wrapperRef} className="relative">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-sm font-semibold text-[#0B1F3A] dark:text-slate-100"
        >
          {label}
        </label>
        {showGpsButton && (
          <button
            type="button"
            onClick={handleUseGps}
            disabled={gpsLoading}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-[#0D7377] transition-colors hover:bg-teal-50 disabled:opacity-60 dark:text-teal-300 dark:hover:bg-teal-950/40"
          >
            {gpsLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Crosshair className="h-3.5 w-3.5" />
            )}
            <span>{gpsLoading ? 'Locating…' : gpsLabel}</span>
          </button>
        )}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          id={inputId}
          type="text"
          value={query}
          placeholder={placeholder}
          autoComplete="off"
          aria-expanded={open}
          aria-autocomplete="list"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            setOpen(true);
            if (value && next !== value.name) {
              onSelect(null);
            }
          }}
          className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 text-[15px] font-medium text-[#0B1F3A] placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none focus:ring-2 focus:ring-[#0D7377]/20 dark:border-slate-600 dark:bg-[#0B1628] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-teal-400"
        />
        {(query || value) && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            onClick={() => {
              setQuery('');
              onSelect(null);
              setSearchError(null);
              setOpen(true);
            }}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {gpsError && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-amber-800 dark:text-amber-300">
          {gpsError}
        </p>
      )}

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-[600] mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-[#0F1E35]"
        >
          {searching && (
            <div className="flex items-center gap-2 border-b border-slate-100 px-3.5 py-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0D7377]" />
              <span>Searching Chhatrapati Sambhajinagar…</span>
            </div>
          )}

          {results.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {results.map((place) => (
                <li key={place.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={value?.id === place.id}
                    onClick={() => handleSelectPlace(place)}
                    className="flex min-h-[48px] w-full items-start gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-teal-50/70 dark:hover:bg-teal-950/40"
                  >
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0D7377] dark:text-teal-300" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#0B1F3A] dark:text-white">
                        {place.name}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {place.area} · {CATEGORY_LABEL[place.category]} ·{' '}
                        {place.source === 'nominatim' ? 'OpenStreetMap' : 'City landmark'}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            !searching && (
              <div className="px-4 py-3 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                {searchError ??
                  'Location not recognized in Chhatrapati Sambhajinagar. Choose a suggested landmark or refine your search.'}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

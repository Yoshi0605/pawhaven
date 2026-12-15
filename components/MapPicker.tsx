'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { LocateFixed, MapPin, RotateCw, Search } from 'lucide-react';
import { notifyMapsQuotaExceeded } from './MapsQuotaBanner';

export interface MapPickResult {
  lat: number;
  lng: number;
  address?: string;
  barangay?: string;
  placeId?: string;
}

interface MapPickerProps {
  apiKey?: string;
  onPick: (pick: MapPickResult) => void;
}

const DEFAULT_CENTER = { lat: 14.5995, lng: 121.0117 }; // Default urban map center

function extractComponent(
  components: google.maps.places.AddressComponent[] | undefined,
  typesToMatch: string[],
): string {
  if (!components) return '';
  for (const comp of components) {
    if (comp.types.some((t) => typesToMatch.includes(t))) {
      return comp.longText || comp.shortText || '';
    }
  }
  return '';
}

function useAutocompleteSuggestions(inputString: string) {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const trimmed = inputString.trim();

  useEffect(() => {
    if (!placesLib) return;

    if (trimmed.length < 3) {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setError(null);
      setIsLoading(false);
      return;
    }

    const requestKey = `${trimmed}::${retryCount}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      setIsLoading(true);
      setError(null);

      const request: google.maps.places.AutocompleteRequest = {
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ['ph'],
        locationBias: {
          center: DEFAULT_CENTER,
          radius: 15000,
        },
      };

      AutocompleteSuggestion.fetchAutocompleteSuggestions(request)
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res.suggestions);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          setSuggestions([]);
          setIsLoading(false);
          const msg = err instanceof Error ? err.message : String(err);
          if (/429|RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|Quota/i.test(msg)) {
            notifyMapsQuotaExceeded();
          }
          setError('Search suggestions unavailable. You can still pin the map or type the street.');
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed) {
        if (lastFetchedKeyRef.current === requestKey) {
          lastFetchedKeyRef.current = null;
        }
        setIsLoading(false);
      }
    };
  }, [placesLib, trimmed, retryCount]);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setError(null);
    setRetryCount((c) => c + 1);
  }, []);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    setSuggestions([]);
    setError(null);
    setIsLoading(false);
  }, []);

  return { suggestions, isLoading, error, retry, resetSession };
}

function InteractiveMapSurface({ onPick }: { onPick: (pick: MapPickResult) => void }) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  const [pinPos, setPinPos] = useState<{ lat: number; lng: number } | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [locating, setLocating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  const onPickRef = useRef(onPick);
  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(searchInput);

  const reverseGeocodeAndEmit = useCallback(async (lat: number, lng: number) => {
    setGeocoding(true);
    setStatusNote('');
    try {
      const res = await fetch(
        `/api/maps/geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
      );
      const data = (await res.json()) as {
        found?: boolean;
        formattedAddress?: string;
        barangay?: string;
        placeId?: string;
        error?: string;
      };

      if (res.status === 429 || data.error === 'QUOTA_EXHAUSTED') {
        notifyMapsQuotaExceeded();
        setStatusNote('GPS coordinates saved. Address lookup quota reached, please type street details.');
        onPickRef.current({ lat, lng });
        return;
      }

      if (res.ok && data.found) {
        onPickRef.current({
          lat,
          lng,
          address: data.formattedAddress || undefined,
          barangay: data.barangay || undefined,
          placeId: data.placeId || undefined,
        });
      } else {
        onPickRef.current({ lat, lng });
      }
    } catch {
      onPickRef.current({ lat, lng });
    } finally {
      setGeocoding(false);
    }
  }, []);

  const handleSelectSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion,
  ) => {
    if (!placesLib || !suggestion.placePrediction) return;
    const place = suggestion.placePrediction.toPlace();
    try {
      await place.fetchFields({
        fields: ['location', 'formattedAddress', 'addressComponents', 'id'],
      });

      const loc = place.location;
      if (!loc) return;
      const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
      const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);

      setPinPos({ lat, lng });
      setSearchInput('');
      resetSession();
      map?.panTo({ lat, lng });
      map?.setZoom(17);

      const barangay = extractComponent(place.addressComponents, [
        'sublocality_level_2',
        'sublocality_level_1',
        'sublocality',
        'neighborhood',
      ]);

      onPickRef.current({
        lat,
        lng,
        address: place.formattedAddress || undefined,
        barangay: barangay || undefined,
        placeId: place.id || undefined,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/429|RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT/i.test(msg)) {
        notifyMapsQuotaExceeded();
      }
      setStatusNote('Unable to fetch place details. Click directly on the map to pin.');
    }
  };

  const handleMapClick = (e: MapMouseEvent) => {
    const latLng = e.detail?.latLng;
    if (!latLng) return;
    const next = { lat: latLng.lat, lng: latLng.lng };
    setPinPos(next);
    void reverseGeocodeAndEmit(next.lat, next.lng);
  };

  const handleMarkerDragEnd = (e: google.maps.MapMouseEvent) => {
    const latLng = e.latLng;
    if (!latLng) return;
    const next = { lat: latLng.lat(), lng: latLng.lng() };
    setPinPos(next);
    void reverseGeocodeAndEmit(next.lat, next.lng);
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setStatusNote('Browser GPS is not supported on this device. Click the map to drop a pin.');
      return;
    }
    setLocating(true);
    setStatusNote('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPinPos(next);
        map?.panTo(next);
        map?.setZoom(17);
        setLocating(false);
        void reverseGeocodeAndEmit(next.lat, next.lng);
      },
      () => {
        setLocating(false);
        setStatusNote(
          'Location permission denied or unavailable. Search a street above or tap the map.',
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search street, barangay, or landmark..."
            aria-label="Search street or landmark"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-stone-300 rounded-lg text-[#23332C] placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-[#3E6F58]"
          />
          {suggestions.length > 0 && (
            <ul className="absolute left-0 right-0 mt-1 z-30 bg-white border border-stone-200 rounded-lg shadow-xl max-h-56 overflow-y-auto divide-y divide-stone-100">
              {suggestions.map((suggestion, idx) => {
                const pred = suggestion.placePrediction;
                if (!pred) return null;
                return (
                  <li key={pred.placeId || idx}>
                    <button
                      type="button"
                      onClick={() => void handleSelectSuggestion(suggestion)}
                      className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-emerald-50 text-[#23332C] flex items-start gap-2 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#3E6F58] shrink-0 mt-0.5" />
                      <span>{pred.text.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={handleUseCurrentGps}
          disabled={locating}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#3E6F58] hover:bg-[#315946] text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
        >
          <LocateFixed className="w-3.5 h-3.5" />
          {locating ? 'Locating...' : 'Use Current GPS'}
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={retry}
            className="inline-flex items-center gap-1 font-semibold underline shrink-0 cursor-pointer"
          >
            <RotateCw className="w-3 h-3" />
            Retry
          </button>
        </div>
      )}

      <div className="relative h-64 sm:h-72 w-full rounded-xl overflow-hidden border border-stone-300 bg-stone-100">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={DEFAULT_CENTER}
          defaultZoom={15}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          fullscreenControl={false}
          onClick={handleMapClick}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        >
          {pinPos && (
            <AdvancedMarker
              position={pinPos}
              draggable
              onDragEnd={handleMarkerDragEnd}
              title="Pinned animal sighting location"
            >
              <Pin background="#3E6F58" glyphColor="#FFFFFF" borderColor="#23332C" />
            </AdvancedMarker>
          )}
        </GoogleMap>

        {(isLoading || geocoding) && (
          <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-md bg-white/95 border border-stone-200 text-[11px] font-medium text-[#23332C] shadow-xs">
            {geocoding ? 'Resolving street address...' : 'Searching places...'}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-600">
        <span>Tap anywhere on the map or drag the pin to refine exact rescue coordinates.</span>
        {pinPos && (
          <span className="font-mono font-semibold text-[#3E6F58] tabular-nums">
            {pinPos.lat.toFixed(5)}, {pinPos.lng.toFixed(5)}
          </span>
        )}
      </div>

      {statusNote && (
        <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {statusNote}
        </p>
      )}
    </div>
  );
}

export default function MapPicker({ apiKey: propKey, onPick }: MapPickerProps) {
  const [resolvedKey, setResolvedKey] = useState((propKey || '').trim());
  const [checkedRuntime, setCheckedRuntime] = useState(Boolean(propKey?.trim()));

  useEffect(() => {
    if (propKey?.trim()) {
      setResolvedKey(propKey.trim());
      setCheckedRuntime(true);
      return;
    }
    let active = true;
    fetch('/api/maps/config')
      .then((r) => r.json())
      .then((data: { apiKey?: string }) => {
        if (!active) return;
        if (data.apiKey) setResolvedKey(data.apiKey);
        setCheckedRuntime(true);
      })
      .catch(() => {
        if (active) setCheckedRuntime(true);
      });
    return () => {
      active = false;
    };
  }, [propKey]);

  const handleFallbackGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      onPick({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    });
  };

  if (!checkedRuntime) {
    return (
      <div className="h-64 rounded-xl border border-stone-200 bg-stone-100 flex items-center justify-center text-xs text-stone-600">
        Loading interactive rescue map...
      </div>
    );
  }

  if (!resolvedKey) {
    return (
      <div className="rounded-xl border border-stone-300 bg-[#FAF8F4] p-4 space-y-2.5 text-xs text-stone-700">
        <div className="font-semibold text-[#23332C]">
          Interactive map unavailable: GPS coordinates &amp; manual address active
        </div>
        <p>
          You can still capture device GPS coordinates or type the street, barangay, and nearby
          landmark below.
        </p>
        <button
          type="button"
          onClick={handleFallbackGps}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#3E6F58] text-white rounded-md font-semibold cursor-pointer"
        >
          <LocateFixed className="w-3.5 h-3.5" />
          Capture GPS Coordinates
        </button>
      </div>
    );
  }

  return (
    <APIProvider apiKey={resolvedKey} language="en" region="PH">
      <InteractiveMapSurface onPick={onPick} />
    </APIProvider>
  );
}

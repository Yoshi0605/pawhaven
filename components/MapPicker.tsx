'use client';

import { useEffect, useRef, useState } from 'react';
import { LocateFixed, MapPin, Search } from 'lucide-react';

const GMAP_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';
const DEFAULT_CENTER = { lat: 14.5995, lng: 120.9842 };

interface PickedLocation {
  lat: number;
  lng: number;
  address?: string;
}

declare global {
  interface Window {
    google?: {
      maps?: {
        Map: new (el: HTMLElement, opts: Record<string, unknown>) => {
          setCenter: (pos: { lat: number; lng: number }) => void;
          setZoom: (z: number) => void;
          addListener: (evt: string, cb: (e: { latLng: { lat: () => number; lng: () => number } }) => void) => void;
        };
        Marker: new (opts: Record<string, unknown>) => {
          setPosition: (pos: { lat: number; lng: number }) => void;
          getPosition: () => { lat: () => number; lng: () => number };
          addListener: (evt: string, cb: () => void) => void;
        };
        Geocoder: new () => {
          geocode: (
            req: Record<string, unknown>,
            cb: (
              results: Array<{
                place_id: string;
                formatted_address: string;
                geometry: { location: { lat: () => number; lng: () => number } };
              }>,
              status: string,
            ) => void,
          ) => void;
        };
      };
    };
  }
}

export default function MapPicker({ onPick }: { onPick: (loc: PickedLocation) => void }) {
  const el = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<InstanceType<NonNullable<NonNullable<Window['google']>['maps']>['Map']> | null>(null);
  const pinRef = useRef<InstanceType<NonNullable<NonNullable<Window['google']>['maps']>['Marker']> | null>(null);

  const [queryText, setQueryText] = useState('');
  const [results, setResults] = useState<Array<{ place_id: string; display_name: string; lat: number; lng: number }>>([]);
  const [note, setNote] = useState('');

  const reverseLookup = async (lat: number, lng: number): Promise<string> => {
    if (!GMAP_KEY || !window.google?.maps) return '';
    try {
      const geocoder = new window.google.maps.Geocoder();
      return await new Promise((resolve) => {
        geocoder.geocode({ location: { lat, lng } }, (res, status) => {
          resolve(status === 'OK' && res?.[0] ? res[0].formatted_address : '');
        });
      });
    } catch {
      return '';
    }
  };

  const placePin = async (lat: number, lng: number, zoom?: number, knownAddress?: string) => {
    const g = window.google?.maps;
    if (g && mapRef.current) {
      const pos = { lat, lng };
      mapRef.current.setCenter(pos);
      if (zoom) mapRef.current.setZoom(zoom);
      if (!pinRef.current) {
        pinRef.current = new g.Marker({ position: pos, map: mapRef.current, draggable: true });
        pinRef.current.addListener('dragend', () => {
          const p = pinRef.current?.getPosition();
          if (p) placePin(p.lat(), p.lng());
        });
      } else {
        pinRef.current.setPosition(pos);
      }
    }

    const resolvedAddress = knownAddress || (await reverseLookup(lat, lng));
    setNote(resolvedAddress ? 'Location pinned.' : 'Coordinates captured. Confirm or refine the address below.');
    onPick({ lat, lng, address: resolvedAddress || undefined });
  };

  useEffect(() => {
    if (!GMAP_KEY) return;

    let dead = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    const initMap = () => {
      if (dead || mapRef.current || !el.current || !window.google?.maps) return;
      const g = window.google.maps;
      mapRef.current = new g.Map(el.current, {
        center: DEFAULT_CENTER,
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        gestureHandling: 'greedy',
      });
      pinRef.current = new g.Marker({ position: DEFAULT_CENTER, map: mapRef.current, draggable: true });
      pinRef.current.addListener('dragend', () => {
        const p = pinRef.current?.getPosition();
        if (p) placePin(p.lat(), p.lng());
      });
      mapRef.current.addListener('click', (e) => placePin(e.latLng.lat(), e.latLng.lng()));
    };

    if (window.google?.maps) {
      initMap();
    } else {
      if (!document.getElementById('gmaps-js')) {
        const s = document.createElement('script');
        s.id = 'gmaps-js';
        s.src = `https://maps.googleapis.com/maps/api/js?key=${GMAP_KEY}&libraries=places`;
        s.async = true;
        s.defer = true;
        document.head.appendChild(s);
      }
      timer = setInterval(() => {
        if (window.google?.maps) {
          if (timer) clearInterval(timer);
          initMap();
        }
      }, 200);
    }

    return () => {
      dead = true;
      if (timer) clearInterval(timer);
      mapRef.current = null;
      pinRef.current = null;
    };
  }, []);

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setNote('Geolocation is not supported on this device.');
      return;
    }
    setNote('Getting your GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        placePin(pos.coords.latitude, pos.coords.longitude, 17);
      },
      () => setNote('Location permission denied. Enter the street or landmark below.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleSearch = () => {
    if (!queryText.trim()) return;
    if (!GMAP_KEY || !window.google?.maps) {
      setNote('Map search requires a Google Maps API key. Type the exact address below or use GPS.');
      return;
    }
    const geocoder = new window.google.maps.Geocoder();
    geocoder.geocode({ address: `${queryText}, Philippines` }, (res, status) => {
      if (status !== 'OK' || !res?.length) {
        setNote('No matching location found. Try a nearby landmark.');
        return;
      }
      setResults(
        res.slice(0, 5).map((r) => ({
          place_id: r.place_id,
          display_name: r.formatted_address,
          lat: r.geometry.location.lat(),
          lng: r.geometry.location.lng(),
        })),
      );
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {GMAP_KEY && (
          <div className="flex flex-1 min-w-[200px] gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSearch();
                  }
                }}
                placeholder="Search street or barangay"
                aria-label="Search street or barangay"
                className="w-full pl-9 pr-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <button
              type="button"
              onClick={handleSearch}
              className="px-3.5 py-2 text-sm font-medium bg-stone-900 hover:bg-stone-800 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Find
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={handleUseLocation}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LocateFixed className="w-4 h-4 text-emerald-700" />
          Use Current GPS
        </button>
      </div>

      {results.length > 0 && (
        <div className="border border-stone-200 rounded-lg divide-y divide-stone-200 bg-white overflow-hidden">
          {results.map((r) => (
            <button
              key={r.place_id}
              type="button"
              onClick={() => {
                setResults([]);
                setQueryText('');
                placePin(r.lat, r.lng, 17, r.display_name);
              }}
              className="w-full text-left px-3 py-2 text-xs text-stone-700 hover:bg-stone-50 flex items-center gap-2"
            >
              <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="truncate">{r.display_name}</span>
            </button>
          ))}
        </div>
      )}

      {GMAP_KEY ? (
        <div ref={el} className="w-full h-56 rounded-lg border border-stone-200 bg-stone-100" />
      ) : null}

      {note && <p className="text-xs text-stone-500">{note}</p>}
    </div>
  );
}

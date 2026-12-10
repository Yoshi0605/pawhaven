'use client';
import { useEffect, useRef, useState } from 'react';

const GMAP_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';
const DEFAULT_CENTER = { lat: 14.676, lng: 121.0437 };

async function reverse(lat, lng) {
  if (!GMAP_KEY || !window.google?.maps) {
    return 'Google Maps API key is missing. Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env to enable location lookup.';
  }

  try {
    const geocoder = new window.google.maps.Geocoder();
    const result = await new Promise((resolve) => {
      geocoder.geocode({ location: { lat, lng } }, (results, status) => resolve(status === 'OK' && results[0] ? results[0].formatted_address : ''));
    });
    return result || '';
  } catch (e) {
    return '';
  }
}

export default function MapPicker({ onPick }) {
  const el = useRef(null), map = useRef(null), pin = useRef(null);
  const [q, setQ] = useState(''), [res, setRes] = useState([]), [note, setNote] = useState('');

  const place = async (lat, lng, zoom, addr) => {
    const g = window.google?.maps;
    if (!g || !map.current) return;

    const pos = { lat, lng };
    map.current.setCenter(pos);
    if (zoom) map.current.setZoom(zoom);

    if (!pin.current) {
      pin.current = new g.Marker({ position: pos, map: map.current, draggable: true });
      pin.current.addListener('dragend', () => {
        const p = pin.current.getPosition();
        place(p.lat(), p.lng());
      });
    } else {
      pin.current.setPosition(pos);
    }

    setNote('Finding the address…');
    const address = addr || (await reverse(lat, lng));
    setNote(address ? '' : 'Could not find an address for this spot. Please type it below.');
    onPick({ lat, lng, address });
  };

  useEffect(() => {
    let dead = false;
    let t;

    const initGoogle = () => {
      if (dead || map.current || !el.current || !window.google?.maps) return;
      const g = window.google.maps;
      map.current = new g.Map(el.current, {
        center: DEFAULT_CENTER,
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        gestureHandling: 'greedy',
      });
      pin.current = new g.Marker({ position: DEFAULT_CENTER, map: map.current, draggable: true });
      pin.current.addListener('dragend', () => {
        const p = pin.current.getPosition();
        place(p.lat(), p.lng());
      });
      map.current.addListener('click', (e) => place(e.latLng.lat(), e.latLng.lng()));
    };

    if (!GMAP_KEY) {
      setNote('Google Maps API key is missing. Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env to enable the map.');
      return;
    }

    if (window.google?.maps) {
      initGoogle();
    } else {
      if (!document.getElementById('gmaps-js')) {
        const s = document.createElement('script');
        s.id = 'gmaps-js';
        s.src = `https://maps.googleapis.com/maps/api/js?key=${GMAP_KEY}&libraries=places`;
        s.async = true;
        s.defer = true;
        document.head.appendChild(s);
      }
      t = setInterval(() => {
        if (window.google?.maps) {
          clearInterval(t);
          initGoogle();
        }
      }, 200);
    }

    return () => {
      dead = true;
      if (t) clearInterval(t);
      if (map.current) {
        map.current = null;
        pin.current = null;
      }
    };
  }, []);

  const locate = () => {
    if (!navigator.geolocation) return setNote('Location is not supported on this device.');
    if (!GMAP_KEY) return setNote('Google Maps API key is missing. Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env to enable the map.');
    setNote('Getting your location…');
    navigator.geolocation.getCurrentPosition(
      (p) => place(p.coords.latitude, p.coords.longitude, 18),
      () => setNote('Location access was blocked. Search or tap the map instead.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const search = async () => {
    if (!q.trim()) return;
    if (!GMAP_KEY || !window.google?.maps) {
      setNote('Google Maps API key is missing. Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env to enable the map.');
      return;
    }

    try {
      const geocoder = new window.google.maps.Geocoder();
      geocoder.geocode({ address: `${q}, Philippines` }, (results, status) => {
        if (status !== 'OK' || !results.length) {
          setNote('Search is unavailable right now.');
          return;
        }
        setRes(results.slice(0, 5).map((x) => ({
          place_id: x.place_id,
          display_name: x.formatted_address,
          lat: x.geometry.location.lat(),
          lon: x.geometry.location.lng(),
        })));
      });
    } catch (e) {
      setNote('Search is unavailable right now.');
    }
  };

  return (
    <div className="mp">
      <div className="mpbar">
        <div className="mpsearch">
          <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), search())} placeholder="Search a street, landmark or barangay" aria-label="Search for a place" />
          <button type="button" className="btn sm" onClick={search}>Search</button>
        </div>
        <button type="button" className="btn gold sm" onClick={locate}>Use my location</button>
      </div>
      {res.length > 0 && <div className="mpres">{res.map((x) => <button type="button" key={x.place_id} onClick={() => { setRes([]); setQ(''); place(+x.lat, +x.lon, 17, x.display_name); }}>{x.display_name}</button>)}</div>}
      <div ref={el} className="mpmap" />
      <small className="note">{note || 'Tap the map or drag the pin to set the exact spot. The address fills in automatically.'}</small>
    </div>
  );
}

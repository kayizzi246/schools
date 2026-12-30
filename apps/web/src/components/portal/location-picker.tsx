'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';

/** Click (or drag the pin) to set the listing's location. OpenStreetMap tiles. */
export default function LocationPicker({
  lat,
  lng,
  onChange,
}: {
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<import('leaflet').Map | null>(null);
  const marker = useRef<import('leaflet').Marker | null>(null);
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    let cancelled = false;
    void import('leaflet').then((L) => {
      if (cancelled || !el.current || map.current) return;
      const start: [number, number] = [lat ?? 0.3476, lng ?? 32.5825];
      const m = L.map(el.current, { scrollWheelZoom: false }).setView(start, lat !== null ? 15 : 11);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(m);
      const icon = L.divIcon({
        className: '',
        html: '<div style="width:22px;height:22px;border-radius:50%;background:#f39c32;border:3px solid #14532d"></div>',
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });
      const place = (p: [number, number]) => {
        if (!marker.current) {
          marker.current = L.marker(p, { draggable: true, icon, keyboard: true, title: 'Location' }).addTo(m);
          marker.current.on('dragend', () => {
            const ll = marker.current!.getLatLng();
            cb.current(Number(ll.lat.toFixed(6)), Number(ll.lng.toFixed(6)));
          });
        } else marker.current.setLatLng(p);
      };
      if (lat !== null && lng !== null) place([lat, lng]);
      m.on('click', (e) => {
        place([e.latlng.lat, e.latlng.lng]);
        cb.current(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      });
      map.current = m;
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // The map is created once; later lat/lng changes move the marker below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (lat === null || lng === null || !map.current) return;
    if (marker.current) marker.current.setLatLng([lat, lng]);
  }, [lat, lng]);

  return (
    <div
      ref={el}
      role="group"
      className="h-64 w-full rounded-[9px] border border-line"
      aria-label="Map: click to set the location"
    />
  );
}

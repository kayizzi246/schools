'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { SearchResult } from '@edu/shared';
import { ugx } from '@/lib/format';

/**
 * Map provider: Leaflet + OpenStreetMap tiles (MVP, free). To switch to Google Maps/Mapbox later,
 * replace this component; callers only pass results with lat/lng.
 */
export default function ResultsMap({
  results,
  center,
}: {
  results: SearchResult[];
  center?: { lat: number; lng: number } | null;
}) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import('leaflet').Map | undefined;
    let cancelled = false;
    void import('leaflet').then((L) => {
      if (cancelled || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false }).setView(
        [center?.lat ?? 0.3476, center?.lng ?? 32.5825],
        11,
      );
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(map);
      const pts: [number, number][] = [];
      for (const r of results) {
        if (r.lat === null || r.lng === null) continue;
        pts.push([r.lat, r.lng]);
        const href =
          r.kind === 'school'
            ? `/schools/${r.slug}`
            : r.kind === 'programme'
              ? `/programmes/${r.slug}`
              : `/institutions/${r.slug}`;
        const price =
          r.kind === 'school'
            ? `From ${ugx(r.feesFrom)}/term`
            : r.kind === 'programme'
              ? `${ugx(r.tuitionPerSemester)}/semester`
              : '';
        const icon = L.divIcon({
          className: '',
          html: `<div style="background:${r.featured ? '#f39c32' : '#16324f'};color:${r.featured ? '#16324f' : '#fff'};border:2px solid #fff;border-radius:999px;width:28px;height:28px;display:grid;place-items:center;font:700 12px Inter;box-shadow:0 2px 6px rgba(0,0,0,.3)">${r.rating ? r.rating.toFixed(1) : '•'}</div>`,
          iconSize: [28, 28],
        });
        const div = document.createElement('div');
        const a = document.createElement('a');
        a.href = href;
        a.textContent = r.name;
        a.style.fontWeight = '700';
        div.append(a, document.createElement('br'), document.createTextNode(price));
        L.marker([r.lat, r.lng], { icon, title: r.name }).addTo(map).bindPopup(div);
      }
      if (pts.length > 1) map.fitBounds(pts, { padding: [30, 30] });
      else if (pts[0]) map.setView(pts[0], 13);
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [results, center]);

  return (
    <div
      ref={el}
      className="h-[60vh] min-h-[360px] w-full overflow-hidden rounded-[14px] border border-line"
      role="region"
      aria-label="Map of results"
    />
  );
}

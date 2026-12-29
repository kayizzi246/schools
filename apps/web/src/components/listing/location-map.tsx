'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';

const Map = dynamic(() => import('@/components/search/results-map'), {
  ssr: false,
  loading: () => <div className="shimmer h-44 rounded-[14px] sm:h-72" />,
});

export function LocationMap({
  id,
  name,
  lat,
  lng,
  kind,
}: {
  id: string;
  name: string;
  lat: number;
  lng: number;
  kind: 'school' | 'institution';
}) {
  const result = {
    kind: kind === 'school' ? 'school' : 'institution',
    id,
    slug: '',
    name,
    lat,
    lng,
    rating: 0,
    featured: false,
  } as never;
  // The map (Leaflet and its tiles) loads only when the user scrolls near it: faster profiles on slow phones.
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || near) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setNear(true), {
      rootMargin: '400px 0px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  return (
    <div ref={box} className="[&>div]:h-44 [&>div]:min-h-0 sm:[&>div]:h-72">
      {near ? (
        <Map results={[result]} center={{ lat, lng }} />
      ) : (
        <div className="rounded-[14px] bg-line" aria-hidden />
      )}
    </div>
  );
}

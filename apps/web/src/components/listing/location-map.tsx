'use client';

import dynamic from 'next/dynamic';

const Map = dynamic(() => import('@/components/search/results-map'), {
  ssr: false,
  loading: () => <div className="h-72 animate-pulse rounded-[14px] bg-line" />,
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
  return (
    <div className="[&>div]:h-72 [&>div]:min-h-0">
      <Map results={[result]} center={{ lat, lng }} />
    </div>
  );
}

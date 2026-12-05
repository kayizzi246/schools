'use client';

import dynamic from 'next/dynamic';

/** Leaflet is loaded only when the map is shown (keeps the list view fast). */
export const LazyMap = dynamic(() => import('./results-map'), {
  ssr: false,
  loading: () => <div className="h-[60vh] min-h-[360px] w-full animate-pulse rounded-[14px] bg-line" />,
});

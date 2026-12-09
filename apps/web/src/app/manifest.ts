import type { MetadataRoute } from 'next';

const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME ?? 'Education Listing';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND}: Schools, universities & study materials`,
    short_name: BRAND.length > 12 ? 'EduListing' : BRAND,
    description:
      'Find and compare verified schools, universities, colleges and learning materials across Uganda.',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f4f6f9',
    theme_color: '#14532d',
    lang: 'en-UG',
    categories: ['education'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Find a school', url: '/schools' },
      { name: 'Find a course', url: '/institutions' },
      { name: 'Study materials', url: '/materials' },
    ],
  };
}

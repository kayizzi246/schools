import path from 'path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  // Standalone output is for the Linux Docker image; Windows blocks the symlinks it creates.
  output: process.platform === 'win32' ? undefined : 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@edu/shared'],
  // Pages already opened (or loaded ahead on hover) are reused for 30 s, so going back and forth is instant.
  experimental: { staleTimes: { dynamic: 30 } },
  outputFileTracingRoot: path.join(__dirname, '../../'),
  // Compare is a pop-up only (owner, 2026-12-12) and Saved a panel (2026-12-15): old links open them on the home page.
  async redirects() {
    return [
      { source: '/compare', destination: '/#compare', permanent: true },
      // Short, for SMS: every sign counts.
      { source: '/join', destination: '/register?type=SCHOOL_ADMIN&utm_source=sms', permanent: false },
      { source: '/dashboard/shortlist', destination: '/#saved', permanent: true },
    ];
  },
  async headers() {
    const security = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self), payment=()' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
    ];
    return [
      { source: '/:path*', headers: security },
      // The service worker must always be fresh so updates reach users quickly.
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      { source: '/icons/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
    ];
  },
  // next/image is not used (photos are already resized to WebP at upload); no resizing service open to any host.
  images: { unoptimized: true },
};
export default config;

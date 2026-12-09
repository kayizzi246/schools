import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/dashboard',
          '/admin',
          '/compare',
          '/login',
          '/register',
          '/verify',
          '/search',
          '/*?*page=',
        ],
      },
    ],
    sitemap: `${site}/sitemap.xml`,
  };
}

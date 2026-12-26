import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { GeistSans } from 'geist/font/sans';
import { INTER_VAR } from '@/lib/inter';
import { AppShellClient } from '@/components/app-shell-client';
import { AccessProvider } from '@/components/access/access-provider';
import { Celebration } from '@/components/payments/celebration';
import { AuthProvider } from '@/components/auth-provider';
import './globals.css';
import { NavProgress } from '@/components/layout/nav-progress';
import { BRAND } from '@/lib/brand';
import { SHARE_DEFAULTS, SITE } from '@/lib/seo';

// Archivo for headings and the logo: a heavy, confident headline grotesk (owner, 2026-12-24; before: Geist).
// Host Grotesk for all other text and for the dashboards (owner, 2026-12-16). globals.css reads these variables.
const hostGrotesk = localFont({
  src: './fonts/host-grotesk-latin-wght.woff2',
  variable: '--font-host',
  weight: '300 800',
  display: 'swap',
});

const archivo = localFont({
  src: './fonts/archivo-latin-wght.woff2',
  variable: '--font-archivo',
  weight: '400 900',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: `${BRAND}: Schools, universities & study materials in Uganda`,
    template: `%s | ${BRAND}`,
  },
  description:
    'Find and compare verified schools, universities, colleges and learning materials across Uganda.',
  applicationName: BRAND,
  appleWebApp: { capable: true, title: BRAND, statusBarStyle: 'default' },
  // Tab icon: the magnifier with the school from the logo (scripts/make-icons.cjs). All listed here, because a set
  // `icons` turns off Next's own icon files. ?v= makes browsers and Cloudflare fetch new files: raise it when they change.
  icons: {
    icon: [
      { url: '/favicon.ico?v=2', sizes: '16x16 32x32 48x48' },
      { url: '/icons/favicon-32.png?v=2', type: 'image/png', sizes: '32x32' },
      { url: '/icons/favicon-96.png?v=2', type: 'image/png', sizes: '96x96' },
    ],
    shortcut: '/favicon.ico?v=2',
    apple: '/icons/apple-touch-icon.png?v=2',
  },
  openGraph: SHARE_DEFAULTS,
  twitter: { card: 'summary_large_image' },
  // Google Search Console: the code of its "HTML tag" check.
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined },
};
export const viewport: Viewport = { themeColor: '#14532d', width: 'device-width', initialScale: 1 };

const API_ORIGIN = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL ?? '').origin;
  } catch {
    return null;
  }
})();

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en-UG"
      className={`${GeistSans.variable} ${INTER_VAR} ${archivo.variable} ${hostGrotesk.variable}`}
    >
      <head>
        {/* Open the connection to the API while the page is still loading (saves a round trip on mobile data). */}
        {API_ORIGIN && <link rel="preconnect" href={API_ORIGIN} crossOrigin="use-credentials" />}
      </head>
      <body>
        <a
          href="#main"
          className="sr-only z-50 rounded bg-white px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <NavProgress />
        <AuthProvider>
          <AccessProvider>{children}</AccessProvider>
        </AuthProvider>
        <Celebration />
        <AppShellClient />
      </body>
    </html>
  );
}

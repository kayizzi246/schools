import type { Metadata, Viewport } from 'next';
import { Inter, Inter_Tight } from 'next/font/google';
import { AppShellClient } from '@/components/app-shell-client';
import { AccessProvider } from '@/components/access/access-provider';
import { AuthProvider } from '@/components/auth-provider';
import './globals.css';
import { NavProgress } from '@/components/layout/nav-progress';

// Inter for body, navigation and controls; Inter Tight (its narrower display cut) for headings (owner, 2026-12-14).
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const interTight = Inter_Tight({ subsets: ['latin'], variable: '--font-inter-tight', display: 'swap' });

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME ?? 'Education Listing';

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
  icons: { apple: '/icons/apple-touch-icon.png' },
};
export const viewport: Viewport = { themeColor: '#14532d', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-UG" className={`${inter.variable} ${interTight.variable}`}>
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
        <AppShellClient />
      </body>
    </html>
  );
}

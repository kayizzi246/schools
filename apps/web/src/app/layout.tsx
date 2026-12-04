import type { Metadata, Viewport } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const grotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  weight: ['500', '700'],
  display: 'swap',
});

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME ?? 'Education Listing';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: `${BRAND} — Schools, universities & study materials in Uganda`,
    template: `%s | ${BRAND}`,
  },
  description:
    'Find and compare verified schools, universities, colleges and learning materials across Uganda.',
};
export const viewport: Viewport = { themeColor: '#16324f', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-UG" className={`${inter.variable} ${grotesk.variable}`}>
      <body>{children}</body>
    </html>
  );
}

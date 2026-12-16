import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { Suspense } from 'react';
import { DashboardShell } from '@/components/dashboard/shell';
import { Loading } from '@/components/dashboard/ui';
import '../dashboard.css';

// Dashboard type (owner, 2026-12-16): Host Grotesk, the free twin of Aeonik. The public site keeps Geist.
const hostGrotesk = localFont({
  src: '../fonts/host-grotesk-latin-wght.woff2',
  weight: '300 800',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Dashboard', template: '%s · Dashboard' },
  robots: { index: false },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Suspense: dashboard pages read the URL (useSearchParams) and fetch on the client.
  return (
    <>
      {/* On the root, not on a wrapper: menus and pop-ups open outside the shell and need the font too. */}
      <style dangerouslySetInnerHTML={{ __html: `:root{--font-dash:${hostGrotesk.style.fontFamily}}` }} />
      <DashboardShell>
        <Suspense fallback={<Loading />}>{children}</Suspense>
      </DashboardShell>
    </>
  );
}

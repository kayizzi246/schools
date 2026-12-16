import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DashboardShell } from '@/components/dashboard/shell';
import { Loading } from '@/components/dashboard/ui';
import '../dashboard.css';

export const metadata: Metadata = {
  title: { default: 'Dashboard', template: '%s · Dashboard' },
  robots: { index: false },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Suspense: dashboard pages read the URL (useSearchParams) and fetch on the client.
  return (
    <DashboardShell>
      <Suspense fallback={<Loading />}>{children}</Suspense>
    </DashboardShell>
  );
}

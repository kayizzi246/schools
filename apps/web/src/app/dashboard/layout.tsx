import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { Suspense } from 'react';
import { decodeJwt } from 'jose';
import { DashboardShell } from '@/components/dashboard/shell';
import { Loading } from '@/components/dashboard/ui';
import '../dashboard.css';
import '../dashboard-super.css';

export const metadata: Metadata = {
  title: { default: 'Dashboard', template: '%s · Dashboard' },
  robots: { index: false },
};

/**
 * The role for the first paint, so the right menu and look are there at once. Only for the look: the middleware has
 * checked the token, and the API checks every request.
 */
async function roleHint() {
  const token = (await cookies()).get('access_token')?.value;
  try {
    return token ? String(decodeJwt(token).role ?? '') : '';
  } catch {
    return '';
  }
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Suspense: dashboard pages read the URL (useSearchParams) and fetch on the client.
  return (
    <DashboardShell roleHint={await roleHint()}>
      <Suspense fallback={<Loading />}>{children}</Suspense>
    </DashboardShell>
  );
}

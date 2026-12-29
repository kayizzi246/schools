import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthLoading } from '@/components/auth/auth-loading';
import { serverApi } from '@/lib/server-api';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Log in', robots: { index: false } };

// Per visit: built before the API runs, the page would show the wrong ways to log in for minutes after a deploy.
export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const providers = await serverApi<{ google: boolean; sms?: boolean }>('/auth/providers', {
    revalidate: 300,
  }).catch(() => null);
  return (
    <Suspense fallback={<AuthLoading />}>
      <LoginForm google={providers?.google ?? false} sms={providers?.sms !== false} />
    </Suspense>
  );
}

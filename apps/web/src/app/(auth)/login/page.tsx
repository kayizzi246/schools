import type { Metadata } from 'next';
import { Suspense } from 'react';
import { serverApi } from '@/lib/server-api';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Log in', robots: { index: false } };

export default async function LoginPage() {
  const providers = await serverApi<{ google: boolean; sms?: boolean }>('/auth/providers', {
    revalidate: 300,
  }).catch(() => null);
  return (
    <Suspense>
      <LoginForm google={providers?.google ?? false} sms={providers?.sms !== false} />
    </Suspense>
  );
}

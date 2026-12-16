import type { Metadata } from 'next';
import { Suspense } from 'react';
import { serverApi } from '@/lib/server-api';
import { RegisterForm } from './register-form';

export const metadata: Metadata = { title: 'Create an account', robots: { index: false } };

export default async function RegisterPage() {
  const providers = await serverApi<{ google: boolean; sms?: boolean }>('/auth/providers', {
    revalidate: 300,
  }).catch(() => null);
  return (
    <Suspense>
      <RegisterForm google={providers?.google ?? false} sms={providers?.sms !== false} />
    </Suspense>
  );
}

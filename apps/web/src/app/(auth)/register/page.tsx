import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Onboarding } from '@/components/auth/onboarding';
import { serverApi } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Create an account', robots: { index: false } };

export const dynamic = 'force-dynamic'; // see login/page.tsx

export default async function RegisterPage() {
  const providers = await serverApi<{ google: boolean; sms?: boolean; email?: boolean }>('/auth/providers', {
    revalidate: 300,
  }).catch(() => null);
  return (
    <Suspense>
      <Onboarding
        google={providers?.google ?? false}
        sms={providers?.sms === true}
        mail={providers?.email !== false}
      />
    </Suspense>
  );
}

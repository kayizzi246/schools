import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthLoading } from '@/components/auth/auth-loading';
import { Onboarding } from '@/components/auth/onboarding';
import { serverApi } from '@/lib/server-api';
import { siteContent } from '@/lib/site-content';

export const metadata: Metadata = { title: 'Create an account', robots: { index: false } };

export const dynamic = 'force-dynamic'; // see login/page.tsx

export default async function RegisterPage() {
  const [providers, { email, phone, whatsapp }] = await Promise.all([
    serverApi<{ google: boolean; sms?: boolean }>('/auth/providers', { revalidate: 300 }).catch(() => null),
    siteContent(),
  ]);
  return (
    <Suspense fallback={<AuthLoading />}>
      <Onboarding
        google={providers?.google ?? false}
        sms={providers?.sms === true}
        contacts={{ email, phone, whatsapp }}
      />
    </Suspense>
  );
}

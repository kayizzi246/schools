import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SchoolApplications } from '@/components/portal/applications';

export const metadata: Metadata = { title: 'Applications' };

export default function Page() {
  return (
    <Suspense>
      <SchoolApplications />
    </Suspense>
  );
}

import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminInstitutions } from '@/components/admin/institution-list';

export const metadata: Metadata = { title: 'Institutions' };

export default function Page() {
  return (
    <Suspense>
      <AdminInstitutions />
    </Suspense>
  );
}

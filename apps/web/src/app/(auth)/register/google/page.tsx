import type { Metadata } from 'next';
import { Suspense } from 'react';
import { GoogleFinishForm } from './google-finish-form';

export const metadata: Metadata = { title: 'Finish signing up', robots: { index: false } };

export default function GoogleFinishPage() {
  return (
    <Suspense>
      <GoogleFinishForm />
    </Suspense>
  );
}

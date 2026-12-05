import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PaymentReturn } from '@/components/payments/payment-pages';

export const metadata: Metadata = { title: 'Payment', robots: { index: false } };

export default function PaymentReturnPage() {
  return (
    <div className="container-page py-10">
      <Suspense>
        <PaymentReturn />
      </Suspense>
    </div>
  );
}

import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MockCheckout } from '@/components/payments/payment-pages';

export const metadata: Metadata = { title: 'Test checkout', robots: { index: false } };

export default function MockCheckoutPage() {
  return (
    <div className="container-page py-10">
      <Suspense>
        <MockCheckout />
      </Suspense>
    </div>
  );
}

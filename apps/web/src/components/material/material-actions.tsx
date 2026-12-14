'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { BookOpen, Download, ShoppingCart } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { FormAlert } from '@/components/forms';
import { Button, buttonVariants } from '@/components/ui/button';
import { ApiError, api } from '@/lib/api';
import { ugx } from '@/lib/format';
import { PaymentModal, type Checkout } from '@/components/payments/payment-modal';

/** Buy / get-free / open buttons for a material. Payment happens on Pesapal inside a pop-up. */
export function MaterialActions({
  id,
  priceUGX,
  inLibrary,
}: {
  id: string;
  priceUGX: number;
  inLibrary: boolean;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [owned, setOwned] = useState(inLibrary);
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [paid, setPaid] = useState(false);

  if (owned) {
    return (
      <Link href="/dashboard/library" className={buttonVariants({ variant: 'navy', className: 'w-full' })}>
        <BookOpen className="size-4" aria-hidden /> Open in My Library
      </Link>
    );
  }

  async function go() {
    if (!user) return router.push(`/login?next=${encodeURIComponent(path)}`);
    setPending(true);
    setError(null);
    try {
      if (priceUGX === 0) {
        await api('/library/claim', { method: 'POST', json: { materialId: id } });
        setOwned(true);
      } else {
        const r = await api<Checkout>('/orders', {
          method: 'POST',
          json: { materialIds: [id] },
        });
        setCheckout(r); // pay in a pop-up (owner, 2026-12-14)
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <FormAlert>{error}</FormAlert>
      <Button className="w-full" onClick={go} disabled={pending || loading} data-testid="material-buy">
        {priceUGX === 0 ? (
          <Download className="size-4" aria-hidden />
        ) : (
          <ShoppingCart className="size-4" aria-hidden />
        )}
        {pending ? 'Please wait…' : priceUGX === 0 ? 'Get it free' : `Buy for ${ugx(priceUGX)}`}
      </Button>
      {priceUGX > 0 && (
        <p className="text-center text-xs text-muted">Pay with MTN MoMo, Airtel Money or card via Pesapal.</p>
      )}
      <PaymentModal
        checkout={checkout}
        title="Buy this material"
        doneText="Paid. The material is in your library now."
        onClose={() => {
          setCheckout(null);
          if (paid) setOwned(true);
        }}
        onPaid={() => setPaid(true)}
      />
    </div>
  );
}

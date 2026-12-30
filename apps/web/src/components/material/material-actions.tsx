'use client';

import Link from 'next/link';
import { useState } from 'react';
import { BookOpen, Download, ShieldCheck, ShoppingCart } from 'lucide-react';
import { PhoneDialog } from '@/components/access/phone-dialog';
import { useAuth } from '@/components/auth-provider';
import { FormAlert } from '@/components/forms';
import { Button, buttonVariants } from '@/components/ui/button';
import { ApiError, api } from '@/lib/api';
import { ugx } from '@/lib/format';
import type { Checkout } from '@/components/payments/pay-parts';
import { PaymentModal } from '@/components/payments/payment-modal';

/** Buy / get-free / open buttons for a material. Payment happens in a pop-up. */
export function MaterialActions({
  id,
  title,
  note,
  priceUGX,
  inLibrary,
  hasFile,
}: {
  id: string;
  title: string;
  /** What it is, in the payment pop-up: "Past paper · by Teacher Name". */
  note: string;
  priceUGX: number;
  inLibrary: boolean;
  /** Nothing is sold or given before its file is here. */
  hasFile: boolean;
}) {
  const { user, loading } = useAuth();
  /** No account yet: phone and SMS code in a pop-up, then straight on to paying (owner, 2026-12-30). */
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [owned, setOwned] = useState(inLibrary);
  const [buying, setBuying] = useState(false);
  const [paid, setPaid] = useState(false);

  if (owned) {
    return (
      <Link href="/dashboard/library" className={buttonVariants({ variant: 'navy', className: 'w-full' })}>
        <BookOpen className="size-4" aria-hidden /> Open in My Library
      </Link>
    );
  }

  if (!hasFile)
    return (
      <p className="rounded-[12px] bg-page p-3 text-[15px] font-semibold text-ink" role="status">
        Coming soon. The file is not here yet.
      </p>
    );

  async function go() {
    if (!user) return setAsking(true);
    await get();
  }

  async function get() {
    if (priceUGX > 0) return setBuying(true); // pay in a pop-up (owner, 2026-12-14)
    setPending(true);
    setError(null);
    try {
      await api('/library/claim', { method: 'POST', json: { materialId: id } });
      setOwned(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
    } finally {
      setPending(false);
    }
  }

  const Icon = priceUGX === 0 ? Download : ShoppingCart;
  const text = pending ? 'Please wait…' : priceUGX === 0 ? 'Get it free' : `Buy for ${ugx(priceUGX)}`;

  return (
    <div className="space-y-2">
      {/* Phones: the button stays at the bottom of the screen; the card with the price is far down the page. */}
      <div
        role="region"
        aria-label={priceUGX === 0 ? 'Get this material' : 'Buy this material'}
        className="contact-bar fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white px-3 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden"
      >
        <Button className="mx-auto flex min-h-12 w-full max-w-xl" onClick={go} disabled={pending || loading}>
          <Icon className="size-4" aria-hidden /> {text}
        </Button>
      </div>
      <FormAlert>{error}</FormAlert>
      <Button className="w-full" onClick={go} disabled={pending || loading} data-testid="material-buy">
        <Icon className="size-4" aria-hidden /> {text}
      </Button>
      {priceUGX > 0 && (
        <p className="text-center text-xs text-muted">Pay with MTN MoMo, Airtel Money or card via Pesapal.</p>
      )}
      <PhoneDialog
        open={asking}
        why={`We text you a code. Then you ${priceUGX > 0 ? 'pay and open' : 'open'} “${title}”.`}
        onClose={() => setAsking(false)}
        onDone={() => {
          setAsking(false);
          void get();
        }}
      />
      <PaymentModal
        open={buying}
        pill="Learning materials"
        title="Buy this material"
        stepName="Your order"
        options={[
          {
            code: id,
            name: title,
            note,
            priceUGX,
            under: 'one time',
            side: {
              title: 'Pay once, keep it in your library',
              line: 'Check your order, then pay with MoMo, Airtel Money or card.',
              items: [
                {
                  icon: BookOpen,
                  title: 'In My Library',
                  text: 'It is there as soon as your payment is confirmed.',
                },
                {
                  icon: Download,
                  title: 'Open it or download it',
                  text: 'Log in with your number to find it again.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Checked by our team',
                  text: 'We check every material before it goes live.',
                },
              ],
            },
          },
        ]}
        promise="You pay one time"
        doneText="The material is in your library now."
        order={() => api<Checkout>('/orders', { method: 'POST', json: { materialIds: [id] } })}
        onClose={() => {
          setBuying(false);
          if (paid) setOwned(true);
        }}
        onPaid={() => setPaid(true)}
      />
    </div>
  );
}

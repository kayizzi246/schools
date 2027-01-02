'use client';

import { track } from '@/lib/analytics';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Smartphone, XCircle } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { FormAlert } from '@/components/forms';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ApiError, api } from '@/lib/api';
import { ugx } from '@/lib/format';
import { PayHelp } from './pay-help';

interface PaymentStatus {
  merchantRef: string;
  type: 'MATERIALS' | 'SUBSCRIPTION' | 'ACCESS_PASS';
  totalUGX: number;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'INVALID' | 'REVERSED';
  method: string | null;
  items: { id: string; title: string; slug: string; priceUGX: number }[];
  plan: string | null;
  kind: 'school' | 'institution' | null;
  retryUrl: string | null;
}

/**
 * Pesapal sends the buyer back here (?OrderTrackingId=…&OrderMerchantReference=…). The IPN may arrive a little
 * later, so we ask the API (which asks Pesapal) every few seconds for up to 2 minutes.
 */
export function PaymentReturn() {
  const sp = useSearchParams();
  const { user } = useAuth();
  const tracking = sp.get('OrderTrackingId');
  const ref = sp.get('OrderMerchantReference');
  const [data, setData] = useState<PaymentStatus | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const tries = useRef(0);
  const reported = useRef(false);

  useEffect(() => {
    if (!tracking && !ref) return;
    let timer: ReturnType<typeof setTimeout>;
    const q = new URLSearchParams({
      ...(tracking && { OrderTrackingId: tracking }),
      ...(ref && { OrderMerchantReference: ref }),
    });
    const check = async () => {
      try {
        const r = await api<PaymentStatus>(`/payments/status?${q}`);
        setData(r);
        setError(null);
        // Inside the pass pop-up's frame: tell the pop-up, which then checks the payment itself.
        if (window.parent !== window)
          window.parent.postMessage({ type: 'edu-payment', status: r.status }, window.location.origin);
        if (r.status === 'PENDING' && ++tries.current < 80)
          timer = setTimeout(check, tries.current < 40 ? 1500 : 3000);
        if (r.status === 'COMPLETED' && !reported.current) {
          reported.current = true;
          track('purchase', {
            transaction_id: r.merchantRef,
            value: r.totalUGX,
            currency: 'UGX',
            items:
              r.type === 'MATERIALS'
                ? r.items.map((i) => ({ item_id: i.id, item_name: i.title, price: i.priceUGX }))
                : [{ item_id: `plan-${r.plan}`, item_name: `${r.plan} plan`, price: r.totalUGX }],
          });
        }
      } catch (e) {
        setError(e instanceof ApiError ? e : new ApiError(0, 'Could not check the payment'));
      }
    };
    void check();
    return () => clearTimeout(timer);
  }, [tracking, ref]);

  if (!tracking && !ref) return <Box tone="bad" title="Missing payment reference" />;
  if (error?.status === 401)
    return (
      <Box tone="bad" title="Please log in to see this payment">
        <Link
          href={`/login?next=${encodeURIComponent(`/payments/return?${sp.toString()}`)}`}
          className={buttonVariants()}
        >
          Log in
        </Link>
      </Box>
    );
  if (error) return <Box tone="bad" title={error.message} />;
  if (!data) return <Box tone="wait" title="Checking your payment…" />;

  const what =
    data.type === 'MATERIALS'
      ? data.items.length === 1
        ? data.items[0]!.title
        : `${data.items.length} materials`
      : data.type === 'ACCESS_PASS'
        ? (data.plan ?? 'Pass')
        : `${data.plan} plan`;
  if (data.status === 'COMPLETED')
    return (
      <Box tone="ok" title="Payment received. Thank you!">
        <p>
          {what} · <strong>{ugx(data.totalUGX)}</strong>
          {data.method ? ` · ${data.method}` : ''}
        </p>
        <p className="text-sm text-muted">
          Reference {data.merchantRef}. {user?.email ? 'A receipt was sent to your email.' : 'Keep it.'}
        </p>
        <div className="flex flex-wrap gap-2 pt-2">
          {data.type === 'MATERIALS' ? (
            <>
              {data.items.length === 1 && (
                <Link href={`/dashboard/library/${data.items[0]!.id}`} className={buttonVariants()}>
                  Open now
                </Link>
              )}
              <Link
                href="/dashboard/library"
                className={buttonVariants({ variant: data.items.length === 1 ? 'outline' : 'primary' })}
              >
                My Library
              </Link>
            </>
          ) : data.type === 'ACCESS_PASS' ? (
            <Link href="/search" className={buttonVariants()}>
              Find schools
            </Link>
          ) : (
            <Link
              href={data.kind ? `/dashboard/${data.kind}/plans` : '/dashboard'}
              className={buttonVariants()}
            >
              View your plan
            </Link>
          )}
        </div>
      </Box>
    );
  if (data.status === 'PENDING')
    return (
      <Box tone="wait" title="Waiting for your payment…">
        <p>
          {what} · <strong>{ugx(data.totalUGX)}</strong>
        </p>
        <p className="text-sm text-muted">
          If you paid with Mobile Money, approve the prompt on your phone (enter your PIN). This page updates
          by itself.
          {tries.current >= 80 && ' Still nothing? It can take a few minutes, so check again later.'} Do not
          pay twice.
        </p>
        <div className="flex flex-wrap gap-2 pt-2">
          {data.retryUrl && (
            <a href={data.retryUrl} className={buttonVariants({ variant: 'outline' })}>
              Open the payment page again
            </a>
          )}
          {data.type !== 'ACCESS_PASS' && (
            <Link
              href={
                data.type === 'MATERIALS'
                  ? '/dashboard/orders'
                  : data.kind
                    ? `/dashboard/${data.kind}/plans`
                    : '/dashboard'
              }
              className={buttonVariants({ variant: 'ghost' })}
            >
              {data.type === 'MATERIALS' ? 'Purchases' : 'My plan'}
            </Link>
          )}
        </div>
        <PayHelp reference={data.merchantRef} />
      </Box>
    );
  return (
    <Box
      tone="bad"
      title={
        data.status === 'INVALID' ? 'We could not confirm this payment' : 'The payment did not go through'
      }
    >
      <p>
        {what} · {ugx(data.totalUGX)} · reference {data.merchantRef}
      </p>
      <p className="text-sm text-muted">
        Did money leave your phone? Do not pay twice. Tell us the reference above.
      </p>
      <PayHelp reference={data.merchantRef} />
      <div className="pt-2">
        <Link
          href={
            data.type === 'MATERIALS' && data.items[0]
              ? `/materials/${data.items[0].slug}`
              : data.type === 'ACCESS_PASS'
                ? '/search'
                : data.kind
                  ? `/dashboard/${data.kind}/plans`
                  : '/dashboard'
          }
          className={buttonVariants()}
        >
          Try again
        </Link>
      </div>
    </Box>
  );
}

function Box({
  tone,
  title,
  children,
}: {
  tone: 'ok' | 'bad' | 'wait';
  title: string;
  children?: React.ReactNode;
}) {
  const Icon = tone === 'ok' ? CheckCircle2 : tone === 'bad' ? XCircle : Clock;
  const color = tone === 'ok' ? 'text-ok' : tone === 'bad' ? 'text-bad' : 'text-orange-text';
  return (
    <Card
      className="mx-auto max-w-lg space-y-3 p-5 text-center md:p-6"
      role={tone === 'wait' ? 'status' : undefined}
      aria-live="polite"
    >
      <Icon className={`mx-auto size-12 ${color} ${tone === 'wait' ? 'animate-pulse' : ''}`} aria-hidden />
      <h1 className="text-3xl font-bold">{title}</h1>
      {children && <div className="space-y-2">{children}</div>}
    </Card>
  );
}

/** Development only (PESAPAL_ENV=mock): stands in for Pesapal's hosted checkout. */
export function MockCheckout() {
  const sp = useSearchParams();
  const tracking = sp.get('tracking') ?? '';
  const ref = sp.get('ref') ?? '';
  const amount = Number(sp.get('amount') ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const settle = async (result: 'COMPLETED' | 'FAILED') => {
    setBusy(true);
    setError(null);
    try {
      await api(`/payments/mock/${encodeURIComponent(tracking)}`, { method: 'POST', json: { result } });
      window.location.href = `/payments/return?${new URLSearchParams({ OrderTrackingId: tracking, OrderMerchantReference: ref })}`;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Mock payment failed');
      setBusy(false);
    }
  };

  return (
    <Card className="mx-auto max-w-md space-y-3 p-5">
      <p className="rounded-[9px] bg-warn-bg px-3 py-2 text-sm font-semibold text-warn">
        Test checkout: no real money. Shown only while PESAPAL_ENV=mock.
      </p>
      <h1 className="text-3xl font-bold">Pay {ugx(amount)}</h1>
      <p className="text-sm text-muted">Reference {ref}</p>
      <FormAlert>{error}</FormAlert>
      <Button className="w-full" disabled={busy || !tracking} onClick={() => void settle('COMPLETED')}>
        <Smartphone className="size-4" aria-hidden /> Pay with Mobile Money (test)
      </Button>
      <Button
        className="w-full"
        variant="outline"
        disabled={busy || !tracking}
        onClick={() => void settle('FAILED')}
      >
        Simulate a failed payment
      </Button>
    </Card>
  );
}

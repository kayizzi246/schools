'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { PLAN_NAMES, SCHOOL_PLAN_FEATURES, SCHOOL_PLAN_ROWS, type ListingPlanCode } from '@edu/shared';
import { Loading, LoadError, PageHeader, Panel, TableBox, Td, Th } from '@/components/dashboard/ui';
import { FormAlert } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ApiError, api } from '@/lib/api';
import { EMPTY, date, label, ugx } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { PaymentModal, type Checkout } from '@/components/payments/payment-modal';
import type { Kind, Overview } from './types';

interface Plan {
  code: 'FREE' | 'STANDARD' | 'FEATURED';
  name: string;
  priceUGX: number;
  periodDays: number;
  features: string[];
}
interface Payments {
  items: {
    id: string;
    merchantRef: string;
    totalUGX: number;
    status: string;
    createdAt: string;
    paidAt: string | null;
    plan: string | null;
  }[];
}

/** Plans & payments. Paying opens Pesapal (Mobile Money or card); the plan starts when the payment is confirmed. */
export function PlansPage({ kind }: { kind: Kind }) {
  const plans = useApi<Plan[]>('/plans');
  const overview = useApi<Overview>(`/manage/${kind}/overview`);
  const history = useApi<Payments>(`/subscriptions/mine?kind=${kind}`);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<(Checkout & { plan: string }) | null>(null);
  const buyRef = useRef<(code: string) => Promise<void>>(async () => undefined);

  // Coming from an "Upgrade" / "Renew" / "Finish payment" button (?buy=CODE): open the payment straight away.
  const ready = Boolean(plans.data && overview.data);
  useEffect(() => {
    if (!ready) return;
    const code = new URLSearchParams(window.location.search).get('buy');
    if (!code) return;
    window.history.replaceState(null, '', window.location.pathname);
    const plan = plans.data?.find((p) => p.code === code && p.priceUGX > 0);
    if (plan && overview.data?.listing.status === 'VERIFIED') void buyRef.current(code);
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps -- run once when the data is in

  if ((plans.loading && !plans.data) || (overview.loading && !overview.data)) return <Loading />;
  if (plans.error || overview.error || !plans.data || !overview.data)
    return <LoadError error={plans.error ?? overview.error} retry={() => void overview.reload()} />;
  const current = overview.data.listing.planCode;
  const verified = overview.data.listing.status === 'VERIFIED';

  const buy = (buyRef.current = async (code: string) => {
    setError(null);
    setBusy(code);
    try {
      const r = await api<Checkout>('/subscriptions', {
        method: 'POST',
        json: { kind, planCode: code },
      });
      // Pay in a pop-up, not on a new page (owner, 2026-12-14).
      setCheckout({ ...r, plan: plans.data?.find((p) => p.code === code)?.name ?? code });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not start the payment');
    } finally {
      setBusy(null);
    }
  });

  return (
    <>
      <PageHeader
        title="Plans & payments"
        intro={
          <>
            You are on the{' '}
            <strong>
              {kind === 'school' ? (PLAN_NAMES[current as ListingPlanCode] ?? current) : label(current)}
            </strong>{' '}
            plan
            {overview.data.subscription ? ` until ${date(overview.data.subscription.endsAt)}` : ''}. Prices
            are per term (about 4 months). Pay with MTN MoMo, Airtel Money or card.
          </>
        }
      />
      <FormAlert>{error}</FormAlert>
      {!verified && (
        <p className="mb-4 rounded-[9px] bg-info-bg p-3 text-sm text-info">
          You can upgrade once your listing is verified.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        {plans.data.map((p) => {
          const isCurrent = p.code === current;
          return (
            <Card
              key={p.code}
              className={
                isCurrent
                  ? 'border-2 border-navy p-5'
                  : p.code === 'FEATURED'
                    ? 'border-2 border-orange p-5'
                    : 'p-5'
              }
            >
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">{p.name}</h2>
                {isCurrent && <Badge tone="blue">Current</Badge>}
              </div>
              <p className="mt-2 text-3xl font-bold">
                {p.priceUGX ? ugx(p.priceUGX) : 'Free'}
                {p.priceUGX > 0 && <span className="text-base font-normal text-muted"> / term</span>}
              </p>
              {kind === 'school' ? (
                <ul className="mt-4 space-y-2">
                  {SCHOOL_PLAN_ROWS.map((r) => {
                    const v = SCHOOL_PLAN_FEATURES[p.code][r.key];
                    const has = typeof v === 'number' ? v > 0 : v;
                    return (
                      <li
                        key={r.key}
                        className={has ? 'flex gap-2 text-sm' : 'flex gap-2 text-sm text-muted'}
                      >
                        {has ? (
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />
                        ) : (
                          <XCircle className="mt-0.5 size-4 shrink-0 text-[#a3a9b0]" aria-hidden />
                        )}
                        <span>
                          {typeof v === 'number' ? `${v} photos` : r.label}
                          {!has && <span className="sr-only"> (not included)</span>}
                        </span>
                      </li>
                    );
                  })}
                  {p.code === 'FEATURED' && (
                    <li className="flex gap-2 text-sm font-semibold">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />
                      Featured placement in matching searches
                    </li>
                  )}
                </ul>
              ) : (
                <ul className="mt-4 space-y-2">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2 text-sm">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />
                      {f}
                    </li>
                  ))}
                </ul>
              )}
              {p.priceUGX > 0 && (
                <Button
                  className="mt-5 w-full"
                  variant={p.code === 'FEATURED' ? 'primary' : 'navy'}
                  disabled={!verified || Boolean(busy)}
                  onClick={() => void buy(p.code)}
                >
                  {busy === p.code
                    ? 'Opening payment…'
                    : isCurrent
                      ? 'Renew for another term'
                      : `Choose ${p.name}`}
                </Button>
              )}
            </Card>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted">
        {kind === 'school' ? 'Premium includes “Featured”: it ' : '“Featured” '}places you at the top of
        matching searches (max 3 per page, always labelled “Featured”). It never shows you for searches you
        don’t match.
      </p>
      <PaymentModal
        checkout={checkout}
        title={checkout ? `Pay for ${checkout.plan}` : 'Payment'}
        doneText="Your plan is active now (or starts when your current term ends). Your school page shows the new features."
        onClose={() => setCheckout(null)}
        onPaid={() => {
          void overview.reload();
          void history.reload();
        }}
      />
      <Panel title="Payment history" className="mt-5">
        {!history.data || history.data.items.length === 0 ? (
          <p className="text-sm text-muted">No payments yet.</p>
        ) : (
          <TableBox minWidth={520}>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Reference</Th>
                <Th>Plan</Th>
                <Th>Amount</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {history.data.items.map((o) => (
                <tr key={o.id}>
                  <Td>{date(o.paidAt ?? o.createdAt)}</Td>
                  <Td className="text-xs tabular-nums">{o.merchantRef}</Td>
                  <Td>{o.plan ?? EMPTY}</Td>
                  <Td>{ugx(o.totalUGX)}</Td>
                  <Td>
                    <Badge status={o.status}>{label(o.status)}</Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableBox>
        )}
      </Panel>
    </>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { PLAN_NAMES, type ListingPlanCode } from '@edu/shared';
import { Loading, LoadError, PageHeader, Panel, TableBox, Td, Th } from '@/components/dashboard/ui';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { actingId } from '@/lib/acting';
import { api } from '@/lib/api';
import { EMPTY, date, label, ugx } from '@/lib/format';
import { plansSeen } from '@/lib/plans-first';
import { useApi } from '@/lib/use-api';
import type { Checkout } from '@/components/payments/pay-parts';
import { PaymentModal } from '@/components/payments/payment-modal';
import { PlanCards, PlanTable, TermCard, planSide, type Plan } from './plan-cards';
import { base, type Kind, type Overview } from './types';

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
  /** The plan that is ticked in the payment pop-up; null = closed. */
  const [buying, setBuying] = useState<string | null>(null);
  /** The first page after a login: choose a plan, or go on without. */
  const first = useSearchParams().has('first') && !actingId();
  const listingId = overview.data?.listing.id;
  useEffect(() => {
    if (listingId && !actingId()) plansSeen(listingId);
  }, [listingId]);

  // Coming from an "Upgrade" / "Renew" / "Finish payment" button (?buy=CODE): open the payment straight away.
  const ready = Boolean(plans.data && overview.data);
  useEffect(() => {
    if (!ready) return;
    const code = new URLSearchParams(window.location.search).get('buy');
    if (!code) return;
    window.history.replaceState(null, '', window.location.pathname);
    const plan = plans.data?.find((p) => p.code === code && p.priceUGX > 0);
    if (plan && overview.data?.listing.status !== 'SUSPENDED' && !overview.data?.waitingPlan) setBuying(code);
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps -- run once when the data is in

  if ((plans.loading && !plans.data) || (overview.loading && !overview.data)) return <Loading />;
  if (plans.error || overview.error || !plans.data || !overview.data)
    return <LoadError error={plans.error ?? overview.error} retry={() => void overview.reload()} />;
  const current = overview.data.listing.planCode;
  const verified = overview.data.listing.status === 'VERIFIED';
  /** Paid before we verified them; the term starts the day we do. */
  const { waitingPlan } = overview.data;
  const blocked = overview.data.listing.status === 'SUSPENDED' || Boolean(waitingPlan);

  const sub = overview.data.subscription;
  const subPlan = plans.data.find((p) => p.code === sub?.code);

  const paid = current !== 'FREE' || Boolean(waitingPlan);
  return (
    <>
      <PageHeader
        title={first ? 'Choose your plan' : 'Plans & payments'}
        actions={
          first && (
            <Link href={base(kind)} className={buttonVariants({ variant: paid ? 'primary' : 'outline' })}>
              {paid ? 'Go to my dashboard' : 'Continue without a plan'}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          )
        }
        intro={
          first && !paid ? (
            'More parents find you and reach you. You can also start free and choose later.'
          ) : (
            <>
              You are on <strong>{PLAN_NAMES[current as ListingPlanCode] ?? current}</strong>. Prices are per
              term.
            </>
          )
        }
      />
      {actingId() && (
        <p className="mb-3 rounded-[9px] bg-ok-bg p-3 text-sm font-semibold text-ok">
          You do not need a plan. What you add here is free and shows to parents.
        </p>
      )}
      {!verified && (
        <p className="mb-3 rounded-[9px] bg-info-bg p-3 text-sm text-info">
          {waitingPlan
            ? `${waitingPlan} is paid. It starts the day we verify you.`
            : blocked
              ? 'Your page is paused. Please contact us.'
              : 'Pay now. Your term starts the day we verify you, so you lose no days.'}
        </p>
      )}
      {sub && subPlan && (
        <TermCard
          name={subPlan.name}
          endsAt={sub.endsAt}
          periodDays={subPlan.periodDays}
          disabled={blocked}
          onRenew={() => setBuying(subPlan.code)}
        />
      )}
      <PlanCards
        kind={kind}
        plans={plans.data}
        current={current}
        disabled={blocked}
        onBuy={setBuying}
        freeHref={first ? base(kind) : undefined}
      />
      <p className="mt-3 text-sm text-muted">
        Featured: top of matching searches, max 3 per page, always labelled.
      </p>
      <PaymentModal
        open={Boolean(buying)}
        pill={kind === 'school' ? 'School plans' : 'Institution plans'}
        title="Choose your plan"
        stepName="Your plan"
        options={plans.data
          .filter((p) => p.priceUGX > 0)
          .map((p) => ({
            code: p.code,
            name: p.name,
            badge: p.code === current ? 'Your plan' : undefined,
            note: '1 term (about 4 months)',
            priceUGX: p.priceUGX,
            under: `${ugx(Math.round(p.priceUGX / p.periodDays))} a day`,
            side: planSide(kind, p.code),
          }))}
        initial={buying ?? undefined}
        promise={verified ? 'Never renews by itself' : 'Starts the day we verify you'}
        doneText={
          verified
            ? 'Your plan is active now (or starts when your current term ends).'
            : 'Paid. Your plan starts the day we verify you.'
        }
        order={(planCode) => api<Checkout>('/subscriptions', { method: 'POST', json: { kind, planCode } })}
        onClose={() => setBuying(null)}
        onPaid={() => {
          void overview.reload();
          void history.reload();
        }}
      />
      <div className="mt-5 space-y-4">
        {kind === 'school' && (
          <Panel title="Compare the plans">
            <PlanTable current={current} />
          </Panel>
        )}
        {!first && (
          <Panel title="Payment history">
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
        )}
      </div>
    </>
  );
}

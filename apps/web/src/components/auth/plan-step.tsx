'use client';

import { ArrowLeft, ArrowRight, Check, CheckCircle2, XCircle } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AuthLoading } from '@/components/auth/auth-loading';
import { AuthHeading, authSubmit } from '@/components/auth/auth-ui';
import { Progress } from '@/components/auth/onboarding-parts';
import { useAuth } from '@/components/auth-provider';
import { FormAlert, useSubmit } from '@/components/forms';
import { PayHelp } from '@/components/payments/pay-help';
import {
  ChoiceRow,
  PayButton,
  PesapalFrame,
  usePaymentWatch,
  type Checkout,
} from '@/components/payments/pay-parts';
import { PlanItems, planItems } from '@/components/plans/price-card';
import type { Plan } from '@/components/portal/plan-cards';
import type { Overview } from '@/components/portal/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { api } from '@/lib/api';
import { ugx } from '@/lib/format';
import { barsFor, homeOf, pageSteps, paidPlan, planStep } from '@/lib/onboarding';
import { plansSeen } from '@/lib/plans-first';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';

type Screen = 'choose' | 'pay' | 'done' | 'failed';

/**
 * Right after the SMS code (owner, 2027-01-02): choose a plan and pay on the same page, or start free with one tap.
 * A school that was here already goes on to its dashboard; a new one to the questions about it, and the paid plan waits
 * for it on this person. It has its own address, so a reload or a lost connection comes back here.
 */
export function PlanStep() {
  const router = useRouter();
  const params = useSearchParams();
  const kind = params.get('kind') === 'institution' ? 'institution' : 'school';
  /** Picked on the prices page. */
  const picked = paidPlan(params.get('plan'));
  const { user, loading } = useAuth();
  /** Their number is on a school here, but they add another. */
  const add = params.has('add');
  const role = kind === 'school' ? 'SCHOOL_ADMIN' : 'INSTITUTION_ADMIN';
  const member = Boolean(user?.memberships.length);
  /** No school yet: it comes after this page. A parent's account becomes the school's when they pay or save it. */
  const fresh = !member && (user?.role === role || user?.role === 'LEARNER');
  /** Only the owner can pay; for staff the dashboard opens. */
  const owner = member && user?.role === role;
  const plans = useApi<Plan[]>('/plans');
  const overview = useApi<Overview>(owner ? `/manage/${kind}/overview` : null);
  /** Paid on an earlier visit, and the school is not saved yet. */
  const waiting = useApi<{ plan: string | null }>(fresh ? '/subscriptions/waiting' : null);
  const [choice, setChoice] = useState<string>(picked || 'STANDARD');
  const [screen, setScreen] = useState<Screen>('choose');
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const { pending, error, run } = useSubmit();
  const box = useRef<HTMLDivElement>(null);

  const listing = overview.data?.listing;
  /** Where they go on from here. */
  const home = fresh ? pageSteps(role, add) : homeOf(kind, '');
  /** Nothing to sell here: they have a plan, or the page is paused. */
  const settled =
    listing &&
    (listing.planCode !== 'FREE' ||
      Boolean(overview.data?.subscription || overview.data?.waitingPlan) ||
      listing.status === 'SUSPENDED');
  const away = loading
    ? null
    : !user
      ? `/login?${new URLSearchParams({ next: planStep(kind, picked, add) })}`
      : fresh && user.manage?.length && !add
        ? pageSteps(role) // "Is this yours?" first
        : (!fresh && !owner) || overview.error || waiting.error || plans.error || waiting.data?.plan
          ? home
          : settled
            ? homeOf(kind, picked)
            : null;
  useEffect(() => {
    if (away) router.replace(away);
  }, [away, router]);

  // The dashboard does not show the plans a second time.
  const id = settled ? undefined : listing?.id;
  useEffect(() => {
    if (id) plansSeen(id);
  }, [id]);

  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0 });
    box.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [screen]);
  const show = (s: Screen) => {
    moved.current = true;
    setScreen(s);
  };

  usePaymentWatch(
    screen === 'pay' ? checkout : null,
    () => show('done'),
    () => show('failed'),
  );

  if (away || !(listing || waiting.data) || !plans.data) return <AuthLoading />;
  const paid = plans.data.filter((p) => p.priceUGX > 0);
  const chosen = paid.find((p) => p.code === choice) ?? paid[0];
  if (!chosen) return <AuthLoading />;
  const verified = listing?.status === 'VERIFIED';
  const bars = barsFor(role, add);

  const pay = async () => {
    const c = await run(async () => {
      if (user?.role === 'LEARNER') await api('/me/owner', { method: 'POST', json: { role } });
      return api<Checkout>('/subscriptions', { method: 'POST', json: { kind, planCode: chosen.code } });
    });
    if (!c) return;
    setCheckout(c);
    show('pay');
  };
  const back = () => {
    setCheckout(null);
    show('choose');
  };

  if (screen === 'done')
    return (
      <div ref={box}>
        <CheckCircle2 className="mb-4 size-14 text-ok" aria-hidden />
        <AuthHeading
          title="Payment received"
          text={
            verified
              ? `${chosen.name} is on for ${listing.name}.`
              : listing
                ? `${chosen.name} starts the day we verify ${listing.name}.`
                : `${chosen.name} starts the day we verify your ${kind}. Now add it.`
          }
        />
        {/* A full page load, so every part of the site sees the new plan. */}
        <a href={home} className={cn(buttonVariants({ variant: 'navy' }), authSubmit, 'mt-6')}>
          {listing ? 'Open my dashboard' : `Add my ${kind}`} <ArrowRight className="size-5" aria-hidden />
        </a>
      </div>
    );

  if (screen === 'pay' && checkout)
    return (
      <div ref={box}>
        <BackButton onClick={back} />
        <AuthHeading title={`Pay ${ugx(chosen.priceUGX)}`} text={`${chosen.name} plan, 1 term`} />
        <PesapalFrame url={checkout.redirectUrl} />
        <PayHelp reference={checkout.merchantRef} />
      </div>
    );

  if (screen === 'failed')
    return (
      <div ref={box} className="space-y-4">
        <XCircle className="size-14 text-bad" aria-hidden />
        <AuthHeading title="The payment did not go through" text="Try again, or use another number." />
        {checkout && (
          <p className="text-[15px] text-muted">
            Did money leave your phone? Do not pay twice. Tell us this reference:{' '}
            <b className="text-ink">{checkout.merchantRef}</b>
          </p>
        )}
        <Button variant="navy" className={authSubmit} onClick={back}>
          Try again
        </Button>
        <StartFree href={home} />
        <PayHelp reference={checkout?.merchantRef} />
      </div>
    );

  return (
    <div ref={box}>
      {listing ? (
        <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#dff3e6] px-3.5 py-1.5 text-[15px] font-semibold text-[#1d6b37]">
          <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />
          <span className="min-w-0 break-words">{listing.name} is yours</span>
        </p>
      ) : (
        <div className="mb-6 flex items-center gap-3">
          <Progress at={bars.indexOf('plan') + 1} of={bars.length} />
        </div>
      )}
      <AuthHeading title="Choose your plan" text="Pay now, or start free." />
      <div className="mt-5 space-y-3">
        <FormAlert>{error}</FormAlert>
        <fieldset className="grid gap-2.5">
          <legend className="sr-only">Plan</legend>
          {paid.map((p) => (
            <ChoiceRow
              key={p.code}
              group="plan"
              value={p.code}
              checked={p.code === chosen.code}
              onChoose={() => setChoice(p.code)}
              name={p.name}
              note="1 term (4 months)"
              priceUGX={p.priceUGX}
              under={`${ugx(Math.round(p.priceUGX / p.periodDays))} a day`}
            />
          ))}
        </fieldset>
        <PayButton
          priceUGX={chosen.priceUGX}
          busy={pending}
          onPay={() => void pay()}
          promise={verified ? 'Never renews by itself' : 'Starts the day we verify you'}
        />
        <StartFree href={home} />
        {/* Under the buttons: on a phone "Pay" stays on the first screen. */}
        <div aria-live="polite" className="rounded-[14px] bg-page px-4 py-3.5">
          <p className="text-[15px] font-bold text-ink">What’s included in {chosen.name}</p>
          <PlanItems
            items={planItems(kind, chosen.code)}
            className="mt-1 grid gap-x-4 *:py-1 sm:grid-cols-2"
          />
        </div>
        <PayHelp />
      </div>
    </div>
  );
}

const StartFree = ({ href }: { href: string }) => (
  <a href={href} className={cn(buttonVariants({ variant: 'outline' }), 'min-h-12 w-full')}>
    Start free, choose later
  </a>
);

const BackButton = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="mb-4 -ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[9px] px-2 text-[16px] font-semibold text-ink hover:bg-page"
  >
    <ArrowLeft className="size-[18px]" aria-hidden /> Back
  </button>
);

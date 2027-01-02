'use client';

import { ArrowLeft, ArrowRight, Check, CheckCircle2, XCircle } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AuthLoading } from '@/components/auth/auth-loading';
import { AuthHeading, authSubmit } from '@/components/auth/auth-ui';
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
import { institutionPlanCopy, schoolPlanCopy } from '@/components/plans/price-card';
import type { Plan } from '@/components/portal/plan-cards';
import type { Overview } from '@/components/portal/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { api } from '@/lib/api';
import { ugx } from '@/lib/format';
import { homeOf, paidPlan, planStep } from '@/lib/onboarding';
import { plansSeen } from '@/lib/plans-first';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';

type Screen = 'choose' | 'pay' | 'done' | 'failed';

/**
 * The last step of the sign-up (owner, 2027-01-02): choose a plan and pay on the same page, or start free with one
 * tap. It has its own address, so a reload or a lost connection comes back here.
 */
export function PlanStep() {
  const router = useRouter();
  const params = useSearchParams();
  const kind = params.get('kind') === 'institution' ? 'institution' : 'school';
  /** Picked on the prices page. */
  const picked = paidPlan(params.get('plan'));
  const { user, loading } = useAuth();
  /** Only the owner can pay; for staff the dashboard opens. */
  const owner = user?.role === (kind === 'school' ? 'SCHOOL_ADMIN' : 'INSTITUTION_ADMIN');
  const plans = useApi<Plan[]>('/plans');
  const overview = useApi<Overview>(owner ? `/manage/${kind}/overview` : null);
  const [choice, setChoice] = useState<string>(picked || 'STANDARD');
  const [screen, setScreen] = useState<Screen>('choose');
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const { pending, error, run } = useSubmit();
  const box = useRef<HTMLDivElement>(null);

  const listing = overview.data?.listing;
  const home = homeOf(kind, '');
  /** Nothing to sell here: they have a plan, or the page is paused. */
  const settled =
    listing &&
    (listing.planCode !== 'FREE' ||
      Boolean(overview.data?.subscription || overview.data?.waitingPlan) ||
      listing.status === 'SUSPENDED');
  const away = loading
    ? null
    : !user
      ? `/login?${new URLSearchParams({ next: planStep(kind, picked) })}`
      : !owner || overview.error || plans.error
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

  if (away || !listing || !plans.data) return <AuthLoading />;
  const paid = plans.data.filter((p) => p.priceUGX > 0);
  const chosen = paid.find((p) => p.code === choice) ?? paid[0];
  if (!chosen) return <AuthLoading />;
  const copy = kind === 'school' ? schoolPlanCopy(chosen.code) : institutionPlanCopy(chosen.code);
  const verified = listing.status === 'VERIFIED';

  const pay = async () => {
    const c = await run(() =>
      api<Checkout>('/subscriptions', { method: 'POST', json: { kind, planCode: chosen.code } }),
    );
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
              : `${chosen.name} starts the day we verify ${listing.name}.`
          }
        />
        {/* A full page load, so every part of the site sees the new plan. */}
        <a href={home} className={cn(buttonVariants({ variant: 'navy' }), authSubmit, 'mt-6')}>
          Open my dashboard <ArrowRight className="size-5" aria-hidden />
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
      <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#dff3e6] px-3.5 py-1.5 text-[15px] font-semibold text-[#1d6b37]">
        <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />
        <span className="min-w-0 break-words">{listing.name} is saved</span>
      </p>
      <AuthHeading title="Choose your plan" text="Last step. Pay now, or start free." />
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
        <div aria-live="polite" className="rounded-[14px] bg-page px-4 py-3.5">
          <p className="text-[15px] font-bold text-ink">{copy.title}</p>
          <ul className="mt-2 grid gap-1.5">
            {copy.items.map((t) => (
              <li key={t} className="flex gap-2.5 text-[15.5px] leading-snug text-ink">
                <Check className="mt-0.5 size-4 shrink-0 text-[#15803d]" strokeWidth={3} aria-hidden />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <PayButton
          priceUGX={chosen.priceUGX}
          busy={pending}
          onPay={() => void pay()}
          promise={verified ? 'Never renews by itself' : 'Starts the day we verify you'}
        />
        <StartFree href={home} />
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

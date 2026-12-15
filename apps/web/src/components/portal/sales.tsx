'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Clock, CreditCard, Lock, Rocket, Sparkles, X } from 'lucide-react';
import {
  PLAN_NAMES,
  SCHOOL_PLAN_ROWS,
  schoolPlan,
  type ListingPlanCode,
  type SchoolPlanFeatures,
} from '@edu/shared';
import { ugx } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { base, type Kind, type Overview } from './types';

/**
 * Selling plans from the dashboard (owner, 2026-12-14: "add features that can increase sales, and not lose any
 * sales"). Everything here uses real numbers and the existing checkout:
 * - an upgrade card that shows how many parents saw the page and what they cannot see on the current plan;
 * - reminders on every page: plan ending soon, plan just ended, a payment that was started but not finished;
 * - every button goes to Plans with `?buy=CODE`, which opens the payment pop-up straight away (one tap to pay).
 */

export interface PlanRow {
  code: ListingPlanCode;
  name: string;
  priceUGX: number;
  periodDays: number;
}
interface Payments {
  items: {
    id: string;
    totalUGX: number;
    status: string;
    createdAt: string;
    paidAt: string | null;
    plan: string | null;
    endsAt: string | null;
  }[];
}

const DAY = 86_400_000;
const ORDER: ListingPlanCode[] = ['FREE', 'STANDARD', 'FEATURED'];
const rank = (c: string) => ORDER.indexOf(c as ListingPlanCode);
export const buyHref = (kind: Kind, code: string) => `${base(kind)}/plans?buy=${code}`;

/** What a school on `from` gets by moving to `to` (rows of the plan table), e.g. "Live chat (WhatsApp)". */
function gains(from: ListingPlanCode, to: ListingPlanCode): string[] {
  const a = schoolPlan(from);
  const b = schoolPlan(to);
  return SCHOOL_PLAN_ROWS.filter((r) =>
    r.key === 'photos'
      ? b.photos > a.photos
      : !a[r.key as Exclude<keyof SchoolPlanFeatures, 'photos'>] &&
        b[r.key as Exclude<keyof SchoolPlanFeatures, 'photos'>],
  ).map((r) => (r.key === 'photos' ? `Up to ${b.photos} photos` : r.label));
}

/** The numbers and plan data the sales parts need, fetched once (the dashboard shell keeps it for every page). */
export function useSales(kind: Kind | null) {
  const overview = useApi<Overview>(kind ? `/manage/${kind}/overview` : null);
  const plans = useApi<PlanRow[]>(kind ? '/plans' : null);
  const history = useApi<Payments>(kind ? `/subscriptions/mine?kind=${kind}` : null);
  return {
    kind,
    overview: overview.data,
    plans: plans.data,
    history: history.data,
    /** After a payment or a plan change: fetch the plan and payments again. */
    reload: () => {
      void overview.reload();
      void history.reload();
    },
  };
}
export type Sales = ReturnType<typeof useSales>;

const planName = (kind: Kind, code: string) =>
  kind === 'school' ? (PLAN_NAMES[code as ListingPlanCode] ?? code) : code === 'FEATURED' ? 'Featured' : code;

/** The plan a listing should move to next (Basic → Standard → Premium; institutions go straight to Featured). */
export function nextPlan(kind: Kind, current: string): ListingPlanCode | null {
  if (current === 'FEATURED') return null;
  return kind === 'school' && current === 'FREE' ? 'STANDARD' : 'FEATURED';
}

/** Small "Upgrade" button for the top bar (all dashboard pages), hidden on the top plan. */
export function UpgradeButton({ sales }: { sales: Sales }) {
  const { kind, overview } = sales;
  if (!kind || !overview) return null;
  const to = nextPlan(kind, overview.listing.planCode);
  if (!to) return null;
  return (
    <Link
      href={`${base(kind)}/plans`}
      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-orange px-3.5 text-[13px] font-bold text-on-orange shadow-sm transition-colors hover:bg-orange-hover max-sm:px-3"
    >
      <Rocket className="size-4" aria-hidden />
      <span className="max-sm:hidden">Upgrade</span>
      <span className="sm:hidden">Plans</span>
    </Link>
  );
}

type Alert = {
  id: string;
  tone: 'warn' | 'bad' | 'info';
  icon: typeof Clock;
  title: string;
  text: string;
  cta: string;
  href: string;
};

/** Plan ending soon, plan just ended, unfinished payment: each one a reason a school might stop paying. */
function alertsFor(sales: Sales, now: number): Alert[] {
  const { kind, overview, plans, history } = sales;
  if (!kind || !overview) return [];
  const out: Alert[] = [];
  const codeOf = (name: string | null) => plans?.find((p) => p.name === name)?.code ?? null;
  const sub = overview.subscription;
  const current = overview.listing.planCode;
  const keep =
    kind === 'school' && current !== 'FREE'
      ? gains('FREE', current as ListingPlanCode)
          .slice(0, 3)
          .join(', ')
      : 'your Featured place at the top of searches';

  // 1. Plan ends within 14 days.
  if (sub) {
    const left = Math.ceil((new Date(sub.endsAt).getTime() - now) / DAY);
    if (left > 0 && left <= 14)
      out.push({
        id: `renew-${sub.endsAt}`,
        tone: left <= 3 ? 'bad' : 'warn',
        icon: Clock,
        title: `Your ${sub.plan} plan ends in ${left} ${left === 1 ? 'day' : 'days'}`,
        text: `Renew now so parents keep seeing ${keep}. The new term starts when this one ends, so you lose nothing by paying early.`,
        cta: 'Renew now',
        href: buyHref(kind, sub.code),
      });
  }

  // 2. A paid plan ended in the last 30 days and nothing replaced it.
  if (!sub && current === 'FREE' && history) {
    const last = history.items.find((o) => o.status === 'PAID' && o.endsAt);
    const ended = last?.endsAt ? new Date(last.endsAt).getTime() : 0;
    const code = codeOf(last?.plan ?? null);
    if (last && code && ended < now && now - ended < 30 * DAY)
      out.push({
        id: `ended-${last.id}`,
        tone: 'bad',
        icon: AlertTriangle,
        title: `Your ${last.plan} plan ended on ${new Date(ended).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Kampala' })}`,
        text:
          kind === 'school'
            ? `Parents no longer see ${gains('FREE', code).slice(0, 3).join(', ')} on your page.`
            : 'You are no longer shown at the top of matching searches.',
        cta: `Renew ${last.plan}`,
        href: buyHref(kind, code),
      });
  }

  // 3. The latest payment did not go through (failed, cancelled, or still pending after 20 minutes, within 7 days).
  const latest = history?.items[0];
  if (latest && latest.status !== 'PAID') {
    const age = now - new Date(latest.createdAt).getTime();
    const stuck = latest.status === 'PENDING' ? age > 20 * 60_000 : true;
    const code = codeOf(latest.plan);
    if (stuck && age < 7 * DAY && code && rank(code) >= rank(current))
      out.push({
        id: `pay-${latest.id}`,
        tone: 'info',
        icon: CreditCard,
        title: `Your payment for ${latest.plan} did not finish`,
        text: `${ugx(latest.totalUGX)} was not received. It takes a minute to try again with MTN MoMo, Airtel Money or card.`,
        cta: 'Finish payment',
        href: buyHref(kind, code),
      });
  }
  return out;
}

const TONE = {
  warn: 'bg-warn-bg text-warn',
  bad: 'bg-bad-bg text-bad',
  info: 'bg-info-bg text-info',
} as const;

/** The reminders, at the top of every dashboard page. Each can be hidden for a day. */
export function PlanAlerts({ sales }: { sales: Sales }) {
  const [now, setNow] = useState<number | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => {
    setNow(Date.now());
    try {
      const saved = JSON.parse(localStorage.getItem('plan-alerts-hidden') ?? '{}') as Record<string, number>;
      setHidden(Object.keys(saved).filter((k) => Date.now() - saved[k]! < DAY));
    } catch {
      /* private mode */
    }
  }, []);
  if (now === null) return null;
  const list = alertsFor(sales, now).filter((a) => !hidden.includes(a.id));
  if (!list.length) return null;
  const hide = (id: string) => {
    setHidden((h) => [...h, id]);
    try {
      const saved = JSON.parse(localStorage.getItem('plan-alerts-hidden') ?? '{}') as Record<string, number>;
      localStorage.setItem('plan-alerts-hidden', JSON.stringify({ ...saved, [id]: Date.now() }));
    } catch {
      /* ignore */
    }
  };
  return (
    <div className="mb-5 space-y-2.5" role="region" aria-label="Plan reminders">
      {list.map((a) => (
        <div
          key={a.id}
          className="dash-card flex flex-wrap items-center gap-3 rounded-[16px] bg-card p-3.5 pr-2 md:p-4"
        >
          <span className={cn('grid size-10 shrink-0 place-items-center rounded-[12px]', TONE[a.tone])}>
            <a.icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1 basis-60">
            <p className="text-[14px] font-bold text-ink">{a.title}</p>
            <p className="mt-0.5 text-[12.5px] text-muted">{a.text}</p>
          </div>
          <Link
            href={a.href}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] bg-orange px-4 text-[13.5px] font-bold text-on-orange hover:bg-orange-hover"
          >
            {a.cta} <ArrowRight className="size-4" aria-hidden />
          </Link>
          <button
            type="button"
            onClick={() => hide(a.id)}
            className="grid size-10 place-items-center rounded-full text-muted hover:bg-[#f2f4f7] hover:text-ink"
            aria-label="Hide for today"
            title="Hide for today"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}

/**
 * The upgrade card on the dashboard home: how many parents saw the page in 30 days, what they cannot see on the
 * current plan (or what Featured adds), the price per term and per day, and a button that opens the payment.
 */
export function UpgradeCard({ kind, data, plans }: { kind: Kind; data: Overview; plans?: PlanRow[] }) {
  const current = data.listing.planCode;
  const to = nextPlan(kind, current);
  if (!to) return null;
  const target = plans?.find((p) => p.code === to);
  const premium = kind === 'school' && to === 'STANDARD' ? plans?.find((p) => p.code === 'FEATURED') : null;
  const views = data.series.reduce((a, d) => a + d.views, 0);
  const leads = data.series.reduce((a, d) => a + d.enquiries, 0);
  const missing =
    kind === 'school'
      ? [
          ...gains(current as ListingPlanCode, to),
          ...(to === 'FEATURED' ? ['Featured: top of matching searches'] : []),
        ]
      : ['Featured: top of matching searches', 'Always labelled and only shown when you match'];
  const live = data.listing.status === 'VERIFIED';
  const perDay = target && target.periodDays ? Math.round(target.priceUGX / target.periodDays) : null;

  return (
    <section
      aria-labelledby="up-title"
      className="on-green relative overflow-hidden rounded-[22px] bg-[#0f3f22] bg-[radial-gradient(120%_90%_at_100%_0%,#2a7a4f_0%,transparent_55%)] p-5 text-white md:p-7"
    >
      <Sparkles
        aria-hidden
        className="pointer-events-none absolute -top-4 -right-4 size-32 text-white/[.06]"
      />
      <p className="inline-flex items-center gap-1.5 text-[12px] font-bold tracking-[0.1em] text-orange uppercase">
        <Rocket className="size-3.5" aria-hidden /> Grow your admissions
      </p>
      <h2 id="up-title" className="mt-2 text-[19px] leading-tight font-bold text-white md:text-[23px]">
        {views > 0
          ? `${views.toLocaleString()} parents saw your page this month`
          : 'Get more parents to contact you'}
        {leads > 0 && views > 0 ? `, ${leads} got in touch` : ''}.
      </h2>
      <p className="mt-2 max-w-2xl text-[13.5px] text-white/90">
        {kind === 'school'
          ? `On ${planName(kind, current)} they cannot see everything. Move to ${planName(kind, to)} and they also get:`
          : 'Be the first institution parents and students see when they search for what you offer:'}
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {missing.map((m) => (
          <li
            key={m}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12.5px] font-semibold text-white ring-1 ring-white/15"
          >
            <Lock className="size-3.5 text-orange" aria-hidden /> {m}
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {live ? (
          <Link
            href={buyHref(kind, to)}
            className="inline-flex min-h-12 items-center gap-2 rounded-[12px] bg-orange px-5 text-[14px] font-bold text-on-orange shadow-lg shadow-black/20 hover:bg-orange-hover"
          >
            <span>
              Upgrade to {planName(kind, to)}
              {target && <span className="whitespace-nowrap"> · {ugx(target.priceUGX)}</span>}
            </span>
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <p className="rounded-[12px] bg-white/10 px-4 py-3 text-[13px] text-white">
            You can upgrade as soon as your listing is verified.
          </p>
        )}
        {premium && live && (
          <Link
            href={buyHref(kind, 'FEATURED')}
            className="inline-flex min-h-12 items-center rounded-[12px] px-4 text-[14px] font-bold text-white ring-1 ring-white/40 hover:bg-white/10"
          >
            Go Premium · {ugx(premium.priceUGX)}
          </Link>
        )}
        <Link
          href={`${base(kind)}/plans`}
          className="inline-flex min-h-12 items-center px-2 text-[13.5px] font-semibold text-white underline underline-offset-4 hover:no-underline"
        >
          Compare plans
        </Link>
      </div>
      {perDay !== null && (
        <p className="mt-3 text-[12.5px] text-white/85">
          Per term (about 4 months): that is about {ugx(perDay)} a day. Pay with MTN MoMo, Airtel Money or
          card.
        </p>
      )}
    </section>
  );
}

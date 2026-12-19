'use client';

import Link from 'next/link';
import { createContext, useContext, useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Clock, CreditCard, Rocket, X } from 'lucide-react';
import {
  PLAN_NAMES,
  SCHOOL_PLAN_ROWS,
  schoolPlan,
  INSTITUTION_PLAN_ADDS,
  type ListingPlanCode,
  type SchoolPlanFeatures,
} from '@edu/shared';
import { ugx } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { base, people, type Kind, type Overview } from './types';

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
/** The shell's copy, for the home page: its reminders sit under the welcome band instead of at the very top. */
export const SalesContext = createContext<Sales | null>(null);
export function HomeAlerts() {
  const sales = useContext(SalesContext);
  return sales ? <PlanAlerts sales={sales} /> : null;
}

const planName = (code: string) => PLAN_NAMES[code as ListingPlanCode] ?? code;

/** The plan a listing should move to next (Basic → Standard → Premium). */
export function nextPlan(kind: Kind, current: string): ListingPlanCode | null {
  if (current === 'FEATURED') return null;
  return current === 'FREE' ? 'STANDARD' : 'FEATURED';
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
      className="dash-tint inline-flex h-10 items-center gap-2 rounded-[8px] px-4 text-[15.5px] font-medium whitespace-nowrap transition-colors max-md:hidden"
    >
      <Rocket className="size-[18px]" strokeWidth={1.75} aria-hidden />
      Upgrade
    </Link>
  );
}

/** What moving up adds, as a short list for a sentence. */
const adds = (kind: Kind, from: string, to: ListingPlanCode) =>
  kind === 'school'
    ? [
        ...gains(from as ListingPlanCode, to),
        ...(to === 'FEATURED' ? ['a Featured place in matching searches'] : []),
      ]
    : INSTITUTION_PLAN_ADDS[to];

const PROMO = 'dash-promo-hidden';

/** Card at the bottom of the sidebar: the next plan. Can be closed; it comes back after 7 days. */
export function SidebarPromo({ sales, onNavigate }: { sales: Sales; onNavigate?: () => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      setShow(Date.now() - Number(localStorage.getItem(PROMO) ?? 0) > 7 * DAY);
    } catch {
      setShow(true);
    }
  }, []);
  const { kind, overview, plans } = sales;
  if (!show || !kind || !overview) return null;
  const to = nextPlan(kind, overview.listing.planCode);
  if (!to) return null;
  const price = plans?.find((p) => p.code === to)?.priceUGX;
  const hide = () => {
    setShow(false);
    try {
      localStorage.setItem(PROMO, String(Date.now()));
    } catch {
      /* private mode */
    }
  };
  return (
    <section aria-label={`${planName(to)} plan`} className="dash-promo relative rounded-[10px] p-3">
      <button
        type="button"
        onClick={hide}
        className="dash-raise absolute top-1 right-1 grid size-9 cursor-pointer place-items-center rounded-[8px]"
        aria-label="Hide for a week"
        title="Hide for a week"
      >
        <X className="size-4" aria-hidden />
      </button>
      <p className="pr-9 text-[15.5px] leading-snug font-medium text-ink">
        Show {people(kind).many} more with {planName(to)}
      </p>
      <p className="mt-2 text-[14.5px] leading-relaxed text-ink">
        {adds(kind, overview.listing.planCode, to).slice(0, 3).join(', ')}
        {price ? `. ${ugx(price)} a term.` : '.'}
      </p>
      <Link
        href={`${base(kind)}/plans`}
        onClick={onNavigate}
        className="dash-raise mt-3 flex min-h-10 items-center justify-center rounded-[8px] text-[15.5px] font-medium"
      >
        See plans
      </Link>
    </section>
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
      : current === 'STANDARD'
        ? 'all your photos'
        : 'you at the top of searches';

  // 1. Plan ends within 14 days.
  if (sub) {
    const left = Math.ceil((new Date(sub.endsAt).getTime() - now) / DAY);
    if (left > 0 && left <= 14)
      out.push({
        id: `renew-${sub.endsAt}`,
        tone: left <= 3 ? 'bad' : 'warn',
        icon: Clock,
        title: `Your ${sub.plan} plan ends in ${left} ${left === 1 ? 'day' : 'days'}`,
        text: `Renew now so ${people(kind).many} keep seeing ${keep}. The new term starts when this one ends, so you lose nothing by paying early.`,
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
            : code === 'FEATURED'
              ? 'You are no longer shown at the top of matching searches.'
              : 'Your page shows fewer photos, and the day-by-day numbers are hidden.',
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
    <div className="plan-alerts mb-4 space-y-2.5" role="region" aria-label="Plan reminders">
      {list.map((a) => (
        <div key={a.id} className="dash-card flex flex-wrap items-center gap-3 p-3.5 pr-2 md:p-3">
          <span className={cn('grid size-10 shrink-0 place-items-center rounded-[12px]', TONE[a.tone])}>
            <a.icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1 basis-60">
            <p className="text-[15px] font-bold text-ink">{a.title}</p>
            <p className="mt-0.5 text-[13.5px] text-muted">{a.text}</p>
          </div>
          <Link
            href={a.href}
            className="inline-flex min-h-11 items-center gap-1.5 dash-cta rounded-[8px] px-4 text-[15px] font-medium"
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
 * The upgrade strip on the dashboard home: how many people saw the page in 30 days, what the next plan adds, the
 * price per term and per day, a button that opens the payment, and one to compare all plans.
 */
export function UpgradeCard({ kind, data, plans }: { kind: Kind; data: Overview; plans?: PlanRow[] }) {
  const current = data.listing.planCode;
  const to = nextPlan(kind, current);
  if (!to) return null;
  const target = plans?.find((p) => p.code === to);
  const views = data.series.reduce((a, d) => a + d.views, 0);
  const live = data.listing.status === 'VERIFIED';
  const perDay = target && target.periodDays ? Math.round(target.priceUGX / target.periodDays) : null;

  return (
    <section
      aria-labelledby="up-title"
      className="dash-strip flex flex-wrap items-center gap-x-4 gap-y-3 p-3 md:px-4"
    >
      <span className="dash-cta grid size-11 shrink-0 place-items-center rounded-[10px]">
        <Rocket className="size-6" strokeWidth={1.75} aria-hidden />
      </span>
      <div className="min-w-0 flex-1 basis-72">
        <h2 id="up-title" className="text-[17px] leading-snug text-white">
          {views > 0
            ? `Your page had ${views.toLocaleString()} ${views === 1 ? 'view' : 'views'} in 30 days. Show ${people(kind).many} more.`
            : `Get more ${people(kind).many} to contact you`}
        </h2>
        <p className="mt-1 text-[15px] leading-relaxed text-white/90">
          {planName(to)} adds: {adds(kind, current, to).join(', ')}.
          {perDay !== null && ` About ${ugx(perDay)} a day.`}
          {!live && ' You can upgrade as soon as your listing is verified.'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {live && (
          <Link
            href={buyHref(kind, to)}
            className="dash-cta inline-flex min-h-11 items-center rounded-[8px] px-4 text-[15.5px] font-medium"
          >
            Upgrade to {planName(to)}
            {target && <span className="whitespace-nowrap">&nbsp;· {ugx(target.priceUGX)}</span>}
          </Link>
        )}
        <Link
          href={`${base(kind)}/plans`}
          className="dash-band-btn inline-flex min-h-11 items-center rounded-[8px] px-4 text-[15.5px] font-medium"
        >
          Compare plans
        </Link>
      </div>
    </section>
  );
}

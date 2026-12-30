'use client';

import Link from 'next/link';
import { createContext, useContext, useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Clock, CreditCard, X } from 'lucide-react';
import { SCHOOL_PLAN_ROWS, schoolPlan, type ListingPlanCode, type SchoolPlanFeatures } from '@edu/shared';
import { ugx } from '@/lib/format';
import { actingId, forListing } from '@/lib/acting';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { base, type Kind, type Overview } from './types';

/**
 * Selling plans from the dashboard (owner, 2026-12-14: "add features that can increase sales, and not lose any
 * sales"). Everything here uses real numbers and the existing checkout:
 * - an upgrade card with what the next plan adds;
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
export function useSales(kind: Kind | null, id: string | null = null) {
  const overview = useApi<Overview>(kind ? forListing(`/manage/${kind}/overview`, id) : null);
  const plans = useApi<PlanRow[]>(kind ? '/plans' : null);
  const history = useApi<Payments>(kind ? forListing(`/subscriptions/mine?kind=${kind}`, id) : null);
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

/** The plan a listing should move to next (Basic → Standard → Premium). */
export function nextPlan(kind: Kind, current: string): ListingPlanCode | null {
  if (current === 'FEATURED') return null;
  return current === 'FREE' ? 'STANDARD' : 'FEATURED';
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
  // Reminders to pay are for the school, not for the super admin who helps it.
  if (!kind || !overview || actingId()) return [];
  const out: Alert[] = [];
  const codeOf = (name: string | null) => plans?.find((p) => p.name === name)?.code ?? null;
  const sub = overview.subscription;
  const current = overview.listing.planCode;

  // 1. Plan ends within 14 days.
  if (sub) {
    const left = Math.ceil((new Date(sub.endsAt).getTime() - now) / DAY);
    if (left > 0 && left <= 14)
      out.push({
        id: `renew-${sub.endsAt}`,
        tone: left <= 3 ? 'bad' : 'warn',
        icon: Clock,
        title: `${sub.plan} ends in ${left} ${left === 1 ? 'day' : 'days'}`,
        text: 'Renew early: no days are lost.',
        cta: 'Renew',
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
        title: `${last.plan} ended on ${new Date(ended).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Kampala' })}`,
        text:
          kind === 'school'
            ? `Now hidden: ${gains('FREE', code).slice(0, 3).join(', ')}.`
            : code === 'FEATURED'
              ? 'No longer at the top of searches.'
              : 'Fewer photos, no daily numbers.',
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
        title: `${latest.plan} payment not finished`,
        text: `${ugx(latest.totalUGX)} not received yet. Paid already? Wait a little, do not pay twice.`,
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

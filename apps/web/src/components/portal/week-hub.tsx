'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownRight,
  ArrowRight,
  Circle,
  ArrowUpRight,
  Check,
  Eye,
  Flame,
  Inbox,
  Star,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { Confetti, FillBar, Rings, RollNumber } from '@/components/dashboard/animated';
import { cn } from '@/lib/utils';
import { base, people, type Kind, type Week } from './types';

const ratio = (g: { done: number; total: number }) => (g.total ? g.done / g.total : 1);

/** "up 12%" against the 7 days before. */
function Delta({ now, before }: { now: number; before: number }) {
  if (!before) return <>{now ? 'None the week before' : 'None yet'}</>;
  if (now === before) return <>Same as the week before</>;
  const up = now > before;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn('inline-flex items-center gap-0.5', up ? 'text-ok' : 'text-warn')}>
      <Icon className="size-3.5" aria-hidden />
      <span className="sr-only">{up ? 'up' : 'down'} </span>
      <span className="font-bold tabular-nums">{Math.round((Math.abs(now - before) / before) * 100)}%</span>
      <span className="sr-only"> on the week before</span>
    </span>
  );
}

/** The most useful true thing to say about this week. */
function headline(w: Week, who: ReturnType<typeof people>) {
  const open = w.goals.answered.total - w.goals.answered.done;
  if (w.bestWeek) return `Your best week so far: ${w.views.toLocaleString()} page views.`;
  if (open > 0) return `${open} ${open === 1 ? `${who.one} is` : `${who.many} are`} waiting for your reply.`;
  if (w.viewsBefore > 0 && w.views > w.viewsBefore)
    return `More ${who.many} saw you: ${w.views.toLocaleString()} page views in 7 days.`;
  if (w.goals.profile.done < 100) return `Every ${who.one} has an answer. Next, finish your profile.`;
  return `Every ${who.one} has an answer. Well done.`;
}

const MILESTONE: Record<Week['milestones'][number]['key'], { icon: LucideIcon; one: string; many: string }> =
  {
    views: { icon: Eye, one: 'page view', many: 'page views' },
    leads: { icon: Inbox, one: 'lead', many: 'leads' },
    reviews: { icon: Star, one: 'review', many: 'reviews' },
  };

/** Behind "Your week": two soft lights that drift and small gold specks that rise. Still with reduced motion. */
function WeekSky() {
  return (
    <div aria-hidden className="week-sky">
      <i />
      <i />
      {Array.from({ length: 14 }, (_, i) => (
        <b
          key={i}
          style={{
            left: `${(i * 37 + 5) % 100}%`,
            width: 3 + (i % 3),
            height: 3 + (i % 3),
            animationDuration: `${11 + ((i * 5) % 9)}s`,
            // A negative start, so the specks are already spread over the card when it opens.
            animationDelay: `-${(i * 13) % 20}s`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * "Your week" on the dashboard home, on the green of the site's hero with slow moving light (one wide button for the next step):
 * three goals as rings, the reply streak, 7 days against the 7 before, and milestones. All from real numbers
 * (apps/api/src/manage/momentum.ts). A burst of paper the first time all three rings are full in a week.
 */
export function WeekHub({ kind, week }: { kind: Kind; week: Week }) {
  const b = base(kind);
  const { answered, fast, profile } = week.goals;
  const goals = [
    {
      color: '#ffb54d',
      title: `Answer every ${people(kind).one}`,
      text: answered.total ? `${answered.done} of ${answered.total} answered` : 'No one is waiting',
      value: ratio(answered),
      href: `${b}/enquiries${answered.done < answered.total ? '?status=NEW' : ''}`,
    },
    {
      color: '#5ee08f',
      title: 'Reply within 2 days',
      text: fast.total ? `${fast.done} of ${fast.total} in the last 30 days` : 'Nothing to reply to yet',
      value: ratio(fast),
      href: `${b}/enquiries`,
    },
    {
      color: '#7fd8d2',
      title: 'Complete your profile',
      text: `${profile.done}% done`,
      value: ratio(profile),
      href: `${b}/profile`,
    },
  ];
  const full = goals.filter((g) => g.value >= 1).length;
  const allDone = full === goals.length;
  // The one next step: people who wait come first, then the profile.
  const open = answered.total - answered.done;
  const cta =
    open > 0
      ? {
          text: `Answer ${open.toLocaleString()} new ${open === 1 ? 'lead' : 'leads'}`,
          href: `${b}/enquiries?status=NEW`,
          icon: Inbox,
        }
      : profile.done < 100
        ? { text: 'Finish your profile', href: `${b}/profile`, icon: ArrowUpRight }
        : { text: 'See your leads', href: `${b}/enquiries`, icon: Inbox };

  const [party, setParty] = useState(false);
  useEffect(() => {
    if (!allDone) return;
    // Once a week at most (the week starts on Monday).
    const monday = new Date();
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const id = `${kind}:${monday.toDateString()}`;
    try {
      if (localStorage.getItem('week-done') === id) return;
      localStorage.setItem('week-done', id);
    } catch {
      return;
    }
    setParty(true);
    const t = setTimeout(() => setParty(false), 3200);
    return () => clearTimeout(t);
  }, [allDone, kind]);

  return (
    <section aria-labelledby="week-title" className="dash-week bg-hero on-green p-4 md:p-5">
      <WeekSky />
      {party && <Confetti />}
      <h2
        id="week-title"
        className="dash-cta inline-flex min-h-7 items-center rounded-[6px] px-2.5 text-[14px] tracking-[0.04em] uppercase"
        style={{ fontWeight: 700 }}
      >
        Your week
      </h2>
      <div className="mt-3.5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_auto] xl:gap-8">
        <div className="min-w-0">
          <div className="dash-card flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4">
            <div className="min-w-0 flex-1 basis-56">
              <p className="text-[17.5px] leading-snug font-medium text-ink">
                {headline(week, people(kind))}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-[15.5px] text-muted tabular-nums">
                <Flame className={cn('size-4 shrink-0', week.streak > 0 && 'text-orange-text')} aria-hidden />
                {week.streak > 0
                  ? `${week.streak} ${week.streak === 1 ? 'week' : 'weeks'} in a row with every reply on time`
                  : 'Reply on time to start a streak'}
              </p>
            </div>
            <dl className="flex gap-8">
              {(
                [
                  ['Views, 7 days', week.views, week.viewsBefore],
                  ['Leads, 7 days', week.leads, week.leadsBefore],
                ] as const
              ).map(([name, now, before]) => (
                <div key={name}>
                  <dt className="text-[14.5px] text-muted">{name}</dt>
                  <dd className="mt-1 flex items-baseline gap-2 text-[21.5px] leading-none font-medium text-ink tabular-nums">
                    <RollNumber value={now} />
                    <span className="text-[14px] font-normal text-muted">
                      <Delta now={now} before={before} />
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <ul className="mt-2" aria-label="Goals">
            {goals.map((g) => {
              const ok = g.value >= 1;
              const Icon = ok ? Check : Circle;
              return (
                <li key={g.title}>
                  <Link
                    href={g.href}
                    className="dash-row group flex min-h-11 items-center gap-3 rounded-[8px] px-2 py-1.5"
                  >
                    <Icon
                      className="size-[18px] shrink-0"
                      style={{ color: ok ? '#5ee08f' : g.color }}
                      strokeWidth={2}
                      aria-hidden
                    />
                    <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 text-[16.5px]">
                      <span className="font-medium text-ink">
                        {g.title}
                        <span className="sr-only">{ok ? ' (done)' : ' (not done yet)'}</span>
                      </span>
                      <span className="text-[15px] text-muted tabular-nums">{g.text}</span>
                    </span>
                    <ArrowRight
                      className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="grid place-items-center max-xl:hidden xl:pr-4">
          <Rings size={164} rings={goals.map((g) => ({ value: g.value, color: g.color }))}>
            <span>
              <span className="block text-[23.5px] leading-none font-medium text-ink tabular-nums">
                {full}/3
              </span>
              <span className="mt-1 block text-[14px] text-muted">goals</span>
            </span>
          </Rings>
        </div>
      </div>
      <Link
        href={cta.href}
        className="dash-cta mt-3 flex min-h-11 items-center justify-center gap-2 rounded-[8px] px-4 text-center text-[17px]"
        style={{ fontWeight: 700 }}
      >
        <cta.icon className="size-[18px]" aria-hidden /> {cta.text}
      </Link>
    </section>
  );
}

/** What the listing has reached so far, and how far the next step is. */
export function Milestones({ week }: { week: Week }) {
  return (
    <ul className="dash-card dash-cells md:grid-cols-3" aria-label="Milestones">
      {week.milestones.map((m) => {
        const { icon: Icon, one, many } = MILESTONE[m.key];
        const won = m.reached !== null;
        const start = m.reached ?? 0;
        return (
          <li key={m.key} className="p-4 md:px-6 md:py-5">
            <div className="flex items-center gap-3">
              {won ? (
                <Trophy className="size-5 shrink-0 text-orange-text" strokeWidth={1.75} aria-hidden />
              ) : (
                <Icon className="size-5 shrink-0 text-ink" strokeWidth={1.75} aria-hidden />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[16.5px] font-medium text-ink tabular-nums">
                  {won
                    ? `${start.toLocaleString()} ${start === 1 ? one : many} reached`
                    : `Your first ${m.next === 1 ? one : `${m.next} ${many}`}`}
                </p>
                <p className="text-[14.5px] text-muted tabular-nums">
                  {m.next === null
                    ? 'Top milestone reached'
                    : `${(m.next - m.value).toLocaleString()} more to reach ${m.next.toLocaleString()}`}
                </p>
              </div>
            </div>
            <div className="mt-3">
              <FillBar
                value={m.next === null ? 100 : ((m.value - start) / (m.next - start)) * 100}
                track="bg-[#e9ecec] dark-track"
                className="bg-[linear-gradient(90deg,#f39c32,#ffd062)]"
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

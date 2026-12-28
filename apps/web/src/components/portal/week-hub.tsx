'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Eye, Flame, Inbox, Star, Trophy, type LucideIcon } from 'lucide-react';
import { Confetti, FillBar, Rings } from '@/components/dashboard/animated';
import { cn } from '@/lib/utils';
import { base, people, type Kind, type Week } from './types';

const ratio = (g: { done: number; total: number }) => (g.total ? g.done / g.total : 1);

const MILESTONE: Record<Week['milestones'][number]['key'], { icon: LucideIcon; one: string; many: string }> =
  {
    views: { icon: Eye, one: 'page view', many: 'page views' },
    leads: { icon: Inbox, one: 'message', many: 'messages' },
    reviews: { icon: Star, one: 'review', many: 'reviews' },
  };

/**
 * "Your week" on the dashboard home: three goals, each with its own ring (owner, 2026-12-28: very simple; before: a
 * green band). All from real numbers (apps/api/src/manage/momentum.ts). A burst of paper the first time all three are
 * full in a week.
 */
export function WeekHub({ kind, week }: { kind: Kind; week: Week }) {
  const b = base(kind);
  const { answered, fast, profile } = week.goals;
  const goals = [
    {
      color: '#f39c32',
      title: `Answer every ${people(kind).one}`,
      text: answered.total ? `${answered.done} of ${answered.total}` : '',
      value: ratio(answered),
      href: `${b}/enquiries${answered.done < answered.total ? '?status=NEW' : ''}`,
    },
    {
      color: '#22a559',
      title: 'Reply within 2 days',
      text: fast.total ? `${fast.done} of ${fast.total}` : '',
      value: ratio(fast),
      href: `${b}/enquiries`,
    },
    {
      color: '#3b66f0',
      title: 'Finish your profile',
      text: profile.done < 100 ? `${100 - profile.done}% left` : '',
      value: ratio(profile),
      href: `${b}/profile`,
    },
  ];
  const done = goals.filter((g) => g.value >= 1).length;
  const allDone = done === goals.length;
  /** The first goal that is still open is the one to do now. */
  const next = goals.findIndex((g) => g.value < 1);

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
    <section aria-labelledby="week-title" className="dash-card relative overflow-hidden p-4 md:p-5">
      {party && <Confetti />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="week-title" className="text-[18px] text-ink md:text-[20px]">
          Your week
        </h2>
        <div className="flex items-center gap-4">
          {week.streak > 0 && (
            <p className="flex items-center gap-1.5 text-[15px] text-muted tabular-nums">
              <Flame className="size-4 shrink-0 text-orange-text" aria-hidden />
              {week.streak}-week streak
            </p>
          )}
          <span aria-hidden className="flex gap-1.5 max-sm:hidden">
            {goals.map((g) => (
              <span
                key={g.title}
                className={cn(
                  'h-2 w-8 rounded-full',
                  g.value >= 1 ? 'bg-[#22a559]' : 'dark-track bg-[#e3e8ee]',
                )}
              />
            ))}
          </span>
          <span className="text-[15px] font-bold text-ink tabular-nums">
            {done} of {goals.length} done
          </span>
        </div>
      </div>
      <ul className="mt-4 grid gap-3 md:grid-cols-3" aria-label="Goals">
        {goals.map((g, i) => {
          const ok = g.value >= 1;
          return (
            <li key={g.title}>
              <Link href={g.href} className={cn('step-tile', ok && 'is-done', i === next && 'is-next')}>
                <Rings size={62} stroke={7} rings={[{ value: g.value, color: ok ? '#22a559' : g.color }]}>
                  {ok ? (
                    <Check className="size-6 text-ok" strokeWidth={3} aria-hidden />
                  ) : (
                    <span className="text-[14px] font-extrabold text-ink tabular-nums">
                      {Math.round(g.value * 100)}%
                    </span>
                  )}
                </Rings>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16.5px] leading-tight font-bold text-ink">
                    {g.title}
                    <span className="sr-only">{ok ? ' (done)' : ' (not done yet)'}</span>
                  </span>
                  {g.text && !ok && (
                    <span className="mt-0.5 block text-[14.5px] text-muted tabular-nums">{g.text}</span>
                  )}
                </span>
                {i === next ? (
                  <span className="dash-cta inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-3.5 text-[14px] font-bold">
                    Do it <ArrowRight className="size-4" aria-hidden />
                  </span>
                ) : (
                  <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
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
          <li key={m.key} className="p-3 md:px-5 md:py-4">
            <div className="flex items-center gap-3">
              {won ? (
                <Trophy className="size-5 shrink-0 text-orange-text" strokeWidth={1.75} aria-hidden />
              ) : (
                <Icon className="size-5 shrink-0 text-ink" strokeWidth={1.75} aria-hidden />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-medium text-ink tabular-nums">
                  {won
                    ? `${start.toLocaleString()} ${start === 1 ? one : many}`
                    : `Your first ${m.next === 1 ? one : `${m.next} ${many}`}`}
                </p>
                <p className="text-[14px] text-muted tabular-nums">
                  {m.next === null ? 'Top reached' : `${(m.next - m.value).toLocaleString()} to go`}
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

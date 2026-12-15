'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  Eye,
  Flame,
  Inbox,
  Star,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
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
    <span className={cn('inline-flex items-center gap-0.5', up ? 'text-[#8ff0b5]' : 'text-[#ffd19a]')}>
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

/**
 * "Your week" at the top of the dashboard home (owner, 2026-12-15: an animated dashboard that brings people back):
 * three goals as rings, the reply streak, 7 days against the 7 before, and milestones. All from real numbers
 * (apps/api/src/manage/momentum.ts). A burst of paper the first time all three rings are full in a week.
 */
export function WeekHub({ kind, week }: { kind: Kind; week: Week }) {
  const reduce = useReducedMotion();
  const b = base(kind);
  const { answered, fast, profile } = week.goals;
  const goals = [
    {
      color: '#ffb454',
      title: `Answer every ${people(kind).one}`,
      text: answered.total ? `${answered.done} of ${answered.total} answered` : 'No one is waiting',
      value: ratio(answered),
      href: `${b}/enquiries${answered.done < answered.total ? '?status=NEW' : ''}`,
    },
    {
      color: '#6ee7a0',
      title: 'Reply within 2 days',
      text: fast.total ? `${fast.done} of ${fast.total} in the last 30 days` : 'Nothing to reply to yet',
      value: ratio(fast),
      href: `${b}/enquiries`,
    },
    {
      color: '#8ecbff',
      title: 'Complete your profile',
      text: `${profile.done}% done`,
      value: ratio(profile),
      href: `${b}/profile`,
    },
  ];
  const full = goals.filter((g) => g.value >= 1).length;
  const allDone = full === goals.length;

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
    <section aria-labelledby="week-title" className="space-y-3 md:space-y-4">
      <div className="on-green bg-hero relative overflow-hidden rounded-[22px] p-5 text-white md:p-7">
        {party && <Confetti />}
        <div className="flex flex-wrap items-center gap-x-8 gap-y-6">
          <div className="max-sm:mx-auto">
            <Rings rings={goals.map((g) => ({ value: g.value, color: g.color }))}>
              <span>
                <span className="block text-[22px] leading-none font-bold tabular-nums">{full}/3</span>
                <span className="mt-1 block text-[12px] text-white/85">goals</span>
              </span>
            </Rings>
          </div>

          <div className="min-w-0 flex-1 basis-72">
            <h2 id="week-title" className="text-[14px] font-semibold text-white">
              Your week
            </h2>
            <p className="mt-1 text-[20px] leading-tight font-bold tracking-[-0.01em] text-balance md:text-[23px]">
              {headline(week, people(kind))}
            </p>
            <ul className="mt-4 grid gap-1.5" aria-label="Goals">
              {goals.map((g, i) => {
                const ok = g.value >= 1;
                return (
                  <motion.li
                    key={g.title}
                    initial={reduce ? false : { opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.15 + i * 0.1, duration: 0.35 }}
                  >
                    <Link
                      href={g.href}
                      className="group flex min-h-12 items-center gap-3 rounded-[12px] bg-white/[0.08] px-3 py-2 transition-colors hover:bg-white/[0.15]"
                    >
                      <span
                        className="grid size-6 shrink-0 place-items-center rounded-full text-[#0a2a18]"
                        style={{
                          background: ok ? g.color : 'transparent',
                          boxShadow: `inset 0 0 0 2px ${g.color}`,
                        }}
                      >
                        {ok && <Check className="size-4" strokeWidth={3} aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] leading-tight font-semibold">
                          {g.title}
                          <span className="sr-only">{ok ? ' (done)' : ' (not done yet)'}</span>
                        </span>
                        <span className="block text-[12.5px] text-white/85 tabular-nums">{g.text}</span>
                      </span>
                      <ArrowRight
                        className="size-4 shrink-0 text-white/85 transition-transform group-hover:translate-x-1"
                        aria-hidden
                      />
                    </Link>
                  </motion.li>
                );
              })}
            </ul>
          </div>

          <div className="flex w-full flex-col gap-3 sm:flex-row xl:w-[240px] xl:flex-col">
            <div className="flex flex-1 items-center gap-3 rounded-[16px] bg-white/[0.08] p-4">
              <span className={cn('week-flame', week.streak > 0 && 'is-lit')} aria-hidden>
                <Flame className="size-7" />
              </span>
              <div>
                <p className="text-[19px] leading-none font-bold tabular-nums">
                  {week.streak} {week.streak === 1 ? 'week' : 'weeks'}
                </p>
                <p className="mt-1 text-[12.5px] leading-snug text-white/85">
                  {week.streak > 0 ? 'in a row with every reply on time' : 'Reply on time to start a streak'}
                </p>
              </div>
            </div>
            <dl className="grid flex-1 grid-cols-2 gap-3">
              {(
                [
                  ['Views, 7 days', week.views, week.viewsBefore],
                  ['Leads, 7 days', week.leads, week.leadsBefore],
                ] as const
              ).map(([name, now, before]) => (
                <div key={name} className="rounded-[16px] bg-white/[0.08] p-3.5">
                  <dt className="text-[12px] text-white/85">{name}</dt>
                  <dd className="mt-1 text-[19px] leading-none font-bold tabular-nums">
                    <RollNumber value={now} />
                  </dd>
                  <dd className="mt-1.5 text-[12px] leading-snug text-white/85">
                    <Delta now={now} before={before} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      <ul className="grid gap-3 md:grid-cols-3 md:gap-4" aria-label="Milestones">
        {week.milestones.map((m, i) => {
          const { icon: Icon, one, many } = MILESTONE[m.key];
          const won = m.reached !== null;
          const start = m.reached ?? 0;
          return (
            <motion.li
              key={m.key}
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + i * 0.1, duration: 0.35 }}
              className="dash-card rounded-[18px] p-4"
            >
              <div className="flex items-center gap-3">
                <span className={cn('week-medal', won && 'is-won')} aria-hidden>
                  {won ? <Trophy className="size-5" /> : <Icon className="size-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-ink tabular-nums">
                    {won
                      ? `${start.toLocaleString()} ${start === 1 ? one : many} reached`
                      : `Your first ${m.next === 1 ? one : `${m.next} ${many}`}`}
                  </p>
                  <p className="text-[12.5px] text-muted tabular-nums">
                    {m.next === null
                      ? 'Top milestone reached'
                      : `${(m.next - m.value).toLocaleString()} more to reach ${m.next.toLocaleString()}`}
                  </p>
                </div>
              </div>
              <div className="mt-3">
                <FillBar
                  value={m.next === null ? 100 : ((m.value - start) / (m.next - start)) * 100}
                  track="bg-[#e6ebf0] dark-track"
                  className="bg-[linear-gradient(90deg,#f39c32,#ffc46e)]"
                />
              </div>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
}

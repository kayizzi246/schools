/**
 * "Your week" on the dashboard home (owner, 2026-12-15: a dashboard people come back to): weekly goals, reply streak,
 * this week against last week, milestones. Only the listing's own real numbers.
 */
const HOUR = 36e5;
const DAY = 24 * HOUR;
/** Two days, so a message on a Saturday evening does not break anything. */
export const REPLY_HOURS = 48;
export const STREAK_WEEKS = 26;

export interface Lead {
  createdAt: Date;
  firstResponseAt: Date | null;
  status: string;
}

export interface MomentumInput {
  now: Date;
  /** Page views per day, oldest first, today last. */
  views: number[];
  /** Leads of the last STREAK_WEEKS weeks, plus every lead that still waits. */
  leads: Lead[];
  profileScore: number;
  totals: { views: number; leads: number; reviews: number };
}

/** Monday 00:00 in Kampala (UTC+3 all year) of the week `d` is in, as a UTC date. */
export function weekStart(d: Date): Date {
  const local = new Date(d.getTime() + 3 * HOUR);
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return new Date(midnight - ((local.getUTCDay() + 6) % 7) * DAY - 3 * HOUR);
}

const answered = (l: Lead) => l.firstResponseAt !== null || l.status !== 'NEW';
/** true = replied in time, false = too late, null = still has time. */
function inTime(l: Lead, now: Date): boolean | null {
  // Answered without a reply time (closed, visit booked by phone): counts as in time.
  if (!l.firstResponseAt && answered(l)) return true;
  const end = l.firstResponseAt ?? now;
  if (end.getTime() - l.createdAt.getTime() > REPLY_HOURS * HOUR) return false;
  return l.firstResponseAt ? true : null;
}

const STEPS = {
  views: [100, 500, 1000, 5000, 10_000, 50_000, 100_000],
  leads: [1, 10, 50, 100, 500, 1000, 5000],
  reviews: [1, 5, 20, 50, 100],
} as const;

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

export function momentum({ now, views, leads, profileScore, totals }: MomentumInput) {
  const monday = weekStart(now).getTime();
  const since = (days: number) => now.getTime() - days * DAY;
  const between = (from: number, to: number) =>
    leads.filter((l) => l.createdAt.getTime() >= from && l.createdAt.getTime() < to);

  // Goal 1: leads of this week and older ones that still wait.
  const due = leads.filter((l) => l.createdAt.getTime() >= monday || !answered(l));
  // Goal 2: last 30 days, only leads whose outcome is known.
  const judged = leads.filter((l) => l.createdAt.getTime() >= since(30)).map((l) => inTime(l, now));
  const known = judged.filter((x) => x !== null);

  // Weeks in a row in which every lead got a reply in time. A week without leads neither counts nor breaks it.
  let streak = 0;
  for (let w = 0; w < STREAK_WEEKS; w++) {
    const start = monday - w * 7 * DAY;
    const results = between(start, start + 7 * DAY).map((l) => inTime(l, now));
    if (results.includes(false)) break;
    if (results.includes(true)) streak++;
  }

  // Full blocks of 7 days, the newest first.
  const blocks: number[] = [];
  for (let end = views.length; end >= 7; end -= 7) blocks.push(sum(views.slice(end - 7, end)));
  const [thisWeek = 0, lastWeek = 0] = blocks;

  return {
    views: thisWeek,
    viewsBefore: lastWeek,
    leads: between(since(7), Infinity).length,
    leadsBefore: between(since(14), since(7)).length,
    /** The most views in 7 days since we count, with something to compare to. */
    bestWeek:
      thisWeek > 0 && blocks.slice(1).some((b) => b > 0) && blocks.slice(1).every((b) => b < thisWeek),
    goals: {
      answered: { done: due.filter(answered).length, total: due.length },
      fast: { done: known.filter(Boolean).length, total: known.length },
      profile: { done: profileScore, total: 100 },
    },
    streak,
    milestones: (['views', 'leads', 'reviews'] as const).map((key) => {
      const steps: readonly number[] = STEPS[key];
      const value = totals[key];
      return {
        key,
        value,
        reached: steps.filter((s) => s <= value).at(-1) ?? null,
        next: steps.find((s) => s > value) ?? null,
      };
    }),
  };
}

export type Momentum = ReturnType<typeof momentum>;

'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  BookOpen,
  Building2,
  GraduationCap,
  HandCoins,
  CircleCheck,
  Clock,
  LayoutGrid,
  ListChecks,
  MessageSquare,
  PencilLine,
  School,
  Search,
  Star,
  Undo2,
  Upload,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { FillBar } from '@/components/dashboard/animated';
import { MetricArea, Sparkline } from '@/components/dashboard/charts';
import { Dropdown } from '@/components/dashboard/dropdown';
import { SuperTabs } from '@/components/dashboard/super-tabs';
import { Empty, KpiGrid, KpiHead, Loading, LoadError, PageHeader, Panel } from '@/components/dashboard/ui';
import { Badge } from '@/components/ui/badge';
import { date, dateTime, initials, ugx } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';

/**
 * The super admin's home page (owner, 2026-12-19, after the "Promage" picture; richer since 2026-12-21): four number
 * cards with their trend, one chart per day, how much of the directory is live, what waits for a decision, where the
 * leads come from, and the newest listings.
 * Moderators keep the plain overview in admin-pages.tsx.
 */

type Split = { live: number; waiting: number; stopped: number };
type Metric = 'payments' | 'leads' | 'users' | 'listings';
type ListingKind = 'school' | 'institution';
interface DashboardData {
  days: number;
  payments: { now: number; before: number };
  leads: { now: number; before: number; answered: number };
  users: { total: number; added: number };
  listingsAdded: number;
  progress: Record<ListingKind, Split>;
  latest: {
    kind: ListingKind;
    id: string;
    slug: string;
    name: string;
    owner: string | null;
    status: string;
    score: number;
    createdAt: string;
  }[];
  districts: { name: string; count: number }[];
  series: ({ day: string } & Record<Metric, number>)[];
}
interface Activity {
  kpis: { publishedMaterials: number; payoutsWaiting: number };
  recent: { id: string; actor: string; entity: string; action: string; createdAt: string }[];
}

const PERIODS = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
];
const KINDS = [
  { value: 'school', label: 'Schools' },
  { value: 'institution', label: 'Universities' },
];
const STATUS: Record<string, { label: string; tone: 'green' | 'amber' | 'red' }> = {
  VERIFIED: { label: 'Live', tone: 'green' },
  PENDING: { label: 'Waiting', tone: 'amber' },
  REJECTED: { label: 'Sent back', tone: 'red' },
  SUSPENDED: { label: 'Suspended', tone: 'red' },
};
const pill =
  'super-pill inline-flex min-h-11 items-center gap-2 px-4 text-[15px] font-medium whitespace-nowrap';

export function SuperOverview() {
  const [days, setDays] = useState('30');
  const { data, error, loading, reload } = useApi<DashboardData>(`/admin/dashboard?days=${days}`);
  const { data: activity } = useApi<Activity>('/admin/overview');
  if (loading && !data) return <Loading />;
  if (error || !data) return <LoadError error={error} retry={reload} />;
  const { progress } = data;
  const live = progress.school.live + progress.institution.live;
  const all = sum(progress.school) + sum(progress.institution);
  const span = `the ${data.days} days before`;

  return (
    <>
      <PageHeader
        title="Overview"
        actions={
          <>
            <nav aria-label="Shortcuts" className="flex flex-wrap gap-2">
              <Link href="/dashboard/admin/schools/upload" className={pill}>
                <Upload className="size-[18px]" aria-hidden /> Upload schools
              </Link>
              <Link href="/dashboard/admin/queue" className={pill}>
                <ListChecks className="size-[18px]" aria-hidden /> Review queue
              </Link>
            </nav>
            <Filter label="Period" value={days} onChange={setDays} options={PERIODS} />
          </>
        }
      />
      <div className={cn('space-y-4 transition-opacity md:space-y-5', loading && 'opacity-60')}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-5 xl:grid-cols-[minmax(0,1.72fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4 md:space-y-5">
            <KpiGrid>
              <Stat
                icon={Wallet}
                color="#3b66f0"
                label="Payments"
                value={ugx(data.payments.now)}
                trend={data.series.map((d) => d.payments)}
                href="/dashboard/admin/reports"
                change={<Change now={data.payments.now} before={data.payments.before} span={span} />}
              />
              <Stat
                icon={Building2}
                color="#e5484d"
                label="Live listings"
                value={live.toLocaleString()}
                trend={data.series.map((d) => d.listings)}
                of={`/${all.toLocaleString()}`}
                href="/dashboard/admin/queue"
                change={<Added n={data.listingsAdded} days={data.days} />}
              />
              <Stat
                icon={MessageSquare}
                color="#e07b12"
                label="Leads answered"
                value={data.leads.answered.toLocaleString()}
                trend={data.series.map((d) => d.leads)}
                of={`/${data.leads.now.toLocaleString()}`}
                change={<Change now={data.leads.now} before={data.leads.before} span={span} what="leads" />}
              />
              <Stat
                icon={Users}
                color="#1f9d57"
                label="Users"
                value={data.users.total.toLocaleString()}
                trend={data.series.map((d) => d.users)}
                href="/dashboard/admin/users"
                change={<Added n={data.users.added} days={data.days} />}
              />
            </KpiGrid>
            <Trends series={data.series} days={data.days} />
          </div>
          <div className="min-w-0 space-y-4 md:space-y-5">
            <Progress progress={progress} />
            <Districts rows={data.districts} days={data.days} />
            <Panel title="Also">
              <ul className="super-lines text-[15px]">
                {(
                  [
                    [
                      'E-learning on sale',
                      activity?.kpis.publishedMaterials,
                      '/dashboard/provider/materials',
                    ],
                    ['Payouts to handle', activity?.kpis.payoutsWaiting, '/dashboard/admin/payouts'],
                  ] as const
                ).map(([name, n, href]) => (
                  <li key={name}>
                    <Link href={href} className="group flex min-h-12 items-center justify-between gap-3">
                      <span className="group-hover:underline">{name}</span>
                      <span className="flex items-center gap-2 text-[19px] font-medium tabular-nums">
                        {n?.toLocaleString() ?? '…'}
                        <ArrowRight className="size-4 text-muted" aria-hidden />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </div>

        <Latest rows={data.latest} />

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-5 xl:grid-cols-[minmax(0,1.72fr)_minmax(0,1fr)]">
          <Tasks />
          <div className="grid min-w-0 content-start gap-4 md:gap-5">
            <Panel title="Recent activity" actions={<Link href="/dashboard/admin/audit">Audit log</Link>}>
              {activity?.recent.length ? (
                <ul className="super-lines text-[15px]">
                  {activity.recent.slice(0, 5).map((a) => (
                    <li key={a.id} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5">
                      <span className="min-w-0">
                        <strong>{a.actor}</strong> {a.action.replace(/_/g, ' ')} · {a.entity}
                      </span>
                      <span className="shrink-0 text-muted">{dateTime(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>Nothing yet.</Empty>
              )}
            </Panel>
          </div>
        </div>
      </div>
    </>
  );
}

const sum = (s: Split) => s.live + s.waiting + s.stopped;

/** A small white pill that opens a list (period, type, status). */
function Filter({
  label,
  value,
  onChange,
  options,
  any,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  any?: string;
}) {
  return (
    <div className="w-max min-w-[118px]">
      <Dropdown
        aria-label={label}
        compact
        value={value}
        onChange={onChange}
        options={options}
        placeholder={any}
      />
    </div>
  );
}

// ───────────────────────── number cards ─────────────────────────

function Stat({
  icon,
  color,
  label,
  value,
  of,
  href,
  change,
  trend,
}: {
  icon: LucideIcon;
  color: string;
  label: string;
  value: string;
  of?: string;
  href?: string;
  change: React.ReactNode;
  /** One number per day, drawn as a small line. */
  trend: number[];
}) {
  const body = (
    <>
      <KpiHead icon={icon} label={label} go={!!href} />
      <span className="mt-4 flex items-end justify-between gap-3">
        <span className="min-w-0 text-[22px] leading-none font-medium tracking-[-0.02em] break-words text-ink tabular-nums sm:text-[28px]">
          {value}
          {of && <span className="ml-1 text-[16px] tracking-normal sm:text-[18px]">{of}</span>}
        </span>
        {trend.some(Boolean) && (
          <span className="block w-full max-w-[110px] min-w-0 max-sm:hidden">
            <Sparkline data={trend} color={color} />
          </span>
        )}
      </span>
      <span className="mt-2.5 flex items-start gap-1 text-[13.5px] leading-snug text-ink">{change}</span>
    </>
  );
  return href ? (
    <Link href={href} className="kpi">
      {body}
    </Link>
  ) : (
    <div className="kpi">{body}</div>
  );
}

function Trend({ up }: { up: boolean }) {
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return <Icon className={cn('size-4 shrink-0', up ? 'text-ok' : 'text-bad')} aria-hidden />;
}

/** This period next to the one before it, in words. */
function Change({ now, before, span, what }: { now: number; before: number; span: string; what?: string }) {
  const noun = what ? ` ${what}` : '';
  if (now === before) return <span className="text-muted">Same as {span}</span>;
  if (!before)
    return (
      <>
        <Trend up /> <span>None in {span}</span>
      </>
    );
  const pct = Math.round((Math.abs(now - before) / before) * 100);
  return (
    <>
      <Trend up={now > before} />
      <span>
        {pct}% {now > before ? 'more' : what ? 'fewer' : 'less'}
        {noun} than {span}
      </span>
    </>
  );
}

function Added({ n, days }: { n: number; days: number }) {
  if (!n) return <span className="text-muted">None new in {days} days</span>;
  return (
    <>
      <Trend up />
      <span>
        {n.toLocaleString()} new in {days} days
      </span>
    </>
  );
}

// ───────────────────────── one chart per day ─────────────────────────

const plain = (n: number) => n.toLocaleString();
const short = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const METRICS = {
  payments: { label: 'Payments', icon: Wallet, color: '#9a4fc0', format: ugx },
  leads: { label: 'Leads', icon: MessageSquare, color: '#2f6fc7', format: plain },
  users: { label: 'New users', icon: Users, color: '#a06f12', format: plain },
  listings: { label: 'New listings', icon: Building2, color: '#c2480f', format: plain },
} as const;
const METRIC_TABS = (Object.keys(METRICS) as Metric[]).map((value) => ({
  value,
  label: METRICS[value].label,
  icon: METRICS[value].icon,
}));

function Trends({ series, days }: { series: DashboardData['series']; days: number }) {
  const [metric, setMetric] = useState<Metric>('payments');
  const m = METRICS[metric];
  const rows = useMemo(
    () =>
      series.map((d) => ({
        label: date(`${d.day}T00:00:00+03:00`, { day: 'numeric', month: 'short' }),
        value: d[metric],
      })),
    [series, metric],
  );
  const total = rows.reduce((a, r) => a + r.value, 0);
  const best = rows.reduce((a, r) => (r.value > a.value ? r : a), { label: '', value: 0 });
  return (
    <Panel title="Day by day" subtitle={`The last ${days} days`}>
      <SuperTabs
        label="What to show"
        value={metric}
        onChange={setMetric}
        tabs={METRIC_TABS}
        panelId="trend-panel"
      />
      <div id="trend-panel" role="tabpanel" aria-label={m.label} className="pt-4">
        <dl className="mb-3 flex flex-wrap gap-x-8 gap-y-2">
          <Fact name="Total" value={m.format(total)} />
          <Fact name="Best day" value={total ? `${m.format(best.value)} · ${best.label}` : 'None yet'} />
        </dl>
        <MetricArea
          key={metric}
          data={rows}
          name={m.label}
          color={m.color}
          label={`${m.label} per day`}
          height={230}
          format={m.format}
          axisFormat={(n) => short.format(n)}
        />
      </div>
    </Panel>
  );
}

function Fact({ name, value }: { name: string; value: string }) {
  return (
    <div>
      <dt className="text-[13.5px] text-muted">{name}</dt>
      <dd className="text-[18px] leading-tight font-medium tabular-nums">{value}</dd>
    </div>
  );
}

// ───────────────────────── newest listings ─────────────────────────

const STATES = [
  { value: 'all', label: 'All', icon: LayoutGrid },
  { value: 'live', label: 'Live', icon: CircleCheck },
  { value: 'waiting', label: 'Waiting', icon: Clock },
  { value: 'stopped', label: 'Stopped', icon: Undo2 },
] as const;
type State = (typeof STATES)[number]['value'];
const stateOf = (status: string): State =>
  status === 'VERIFIED' ? 'live' : status === 'PENDING' ? 'waiting' : 'stopped';

function Latest({ rows }: { rows: DashboardData['latest'] }) {
  const [kind, setKind] = useState('');
  const [state, setState] = useState<State>('all');
  const shown = rows
    .filter((r) => (!kind || r.kind === kind) && (state === 'all' || stateOf(r.status) === state))
    .slice(0, 6);
  return (
    <Panel
      title="Newest listings"
      actions={<Filter label="Type" value={kind} onChange={setKind} options={KINDS} any="All types" />}
    >
      <SuperTabs
        label="Status"
        value={state}
        onChange={setState}
        tabs={[...STATES]}
        panelId="latest-panel"
        className="mb-4"
      />
      <div id="latest-panel" role="tabpanel" aria-label="Newest listings">
        {shown.length === 0 ? (
          <Empty>None of the newest listings match.</Empty>
        ) : (
          <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Newest listings">
            <table className="super-table w-full min-w-[600px] text-left text-[15px]">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Owner</th>
                  <th scope="col">Added</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-center">
                    Page filled in
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const s = STATUS[r.status] ?? { label: r.status, tone: 'amber' as const };
                  return (
                    <tr key={r.id}>
                      <td className="max-w-[340px]">
                        <span className="flex items-center gap-3">
                          <span className="dash-face !size-10" aria-hidden>
                            {initials(r.name) || '?'}
                          </span>
                          <Link
                            href={
                              r.status === 'VERIFIED'
                                ? `/${r.kind === 'school' ? 'schools' : 'institutions'}/${r.slug}`
                                : `/dashboard/admin/queue/${r.kind}/${r.id}`
                            }
                            className="font-medium text-ink hover:underline"
                          >
                            {r.name}
                          </Link>
                        </span>
                      </td>
                      <td className={cn(!r.owner && 'text-muted')}>{r.owner ?? 'No owner yet'}</td>
                      <td className="whitespace-nowrap">{date(r.createdAt)}</td>
                      <td>
                        <Badge tone={s.tone}>{s.label}</Badge>
                      </td>
                      <td>
                        <Ring value={r.score} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Panel>
  );
}

// Checked for colour-blind readers on the card colour; amber is faint there, so every part also has its number in text.
const GREEN = '#15803d';
const AMBER = '#e3a008';
const RUST = '#c2410c';

/** How complete a page is, as a small ring with the number in it. */
function Ring({ value }: { value: number }) {
  const r = 17;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative mx-auto grid size-11 place-items-center">
      <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="22" cy="22" r={r} fill="none" strokeWidth="4" className="super-track" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          stroke={value >= 80 ? GREEN : value >= 50 ? AMBER : RUST}
          strokeDasharray={`${(Math.min(100, value) / 100) * c} ${c}`}
        />
      </svg>
      <span className="text-[11.5px] font-medium tabular-nums">{value}%</span>
    </span>
  );
}

// ───────────────────────── how much is live ─────────────────────────

const PARTS = [
  ['live', 'Live', GREEN],
  ['waiting', 'Waiting', AMBER],
  ['stopped', 'Stopped', RUST],
] as const;

function Progress({ progress }: { progress: DashboardData['progress'] }) {
  const [kind, setKind] = useState('');
  const s =
    kind === 'school' || kind === 'institution'
      ? progress[kind]
      : {
          live: progress.school.live + progress.institution.live,
          waiting: progress.school.waiting + progress.institution.waiting,
          stopped: progress.school.stopped + progress.institution.stopped,
        };
  const total = sum(s);
  const pct = total ? Math.round((s.live / total) * 100) : 0;
  return (
    <Panel
      title="Overall progress"
      actions={<Filter label="Show" value={kind} onChange={setKind} options={KINDS} any="All" />}
    >
      <Gauge split={s} total={total}>
        <span className="text-[34px] leading-none font-medium tracking-[-0.02em] text-ink tabular-nums">
          {pct}%
        </span>
        <span className="mt-1 text-[15px] text-muted">Live</span>
      </Gauge>
      <dl className="mt-4 grid grid-cols-4 gap-2">
        <Count name="Total" n={total} />
        {PARTS.map(([key, name, color]) => (
          <Count key={key} name={name} n={s[key]} color={color} />
        ))}
      </dl>
    </Panel>
  );
}

function Count({ name, n, color }: { name: string; n: number; color?: string }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="flex items-center gap-1.5 text-[14px] text-muted">
        {color && (
          <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />
        )}
        {name}
      </dt>
      <dd className="text-[22px] leading-tight font-medium tabular-nums">{n.toLocaleString()}</dd>
    </div>
  );
}

/** Half circle with a tick scale: the share of listings in each state. The numbers are under it in text. */
function Gauge({ split, total, children }: { split: Split; total: number; children: React.ReactNode }) {
  const [cx, cy, r] = [160, 158, 118];
  const at = (p: number, radius: number): [number, number] => {
    const a = Math.PI * (1 - p);
    return [+(cx + radius * Math.cos(a)).toFixed(2), +(cy - radius * Math.sin(a)).toFixed(2)];
  };
  const arc = (from: number, to: number) => {
    const [x1, y1] = at(from, r);
    const [x2, y2] = at(to, r);
    return `M${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2}`;
  };
  const gap = 0.006;
  const arcs = PARTS.map(([key, name, color], i) => {
    const from = PARTS.slice(0, i).reduce((n, [k]) => n + split[k], 0) / (total || 1);
    const to = from + split[key] / (total || 1);
    return { key, name, color, from, to: to > 0.999 ? 1 : Math.max(from + 0.004, to - gap) };
  }).filter((a) => split[a.key] > 0);
  return (
    <div className="relative mx-auto max-w-[400px]">
      <svg viewBox="0 0 320 172" className="block w-full" aria-hidden>
        {Array.from({ length: 61 }, (_, i) => {
          if (i % 15 < 2 || i % 15 > 13) return null; // room for the numbers
          const [x1, y1] = at(i / 60, 136);
          const [x2, y2] = at(i / 60, 146);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className="super-tick" />;
        })}
        {[0, 25, 50, 75, 100].map((n) => {
          const [x, y] = at(n / 100, 143);
          return (
            <text key={n} x={x} y={y + 4} textAnchor="middle" className="super-scale">
              {n}
            </text>
          );
        })}
        <path d={arc(0, 1)} fill="none" strokeWidth="13" className="super-track" />
        {arcs.map((a) => (
          <path key={a.key} d={arc(a.from, a.to)} fill="none" stroke={a.color} strokeWidth="13">
            <title>{`${a.name}: ${split[a.key]} of ${total}`}</title>
          </path>
        ))}
      </svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-1 flex flex-col items-center">
        {children}
      </div>
    </div>
  );
}

// ───────────────────────── waiting for a decision ─────────────────────────

type TaskKind = 'school' | 'institution' | 'material' | 'review' | 'change' | 'bursary';
interface Task {
  kind: TaskKind;
  id: string;
  title: string;
  subtitle: string;
  label: string;
  submittedAt: string;
}
const TASK_TABS = [
  ['all', 'All'],
  ['schools', 'Schools'],
  ['institutions', 'Universities'],
  ['changes', 'Edits'],
  ['reviews', 'Reviews'],
  ['materials', 'E-learning'],
  ['bursaries', 'Bursaries'],
] as const;
type TaskTab = (typeof TASK_TABS)[number][0];
const TASKS: Record<TaskKind, { icon: LucideIcon; tab: TaskTab }> = {
  school: { icon: School, tab: 'schools' },
  institution: { icon: GraduationCap, tab: 'institutions' },
  material: { icon: BookOpen, tab: 'materials' },
  review: { icon: Star, tab: 'reviews' },
  change: { icon: PencilLine, tab: 'changes' },
  bursary: { icon: HandCoins, tab: 'bursaries' },
};

const TASK_ICONS: Record<TaskTab, LucideIcon> = {
  all: LayoutGrid,
  schools: School,
  institutions: GraduationCap,
  changes: PencilLine,
  reviews: Star,
  materials: BookOpen,
  bursaries: HandCoins,
};
/** Waiting longer than 3 days: the time turns red. */
const LATE = 3 * 864e5;

const waited = (d: string) => {
  const h = Math.floor((Date.now() - new Date(d).getTime()) / 36e5);
  if (h < 1) return 'just now';
  if (h < 48) return `${h} h`;
  return `${Math.floor(h / 24)} days`;
};

function Tasks() {
  const [tab, setTab] = useState<TaskTab>('all');
  const [query, setQuery] = useState('');
  const [order, setOrder] = useState('oldest');
  const { data, error, reload } = useApi<{ items: Task[]; counts: Record<string, number> }>(
    '/admin/queue?type=all',
  );
  const items = data?.items ?? [];
  const count = (key: TaskTab) =>
    key === 'all' ? items.length : items.filter((t) => TASKS[t.kind].tab === key).length;
  const q = query.trim().toLowerCase();
  const rows = items
    .filter((t) => tab === 'all' || TASKS[t.kind].tab === tab)
    .filter((t) => !q || `${t.title} ${t.subtitle}`.toLowerCase().includes(q))
    .sort((a, b) => {
      const older = Date.parse(a.submittedAt) - Date.parse(b.submittedAt);
      return order === 'oldest' ? older : -older;
    });
  const shown = rows.slice(0, 5);
  return (
    <Panel title="Waiting for you" actions={<Link href="/dashboard/admin/queue">Open the queue</Link>}>
      <SuperTabs
        label="What is waiting"
        value={tab}
        onChange={setTab}
        tabs={TASK_TABS.filter(([key]) => key === 'all' || key === tab || count(key)).map(
          ([value, label]) => ({
            value,
            label,
            icon: TASK_ICONS[value],
            count: data ? count(value) : undefined,
          }),
        )}
        panelId="tasks-panel"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[180px] flex-1">
          <span className="sr-only">Search what is waiting</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a name"
            className="min-h-11 w-full border bg-white pr-3 pl-10 text-[15px]"
          />
        </label>
        <Filter
          label="Order"
          value={order}
          onChange={setOrder}
          options={[
            { value: 'oldest', label: 'Oldest first' },
            { value: 'newest', label: 'Newest first' },
          ]}
        />
      </div>
      <div id="tasks-panel" role="tabpanel" aria-label="Waiting for you">
        {error && !data ? (
          <div className="pt-3">
            <LoadError error={error} retry={reload} />
          </div>
        ) : !data ? (
          <p role="status" className="py-6 text-muted">
            Loading…
          </p>
        ) : rows.length === 0 ? (
          <div className="pt-3">
            <Empty>{q ? 'No match. Try another name.' : 'Nothing is waiting.'}</Empty>
          </div>
        ) : (
          <ul className="pt-2">
            {shown.map((t) => {
              const { icon: Icon } = TASKS[t.kind];
              const late = Date.now() - Date.parse(t.submittedAt) > LATE;
              return (
                <li key={`${t.kind}-${t.id}`}>
                  <Link
                    href={`/dashboard/admin/queue/${t.kind}/${t.id}`}
                    className="super-task group flex min-h-13 items-center gap-3 rounded-[14px] px-2 py-1.5"
                  >
                    <span className="super-dot grid size-8 shrink-0 place-items-center rounded-full text-white">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15.5px] text-ink group-hover:underline">
                        {t.title}
                      </span>
                      <span className="block truncate text-[13.5px] text-muted">{t.subtitle}</span>
                    </span>
                    <Badge tone={t.kind === 'change' ? 'blue' : t.kind === 'review' ? 'purple' : 'amber'}>
                      {t.label}
                    </Badge>
                    <span
                      className={cn(
                        'w-16 shrink-0 text-right text-[13.5px] max-sm:hidden',
                        late ? 'font-medium text-bad' : 'text-muted',
                      )}
                    >
                      <span className="sr-only">Waiting </span>
                      {waited(t.submittedAt)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {rows.length > shown.length && (
          <p className="pt-2 text-[13.5px] text-muted">
            Showing {shown.length} of {rows.length}
          </p>
        )}
      </div>
    </Panel>
  );
}

// ───────────────────────── leads by district ─────────────────────────

function Districts({ rows, days }: { rows: DashboardData['districts']; days: number }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Panel title="Leads by district" subtitle={`The busiest districts, last ${days} days`}>
      {rows.length === 0 ? (
        <Empty>No leads in these days.</Empty>
      ) : (
        <ol className="space-y-4">
          {rows.map((r, i) => (
            <li key={r.name}>
              <div className="mb-1.5 flex items-center gap-3 text-[15px]">
                <span className={cn('super-rank', i === 0 && 'is-first')} aria-hidden>
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate">{r.name}</span>
                <span className="font-medium tabular-nums">
                  {r.count.toLocaleString()} {r.count === 1 ? 'lead' : 'leads'}
                </span>
              </div>
              <FillBar
                value={(r.count / max) * 100}
                className={i === 0 ? 'bg-[#c2480f]' : 'bg-[#e39a72]'}
                track="super-bar-track"
              />
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Download, ListChecks, Plus, Search, Upload, Users, X } from 'lucide-react';
import { ROLES } from '@edu/shared';
import { useAuth } from '@/components/auth-provider';
import { Dropdown } from '@/components/dashboard/dropdown';
import { SelectField, TextField, Toggle } from '@/components/dashboard/fields';
import {
  BarChart,
  ConfirmButton,
  Empty,
  Kpi,
  KpiGrid,
  Loading,
  LoadError,
  PageHeader,
  Panel,
  TableBox,
  Td,
  Th,
  Toast,
} from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { API_URL, ApiError, api } from '@/lib/api';
import { EMPTY, date, dateTime, label, ugx } from '@/lib/format';
import { useApi } from '@/lib/use-api';

// ───────────────────────── overview ─────────────────────────

interface AdminOverviewData {
  kpis: {
    waiting: number;
    liveSchools: number;
    liveInstitutions: number;
    publishedMaterials: number;
    revenueThisMonthUGX: number;
    commissionThisMonthUGX: number;
    payoutsWaiting: number;
    users: number;
    enquiries30d: number;
  };
  queue: {
    schools: number;
    institutions: number;
    materials: number;
    reviews: number;
    changes: number;
    all: number;
  };
  recent: { id: string; actor: string; entity: string; action: string; createdAt: string }[];
}

/** Big buttons for the daily jobs, each with one plain line under it. */
function Shortcuts({ waiting, isSuper }: { waiting: number; isSuper: boolean }) {
  const items = [
    ...(isSuper
      ? [
          {
            href: '/dashboard/admin/schools/new',
            icon: Plus,
            title: 'Add a school',
            help: 'Live on the site at once',
          },
          {
            href: '/dashboard/admin/schools/upload',
            icon: Upload,
            title: 'Upload schools',
            help: 'Many at once from a PDF or Excel table',
          },
        ]
      : []),
    {
      href: '/dashboard/admin/queue',
      icon: ListChecks,
      title: 'Review queue',
      help: waiting ? `${waiting} waiting for a yes or no` : 'Nothing waiting',
      count: waiting,
    },
    ...(isSuper
      ? [
          {
            href: '/dashboard/admin/users',
            icon: Users,
            title: 'Users',
            help: 'Find people, change roles, block',
          },
        ]
      : []),
  ];
  return (
    <nav aria-label="Shortcuts" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className="dash-card group flex min-h-[112px] flex-col gap-2 p-4 transition-shadow hover:shadow-md focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/25 focus-visible:outline-none sm:p-5"
        >
          <span className="flex items-center justify-between">
            <span className="grid size-11 place-items-center rounded-[12px] bg-[#e6f4e9] text-navy">
              <i.icon className="size-[22px]" aria-hidden />
            </span>
            {'count' in i && i.count ? (
              <span className="min-w-7 rounded-full bg-orange px-2 py-0.5 text-center text-[13px] font-bold text-on-orange">
                {i.count}
              </span>
            ) : null}
          </span>
          <span className="text-[16px] font-medium text-ink group-hover:underline">{i.title}</span>
          <span className="text-[13px] leading-snug text-muted">{i.help}</span>
        </Link>
      ))}
    </nav>
  );
}

export function AdminOverview() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<AdminOverviewData>('/admin/overview');
  if (loading && !data) return <Loading />;
  if (error || !data) return <LoadError error={error} retry={reload} />;
  const { kpis, queue } = data;
  const isSuper = user?.role === 'SUPER_ADMIN';
  return (
    <>
      <PageHeader title="Admin overview" welcome />
      <div className="space-y-5">
        <Shortcuts waiting={kpis.waiting} isSuper={isSuper} />
        <KpiGrid>
          <Kpi label="Waiting for review" value={kpis.waiting} href="/dashboard/admin/queue" />
          <Kpi label="Live schools" value={kpis.liveSchools.toLocaleString()} />
          <Kpi label="Live institutions" value={kpis.liveInstitutions.toLocaleString()} />
          <Kpi label="Published materials" value={kpis.publishedMaterials.toLocaleString()} />
          {isSuper && (
            <>
              <Kpi
                label="Payments this month"
                value={ugx(kpis.revenueThisMonthUGX)}
                href="/dashboard/admin/reports"
              />
              <Kpi label="Commission this month" value={ugx(kpis.commissionThisMonthUGX)} />
              <Kpi label="Payouts to handle" value={kpis.payoutsWaiting} href="/dashboard/admin/payouts" />
              <Kpi label="Users" value={kpis.users.toLocaleString()} href="/dashboard/admin/users" />
            </>
          )}
        </KpiGrid>
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel
            title="Queue"
            actions={
              <Link href="/dashboard/admin/queue" className="font-semibold text-navy underline">
                Open queue
              </Link>
            }
          >
            <ul className="divide-y divide-line">
              {(
                [
                  ['New schools', queue.schools],
                  ['New institutions', queue.institutions],
                  ['Materials', queue.materials],
                  ['Reviews', queue.reviews],
                  ['Edits to live listings', queue.changes],
                ] as const
              ).map(([k, v]) => (
                <li key={k} className="flex justify-between py-2">
                  <span>{k}</span>
                  <Badge tone={v ? 'amber' : 'grey'}>{v}</Badge>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Recent activity">
            {data.recent.length === 0 ? (
              <Empty>Nothing yet.</Empty>
            ) : (
              <ul className="space-y-2 text-sm">
                {data.recent.map((a) => (
                  <li
                    key={a.id}
                    className="flex justify-between gap-3 border-b border-line pb-2 last:border-0"
                  >
                    <span>
                      <strong>{a.actor}</strong> {a.action.replace(/_/g, ' ')} · {a.entity}
                    </span>
                    <span className="shrink-0 text-muted">{dateTime(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <p className="text-sm text-muted">
          Enquiries sent in the last 30 days: {kpis.enquiries30d.toLocaleString()}
        </p>
      </div>
    </>
  );
}

// ───────────────────────── users ─────────────────────────

interface UserRow {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  role: string;
  status: 'ACTIVE' | 'SUSPENDED';
  isPhoneVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}
interface Paged<T> {
  total: number;
  page: number;
  pageSize: number;
  items: T[];
}

function Pager({
  page,
  total,
  size,
  onPage,
}: {
  page: number;
  total: number;
  size: number;
  onPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-3 flex items-center gap-2">
      <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </Button>
      <span className="text-sm">
        Page {page} of {pages}
      </span>
      <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </Button>
    </nav>
  );
}

/** Plain names for roles (owner, 2026-12-18): no LEARNER / SUSPENDED words on screen. */
const ROLE_NAME: Record<string, string> = {
  LEARNER: 'Parent / student',
  SCHOOL_ADMIN: 'School owner',
  SCHOOL_STAFF: 'School staff',
  INSTITUTION_ADMIN: 'University / college owner',
  INSTITUTION_STAFF: 'University / college staff',
  PROVIDER: 'Seller (old)',
  MODERATOR: 'Checker (moderator)',
  SUPER_ADMIN: 'Super admin',
};
const ROLE_HELP: Record<string, string> = {
  LEARNER: 'Searches, buys passes and e-learning',
  SCHOOL_ADMIN: 'Runs one school page',
  SCHOOL_STAFF: 'Helps on one school page',
  INSTITUTION_ADMIN: 'Runs one university / college page',
  INSTITUTION_STAFF: 'Helps on one university / college page',
  PROVIDER: 'Selling is now done by the admin only',
  MODERATOR: 'Checks new schools, materials and reviews',
  SUPER_ADMIN: 'Can do everything',
};
/** Sellers are gone (only the admin sells e-learning): the role is only shown for people who still have it. */
const roleOptions = (current?: string) =>
  ROLES.filter((r) => r !== 'PROVIDER' || r === current).map((r) => ({
    value: r,
    label: ROLE_NAME[r] ?? label(r),
  }));

export function AdminUsers() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const qs = new URLSearchParams({
    ...(query && { q: query }),
    ...(role && { role }),
    ...(status && { status }),
    page: String(page),
  });
  const { data, error, loading, reload } = useApi<Paged<UserRow>>(`/admin/users?${qs}`);

  const update = async (u: UserRow, change: { role?: string; status?: string }) => {
    setErr(null);
    setMsg(null);
    try {
      await api(`/admin/users/${u.id}`, { method: 'PATCH', json: change });
      setMsg(`${u.name} updated. They will need to sign in again.`);
      await reload();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not update');
    }
  };

  return (
    <>
      <PageHeader
        title="Users"
        intro="Everyone with an account. Change what someone is (their role), or block them: blocked people cannot log in."
      />
      <form
        className="mb-4 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(q.trim());
        }}
      >
        <TextField label="Name, phone or email" value={q} onChange={setQ} className="w-full max-w-xs" />
        <SelectField
          label="Role"
          value={role}
          onChange={(v) => {
            setRole(v);
            setPage(1);
          }}
          placeholder="All roles"
          options={roleOptions()}
        />
        <SelectField
          label="Status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          placeholder="Any"
          options={[
            { value: 'ACTIVE', label: 'Active' },
            { value: 'SUSPENDED', label: 'Blocked' },
          ]}
        />
        <Button type="submit" variant="navy">
          <Search className="size-4" aria-hidden /> Search
        </Button>
      </form>
      <FormAlert>{err}</FormAlert>
      <Toast>{msg}</Toast>
      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <LoadError error={error} retry={reload} />
      ) : (
        <Panel title={`${data.total.toLocaleString()} users`}>
          {/* One card per person: reads well on a phone, a row on wide screens. */}
          <ul className="divide-y divide-line">
            {data.items.map((u) => (
              <li
                key={u.id}
                className="grid gap-3 py-4 first:pt-0 md:grid-cols-[minmax(0,1.4fr)_13rem_minmax(0,1fr)_auto] md:items-center md:gap-5"
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink">{u.name}</p>
                  <p className="text-[13.5px] text-muted">
                    {u.phone} {u.isPhoneVerified && <Badge tone="green">Phone checked</Badge>}
                  </p>
                  {u.email && <p className="truncate text-[13px] text-muted">{u.email}</p>}
                </div>
                <div>
                  <Dropdown
                    aria-label={`What ${u.name} is`}
                    compact
                    value={u.role}
                    onChange={(v) => void (v !== u.role && update(u, { role: v }))}
                    options={roleOptions(u.role)}
                  />
                  <p className="mt-1 text-[12px] text-muted">{ROLE_HELP[u.role] ?? ''}</p>
                </div>
                <div className="text-[13.5px]">
                  <Badge tone={u.status === 'ACTIVE' ? 'green' : 'red'}>
                    {u.status === 'ACTIVE' ? 'Active' : 'Blocked'}
                  </Badge>
                  <p className="mt-1 text-muted">
                    Last in: {u.lastLoginAt ? dateTime(u.lastLoginAt) : 'never'}
                  </p>
                </div>
                <div>
                  {u.status === 'ACTIVE' ? (
                    <ConfirmButton
                      variant="danger"
                      confirmLabel="Yes, block"
                      onConfirm={() => update(u, { status: 'SUSPENDED' })}
                    >
                      Block
                    </ConfirmButton>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => void update(u, { status: 'ACTIVE' })}>
                      Unblock
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <Pager page={data.page} total={data.total} size={data.pageSize} onPage={setPage} />
        </Panel>
      )}
    </>
  );
}

// ───────────────────────── lists ─────────────────────────

interface ListsData {
  subjects: { slug: string; name: string; used: number }[];
  facilities: { slug: string; name: string; used: number }[];
  districts: { slug: string; name: string; region: string; used: number }[];
}

export function AdminLists() {
  const { data, error, loading, reload } = useApi<ListsData>('/admin/lists');
  if (loading && !data) return <Loading />;
  if (error || !data) return <LoadError error={error} retry={reload} />;
  return (
    <>
      <PageHeader
        title="Categories & lists"
        intro="Subjects (for materials) and facilities (for schools). Items in use cannot be removed. Districts follow the official list."
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <ListEditor kind="subjects" title="Subjects" items={data.subjects} reload={reload} />
        <ListEditor kind="facilities" title="Facilities" items={data.facilities} reload={reload} />
        <Panel title={`Districts (${data.districts.length})`} className="lg:col-span-2">
          <div className="max-h-80 overflow-y-auto">
            <ul className="grid gap-x-4 text-sm sm:grid-cols-2 md:grid-cols-3">
              {data.districts.map((d) => (
                <li key={d.slug} className="flex justify-between border-b border-line py-1">
                  <span>
                    {d.name} <span className="text-muted">· {d.region}</span>
                  </span>
                  <span className="text-muted">{d.used}</span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      </div>
    </>
  );
}

function ListEditor({
  kind,
  title,
  items,
  reload,
}: {
  kind: 'subjects' | 'facilities';
  title: string;
  items: { slug: string; name: string; used: number }[];
  reload: () => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const { pending, error, fieldErrors, run } = useSubmit();
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(() => api(`/admin/lists/${kind}`, { method: 'POST', json: { name } }));
    if (ok) {
      setName('');
      await reload();
    }
  };
  return (
    <Panel title={`${title} (${items.length})`}>
      <form onSubmit={add} className="mb-3 flex items-end gap-2" noValidate>
        <TextField
          label={`New ${kind === 'subjects' ? 'subject' : 'facility'}`}
          value={name}
          onChange={setName}
          error={fieldErrors.name}
          className="flex-1"
        />
        <Button type="submit" variant="navy" disabled={pending}>
          <Plus className="size-4" aria-hidden /> Add
        </Button>
      </form>
      <FormAlert>{error ?? err}</FormAlert>
      <ul className="max-h-96 divide-y divide-line overflow-y-auto">
        {items.map((i) => (
          <li key={i.slug} className="flex items-center justify-between gap-2 py-1.5">
            <span>
              {i.name} <span className="text-xs text-muted">· used {i.used}×</span>
            </span>
            {i.used === 0 && (
              <ConfirmButton
                variant="danger"
                confirmLabel="Remove"
                onConfirm={async () => {
                  setErr(null);
                  try {
                    await api(`/admin/lists/${kind}/${i.slug}`, { method: 'DELETE' });
                    await reload();
                  } catch (e) {
                    setErr(e instanceof ApiError ? e.message : 'Could not remove');
                  }
                }}
              >
                Remove
              </ConfirmButton>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// ───────────────────────── featured ─────────────────────────

interface FeaturedItem {
  type: 'SCHOOL' | 'INSTITUTION';
  id: string;
  name: string;
  slug?: string;
  district: string;
  until?: string | null;
  planCode?: string;
}

export function AdminFeatured() {
  const { data, error, loading, reload } = useApi<{ featuredPerPage: number; items: FeaturedItem[] }>(
    '/admin/featured',
  );
  const [q, setQ] = useState('');
  const [found, setFound] = useState<FeaturedItem[]>([]);
  const [pick, setPick] = useState<FeaturedItem | null>(null);
  const [until, setUntil] = useState('');
  const { pending, error: saveError, run } = useSubmit();

  useEffect(() => {
    if (q.trim().length < 2) return setFound([]);
    const t = setTimeout(
      () =>
        void api<FeaturedItem[]>(`/admin/featured/find?q=${encodeURIComponent(q.trim())}`)
          .then(setFound)
          .catch(() => setFound([])),
      250,
    );
    return () => clearTimeout(t);
  }, [q]);

  if (loading && !data) return <Loading />;
  if (error || !data) return <LoadError error={error} retry={reload} />;

  const set = async (item: { type: string; id: string }, untilDate: string | null) => {
    const ok = await run(() =>
      api('/admin/featured', { method: 'PUT', json: { type: item.type, id: item.id, until: untilDate } }),
    );
    if (ok) {
      setPick(null);
      setQ('');
      setUntil('');
      await reload();
    }
  };

  return (
    <>
      <PageHeader
        title="Featured listings"
        intro={`Featured listings appear at the top of searches they match, at most ${data.featuredPerPage} per results page, always labelled “Featured”. Paying Featured-plan listings are added automatically; use this page for manual placements.`}
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Panel title={`Featured now (${data.items.length})`}>
          {data.items.length === 0 ? (
            <Empty>No featured listings.</Empty>
          ) : (
            <TableBox minWidth={560}>
              <thead>
                <tr>
                  <Th>Listing</Th>
                  <Th>Plan</Th>
                  <Th>Until</Th>
                  <Th>
                    <span className="sr-only">Actions</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((i) => (
                  <tr key={i.id}>
                    <Td>
                      <p className="font-semibold">{i.name}</p>
                      <p className="text-xs text-muted">
                        {label(i.type)} · {i.district}
                      </p>
                    </Td>
                    <Td>{label(i.planCode ?? '')}</Td>
                    <Td>{i.until ? date(i.until) : 'No end date'}</Td>
                    <Td>
                      <ConfirmButton variant="danger" confirmLabel="Remove" onConfirm={() => set(i, null)}>
                        Remove
                      </ConfirmButton>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableBox>
          )}
        </Panel>
        <Panel title="Feature a listing">
          <div className="space-y-3">
            <FormAlert>{saveError}</FormAlert>
            {pick ? (
              <div className="flex items-center justify-between rounded-[9px] bg-page p-3">
                <span>
                  <strong>{pick.name}</strong>
                  <br />
                  <span className="text-xs text-muted">
                    {label(pick.type)} · {pick.district}
                  </span>
                </span>
                <Button size="icon" variant="ghost" aria-label="Choose another" onClick={() => setPick(null)}>
                  <X className="size-4" aria-hidden />
                </Button>
              </div>
            ) : (
              <>
                <TextField
                  label="Find a verified school or institution"
                  value={q}
                  onChange={setQ}
                  placeholder="Type 2+ letters"
                />
                {found.length > 0 && (
                  <ul className="max-h-60 divide-y divide-line overflow-y-auto rounded-[9px] border border-line">
                    {found.map((f) => (
                      <li key={f.id}>
                        <button
                          type="button"
                          className="min-h-11 w-full px-3 py-2 text-left hover:bg-page"
                          onClick={() => setPick(f)}
                        >
                          {f.name}{' '}
                          <span className="text-xs text-muted">
                            · {label(f.type)} · {f.district}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            <TextField
              label="Featured until"
              type="date"
              value={until}
              onChange={setUntil}
              min={new Date(Date.now() + 864e5).toISOString().slice(0, 10)}
            />
            <Button
              className="w-full"
              disabled={!pick || !until || pending}
              onClick={() => pick && void set(pick, until)}
            >
              {pending ? 'Saving…' : 'Feature listing'}
            </Button>
          </div>
        </Panel>
      </div>
    </>
  );
}

// ───────────────────────── plans & settings ─────────────────────────

interface PlanRow {
  id: string;
  code: 'FREE' | 'STANDARD' | 'FEATURED';
  name: string;
  priceUGX: number;
  periodDays: number;
  features: string[];
  active: boolean;
}
interface Settings {
  commissionRatePct: number;
  featuredPerPage: number;
  pesapalFeeBorneBy: 'PROVIDER' | 'PLATFORM';
  pesapalFeePct: number;
  minPayoutUGX: number;
  passDayUGX: number;
  passWeekUGX: number;
  passMonthUGX: number;
}

export function AdminPlans() {
  const plans = useApi<PlanRow[]>('/admin/plans');
  const settings = useApi<Settings>('/admin/settings');
  if ((plans.loading && !plans.data) || (settings.loading && !settings.data)) return <Loading />;
  if (plans.error || settings.error || !plans.data || !settings.data)
    return <LoadError error={plans.error ?? settings.error} retry={() => void plans.reload()} />;
  return (
    <>
      <PageHeader
        title="Plans & commission"
        intro="Changes apply to new payments only. Every change is written to the audit log."
      />
      <div className="space-y-5">
        <SettingsForm key={JSON.stringify(settings.data)} initial={settings.data} onSaved={settings.reload} />
        <div className="grid gap-5 xl:grid-cols-3">
          {plans.data.map((p) => (
            <PlanForm key={`${p.code}-${p.priceUGX}-${p.name}`} plan={p} onSaved={plans.reload} />
          ))}
        </div>
      </div>
    </>
  );
}

function SettingsForm({ initial, onSaved }: { initial: Settings; onSaved: () => Promise<void> }) {
  const [f, setF] = useState({
    ...initial,
    commissionRatePct: String(initial.commissionRatePct),
    pesapalFeePct: String(initial.pesapalFeePct),
    minPayoutUGX: String(initial.minPayoutUGX),
    featuredPerPage: String(initial.featuredPerPage),
    passDayUGX: String(initial.passDayUGX),
    passWeekUGX: String(initial.passWeekUGX),
    passMonthUGX: String(initial.passMonthUGX),
  });
  const [done, setDone] = useState<string | null>(null);
  const { pending, error, fieldErrors, run } = useSubmit();
  const price = 10_000;
  const commission = Math.round((price * Number(f.commissionRatePct || 0)) / 100);
  const fee = Math.round((price * Number(f.pesapalFeePct || 0)) / 100);
  const provider = price - commission - (f.pesapalFeeBorneBy === 'PROVIDER' ? fee : 0);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setDone(null);
    const ok = await run(() =>
      api('/admin/settings', {
        method: 'PATCH',
        json: {
          ...f,
          minPayoutUGX: f.minPayoutUGX.replace(/[,\s]/g, ''),
          passDayUGX: f.passDayUGX.replace(/[,\s]/g, ''),
          passWeekUGX: f.passWeekUGX.replace(/[,\s]/g, ''),
          passMonthUGX: f.passMonthUGX.replace(/[,\s]/g, ''),
        },
      }),
    );
    if (ok) {
      setDone('Settings saved.');
      await onSaved();
    }
  };
  return (
    <Panel title="Commission & payouts">
      <form onSubmit={save} className="grid gap-4 md:grid-cols-3" noValidate>
        <div className="md:col-span-3">
          <FormAlert>{error}</FormAlert>
        </div>
        <TextField
          label="Commission on paid materials (%)"
          inputMode="decimal"
          value={f.commissionRatePct}
          onChange={(v) => setF({ ...f, commissionRatePct: v })}
          error={fieldErrors.commissionRatePct}
        />
        <TextField
          label="Pesapal fee (%)"
          inputMode="decimal"
          value={f.pesapalFeePct}
          onChange={(v) => setF({ ...f, pesapalFeePct: v })}
          error={fieldErrors.pesapalFeePct}
        />
        <SelectField
          label="Who pays the Pesapal fee"
          value={f.pesapalFeeBorneBy}
          onChange={(v) => setF({ ...f, pesapalFeeBorneBy: v as Settings['pesapalFeeBorneBy'] })}
          options={[
            { value: 'PROVIDER', label: 'Provider (deducted from earnings)' },
            { value: 'PLATFORM', label: 'Platform (from our commission)' },
          ]}
        />
        <TextField
          label="Minimum payout (UGX)"
          inputMode="numeric"
          value={f.minPayoutUGX}
          onChange={(v) => setF({ ...f, minPayoutUGX: v })}
          error={fieldErrors.minPayoutUGX}
        />
        <SelectField
          label="Featured per results page"
          value={f.featuredPerPage}
          onChange={(v) => setF({ ...f, featuredPerPage: v })}
          options={['0', '1', '2', '3'].map((n) => ({ value: n, label: n }))}
        />
        <TextField
          label="Parent pass: day (UGX)"
          inputMode="numeric"
          value={f.passDayUGX}
          onChange={(v) => setF({ ...f, passDayUGX: v })}
          error={fieldErrors.passDayUGX}
        />
        <TextField
          label="Parent pass: week (UGX)"
          inputMode="numeric"
          value={f.passWeekUGX}
          onChange={(v) => setF({ ...f, passWeekUGX: v })}
          error={fieldErrors.passWeekUGX}
        />
        <TextField
          label="Parent pass: month (UGX)"
          inputMode="numeric"
          value={f.passMonthUGX}
          onChange={(v) => setF({ ...f, passMonthUGX: v })}
          error={fieldErrors.passMonthUGX}
        />
        <p className="self-end rounded-[9px] bg-page p-3 text-sm md:col-span-1">
          Example: a {ugx(price)} sale → provider gets <strong>{ugx(provider)}</strong>, platform keeps{' '}
          {ugx(commission - (f.pesapalFeeBorneBy === 'PLATFORM' ? fee : 0))} after the {ugx(fee)} payment fee.
        </p>
        <div className="flex items-center gap-3 md:col-span-3">
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : 'Save settings'}
          </Button>
          <Toast>{done}</Toast>
        </div>
      </form>
    </Panel>
  );
}

function PlanForm({ plan, onSaved }: { plan: PlanRow; onSaved: () => Promise<void> }) {
  const [f, setF] = useState({
    name: plan.name,
    priceUGX: String(plan.priceUGX),
    periodDays: String(plan.periodDays),
    features: plan.features.join('\n'),
    active: plan.active,
  });
  const [done, setDone] = useState<string | null>(null);
  const { pending, error, fieldErrors, run } = useSubmit();
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setDone(null);
    const ok = await run(() =>
      api(`/admin/plans/${plan.code}`, {
        method: 'PUT',
        json: {
          name: f.name,
          priceUGX: f.priceUGX.replace(/[,\s]/g, ''),
          periodDays: f.periodDays,
          active: f.active,
          features: f.features
            .split('\n')
            .map((x) => x.trim())
            .filter(Boolean),
        },
      }),
    );
    if (ok) {
      setDone('Saved.');
      await onSaved();
    }
  };
  return (
    <Panel
      title={
        <span>
          {plan.name} <Badge tone="grey">{plan.code}</Badge>
        </span>
      }
    >
      <form onSubmit={save} className="space-y-3" noValidate>
        <FormAlert>{error}</FormAlert>
        <TextField
          label="Name"
          value={f.name}
          onChange={(v) => setF({ ...f, name: v })}
          error={fieldErrors.name}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="Price (UGX)"
            inputMode="numeric"
            value={f.priceUGX}
            onChange={(v) => setF({ ...f, priceUGX: v })}
            error={fieldErrors.priceUGX}
          />
          <TextField
            label="Period (days)"
            inputMode="numeric"
            value={f.periodDays}
            onChange={(v) => setF({ ...f, periodDays: v })}
            error={fieldErrors.periodDays}
          />
        </div>
        <TextField
          label="Features (one per line)"
          multiline
          rows={5}
          value={f.features}
          onChange={(v) => setF({ ...f, features: v })}
          error={fieldErrors.features}
        />
        <Toggle label="Available to buy" checked={f.active} onChange={(v) => setF({ ...f, active: v })} />
        <div className="flex items-center gap-3">
          <Button type="submit" variant="navy" disabled={pending}>
            {pending ? 'Saving…' : 'Save plan'}
          </Button>
          <Toast>{done}</Toast>
        </div>
      </form>
    </Panel>
  );
}

// ───────────────────────── payouts ─────────────────────────

interface PayoutRow {
  id: string;
  amountUGX: number;
  method: string;
  accountName: string | null;
  number: string;
  status: 'REQUESTED' | 'APPROVED' | 'PAID' | 'REJECTED';
  reference: string | null;
  reason: string | null;
  requestedAt: string;
  approvedAt: string | null;
  paidAt: string | null;
  providerName: string;
  providerPhone: string;
  balanceUGX: number;
}

export function AdminPayouts() {
  const [status, setStatus] = useState('REQUESTED');
  const { data, error, loading, reload } = useApi<PayoutRow[]>(
    `/admin/payouts${status ? `?status=${status}` : ''}`,
  );
  const [action, setAction] = useState<{ row: PayoutRow; kind: 'reject' | 'paid' } | null>(null);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const { pending, error: actError, run } = useSubmit();

  const act = async (
    row: PayoutRow,
    kind: 'approve' | 'reject' | 'paid',
    extra: Record<string, string> = {},
  ) => {
    setMsg(null);
    const ok = await run(() => api(`/admin/payouts/${row.id}/${kind}`, { method: 'POST', json: extra }));
    if (ok) {
      setMsg(
        kind === 'approve'
          ? `Approved. Now send ${ugx(row.amountUGX)} to ${row.number}, then mark it paid.`
          : kind === 'paid'
            ? 'Marked as paid. The provider was notified.'
            : 'Rejected. The amount was returned to the provider balance.',
      );
      setAction(null);
      setText('');
      await reload();
    }
  };

  return (
    <>
      <PageHeader
        title="Payouts"
        intro="1. Approve the request. 2. Send the money by Mobile Money or bank. 3. Mark it paid with the transaction reference."
      />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {['REQUESTED', 'APPROVED', 'PAID', 'REJECTED', ''].map((s) => (
          <Button
            key={s || 'all'}
            size="sm"
            variant={status === s ? 'navy' : 'outline'}
            aria-pressed={status === s}
            onClick={() => setStatus(s)}
          >
            {s ? label(s) : 'All'}
          </Button>
        ))}
      </div>
      <FormAlert>{actError}</FormAlert>
      <Toast>{msg}</Toast>
      {action && (
        <Panel
          title={
            action.kind === 'paid'
              ? `Mark ${ugx(action.row.amountUGX)} to ${action.row.providerName} as paid`
              : `Reject payout to ${action.row.providerName}`
          }
          className="my-4"
        >
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void act(
                action.row,
                action.kind,
                action.kind === 'paid' ? { reference: text } : { reason: text },
              );
            }}
          >
            <TextField
              label={action.kind === 'paid' ? 'Transaction reference' : 'Reason (sent to the provider)'}
              value={text}
              onChange={setText}
              className="min-w-64 flex-1"
            />
            <Button
              type="submit"
              variant={action.kind === 'paid' ? 'primary' : 'danger'}
              disabled={pending || text.trim().length < (action.kind === 'paid' ? 3 : 5)}
            >
              {action.kind === 'paid' ? 'Mark paid' : 'Reject'}
            </Button>
            <Button variant="outline" onClick={() => setAction(null)}>
              Cancel
            </Button>
          </form>
        </Panel>
      )}
      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <LoadError error={error} retry={reload} />
      ) : data.length === 0 ? (
        <Panel>
          <Empty>No payouts here.</Empty>
        </Panel>
      ) : (
        <TableBox minWidth={900}>
          <thead>
            <tr>
              <Th>Requested</Th>
              <Th>Provider</Th>
              <Th>Amount</Th>
              <Th>Send to</Th>
              <Th>Status</Th>
              <Th>
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {data.map((p) => (
              <tr key={p.id}>
                <Td>{dateTime(p.requestedAt)}</Td>
                <Td>
                  <p className="font-semibold">{p.providerName}</p>
                  <p className="text-xs text-muted">{p.providerPhone}</p>
                </Td>
                <Td className="font-semibold whitespace-nowrap">{ugx(p.amountUGX)}</Td>
                <Td>
                  {label(p.method)}: {p.number}
                  {p.accountName && <p className="text-xs text-muted">{p.accountName}</p>}
                </Td>
                <Td>
                  <Badge status={p.status}>{label(p.status)}</Badge>
                  {p.reference && <p className="mt-1 text-xs tabular-nums">{p.reference}</p>}
                  {p.reason && <p className="mt-1 text-xs text-muted">{p.reason}</p>}
                </Td>
                <Td>
                  <span className="inline-flex flex-wrap gap-1">
                    {p.status === 'REQUESTED' && (
                      <Button
                        size="sm"
                        variant="navy"
                        disabled={pending}
                        onClick={() => void act(p, 'approve')}
                      >
                        Approve
                      </Button>
                    )}
                    {p.status === 'APPROVED' && (
                      <Button
                        size="sm"
                        disabled={pending}
                        onClick={() => setAction({ row: p, kind: 'paid' })}
                      >
                        Mark paid
                      </Button>
                    )}
                    {(p.status === 'REQUESTED' || p.status === 'APPROVED') && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setAction({ row: p, kind: 'reject' })}
                      >
                        Reject
                      </Button>
                    )}
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableBox>
      )}
    </>
  );
}

// ───────────────────────── reports ─────────────────────────

const REPORTS = [
  ['listings', 'Listings', 'All schools and institutions with status, plan, district, views and enquiries.'],
  ['enquiries', 'Enquiries', 'Enquiries per listing with reply rate and response time.'],
  ['sales', 'Material sales', 'Every paid material sale with commission, fee and provider earnings.'],
  ['payouts', 'Payouts', 'Payout requests and what was paid.'],
  ['subscriptions', 'Subscriptions', 'Plan payments by schools and institutions.'],
  ['searches', 'Searches', 'Top searches and searches with no results.'],
  [
    'reconciliation',
    'Payment reconciliation',
    'Every Pesapal payment next to its order and earnings, with a check column for anything that does not add up.',
  ],
] as const;

export function AdminReports() {
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState(new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10));
  const [to, setTo] = useState(today);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const download = async (name: string, format: 'csv' | 'pdf') => {
    setErr(null);
    setBusy(`${name}-${format}`);
    try {
      const url = `${API_URL}/admin/reports/${name}?from=${from}&to=${to}&format=${format}`;
      let res = await fetch(url, { credentials: 'include' });
      if (
        res.status === 401 &&
        (await fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })).ok
      )
        res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error(`Could not build the report (${res.status})`);
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${name}-${from}-to-${to}.${format}`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Download failed');
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Reports"
        intro="Download as CSV (opens in Excel) or PDF. Dates are in Kampala time."
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <TextField label="From" type="date" value={from} onChange={setFrom} max={to} />
        <TextField label="To" type="date" value={to} onChange={setTo} min={from} max={today} />
      </div>
      <FormAlert>{err}</FormAlert>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {REPORTS.map(([key, title, text]) => (
          <Panel key={key} title={title}>
            <p className="mb-3 text-sm text-muted">{text}</p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="navy"
                disabled={Boolean(busy)}
                onClick={() => void download(key, 'csv')}
              >
                <Download className="size-4" aria-hidden /> {busy === `${key}-csv` ? 'Preparing…' : 'CSV'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={Boolean(busy)}
                onClick={() => void download(key, 'pdf')}
              >
                <Download className="size-4" aria-hidden /> {busy === `${key}-pdf` ? 'Preparing…' : 'PDF'}
              </Button>
            </div>
          </Panel>
        ))}
      </div>
    </>
  );
}

// ───────────────────────── audit ─────────────────────────

interface AuditRow {
  id: string;
  entity: string;
  entityId: string;
  action: string;
  before: unknown;
  after: unknown;
  reason: string | null;
  createdAt: string;
  actorName: string;
  actorRole: string | null;
}

export function AdminAudit() {
  const [entity, setEntity] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({
    ...(entity && { entity }),
    ...(action && { action }),
    page: String(page),
  });
  const { data, error, loading, reload } = useApi<Paged<AuditRow> & { entities: string[] }>(
    `/admin/audit?${qs}`,
  );
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <PageHeader title="Audit log" intro="Every change made by admins, owners and providers. Read-only." />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SelectField
          label="Entity"
          value={entity}
          onChange={(v) => {
            setEntity(v);
            setPage(1);
          }}
          placeholder="All"
          options={(data?.entities ?? []).map((e) => ({ value: e, label: e }))}
        />
        <TextField
          label="Action contains"
          value={action}
          onChange={(v) => {
            setAction(v);
            setPage(1);
          }}
          placeholder="e.g. approve"
        />
      </div>
      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <LoadError error={error} retry={reload} />
      ) : (
        <Panel title={`${data.total.toLocaleString()} entries`}>
          <TableBox minWidth={760}>
            <thead>
              <tr>
                <Th>When</Th>
                <Th>Who</Th>
                <Th>What</Th>
                <Th>Details</Th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r.id} className="align-top">
                  <Td className="whitespace-nowrap">{dateTime(r.createdAt)}</Td>
                  <Td>
                    {r.actorName}
                    {r.actorRole && <p className="text-xs text-muted">{label(r.actorRole)}</p>}
                  </Td>
                  <Td>
                    <strong>{r.action.replace(/_/g, ' ')}</strong> · {r.entity}
                    <p className="text-xs tabular-nums text-muted">{r.entityId}</p>
                    {r.reason && <p className="text-xs">“{r.reason}”</p>}
                  </Td>
                  <Td>
                    {Boolean(r.before ?? r.after) && (
                      <>
                        <Button
                          size="sm"
                          variant="link"
                          aria-expanded={open === r.id}
                          onClick={() => setOpen(open === r.id ? null : r.id)}
                        >
                          {open === r.id ? 'Hide' : 'Show'} changes
                        </Button>
                        {open === r.id && (
                          <pre className="mt-1 max-h-64 max-w-md overflow-auto rounded-md bg-page p-2 text-xs">
                            {JSON.stringify({ before: r.before, after: r.after }, null, 2)}
                          </pre>
                        )}
                      </>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableBox>
          <Pager page={data.page} total={data.total} size={data.pageSize} onPage={setPage} />
        </Panel>
      )}
    </>
  );
}

// ───────────────────────── search analytics ─────────────────────────

interface SearchData {
  totals: { searches: number; sessions: number; zero: number; clicked: number; avg_ms: number } | undefined;
  top: { query: string; category: string; searches: number; avg_results: number; clicks: number }[];
  zero: { query: string; category: string; searches: number; last: string }[];
  filters: { filter: string; uses: number }[];
  byCategory: { category: string; searches: number }[];
}

export function AdminSearch() {
  const [days, setDays] = useState('30');
  const { data, error, loading, reload } = useApi<SearchData>(`/admin/search-analytics?days=${days}`);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : EMPTY);
  return (
    <>
      <PageHeader
        title="Search analytics"
        intro="What people look for, and what they cannot find. Zero-result searches show where to recruit listings."
        actions={
          <SelectField
            label="Period"
            value={days}
            onChange={setDays}
            options={[
              { value: '7', label: 'Last 7 days' },
              { value: '30', label: 'Last 30 days' },
              { value: '90', label: 'Last 90 days' },
            ]}
          />
        }
      />
      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <LoadError error={error} retry={reload} />
      ) : (
        <div className="space-y-5">
          <KpiGrid>
            <Kpi
              label="Searches"
              value={(data.totals?.searches ?? 0).toLocaleString()}
              hint={`${(data.totals?.sessions ?? 0).toLocaleString()} visitors`}
            />
            <Kpi label="No results" value={pct(data.totals?.zero ?? 0, data.totals?.searches ?? 0)} />
            <Kpi
              label="Clicked a result"
              value={pct(data.totals?.clicked ?? 0, data.totals?.searches ?? 0)}
            />
            <Kpi label="Average speed" value={`${data.totals?.avg_ms ?? 0} ms`} />
          </KpiGrid>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="By category">
              <BarChart
                label="Searches by category"
                data={data.byCategory.map((c) => ({ label: label(c.category), value: c.searches }))}
              />
            </Panel>
            <Panel title="Most used filters">
              {data.filters.length === 0 ? (
                <Empty>No filters used yet.</Empty>
              ) : (
                <BarChart
                  label="Filter use"
                  data={data.filters.slice(0, 10).map((f) => ({ label: f.filter, value: f.uses }))}
                />
              )}
            </Panel>
            <Panel title="Top searches">
              <QueryTable
                rows={data.top.map((t) => [
                  t.query,
                  label(t.category),
                  t.searches,
                  pct(t.clicks, t.searches),
                ])}
                head={['Search', 'Category', 'Times', 'Clicked']}
              />
            </Panel>
            <Panel title="Searches with no results">
              <QueryTable
                rows={data.zero.map((z) => [z.query, label(z.category), z.searches, date(z.last)])}
                head={['Search', 'Category', 'Times', 'Last']}
              />
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}

function QueryTable({ rows, head }: { rows: (string | number)[][]; head: string[] }) {
  if (rows.length === 0) return <Empty>Nothing yet.</Empty>;
  return (
    <TableBox minWidth={420}>
      <thead>
        <tr>
          {head.map((h) => (
            <Th key={h}>{h}</Th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <Td key={j} className={j === 0 ? 'font-semibold' : undefined}>
                {c}
              </Td>
            ))}
          </tr>
        ))}
      </tbody>
    </TableBox>
  );
}

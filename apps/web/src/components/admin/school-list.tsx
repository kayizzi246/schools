'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Banknote,
  Clock,
  Download,
  ExternalLink,
  ImageOff,
  Pencil,
  PhoneOff,
  Plus,
  School,
  Search,
  Trash2,
  Upload,
  UserRoundX,
  X,
  type LucideIcon,
} from 'lucide-react';
import { PLAN_NAMES, type ListingPlanCode } from '@edu/shared';
import { LogoImg } from '@/components/ui/logo-img';
import { Dropdown } from '@/components/dashboard/dropdown';
import { Empty, Loading, LoadError, Meter, PageHeader } from '@/components/dashboard/ui';
import { FormAlert } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ADMIN_SCHOOLS } from '@/lib/acting';
import { label, ugx } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { downloadFile } from '@/lib/download';
import { DownloadNumbers } from './download-numbers';
import { cn } from '@/lib/utils';
import { Pager } from './admin-pages';
import { DeleteListing } from './delete-listing';
import { PauseListing } from './pause-listing';

type Missing = 'fees' | 'photos' | 'phone' | 'team';
interface Row {
  id: string;
  schoolNo: number;
  name: string;
  slug: string;
  type: string | null;
  status: string;
  planCode: string;
  phone: string | null;
  minFeeUGX: number | null;
  profileScore: number;
  hasPendingChanges: boolean;
  district: string;
  imageUrl: string | null;
  photos: number;
  team: number;
}
interface List {
  total: number;
  page: number;
  pageSize: number;
  counts: { all: number; live: number; missing: Record<Missing, number> };
  items: Row[];
}

const GAPS: { key: Missing; label: string; icon: LucideIcon; section: string }[] = [
  { key: 'fees', label: 'No fees', icon: Banknote, section: 'fees' },
  { key: 'photos', label: 'No photos', icon: ImageOff, section: 'photos' },
  { key: 'phone', label: 'No phone', icon: PhoneOff, section: 'profile' },
  { key: 'team', label: 'No owner', icon: UserRoundX, section: 'staff' },
];
const has = (s: Row, k: Missing) =>
  k === 'fees'
    ? s.minFeeUGX !== null
    : k === 'photos'
      ? s.photos > 0
      : k === 'phone'
        ? !!s.phone
        : s.team > 0;

const FILTERS = ['q', 'district', 'status', 'missing', 'sort'] as const;
type Filters = Record<(typeof FILTERS)[number], string>;

/** Every school, to find and edit (owner, 2026-12-28). The filters stay in the address: Back returns to the same list. */
export function AdminSchools() {
  const params = useSearchParams();
  const [f, setF] = useState<Filters>(
    () => Object.fromEntries(FILTERS.map((k) => [k, params.get(k) ?? ''])) as Filters,
  );
  const [page, setPage] = useState(() => Math.max(1, Number(params.get('page')) || 1));
  const [q, setQ] = useState(f.q);
  const set = (part: Partial<Filters>) => {
    setF((now) => ({ ...now, ...part }));
    setPage(1);
  };
  // Search by itself a moment after the last letter.
  useEffect(() => {
    if (q.trim() === f.q) return;
    const t = setTimeout(() => set({ q: q.trim() }), 300);
    return () => clearTimeout(t);
  }, [q, f.q]);

  const query = new URLSearchParams(
    [...Object.entries(f), ['page', page > 1 ? String(page) : '']].filter(([, v]) => v) as [string, string][],
  ).toString();
  useEffect(() => {
    window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
  }, [query]);
  const { data, error, loading, reload } = useApi<List>(`/admin/schools${query ? `?${query}` : ''}`);
  const lists = useApi<{ districts: { slug: string; name: string }[] }>('/lists');
  const [gone, setGone] = useState<Row | null>(null);
  // The schools of the list (all, or those of the filters) with everything about them, to fill in and upload again.
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const download = async () => {
    setSaving(true);
    setFailed(false);
    const day = new Date().toISOString().slice(0, 10);
    await downloadFile(`/admin/schools/export${query ? `?${query}` : ''}`, `schools-${day}.xlsx`).catch(() =>
      setFailed(true),
    );
    setSaving(false);
  };
  const filtered = FILTERS.some((k) => k !== 'sort' && f[k]);

  return (
    <>
      <PageHeader
        title="Schools"
        intro="Find a school and edit everything on its page."
        actions={
          <>
            <DownloadNumbers query={query} label={filtered ? 'These numbers (Excel)' : 'Schools & numbers'} />
            <Button variant="outline" onClick={() => void download()} disabled={saving || !data?.total}>
              <Download className="size-4" aria-hidden />
              {saving ? 'Preparing…' : filtered ? 'These, all details' : 'All details (Excel)'}
            </Button>
            <Link href={`${ADMIN_SCHOOLS}/upload`} className={buttonVariants({ variant: 'outline' })}>
              <Upload className="size-4" aria-hidden /> Upload
            </Link>
            <Link href={`${ADMIN_SCHOOLS}/new`} className={buttonVariants()}>
              <Plus className="size-4" aria-hidden /> Add a school
            </Link>
          </>
        }
      />

      {failed && <FormAlert>The file did not come. Check your connection and try again.</FormAlert>}

      {/* What is still missing: each card shows only those schools. */}
      <div role="group" aria-label="Show schools" className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <GapCard
          icon={School}
          label="All schools"
          n={data?.counts.all}
          hint={data ? `${data.counts.live.toLocaleString()} live` : undefined}
          on={!f.missing}
          onClick={() => set({ missing: '' })}
          className="max-md:col-span-2"
        />
        {GAPS.map((g) => (
          <GapCard
            key={g.key}
            icon={g.icon}
            label={g.label}
            n={data?.counts.missing[g.key]}
            on={f.missing === g.key}
            onClick={() => set({ missing: f.missing === g.key ? '' : g.key })}
          />
        ))}
      </div>

      <div className="mt-5 mb-4 grid grid-cols-2 gap-2.5 lg:grid-cols-[minmax(0,1fr)_190px_170px_190px]">
        <form
          role="search"
          className="relative max-lg:col-span-2"
          onSubmit={(e) => {
            e.preventDefault();
            set({ q: q.trim() });
          }}
        >
          <label htmlFor="schools-q" className="sr-only">
            Search schools
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            id="schools-q"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Name, school ID or phone"
            className="pl-11"
          />
        </form>
        <Dropdown
          aria-label="District"
          value={f.district}
          onChange={(v) => set({ district: v })}
          placeholder="All districts"
          options={(lists.data?.districts ?? []).map((d) => ({ value: d.slug, label: d.name }))}
        />
        <Dropdown
          aria-label="Status"
          value={f.status}
          onChange={(v) => set({ status: v })}
          placeholder="Any status"
          options={[
            { value: 'VERIFIED', label: 'Live' },
            { value: 'PENDING', label: 'Waiting' },
            { value: 'DRAFT', label: 'Draft' },
            { value: 'REJECTED', label: 'Rejected' },
            { value: 'SUSPENDED', label: 'Paused' },
          ]}
        />
        <Dropdown
          aria-label="Order"
          className="max-lg:col-span-2"
          value={f.sort || 'updated'}
          onChange={(v) => set({ sort: v === 'updated' ? '' : v })}
          options={[
            { value: 'updated', label: 'Last changed' },
            { value: 'incomplete', label: 'Least complete' },
            { value: 'name', label: 'Name A to Z' },
          ]}
        />
      </div>

      {error ? (
        <LoadError error={error} retry={reload} />
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <p
            className="mb-3 flex min-h-8 flex-wrap items-center gap-x-3 text-[14.5px] text-muted"
            aria-live="polite"
          >
            <span className="tabular-nums">
              {data.total.toLocaleString()} {data.total === 1 ? 'school' : 'schools'}
            </span>
            {filtered && (
              <button
                type="button"
                className="inline-flex min-h-8 cursor-pointer items-center gap-1 font-semibold text-orange-text"
                onClick={() => {
                  setQ('');
                  set({ q: '', district: '', status: '', missing: '' });
                }}
              >
                <X className="size-4" aria-hidden /> Clear filters
              </button>
            )}
          </p>
          {data.items.length === 0 ? (
            <Empty icon={School}>{filtered ? 'No school matches.' : 'No schools yet.'}</Empty>
          ) : (
            <ul
              aria-label="Schools"
              className={cn('space-y-2.5 transition-opacity', loading && 'opacity-60')}
            >
              {data.items.map((s) => (
                <SchoolRow key={s.id} s={s} onDelete={() => setGone(s)} onChanged={() => void reload()} />
              ))}
            </ul>
          )}
          <Pager page={data.page} total={data.total} size={data.pageSize} onPage={setPage} />
        </>
      )}
      {gone && (
        <DeleteListing
          kind="school"
          listing={{ ...gone, note: `No. ${gone.schoolNo}` }}
          onClose={() => setGone(null)}
          onDeleted={() => {
            setGone(null);
            // The last one on this page: go back a page, which loads the list again by itself.
            if (page > 1 && data?.items.length === 1) setPage(page - 1);
            else void reload();
          }}
        />
      )}
    </>
  );
}

function GapCard({
  icon: Icon,
  label: text,
  n,
  hint,
  on,
  onClick,
  className,
}: {
  icon: LucideIcon;
  label: string;
  n?: number;
  hint?: string;
  on: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'dash-card gap-card cursor-pointer p-4 text-left max-md:flex max-md:min-h-14 max-md:items-center max-md:justify-between max-md:gap-2 max-md:px-3.5 max-md:py-2.5',
        className,
      )}
    >
      <span className="flex items-center gap-2 text-[14.5px] font-semibold text-muted">
        <Icon className="size-[18px]" aria-hidden /> {text}
      </span>
      <span className="mt-2 flex items-baseline gap-2 max-md:mt-0">
        <span className="text-[21px] md:text-[28px] leading-none font-extrabold tracking-[-0.03em] text-ink tabular-nums">
          {n === undefined ? '…' : n.toLocaleString()}
        </span>
        {hint && <span className="text-[13.5px] text-muted">{hint}</span>}
      </span>
    </button>
  );
}

function SchoolRow({ s, onDelete, onChanged }: { s: Row; onDelete: () => void; onChanged: () => void }) {
  const live = s.status === 'VERIFIED';
  const edit = `${ADMIN_SCHOOLS}/${s.id}`;
  const gaps = GAPS.filter((g) => !has(s, g.key));
  return (
    <li className="dash-card flex flex-wrap items-center gap-x-5 gap-y-3 p-3 md:p-4">
      <div className="flex min-w-0 flex-1 basis-72 items-center gap-3.5">
        <span className="dash-tint grid size-14 shrink-0 place-items-center overflow-hidden rounded-[14px]">
          {s.imageUrl ? (
            <LogoImg
              src={s.imageUrl}
              size={48}
              lazy
              className={/\/logo\//.test(s.imageUrl) ? 'bg-white p-0.5' : 'object-cover'}
            />
          ) : (
            <School className="size-6" aria-hidden />
          )}
        </span>
        <div className="min-w-0">
          <h2 className="text-[16.5px] leading-snug font-bold break-words text-ink">{s.name}</h2>
          <p className="mt-0.5 text-[13.5px] text-muted">
            <span className="tabular-nums">No. {s.schoolNo}</span> · {s.district}
            {s.minFeeUGX !== null && <> · from {ugx(s.minFeeUGX)}</>}
          </p>
          <p className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge status={s.status}>{live ? 'Live' : label(s.status)}</Badge>
            {s.planCode !== 'FREE' && (
              <Badge tone="purple">{PLAN_NAMES[s.planCode as ListingPlanCode] ?? s.planCode}</Badge>
            )}
            {s.hasPendingChanges && (
              <Badge tone="blue">
                <Clock className="size-3" aria-hidden /> Changes to check
              </Badge>
            )}
          </p>
        </div>
      </div>

      <div className="w-full md:w-60">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <Meter value={s.profileScore} label={`${s.name}: page complete`} />
          </div>
          <span className="text-[13.5px] font-bold text-ink tabular-nums">{s.profileScore}%</span>
        </div>
        {gaps.length > 0 && (
          <p className="mt-1.5 flex flex-wrap gap-x-4 text-[13.5px] max-md:mt-0 max-md:-mb-1.5">
            {gaps.map((g) => (
              <Link
                key={g.key}
                href={`${edit}/${g.section}`}
                className="inline-flex min-h-7 items-center gap-1 font-medium max-md:min-h-11 text-orange-text hover:underline"
              >
                <g.icon className="size-3.5" aria-hidden /> {g.label}
                <span className="sr-only">: {s.name}</span>
              </Link>
            ))}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2 max-md:w-full">
        <Link href={`${edit}/profile`} className={cn(buttonVariants(), 'min-h-11 max-md:flex-1')}>
          <Pencil className="size-4" aria-hidden /> Edit<span className="sr-only"> {s.name}</span>
        </Link>
        {live && (
          <Link
            href={`/schools/${s.slug}`}
            target="_blank"
            title="View page"
            className={cn(buttonVariants({ variant: 'outline' }), 'min-h-11')}
          >
            <ExternalLink className="size-4" aria-hidden />
            <span className="md:sr-only">View</span>
            <span className="sr-only"> {s.name}</span>
          </Link>
        )}
        <PauseListing kind="schools" listing={s} onChanged={onChanged} />
        <Button
          variant="outline"
          size="icon"
          title="Delete"
          aria-label={`Delete ${s.name}`}
          className="shrink-0 text-bad hover:text-bad"
          onClick={onDelete}
        >
          <Trash2 className="size-4" aria-hidden />
        </Button>
      </div>
    </li>
  );
}

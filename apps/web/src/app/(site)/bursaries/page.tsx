import { CLAIM_LIST } from '@/components/layout/claim-list';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  HandCoins,
  Lock,
  MapPin,
  School,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { BURSARY_LEVELS, bursarySearchSchema, label, type BursaryLevel } from '@edu/shared';
import { UnlockButton } from '@/components/access/unlock-button';
import { GlowBand } from '@/components/layout/glow-band';
import { BursaryQuery } from '@/components/search/bursary-query';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { coverText } from '@/lib/bursary';
import { date } from '@/lib/format';
import { flatten, getLists } from '@/lib/search-data';
import { hasFilters } from '@/lib/seo';
import { serverApi } from '@/lib/server-api';
import { DropdownInput } from '@/components/dashboard/dropdown';
import { cn } from '@/lib/utils';

type SP = Promise<Record<string, string | string[] | undefined>>;

interface Bursary {
  id: string;
  title: string;
  levels: string[];
  cover: 'FULL' | 'PARTIAL';
  percentOff: number | null;
  amountUGX: number | null;
  places: number | null;
  deadline: string | null;
  /** Null without a pass, like the provider. */
  eligibility: string | null;
  howToApply: string | null;
  provider: {
    kind: 'school' | 'institution';
    verified: boolean;
    name: string;
    slug: string;
    district: string;
    logoUrl: string | null;
    imageUrl: string | null;
  } | null;
}
interface Result {
  /** No pass: the API left out who gives each bursary, who can apply and how. */
  locked: boolean;
  total: number;
  page: number;
  pageSize: number;
  levelCounts: Record<BursaryLevel, number>;
  /** Matches with every level (the "All levels" chip). */
  allCount: number;
  items: Bursary[];
}

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const p = flatten(await searchParams);
  const filtered = hasFilters(p);
  return {
    title: 'Bursaries & scholarships in Uganda',
    description:
      'Bursaries and scholarships from verified schools, universities and colleges in Uganda: who can apply, what they cover and the deadline.',
    alternates: filtered ? undefined : { canonical: '/bursaries' },
    robots: { index: !filtered, follow: true },
  };
}

const DAY = 86_400_000;
function deadlineText(d: string | null) {
  if (!d) return { label: 'Deadline', short: 'Open all year', soon: false };
  const days = Math.ceil((new Date(d).getTime() + DAY - Date.now()) / DAY);
  const left = days <= 1 ? 'last day' : `${days} days left`;
  return { label: `Apply by · ${left}`, short: date(d), soon: days <= 14 };
}

/** Public bursaries directory: checked bursaries from verified schools and institutions that are still open. */
export default async function BursariesPage({ searchParams }: { searchParams: SP }) {
  const raw = flatten(await searchParams);
  const p = bursarySearchSchema.parse(raw);
  const qs = new URLSearchParams(
    Object.entries({ ...p, page: String(p.page) }).filter((e): e is [string, string] => !!e[1]),
  );
  const [data, lists] = await Promise.all([
    serverApi<Result>(`/bursaries?${qs}`, { auth: true }),
    getLists(),
  ]);
  const link = (patch: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({
      q: p.q,
      district: p.district,
      cover: p.cover,
      level: p.level,
      ...patch,
    }))
      if (v) u.set(k, v);
    const s = u.toString();
    return s ? `/bursaries?${s}` : '/bursaries';
  };
  const filtered = Boolean(p.q || p.district || p.cover || p.level);
  const all = data?.allCount ?? 0;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  const from = data ? (data.page - 1) * data.pageSize : 0;

  return (
    <>
      {/* Dark band like the schools and universities pages: level switch (with counts), title, one line. */}
      <GlowBand>
        <div className="container-page py-4 md:py-7 md:text-center">
          <nav
            aria-label="Level"
            className="flex gap-1 overflow-x-auto rounded-[14px] bg-white/[.06] p-1 ring-1 ring-white/10 [scrollbar-width:none] md:mx-auto md:inline-flex md:max-w-full md:rounded-full"
          >
            {[undefined, ...BURSARY_LEVELS].map((l) => {
              const on = p.level === l;
              const n = l ? (data?.levelCounts[l] ?? 0) : all;
              return (
                <Link
                  key={l ?? 'all'}
                  href={link({ level: l, page: undefined })}
                  aria-current={on ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-[13.5px] font-semibold whitespace-nowrap transition-colors md:min-h-9 md:rounded-full md:px-4 md:text-[14px]',
                    on ? 'bg-[#2a7a4f] text-white' : 'text-white/85 hover:bg-white/10 hover:text-white',
                  )}
                >
                  {l ? label(l) : 'All levels'}
                  {n > 0 && (
                    <span
                      className={cn(
                        'rounded-full px-1.5 text-[12px] leading-[18px] tabular-nums',
                        on ? 'bg-white/20' : 'bg-white/10',
                      )}
                    >
                      {n}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
          <h1 className="mt-4 text-[24px] leading-tight font-[800] tracking-[-0.025em] text-white md:text-[34px]">
            {p.level ? `${label(p.level)} bursaries` : 'Bursaries & scholarships'}
          </h1>
          <p className="mt-1.5 max-w-2xl text-[15px] text-white/85 md:mx-auto md:text-[16px]">
            Half or full, from verified schools.
          </p>
        </div>
      </GlowBand>

      {/* Full-width white search bar that sticks under the header, like the other directories. */}
      <div className="sticky top-[var(--header-offset)] z-30 border-b border-line bg-white">
        <div className="container-wide py-3 md:py-3.5">
          {/* md up: the same joined bar as the schools and universities search (owner, 2026-12-28). */}
          <form
            action="/bursaries"
            className="flex flex-col gap-2 md:flex-row md:items-center md:rounded-[16px] md:border md:border-[#cfd9d3] md:bg-white md:p-1.5"
          >
            {p.level && <input type="hidden" name="level" value={p.level} />}
            <div className="relative min-w-0 md:flex-[1_1_320px]">
              <label htmlFor="bursary-q" className={fieldLabel}>
                <Search className="size-3.5 text-navy" aria-hidden />
                Search by name
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted md:hidden"
                  aria-hidden
                />
                <BursaryQuery
                  id="bursary-q"
                  defaultValue={p.q}
                  className={cn(
                    box,
                    'pl-11 placeholder:font-extrabold placeholder:text-[#111111] md:pl-3 md:placeholder:font-[600] [&::-webkit-search-cancel-button]:appearance-none',
                  )}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 md:contents">
              <div className="relative md:w-[210px]">
                <label htmlFor="bursary-district" className={fieldLabel}>
                  <MapPin className="size-3.5 text-navy" aria-hidden />
                  District
                </label>
                <DropdownInput
                  key={`d-${p.district}`}
                  id="bursary-district"
                  name="district"
                  defaultValue={p.district}
                  placeholder="All districts"
                  className="dd-pill dd-seg"
                  options={lists.districts.map((d) => ({ value: d.slug, label: d.name }))}
                />
              </div>
              <div className="relative md:w-[190px]">
                <label htmlFor="bursary-cover" className={fieldLabel}>
                  <HandCoins className="size-3.5 text-navy" aria-hidden />
                  Covers
                </label>
                <DropdownInput
                  key={`c-${p.cover}`}
                  id="bursary-cover"
                  name="cover"
                  defaultValue={p.cover}
                  placeholder="Any cover"
                  className="dd-pill dd-seg"
                  options={[
                    { value: 'FULL', label: 'Full fees' },
                    { value: 'PARTIAL', label: 'Part of fees' },
                  ]}
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-navy px-5 text-[16px] font-[600] text-white md:h-[54px] md:rounded-[10px] md:text-[15px] xl:px-6 transition-colors hover:bg-navy-deep focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/30 focus-visible:outline-none"
            >
              <Search className="size-[18px]" aria-hidden /> Search
            </button>
          </form>
        </div>
      </div>

      <div className="container-wide list-y">
        <h2 className="sr-only">
          {p.level ? `${label(p.level)} bursaries` : 'Open bursaries'} ({data?.total ?? 0})
        </h2>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-5">
          <div className="min-w-0 space-y-3">
            {(p.q || p.district || p.cover) && (
              <div className="flex flex-wrap items-center gap-2">
                {p.q && <Chip href={link({ q: undefined, page: undefined })}>“{p.q}”</Chip>}
                {p.district && (
                  <Chip href={link({ district: undefined, page: undefined })}>
                    {lists.districts.find((d) => d.slug === p.district)?.name ?? p.district}
                  </Chip>
                )}
                {p.cover && (
                  <Chip href={link({ cover: undefined, page: undefined })}>
                    {p.cover === 'FULL' ? 'Full fees' : 'Part of fees'}
                  </Chip>
                )}
                <Link
                  href={link({ q: undefined, district: undefined, cover: undefined, page: undefined })}
                  className="inline-flex min-h-10 items-center px-2 text-[15px] font-semibold text-navy hover:underline"
                >
                  Clear all
                </Link>
              </div>
            )}

            {!data ? (
              <p className="rounded-[16px] p-5 text-muted ring-1 ring-[#e3e8ee]">
                Bursaries could not be loaded. Please try again in a moment.
              </p>
            ) : data.items.length === 0 ? (
              <div className="rounded-[16px] p-6 text-center ring-1 ring-[#e3e8ee]">
                <HandCoins className="mx-auto size-10 text-muted" aria-hidden />
                <p className="mt-3 text-xl font-bold text-ink">
                  {filtered ? 'No open bursaries match' : 'No bursaries are open right now'}
                </p>
                <p className="mt-1 text-muted">
                  {filtered
                    ? 'Try another level or district, or clear the search.'
                    : 'Check again soon, or ask a school.'}
                </p>
                <Link
                  href={filtered ? '/bursaries' : '/schools'}
                  className="mt-3 inline-flex min-h-11 items-center font-semibold text-navy underline"
                >
                  {filtered ? 'See all bursaries' : 'Find a school to ask'}
                </Link>
              </div>
            ) : (
              <>
                {/* Green header row, like the schools list */}
                <div
                  aria-hidden
                  className={cn(
                    'grid gap-x-3 rounded-[12px] bg-navy px-3 py-2 text-xs font-semibold tracking-wide text-white uppercase max-xl:hidden',
                    COLS,
                  )}
                >
                  <span className="text-center">#</span>
                  <span>Bursary</span>
                  <span>Covers</span>
                  <span>Details</span>
                  <span>Deadline</span>
                  <span className="text-center">Actions</span>
                </div>
                <ol className="space-y-2" aria-label="Bursaries">
                  {data.items.map((b, i) => {
                    const dl = deadlineText(b.deadline);
                    const href = b.provider
                      ? `/${b.provider.kind === 'school' ? 'schools' : 'institutions'}/${b.provider.slug}`
                      : null;
                    return (
                      <li key={b.id}>
                        <article className="rounded-[16px] bg-white text-ink ring-1 ring-[#e3e8ee]">
                          <div
                            className={cn(
                              "grid items-center gap-x-3 px-2.5 py-1.5 max-xl:grid-cols-[minmax(0,1fr)_auto] max-xl:gap-y-1 max-xl:[grid-template-areas:'name_name'_'facts_facts'_'cover_act'] xl:px-3 xl:py-1.5",
                              COLS,
                            )}
                          >
                            <div className="flex items-center justify-center max-xl:hidden">
                              <span className="inline-flex size-8 items-center justify-center rounded-full bg-page text-[14px] font-extrabold text-navy">
                                {from + i + 1}
                              </span>
                            </div>

                            {/* Logo, title, provider */}
                            <div className="flex min-w-0 items-center gap-3 max-xl:[grid-area:name]">
                              <div className="size-16 shrink-0 overflow-hidden rounded-[12px] bg-white ring-1 ring-black/5 xl:size-16">
                                {b.provider?.logoUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element -- small logo from storage
                                  <img
                                    src={b.provider.logoUrl}
                                    alt=""
                                    className="h-full w-full object-contain p-1.5"
                                  />
                                ) : data.locked ? (
                                  <span className="grid h-full place-items-center bg-[#f1f7f3] text-navy">
                                    <Lock className="size-6" aria-hidden />
                                  </span>
                                ) : (
                                  <ImageOrPlaceholder
                                    src={b.provider?.imageUrl ?? null}
                                    alt=""
                                    className="text-lg text-navy"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <h3 className="text-[14px] leading-tight font-[800] break-words text-[#0f2418]">
                                  {b.title}
                                </h3>
                                {b.provider && href && (
                                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13.5px] text-muted">
                                    <Link href={href} className="font-semibold text-navy hover:underline">
                                      {b.provider.name}
                                    </Link>
                                    {b.provider.verified && (
                                      <span className="inline-flex items-center gap-1 font-semibold text-ok">
                                        <BadgeCheck className="size-3.5" aria-hidden /> Verified
                                      </span>
                                    )}
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="size-3.5" aria-hidden /> {b.provider.district}
                                    </span>
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Covers */}
                            <div className={cn(col, 'max-xl:[grid-area:cover]')}>
                              <span
                                className={cn(
                                  'w-fit rounded-full px-2.5 py-1 text-[13.5px] font-bold whitespace-nowrap',
                                  b.cover === 'FULL' ? 'bg-ok-bg text-ok' : 'bg-warn-bg text-warn',
                                )}
                              >
                                {coverText(b)}
                              </span>
                            </div>

                            {/* Levels and places */}
                            <div className={cn(col, 'max-xl:[grid-area:facts]')}>
                              <ul className="flex flex-wrap gap-1.5" aria-label="Details">
                                {b.levels.map((l) => (
                                  <li
                                    key={l}
                                    className="rounded-full bg-[#f1f7f3] px-2 py-0.5 text-[12.5px] leading-4 font-medium whitespace-nowrap text-ink"
                                  >
                                    {label(l)}
                                  </li>
                                ))}
                                {b.places && (
                                  <li className="inline-flex items-center gap-1 rounded-full bg-[#fff1de] px-2 py-0.5 text-[12.5px] leading-4 font-semibold text-[#8a4b00]">
                                    <Users className="size-3" aria-hidden /> {b.places} places
                                  </li>
                                )}
                                <li
                                  className={cn(
                                    'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12.5px] leading-4 font-semibold xl:hidden',
                                    dl.soon ? 'bg-bad-bg text-bad' : 'bg-page text-ink',
                                  )}
                                >
                                  <CalendarClock className="size-3" aria-hidden /> {dl.short}
                                </li>
                              </ul>
                            </div>

                            {/* Deadline */}
                            <div className={cn(col, 'gap-0.5 max-xl:hidden')}>
                              <p className="text-[13px] text-muted">{dl.label}</p>
                              <p
                                className={cn(
                                  'text-[15px] font-[800] tracking-[-0.01em] whitespace-nowrap',
                                  dl.soon ? 'text-bad' : 'text-[#0f2418]',
                                )}
                              >
                                {dl.short}
                              </p>
                            </div>

                            {/* Actions */}
                            <div className="flex items-center justify-end gap-2 max-xl:[grid-area:act] xl:justify-center">
                              {data.locked && <UnlockButton label="See details" title={b.title} />}
                              {href && (
                                <Link
                                  href={href}
                                  className="inline-flex min-h-11 items-center gap-1 rounded-[10px] bg-orange px-4 text-[15px] font-bold text-on-orange transition-colors hover:bg-orange-hover"
                                >
                                  View {b.provider?.kind === 'school' ? 'school' : 'college'}
                                  <ChevronRight className="size-4" aria-hidden />
                                </Link>
                              )}
                              {href && b.provider?.kind !== 'school' && (
                                <Link
                                  href={`${href}#enquiry`}
                                  className="inline-flex min-h-11 items-center rounded-[10px] px-3 text-[15px] font-semibold text-navy ring-1 ring-[#d5dce3] hover:bg-page max-xl:hidden 2xl:inline-flex"
                                >
                                  Ask
                                </Link>
                              )}
                            </div>
                          </div>

                          {/* Who can apply and how: opens in place, no extra page. */}
                          {b.howToApply && (
                            <details className="group border-t border-[#eef1f4]">
                              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-[14.5px] font-semibold text-navy hover:bg-[#f7faf8] [&::-webkit-details-marker]:hidden">
                                Who can apply and how
                                <ChevronDown
                                  className="size-4 transition-transform group-open:rotate-180"
                                  aria-hidden
                                />
                              </summary>
                              <div className="grid gap-3 px-4 pb-3 text-[15px] md:grid-cols-2">
                                <div>
                                  <h4 className="text-xs font-bold tracking-wide text-muted uppercase">
                                    Who can apply
                                  </h4>
                                  <p className="mt-1 whitespace-pre-line text-ink">{b.eligibility}</p>
                                </div>
                                <div>
                                  <h4 className="text-xs font-bold tracking-wide text-muted uppercase">
                                    How to apply
                                  </h4>
                                  <p className="mt-1 whitespace-pre-line text-ink">{b.howToApply}</p>
                                </div>
                              </div>
                            </details>
                          )}
                        </article>
                      </li>
                    );
                  })}
                </ol>
              </>
            )}

            {data && totalPages > 1 && (
              <nav aria-label="Pages" className="flex items-center justify-center gap-2 pt-2">
                {p.page > 1 && (
                  <Link
                    href={link({ page: String(p.page - 1) })}
                    className="inline-flex min-h-11 items-center rounded-[9px] border border-line bg-white px-4 font-semibold text-navy"
                    rel="prev"
                  >
                    Previous
                  </Link>
                )}
                <span className="px-2 text-sm text-muted">
                  Page {p.page} of {totalPages}
                </span>
                {p.page < totalPages && (
                  <Link
                    href={link({ page: String(p.page + 1) })}
                    className="inline-flex min-h-11 items-center rounded-[9px] border border-line bg-white px-4 font-semibold text-navy"
                    rel="next"
                  >
                    Next
                  </Link>
                )}
              </nav>
            )}
          </div>

          {/* Help column, styled like the other directories' sidebar */}
          <aside
            aria-label="Good to know"
            className="space-y-3 lg:sticky lg:top-[calc(var(--header-offset)+112px)] lg:self-start"
          >
            <div className="on-green rounded-[14px] bg-navy-deep p-4 text-white">
              <p className="flex items-center gap-1.5 text-[12px] font-bold tracking-[0.12em] text-orange uppercase">
                <span className="size-1.5 rounded-full bg-orange" aria-hidden /> Good to know
              </p>
              <span className="mt-3 grid size-10 place-items-center rounded-[10px] bg-white/10 ring-1 ring-white/15">
                <ShieldCheck className="size-5 text-orange" aria-hidden />
              </span>
              <ul className="mt-3 space-y-2.5 text-[14.5px] leading-relaxed text-white/90">
                <li>We check every bursary.</li>
                <li>Never pay a school to apply.</li>
                <li>Closed ones leave the list.</li>
              </ul>
            </div>
            <div className="rounded-[14px] p-4 ring-1 ring-[#e3e8ee]">
              <span className="grid size-10 place-items-center rounded-[10px] bg-[#e6f4ea] text-navy">
                <School className="size-5" aria-hidden />
              </span>
              <p className="mt-3 text-[17px] font-extrabold text-ink">Do you offer bursaries?</p>
              <p className="mt-1 text-[14.5px] text-muted">Add them in your dashboard.</p>
              <Link
                href="/for-schools"
                className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[9px] bg-orange px-4 text-[15px] font-bold text-on-orange transition-colors hover:bg-orange-hover"
              >
                {CLAIM_LIST} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

/** A removable filter chip (like the search pages' active filters). */
function Chip({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-medium text-ink ring-1 ring-[#d5dce3] hover:ring-navy/40"
    >
      {children} <X className="size-3.5" aria-hidden />
      <span className="sr-only">Remove filter</span>
    </Link>
  );
}

/** Columns of a bursary row on wide screens: number, bursary, covers, details, deadline, actions. */
const COLS = 'xl:grid-cols-[44px_minmax(0,2.2fr)_128px_minmax(0,1.3fr)_minmax(170px,1fr)_200px]';
/** A column after the name: a thin line on its left (wide screens), as on the schools list. */
const col = 'flex flex-col justify-center self-stretch xl:border-l xl:border-[#e3e8ee] xl:pl-3';
/** Search-bar field, the same box as the schools and universities search bar. */
const box =
  'h-12 w-full rounded-full border-[1.5px] border-[#8a95a1] bg-white px-4 text-[16px] font-extrabold text-[#111111] transition-colors hover:border-navy/50 focus-visible:border-[#2a7a4f] focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/15 focus-visible:outline-none md:h-[54px] md:rounded-[10px] md:border-0 md:pt-[22px] md:pb-1 md:text-[15px] md:font-[600] md:hover:bg-[#f1f7f3]';
const fieldLabel =
  'max-md:sr-only md:pointer-events-none md:absolute md:top-1.5 md:left-3 md:z-10 md:flex md:items-center md:gap-1.5 md:text-[13px] md:leading-4 md:text-muted';

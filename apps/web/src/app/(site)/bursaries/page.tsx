import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  ChevronDown,
  HandCoins,
  MapPin,
  Search,
  Users,
} from 'lucide-react';
import { BURSARY_LEVELS, bursarySearchSchema, label, type BursaryLevel } from '@edu/shared';
import { GlowBand } from '@/components/layout/glow-band';
import { BursaryQuery } from '@/components/search/bursary-query';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { coverText } from '@/lib/bursary';
import { date, labels } from '@/lib/format';
import { flatten, getLists } from '@/lib/search-data';
import { serverApi } from '@/lib/server-api';
import { cn } from '@/lib/utils';

type SP = Promise<Record<string, string | string[] | undefined>>;

interface Bursary {
  id: string;
  slug: string;
  title: string;
  levels: string[];
  cover: 'FULL' | 'PARTIAL';
  percentOff: number | null;
  amountUGX: number | null;
  places: number | null;
  deadline: string | null;
  eligibility: string;
  howToApply: string;
  provider: {
    kind: 'school' | 'institution';
    name: string;
    slug: string;
    district: string;
    logoUrl: string | null;
    imageUrl: string | null;
  } | null;
}
interface Result {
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
  const filtered = Object.values(p).some(Boolean);
  return {
    title: 'Bursaries & scholarships in Uganda',
    description:
      'Bursaries and scholarships from verified schools, universities and colleges in Uganda: who can apply, what they cover and the deadline.',
    robots: { index: !filtered, follow: true },
  };
}

const DAY = 86_400_000;
function deadlineText(d: string | null) {
  if (!d) return { text: 'Open all year', soon: false };
  const days = Math.ceil((new Date(d).getTime() + DAY - Date.now()) / DAY);
  const left = days <= 1 ? 'last day' : `${days} days left`;
  return { text: `Apply by ${date(d)} · ${left}`, soon: days <= 14 };
}

/** Public bursaries directory: checked bursaries from verified schools and institutions that are still open. */
export default async function BursariesPage({ searchParams }: { searchParams: SP }) {
  const raw = flatten(await searchParams);
  const p = bursarySearchSchema.parse(raw);
  const qs = new URLSearchParams(
    Object.entries({ ...p, page: String(p.page) }).filter((e): e is [string, string] => !!e[1]),
  );
  const [data, lists] = await Promise.all([
    serverApi<Result>(`/bursaries?${qs}`, { revalidate: 300, tags: ['bursaries'] }),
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
  const all = data?.allCount ?? 0;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      {/* White glow band like the search pages: title and one search form (keyword + district). */}
      <GlowBand>
        <div className="container-page py-8 text-center md:py-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff1de] px-3 py-1 text-xs font-semibold text-orange-text">
            <HandCoins className="size-3.5" aria-hidden /> Checked by our team
          </span>
          <h1 className="mt-3 text-[28px] leading-tight font-[900] tracking-[-0.01em] text-white md:text-[36px]">
            Bursaries &amp; scholarships
          </h1>
          <p className="mx-auto mt-1.5 max-w-2xl text-[14px] text-white/85 md:text-[15px]">
            Help with school and university fees from verified schools, universities and colleges in Uganda.
          </p>
          <form
            action="/bursaries"
            className="mx-auto mt-5 flex max-w-3xl flex-col gap-2 rounded-[18px] bg-white p-2 text-left text-ink ring-1 ring-navy/10 sm:flex-row sm:items-center sm:rounded-full"
          >
            {p.level && <input type="hidden" name="level" value={p.level} />}
            {p.cover && <input type="hidden" name="cover" value={p.cover} />}
            <label className="flex min-h-11 flex-1 items-center gap-2 px-3">
              <Search className="size-5 shrink-0 text-muted" aria-hidden />
              <span className="sr-only">Keyword</span>
              <BursaryQuery defaultValue={p.q} />
            </label>
            <span aria-hidden className="hidden h-7 w-px bg-line sm:block" />
            <label className="flex min-h-11 items-center gap-2 px-3 sm:w-56">
              <MapPin className="size-5 shrink-0 text-muted" aria-hidden />
              <span className="sr-only">District</span>
              <select
                name="district"
                defaultValue={p.district ?? ''}
                className="h-11 w-full bg-transparent text-[16px] outline-none md:text-[15px]"
              >
                <option value="">All districts</option>
                {lists.districts.map((d) => (
                  <option key={d.slug} value={d.slug}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="min-h-11 rounded-full bg-orange px-6 text-[15px] font-bold text-on-orange hover:bg-orange-hover"
            >
              Search
            </button>
          </form>
        </div>
      </GlowBand>

      <div>
        <div className="container-page py-4">
          <nav aria-label="Breadcrumb" className="text-sm text-muted">
            <Link href="/" className="hover:text-navy hover:underline">
              Home
            </Link>{' '}
            › Bursaries
          </nav>
          <h2 className="mt-1 text-[24px] font-extrabold text-ink md:text-[28px]">
            {p.level ? `${label(p.level)} bursaries` : 'Open bursaries'}{' '}
            <span className="text-muted">({data?.total ?? 0})</span>
          </h2>

          {/* Level chips with counts, and full / partial */}
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-[14px] border border-line bg-white p-2">
            <ul className="flex flex-wrap gap-2" aria-label="Level">
              {[undefined, ...BURSARY_LEVELS].map((l) => {
                const on = p.level === l;
                const n = l ? (data?.levelCounts[l] ?? 0) : all;
                return (
                  <li key={l ?? 'all'}>
                    <Link
                      href={link({ level: l, page: undefined })}
                      aria-current={on ? 'page' : undefined}
                      className={cn(
                        'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold',
                        on
                          ? 'border-ink bg-ink text-white'
                          : 'border-line bg-white text-ink hover:border-navy/40',
                      )}
                    >
                      {l ? label(l) : 'All levels'}
                      {l && <span className={cn('text-xs', on ? 'text-white/85' : 'text-muted')}>{n}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="ml-auto flex gap-1 rounded-full bg-page p-1" role="group" aria-label="Covers">
              {[
                [undefined, 'Any'],
                ['FULL', 'Full fees'],
                ['PARTIAL', 'Part of fees'],
              ].map(([c, text]) => (
                <Link
                  key={text}
                  href={link({ cover: c, page: undefined })}
                  aria-current={p.cover === c ? 'true' : undefined}
                  className={cn(
                    'inline-flex min-h-9 items-center rounded-full px-3 text-sm font-semibold',
                    p.cover === c ? 'bg-white text-navy' : 'text-muted hover:text-navy',
                  )}
                >
                  {text}
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="min-w-0">
              {!data ? (
                <p className="rounded-[14px] border border-line bg-white p-6 text-muted">
                  Bursaries could not be loaded. Please try again in a moment.
                </p>
              ) : data.items.length === 0 ? (
                <div className="rounded-[14px] border border-line bg-white p-8 text-center">
                  <HandCoins className="mx-auto size-10 text-muted" aria-hidden />
                  <p className="mt-3 font-bold text-ink">No open bursaries match.</p>
                  <p className="mt-1 text-sm text-muted">
                    Try another level or district, or clear the search.
                  </p>
                  <Link
                    href="/bursaries"
                    className="mt-4 inline-flex min-h-11 items-center font-semibold text-navy underline"
                  >
                    See all bursaries
                  </Link>
                </div>
              ) : (
                <ol className="space-y-3" aria-label="Bursaries">
                  {data.items.map((b) => {
                    const dl = deadlineText(b.deadline);
                    const href = b.provider
                      ? `/${b.provider.kind === 'school' ? 'schools' : 'institutions'}/${b.provider.slug}`
                      : null;
                    return (
                      <li key={b.id}>
                        <article className="rounded-[14px] border border-line bg-white p-3 md:p-4">
                          <div className="flex gap-3">
                            <div className="size-11 shrink-0 overflow-hidden rounded-[10px] border border-line bg-white">
                              {b.provider?.logoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element -- small logo from storage
                                <img
                                  src={b.provider.logoUrl}
                                  alt=""
                                  className="h-full w-full object-contain p-0.5"
                                />
                              ) : (
                                <ImageOrPlaceholder
                                  src={b.provider?.imageUrl ?? null}
                                  alt=""
                                  className="text-lg text-navy/70"
                                />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <h3 className="text-[16px] leading-snug font-bold text-ink">{b.title}</h3>
                                <span
                                  className={cn(
                                    'rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap',
                                    b.cover === 'FULL' ? 'bg-ok-bg text-ok' : 'bg-warn-bg text-warn',
                                  )}
                                >
                                  {coverText(b)}
                                </span>
                              </div>
                              {b.provider && href && (
                                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted">
                                  <Link href={href} className="font-semibold text-navy hover:underline">
                                    {b.provider.name}
                                  </Link>
                                  <span className="inline-flex items-center gap-1 text-ok">
                                    <BadgeCheck className="size-3.5" aria-hidden /> Verified
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="size-3.5" aria-hidden /> {b.provider.district}
                                  </span>
                                </p>
                              )}
                              <ul className="mt-1.5 flex flex-wrap gap-1.5 text-[12px]" aria-label="Details">
                                <li
                                  className={cn(
                                    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold',
                                    dl.soon ? 'bg-bad-bg text-bad' : 'bg-page text-ink',
                                  )}
                                >
                                  <CalendarClock className="size-3.5" aria-hidden /> {dl.text}
                                </li>
                                <li className="rounded-full bg-page px-2.5 py-0.5 text-ink">
                                  {labels(b.levels)}
                                </li>
                                {b.places && (
                                  <li className="inline-flex items-center gap-1 rounded-full bg-page px-2.5 py-0.5 text-ink">
                                    <Users className="size-3.5" aria-hidden /> {b.places} places
                                  </li>
                                )}
                              </ul>
                            </div>
                          </div>
                          {/* Who can apply and how: open in place, no extra page. */}
                          <div className="mt-2 flex flex-wrap items-start gap-2">
                            <details className="group min-w-[220px] flex-1 rounded-[10px] border border-line bg-page/50">
                              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-semibold text-navy [&::-webkit-details-marker]:hidden">
                                Who can apply and how
                                <ChevronDown
                                  className="size-4 transition-transform group-open:rotate-180"
                                  aria-hidden
                                />
                              </summary>
                              <div className="grid gap-3 border-t border-line px-3 py-3 text-sm md:grid-cols-2">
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
                            {href && (
                              <div className="flex flex-wrap gap-2">
                                {/* School pages have no form (WhatsApp / Call float there), institutions keep theirs. */}
                                {b.provider?.kind !== 'school' && (
                                  <Link
                                    href={`${href}#enquiry`}
                                    className="inline-flex min-h-11 items-center gap-1.5 rounded-[9px] border border-line px-4 text-sm font-semibold text-navy hover:bg-page"
                                  >
                                    Ask about it
                                  </Link>
                                )}
                                <Link
                                  href={href}
                                  className="inline-flex min-h-11 items-center gap-1.5 rounded-[9px] bg-orange px-4 text-sm font-bold text-on-orange hover:bg-orange-hover"
                                >
                                  View {b.provider?.kind === 'school' ? 'school' : 'institution'}
                                  <ArrowRight className="size-4" aria-hidden />
                                </Link>
                              </div>
                            )}
                          </div>
                        </article>
                      </li>
                    );
                  })}
                </ol>
              )}

              {data && totalPages > 1 && (
                <nav aria-label="Pages" className="mt-5 flex items-center justify-center gap-2">
                  {p.page > 1 && (
                    <Link
                      href={link({ page: String(p.page - 1) })}
                      className="inline-flex min-h-11 items-center rounded-[9px] border border-line bg-white px-4 font-semibold text-navy"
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
                    >
                      Next
                    </Link>
                  )}
                </nav>
              )}
            </div>

            {/* Help column */}
            <aside className="space-y-4">
              <div className="on-green rounded-[14px] bg-[#0f3f22] p-5 text-white">
                <p className="text-xs font-bold tracking-[0.12em] text-orange uppercase">Good to know</p>
                <ul className="mt-3 space-y-2.5 text-sm text-white/85">
                  <li>Every bursary here is checked by our team, and only verified schools can list one.</li>
                  <li>Applying is free. Never pay anyone to “secure” a bursary.</li>
                  <li>Closed bursaries leave the list after their deadline.</li>
                </ul>
              </div>
              <div className="rounded-[14px] border border-line bg-white p-5">
                <p className="font-bold text-ink">Do you offer bursaries?</p>
                <p className="mt-1 text-sm text-muted">
                  Schools and universities add them in their dashboard under Bursaries.
                </p>
                <Link
                  href="/for-schools"
                  className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-navy hover:underline"
                >
                  List your school for free <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </>
  );
}

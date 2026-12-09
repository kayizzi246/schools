import { BadgeCheck, ChevronRight, FileText, MapPin, PlayCircle, Sparkles } from 'lucide-react';
import type {
  InstitutionResult,
  MaterialResult,
  ProgrammeResult,
  SchoolResult,
  SearchResult,
} from '@edu/shared';
import { CompareButton } from '@/components/listing/compare-button';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { Stars } from '@/components/ui/stars';
import { duration, label, minutes, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ResultLink } from './result-link';

/**
 * Search results as a ranked comparison list: rank, logo, name and rating, key facts as chips, price, actions.
 * Featured (paid) results never get a rank number: they show "Featured" instead, so payment never looks like a
 * ranking. The top three ranked results get gold, silver and bronze styling.
 */
export const RANK_COLS = 'md:grid-cols-[48px_minmax(0,2.4fr)_minmax(0,1.4fr)_minmax(128px,1fr)_244px]';
/** The same row without the number column (similar items on profile pages). */
const PLAIN_COLS = 'md:grid-cols-[minmax(0,2.4fr)_minmax(0,1.4fr)_minmax(128px,1fr)_244px]';

const MEDAL = [
  {
    row: 'border-[#e9c46a] bg-[linear-gradient(90deg,#fff8e6_0%,#ffffff_45%)]',
    badge: 'bg-[linear-gradient(135deg,#ffe08a,#e0a82e)] text-[#4a3000]',
  },
  {
    row: 'border-[#c4ccd8] bg-[linear-gradient(90deg,#f3f5f9_0%,#ffffff_45%)]',
    badge: 'bg-[linear-gradient(135deg,#eef1f6,#aab4c3)] text-[#28323f]',
  },
  {
    row: 'border-[#dfb08a] bg-[linear-gradient(90deg,#fdf1e7_0%,#ffffff_45%)]',
    badge: 'bg-[linear-gradient(135deg,#f6c9a2,#c27a45)] text-[#3d1f08]',
  },
];

/** What a row needs from a listing (a search result has all of it). */
export interface RowItem {
  id: string;
  name: string;
  imageUrl: string | null;
  /** Shown instead of the photo, whole on white. */
  logoUrl?: string | null;
  rating: number;
  reviewCount: number;
  featured?: boolean;
}

export interface RowData {
  href: string;
  kindLabel: string;
  subtitle: React.ReactNode;
  verified?: boolean;
  chips: (string | null | undefined | false)[];
  priceLabel: string;
  price: React.ReactNode;
  priceUnit?: string;
  priceTestId?: string;
  shortlist: Parameters<typeof ShortlistButton>[0]['targetType'];
  compare: Parameters<typeof CompareButton>[0]['category'];
}

/**
 * One listing row: number (or Featured), logo, name and rating, chips, price, View / Compare / Shortlist.
 * `numbered={false}` drops the number column (used for "similar" lists on profile pages).
 */
export function ListingRow({
  item: result,
  rank,
  d,
  numbered = true,
}: {
  item: RowItem;
  rank: number | null;
  d: RowData;
  numbered?: boolean;
}) {
  const medal = numbered && rank !== null && rank <= 3 ? MEDAL[rank - 1] : undefined;
  const showLead = numbered || !!result.featured;
  return (
    <article
      className={cn(
        'grid gap-x-3 gap-y-2 rounded-[14px] border p-3 md:items-center md:gap-x-4 md:px-4 md:py-3.5',
        showLead ? 'grid-cols-[auto_minmax(0,1fr)]' : 'grid-cols-[minmax(0,1fr)]',
        showLead ? RANK_COLS : PLAIN_COLS,
        medal?.row ??
          (result.featured
            ? 'border-[#f3c98b] bg-[linear-gradient(90deg,#fff6ea_0%,#ffffff_40%)]'
            : 'border-line bg-white'),
      )}
      data-testid="result-card"
      data-featured={result.featured || undefined}
    >
      {/* Rank or Featured */}
      <div
        className={cn('row-span-1 flex items-start justify-center md:items-center', !showLead && 'hidden')}
      >
        {result.featured ? (
          <span className="inline-flex flex-col items-center gap-0.5 rounded-[8px] bg-warn-bg px-1 py-0.5 text-[9px] md:text-[10px] font-bold tracking-wide text-warn uppercase">
            <Sparkles className="size-3" aria-hidden />
            Featured
          </span>
        ) : (
          <span
            className={cn(
              'inline-flex size-8 items-center justify-center rounded-full font-display text-[13px] font-extrabold',
              medal?.badge ?? 'bg-page text-navy',
            )}
            aria-label={`Rank ${rank}`}
          >
            {rank}
          </span>
        )}
      </div>

      {/* Logo, name, place, rating */}
      <div className="flex min-w-0 items-center gap-3">
        <ResultLink
          id={result.id}
          href={d.href}
          className="block size-12 shrink-0 overflow-hidden rounded-[10px] border border-line text-base"
          tabIndex={-1}
          aria-hidden
        >
          {result.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- small logo from storage
            <img src={result.logoUrl} alt="" className="h-full w-full bg-white object-contain p-0.5" />
          ) : (
            <ImageOrPlaceholder src={result.imageUrl} alt={result.name} className="text-lg text-navy/70" />
          )}
        </ResultLink>
        <div className="min-w-0">
          <h3 className="text-[15px] leading-snug font-bold text-ink">
            <ResultLink id={result.id} href={d.href} className="hover:text-navy hover:underline">
              {result.name}
            </ResultLink>
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
            {d.verified && (
              <span className="inline-flex items-center gap-1 font-semibold text-ok">
                <BadgeCheck className="size-3.5" aria-hidden /> Verified
              </span>
            )}
            {d.subtitle}
          </p>
          <Stars value={result.rating} count={result.reviewCount} className="mt-0.5 text-xs" />
        </div>
      </div>

      {/* Key facts */}
      <ul
        className="col-span-full flex gap-1 overflow-hidden max-md:[&>li:nth-child(n+4)]:hidden md:col-span-1 md:flex-wrap"
        aria-label={`${d.kindLabel} details`}
      >
        {d.chips.filter(Boolean).map((c) => (
          <li
            key={c as string}
            className="rounded-full border border-line bg-[#f6f8fb] shrink-0 px-2 py-0.5 text-[11.5px] leading-4 font-medium whitespace-nowrap text-ink"
          >
            {c}
          </li>
        ))}
      </ul>

      {/* Price */}
      <div className="col-span-full flex items-baseline gap-2 md:col-span-1 md:block">
        <p className="text-xs text-muted">{d.priceLabel}</p>
        <p data-testid={d.priceTestId}>
          <strong className="font-display text-[15px] font-extrabold whitespace-nowrap text-ink">
            {d.price}
          </strong>
          {d.priceUnit && <span className="ml-1 text-xs text-muted md:ml-0 md:block">{d.priceUnit}</span>}
        </p>
      </div>

      {/* Actions */}
      <div className="col-span-full flex items-center gap-2 md:col-span-1">
        {/* Two-part tile: gradient "View" on top, "Compare" bar below, inside a gradient border. */}
        <div className="min-w-0 flex-1 rounded-[12px] bg-[linear-gradient(135deg,#f7b55e,#f39c32_45%,#e0751c)] p-[1.5px]">
          <ResultLink
            id={result.id}
            href={d.href}
            className="flex min-h-9 items-center justify-center gap-0.5 rounded-t-[10.5px] px-2 text-[14px] font-extrabold text-navy transition-[filter] hover:brightness-105"
          >
            View <span className="sr-only">{result.name}</span>
            <ChevronRight className="size-4" aria-hidden />
          </ResultLink>
          <div className="[&>span]:flex [&>span]:w-full">
            <CompareButton
              id={result.id}
              name={result.name}
              category={d.compare}
              className="min-h-8 w-full gap-1 rounded-t-none rounded-b-[10.5px] border-0 bg-white px-2 text-[11px] font-bold tracking-[0.08em] text-navy uppercase shadow-none hover:bg-[#fff6ea] [&_svg]:size-3.5"
            />
          </div>
        </div>
        {/* Rounded outline pill */}
        <ShortlistButton
          targetType={d.shortlist}
          targetId={result.id}
          className="min-h-11 shrink-0 gap-1.5 rounded-full border-[1.5px] border-navy/25 bg-white px-3.5 text-[13px] font-bold text-navy hover:border-navy/60 hover:bg-page"
        />
      </div>
    </article>
  );
}

function school(r: SchoolResult): RowData {
  return {
    href: `/schools/${r.slug}`,
    kindLabel: 'School',
    verified: true,
    subtitle: (
      <span className="inline-flex items-center gap-1">
        <MapPin className="size-3.5" aria-hidden />
        {r.district}
        {r.distanceKm !== null && ` · ${r.distanceKm} km away`}
      </span>
    ),
    chips: [
      ...r.levels.map((l) => label(l)),
      label(r.boardingType),
      label(r.gender),
      ...r.curricula.map((c) => label(c)),
    ],
    priceLabel: 'Fees from',
    price: ugx(r.feesFrom),
    priceUnit: r.feesFrom === null ? undefined : '/ term',
    priceTestId: 'fees-from',
    shortlist: 'SCHOOL',
    compare: 'schools',
  };
}

function programme(r: ProgrammeResult): RowData {
  return {
    href: `/programmes/${r.slug}`,
    kindLabel: 'Programme',
    subtitle: (
      <>
        <a href={`/institutions/${r.institutionSlug}`} className="font-medium text-navy hover:underline">
          {r.institutionName}
        </a>
        <span>
          · {r.district}
          {r.distanceKm !== null && ` · ${r.distanceKm} km`}
        </span>
      </>
    ),
    chips: [
      label(r.awardLevel),
      duration(r.durationMonths),
      ...r.studyModes.map((m) => label(m)),
      r.intakes.length > 0 && `Intakes: ${r.intakes.map((i) => label(i)).join(', ')}`,
    ],
    priceLabel: 'Tuition',
    price: ugx(r.tuitionPerSemester),
    priceUnit: '/ semester',
    shortlist: 'PROGRAMME',
    compare: 'programmes',
  };
}

function institution(r: InstitutionResult): RowData {
  return {
    // Opens the institution page at its list of programmes.
    href: `/institutions/${r.slug}#programmes`,
    kindLabel: 'Institution',
    verified: true,
    subtitle: (
      <span>
        {label(r.type)} · {r.district}
      </span>
    ),
    chips: [r.accredited && 'Accredited', `${r.programmeCount} programmes`, r.hostels && 'Hostels'],
    priceLabel: 'Tuition from',
    price: ugx(r.tuitionFrom),
    priceUnit: r.tuitionFrom === null ? undefined : '/ semester',
    shortlist: 'INSTITUTION',
    compare: 'institutions',
  };
}

function material(r: MaterialResult): RowData {
  const Icon = r.type === 'VIDEO' || r.type === 'COURSE' ? PlayCircle : FileText;
  return {
    href: `/materials/${r.slug}`,
    kindLabel: 'Material',
    subtitle: (
      <span className="inline-flex items-center gap-1">
        <Icon className="size-3.5" aria-hidden />
        {r.pages ? `${r.pages} pages` : minutes(r.videoDurationSec)} · by {r.providerName}
      </span>
    ),
    chips: [label(r.type), label(r.level), r.classLabel, r.subject],
    priceLabel: 'Price',
    price: r.priceUGX === 0 ? <span className="text-ok">Free</span> : ugx(r.priceUGX),
    shortlist: 'MATERIAL',
    compare: 'materials',
  };
}

export function ResultCard({ result, rank = null }: { result: SearchResult; rank?: number | null }) {
  const d =
    result.kind === 'school'
      ? school(result)
      : result.kind === 'programme'
        ? programme(result)
        : result.kind === 'institution'
          ? institution(result)
          : material(result);
  return <ListingRow item={result} rank={result.featured ? null : rank} d={d} />;
}

/** Column titles above the ranked list (desktop only; each row also reads well on its own). */
export function RankedHeader({ category }: { category: string }) {
  const name =
    category === 'schools'
      ? 'School'
      : category === 'materials'
        ? 'Material'
        : category === 'institution-list'
          ? 'University / college'
          : 'Programme / institution';
  const price = category === 'schools' ? 'Fees from' : category === 'materials' ? 'Price' : 'Tuition';
  return (
    <div
      aria-hidden
      className={cn(
        'hidden gap-x-4 rounded-[12px] bg-[#eef2f8] px-4 py-2.5 text-xs font-semibold tracking-wide text-muted uppercase md:grid',
        RANK_COLS,
      )}
    >
      <span className="text-center">#</span>
      <span>{name}</span>
      <span>Details</span>
      <span>{price}</span>
      <span className="text-center">Actions</span>
    </div>
  );
}

/** Rank of the i-th result on a page; featured results are skipped (they are not ranked). */
export function ranks(results: SearchResult[], page: number, pageSize: number): (number | null)[] {
  let n = (page - 1) * pageSize;
  return results.map((r) => (r.featured ? null : ++n));
}

import { BadgeCheck, ChevronRight, FileText, MapPin, PlayCircle, Sparkles, Star, Trophy } from 'lucide-react';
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
import { duration, label, minutes, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ResultLink } from './result-link';

/**
 * Search results as a ranked list of dark rows (owner's reference): rank (trophy for the top three), a 56px logo box,
 * name and place, then columns split by thin lines: rating, key facts, price, and the actions (a two-part View /
 * Compare box and Save). Featured (paid) results never get a rank number: they show "Featured" instead, so payment
 * never looks like a ranking. All rows have the same height on desktop.
 */
export const RANK_COLS =
  'xl:grid-cols-[44px_minmax(0,2.2fr)_104px_minmax(0,1.5fr)_minmax(150px,0.9fr)_176px] 2xl:grid-cols-[44px_minmax(0,2.2fr)_112px_minmax(0,1.5fr)_minmax(150px,0.9fr)_232px]';
/**
 * Phones and tablets (owner, 2026-12-11: "direct and easy"): each row becomes a stacked card instead of a table that
 * scrolls sideways: photo + name (rank badge on the right), key facts, rating and fees, then the buttons.
 */
const CARD_SM =
  "max-xl:grid-cols-[minmax(0,1fr)_auto] max-xl:gap-y-2 max-xl:px-3 max-xl:py-2.5 max-xl:[grid-template-areas:'name_lead'_'facts_facts'_'price_act']";
/** The same row without the number column (similar items on profile pages). */
const PLAIN_COLS =
  'xl:grid-cols-[minmax(0,2.2fr)_104px_minmax(0,1.5fr)_minmax(150px,0.9fr)_176px] 2xl:grid-cols-[minmax(0,2.2fr)_112px_minmax(0,1.5fr)_minmax(150px,0.9fr)_232px]';

/** Top three: gold, silver, bronze. Phones get the whole card in a soft tint. */
const MEDAL = [
  {
    row: 'bg-[#fff6dd] xl:bg-[linear-gradient(90deg,#fff6dd_0%,#ffffff_42%)] ring-[#e0a82e]/50',
    trophy: 'text-[#c99412]',
    logo: 'ring-[#e0a82e]',
  },
  {
    row: 'bg-[#eef2f7] xl:bg-[linear-gradient(90deg,#f1f4f8_0%,#ffffff_42%)] ring-[#aab4c3]/60',
    trophy: 'text-[#7d8a9b]',
    logo: 'ring-[#aab4c3]',
  },
  {
    row: 'bg-[#fdeee2] xl:bg-[linear-gradient(90deg,#fdeee2_0%,#ffffff_42%)] ring-[#c27a45]/50',
    trophy: 'text-[#b0652c]',
    logo: 'ring-[#c27a45]',
  },
];
const FEATURED_ROW = {
  row: 'bg-[#fff3e2] xl:bg-[linear-gradient(90deg,#fff3e2_0%,#ffffff_42%)] ring-[#f39c32]/50',
};
const PLAIN_ROW = { row: 'bg-white ring-[#e3e8ee]' };

/** A column after the name: a thin line on its left (desktop). */
const col = 'flex flex-col justify-center self-stretch xl:border-l xl:border-[#e3e8ee] xl:pl-4';

/** The box around a list of result rows (rows are cards on phones, so nothing scrolls sideways any more). */
export function RankScroll({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}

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

/** "4.7" in a pill, five stars and the number of reviews. */
function Rating({ value, count }: { value: number; count: number }) {
  if (!count) return <p className="text-[12.5px] text-muted">No reviews yet</p>;
  const r = Math.round(value * 10) / 10;
  return (
    <div
      role="img"
      aria-label={`Rated ${r} out of 5 from ${count} reviews`}
      className="flex flex-wrap items-center gap-x-2 gap-y-1 xl:flex-col xl:flex-nowrap"
    >
      <span className="rounded-full px-2.5 py-0.5 text-[15px] leading-tight font-[800] text-[#0f2418] ring-1 ring-[#2a7a4f]/50">
        {r.toFixed(1)}
      </span>
      <span className="flex gap-px" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => (
          <Star
            key={i}
            className={cn('size-3.5', i < Math.round(r) ? 'fill-orange text-orange' : 'text-[#d5dbe1]')}
          />
        ))}
      </span>
      <span className="text-[12px] font-semibold text-orange-text" aria-hidden>
        {count.toLocaleString()} {count === 1 ? 'review' : 'reviews'}
      </span>
    </div>
  );
}

/**
 * One listing row: number (or Featured), logo, name, rating, chips, price, View / Compare / Save.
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
  const tone = medal ?? (result.featured ? FEATURED_ROW : PLAIN_ROW);
  const showLead = numbered || !!result.featured;
  const chips = d.chips.filter(Boolean) as string[];
  const more = chips.length - 4;
  return (
    <article
      className={cn(
        'grid items-center gap-x-3 rounded-[16px] text-ink ring-1 transition-colors xl:min-h-[96px] xl:gap-x-4 xl:px-4 xl:py-3',
        CARD_SM,
        showLead ? RANK_COLS : PLAIN_COLS,
        tone.row,
      )}
      data-testid="result-card"
      data-featured={result.featured || undefined}
    >
      {/* Rank (trophy for the top three) or Featured */}
      <div
        className={cn(
          'flex items-center justify-center max-xl:self-start max-xl:[grid-area:lead]',
          !showLead && 'hidden',
        )}
      >
        {result.featured ? (
          <span className="inline-flex items-center gap-1 rounded-[8px] bg-warn-bg px-2 py-1 text-[10px] font-bold tracking-wide text-warn uppercase xl:flex-col xl:gap-0.5 xl:px-1 xl:py-0.5">
            <Sparkles className="size-3" aria-hidden />
            Featured
          </span>
        ) : medal ? (
          <span className="flex items-center gap-1 xl:flex-col xl:gap-0" aria-label={`Rank ${rank}`}>
            <Trophy className={cn('size-6', medal.trophy)} aria-hidden />
            <span className="text-[11px] font-bold text-muted" aria-hidden>
              {rank}
            </span>
          </span>
        ) : (
          <span
            className="inline-flex size-8 items-center justify-center rounded-full bg-page text-[13px] font-extrabold text-navy"
            aria-label={`Rank ${rank}`}
          >
            {rank}
          </span>
        )}
      </div>

      {/* Logo, name, place */}
      <div className={cn('flex min-w-0 items-center gap-3 max-xl:[grid-area:name]')}>
        <ResultLink
          id={result.id}
          href={d.href}
          className={cn(
            'block size-12 shrink-0 overflow-hidden rounded-[12px] bg-white text-base ring-2 xl:size-14',
            medal?.logo ?? 'ring-[#e3e8ee]',
          )}
          tabIndex={-1}
          aria-hidden
        >
          {result.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- small logo from storage
            <img src={result.logoUrl} alt="" className="h-full w-full bg-white object-contain p-1" />
          ) : (
            <ImageOrPlaceholder src={result.imageUrl} alt={result.name} className="text-lg text-navy/70" />
          )}
        </ResultLink>
        <div className="min-w-0">
          <h3 className="text-[15px] leading-snug font-[800] text-[#0f2418] max-xl:line-clamp-2 xl:text-[16px]">
            <ResultLink id={result.id} href={d.href} className="hover:text-navy hover:underline">
              {result.name}
            </ResultLink>
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-muted">
            {d.verified && (
              <span className="inline-flex items-center gap-1 font-semibold text-ok">
                <BadgeCheck className="size-3.5" aria-hidden /> Verified
              </span>
            )}
            {d.subtitle}
            {result.reviewCount > 0 && (
              <span className="inline-flex items-center gap-0.5 font-semibold text-ink xl:hidden">
                <Star className="size-3.5 fill-orange text-orange" aria-hidden />
                {(Math.round(result.rating * 10) / 10).toFixed(1)}
                <span className="font-normal text-muted">({result.reviewCount})</span>
                <span className="sr-only"> stars from {result.reviewCount} reviews</span>
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Rating */}
      <div className={cn('xl:items-center max-xl:hidden', col)}>
        <Rating value={result.rating} count={result.reviewCount} />
      </div>

      {/* Key facts */}
      <div className={cn(col, 'max-xl:[grid-area:facts]')}>
        <ul
          className="flex gap-1.5 max-xl:overflow-hidden xl:flex-wrap"
          aria-label={`${d.kindLabel} details`}
        >
          {chips.slice(0, 4).map((c) => (
            <li
              key={c}
              className="rounded-full bg-[#f1f7f3] px-2 py-0.5 text-[11.5px] leading-4 xl:px-2.5 xl:py-1 xl:text-[12px] font-medium whitespace-nowrap text-ink"
            >
              {c}
            </li>
          ))}
          {more > 0 && (
            <li
              className="rounded-full bg-[#fff1de] px-2 py-1 text-[12px] leading-4 font-semibold text-orange-text"
              title={chips.slice(4).join(', ')}
            >
              +{more}
            </li>
          )}
        </ul>
      </div>

      {/* Price */}
      <div className={cn('gap-0.5 max-xl:[grid-area:price]', col)}>
        <p className="text-[12px] text-muted max-xl:sr-only">{d.priceLabel}</p>
        <p data-testid={d.priceTestId} className="max-xl:whitespace-nowrap">
          <strong className="text-[15px] font-[800] tracking-[-0.01em] whitespace-nowrap text-[#0f2418] tabular-nums">
            {d.price}
          </strong>
          {d.priceUnit && <span className="block text-[12px] text-muted">{d.priceUnit}</span>}
        </p>
        <span
          aria-hidden
          className="mt-1.5 hidden h-1 w-full max-w-[120px] rounded-full bg-[linear-gradient(90deg,#2a7a4f,#5fc48a)] xl:block"
        />
      </div>

      {/* Actions: two-part View / Compare box, then Save */}
      <div
        className={cn(
          col,
          '!flex-row items-center !justify-start gap-2 max-xl:!justify-end max-xl:[grid-area:act]',
        )}
      >
        <div className="flex rounded-[12px] bg-[linear-gradient(135deg,#f39c32,#5fc48a)] p-[1.5px] xl:block xl:w-[118px]">
          <ResultLink
            id={result.id}
            href={d.href}
            className="flex min-h-11 items-center justify-center gap-0.5 rounded-l-[10.5px] max-xl:px-4 xl:min-h-9 xl:rounded-l-none xl:rounded-t-[10.5px] bg-[linear-gradient(90deg,#f7b55e,#f39c32)] px-2 text-[14px] font-extrabold text-on-orange transition-[filter] hover:brightness-105"
          >
            View <span className="sr-only">{result.name}</span>
            <ChevronRight className="size-4" aria-hidden />
          </ResultLink>
          <div className="max-xl:w-11 xl:w-full [&>span]:flex [&>span]:h-full [&>span]:w-full">
            <CompareButton
              id={result.id}
              name={result.name}
              category={d.compare}
              className="min-h-8 w-full gap-1 rounded-l-none rounded-r-[10.5px] max-xl:h-full xl:rounded-t-none xl:rounded-r-none xl:rounded-b-[10.5px] border-0 bg-white px-2 text-[11px] font-bold tracking-[0.08em] text-navy uppercase shadow-none hover:bg-[#f1f7f3] max-xl:gap-0 max-xl:px-0 max-xl:text-[0px] max-xl:[&_svg]:size-5 [&_svg]:size-3.5"
            />
          </div>
        </div>
        <ShortlistButton
          targetType={d.shortlist}
          targetId={result.id}
          className="min-h-11 shrink-0 gap-1.5 rounded-full border-0 bg-white px-4 text-[13px] font-bold text-navy max-xl:size-11 max-xl:gap-0 max-xl:px-0 max-xl:text-[0px] xl:max-2xl:size-11 xl:max-2xl:gap-0 xl:max-2xl:px-0 xl:max-2xl:text-[0px] ring-1 ring-[#2a7a4f]/40 hover:bg-[#f1f7f3] hover:text-navy"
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
        'grid gap-x-4 rounded-[12px] bg-navy px-4 py-2.5 text-xs font-semibold tracking-wide text-white uppercase max-xl:hidden',
        RANK_COLS,
      )}
    >
      <span className="text-center">#</span>
      <span>{name}</span>
      <span className="text-center">Rating</span>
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

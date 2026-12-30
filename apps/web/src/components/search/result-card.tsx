import { BadgeCheck, ChevronRight, FileText, MapPin, PlayCircle, Star } from 'lucide-react';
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
import { ExamBadge } from '@/components/ui/exam-badge';
import { LogoImg } from '@/components/ui/logo-img';
import { ASK_FEES, duration, label, minutes, tuition, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ResultLink } from './result-link';

/**
 * Search results as a ranked list of plain white rows (standard look, owner 2026-12-12): rank number, a logo box,
 * name and place, then columns split by thin lines: rating, key facts, price, and the actions (a two-part View /
 * Compare box and Save). Featured (paid) results never get a rank number: they show "Featured" instead, so payment
 * never looks like a ranking. All rows have the same height on desktop.
 * Few words, more air (owner, 2026-12-21): "Verified" is a green tick, one star with the number of reviews, only the
 * facts that tell listings apart, and the price without the label the column title already gives.
 */
export const RANK_COLS =
  'xl:grid-cols-[62px_minmax(0,2.4fr)_104px_minmax(0,1.3fr)_minmax(188px,0.8fr)_194px] 2xl:grid-cols-[62px_minmax(0,2.4fr)_112px_minmax(0,1.4fr)_minmax(192px,0.9fr)_232px]';
/**
 * Phones and tablets (owner, 2026-12-11: "direct and easy"): each row becomes a stacked card instead of a table that
 * scrolls sideways: logo + name across the full width (Featured or the rank in the small line under it), key facts,
 * then the fees and the buttons in one row (owner, 2026-12-12: lower, name easy to read).
 */
const CARD_SM =
  "max-xl:grid-cols-[minmax(0,1fr)_auto] max-xl:gap-y-1 max-xl:px-2.5 max-xl:py-1.5 max-xl:[grid-template-areas:'name_name'_'facts_facts'_'price_act']";
/** The same row without the number column (similar items on profile pages). */
const PLAIN_COLS =
  'xl:grid-cols-[minmax(0,2.2fr)_104px_minmax(0,1.3fr)_minmax(188px,0.8fr)_194px] 2xl:grid-cols-[minmax(0,2.2fr)_112px_minmax(0,1.4fr)_minmax(192px,0.9fr)_232px]';

/** A column after the name: a thin line on its left (desktop). */
const col = 'flex flex-col justify-center self-stretch xl:border-l xl:border-[#e3e8ee] xl:pl-3';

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
  /** Shown where the rating stands while there is no review yet. */
  exam?: SchoolResult['exam'];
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

const MEDALS = [
  'bg-[linear-gradient(145deg,#ffe08a,#f2b01e)] text-[#5a3b00] shadow-[inset_0_0_0_2px_rgba(255,255,255,.55)]',
  'bg-[linear-gradient(145deg,#f3f5f8,#c3cbd6)] text-[#2f3a47] shadow-[inset_0_0_0_2px_rgba(255,255,255,.6)]',
  'bg-[linear-gradient(145deg,#f6cba4,#d98e55)] text-[#4a2300] shadow-[inset_0_0_0_2px_rgba(255,255,255,.45)]',
];

/** An exam rank is said only for the best schools: "No. 3,907" helps nobody. */
const TOP_EXAM = 500;
const topExam = (e: SchoolResult['exam'] | undefined) => (e && e.rank <= TOP_EXAM ? e : null);

/** One star, "4.7" and the number of reviews, on one line; the exam rank under it (owner, 2026-12-30: both show). */
function Rating({ value, count, exam }: { value: number; count: number; exam?: SchoolResult['exam'] }) {
  if (!count && exam) return <ExamBadge rank={exam.rank} name={exam.name} />;
  if (!count) return <p className="text-[13.5px] text-muted">No reviews</p>;
  const r = Math.round(value * 10) / 10;
  const stars = (
    <div
      role="img"
      aria-label={`Rated ${r} out of 5 from ${count} ${count === 1 ? 'review' : 'reviews'}`}
      className="flex items-center gap-1"
    >
      <Star className="size-4 fill-orange text-orange" aria-hidden />
      <span className="text-[16px] leading-tight font-[800] text-[#0f2418]">{r.toFixed(1)}</span>
      <span className="text-[13px] text-muted">({count.toLocaleString()})</span>
    </div>
  );
  if (!exam) return stars;
  return (
    <div className="flex flex-col items-center gap-1">
      {stars}
      <ExamBadge line rank={exam.rank} name={exam.name} />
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
  medals = false,
}: {
  item: RowItem;
  rank: number | null;
  d: RowData;
  numbered?: boolean;
  /** Gold, silver and bronze for the first three: only where the rank is by reviews (the home page). */
  medals?: boolean;
}) {
  const showLead = numbered || !!result.featured;
  const chips = d.chips.filter(Boolean) as string[];
  const more = chips.length - 4;
  const medal = medals && rank !== null ? MEDALS[rank - 1] : undefined;
  return (
    <article
      className={cn(
        'grid items-center gap-x-3 rounded-[16px] text-ink ring-1 transition-[transform,box-shadow] duration-200 hover:shadow-[0_14px_28px_-20px_rgba(15,63,34,.55)] motion-safe:hover:-translate-y-0.5 xl:px-3 xl:py-1.5',
        CARD_SM,
        showLead ? RANK_COLS : PLAIN_COLS,
        'bg-white ring-[#e3e8ee]',
      )}
      data-testid="result-card"
      data-featured={result.featured || undefined}
    >
      {/* Rank number, or Featured (plain, standard look: owner 2026-12-12) */}
      <div className={cn('flex items-center justify-center max-xl:hidden', !showLead && 'hidden')}>
        {result.featured ? (
          <span className="rounded-[6px] bg-warn-bg px-1.5 py-0.5 text-[12px] font-bold text-warn">
            Featured
          </span>
        ) : (
          <span
            className={cn(
              'inline-flex items-center justify-center rounded-full font-extrabold',
              medal ? `size-10 text-[16px] ${medal}` : 'size-8 bg-page text-[14px] text-navy',
            )}
            aria-label={`Rank ${rank}`}
          >
            {rank}
          </span>
        )}
      </div>

      {/* Logo, name, place */}
      <div className={cn('flex min-w-0 items-center gap-3 max-xl:[grid-area:name]')}>
        <div className="relative shrink-0 self-start overflow-hidden rounded-[12px] ring-1 ring-black/5 xl:self-center">
          <ResultLink
            id={result.id}
            href={d.href}
            className="block size-16 overflow-hidden bg-white text-base xl:size-[72px]"
            tabIndex={-1}
            aria-hidden
          >
            {result.logoUrl ? (
              <LogoImg src={result.logoUrl} size={64} lazy className="bg-white p-1" />
            ) : (
              <ImageOrPlaceholder src={result.imageUrl} alt={result.name} className="text-xl" />
            )}
          </ResultLink>
          {/* Phones and tablets: on the photo, so every card's small line has room for the place and the rating. */}
          {result.featured && (
            <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-warn-bg py-0.5 text-center text-[12px] leading-4 font-bold text-warn xl:hidden">
              Featured
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3
            className={cn(
              'font-[800] break-words text-[#0f2418] max-xl:line-clamp-2',
              // Small names (owner, 2026-12-30).
              d.kindLabel === 'Material'
                ? 'text-[15px] leading-tight'
                : 'text-[14.5px] leading-[1.3] md:text-[15px]',
            )}
          >
            <ResultLink id={result.id} href={d.href} className="hover:text-navy hover:underline">
              {result.name}
            </ResultLink>
          </h3>
          {/* relative: keeps the hidden "stars from" text inside the clipped line, or it widens the page on phones. */}
          <p className="relative mt-0.5 flex items-center gap-x-2 text-[13.5px] whitespace-nowrap text-muted overflow-hidden">
            {!result.featured && numbered && rank !== null && (
              <span
                className={cn(
                  'shrink-0 font-extrabold xl:hidden',
                  medal ? `rounded-full px-2 leading-5 ${medal}` : 'text-navy',
                )}
                aria-label={`Rank ${rank}`}
              >
                #{rank}
              </span>
            )}
            {d.verified && (
              <span className="inline-flex shrink-0 items-center text-ok" title="Verified">
                <BadgeCheck className="size-4" aria-hidden />
                <span className="sr-only">Verified</span>
              </span>
            )}
            {d.subtitle}
            {result.reviewCount > 0 && (
              <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-ink xl:hidden">
                <Star className="size-3.5 fill-orange text-orange" aria-hidden />
                {(Math.round(result.rating * 10) / 10).toFixed(1)}
                <span className="font-normal text-muted">({result.reviewCount})</span>
                <span className="sr-only"> stars from {result.reviewCount} reviews</span>
              </span>
            )}
            {result.reviewCount === 0 && result.exam && topExam(result.exam) && (
              <ExamBadge line rank={result.exam.rank} name={result.exam.name} className="xl:hidden" />
            )}
          </p>
          {/* Rated by parents too: both show, the exam on a line of its own (owner, 2026-12-30). */}
          {result.reviewCount > 0 && result.exam && topExam(result.exam) && (
            <p className="mt-1 xl:hidden">
              <ExamBadge line rank={result.exam.rank} name={result.exam.name} />
            </p>
          )}
        </div>
      </div>

      {/* Rating */}
      <div className={cn('xl:items-center max-xl:hidden', col)}>
        <Rating value={result.rating} count={result.reviewCount} exam={topExam(result.exam)} />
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
              className="rounded-full bg-[#f1f7f3] px-2 py-0.5 text-[12.5px] leading-4 font-medium whitespace-nowrap text-ink"
            >
              {c}
            </li>
          ))}
          {more > 0 && (
            <li
              className="rounded-full bg-[#fff1de] px-2 py-0.5 text-[12.5px] leading-4 font-semibold text-[#8a4b00]"
              title={chips.slice(4).join(', ')}
            >
              +{more}
            </li>
          )}
        </ul>
      </div>

      {/* Price */}
      <div className={cn('gap-0.5 max-xl:[grid-area:price]', col)}>
        {/* The column title says it above a ranked list; "similar" lists have no titles. */}
        <p className={cn('text-[13px] text-muted max-xl:sr-only', numbered && 'sr-only')}>{d.priceLabel}</p>
        <p data-testid={d.priceTestId} className="whitespace-nowrap">
          <strong className="text-[16px] font-[800] tracking-[-0.01em] whitespace-nowrap text-[#0f2418] tabular-nums">
            {d.price}
          </strong>
          {d.priceUnit && (
            <span className="ml-1 text-[13px] text-muted max-[420px]:ml-0 max-[420px]:block max-[420px]:leading-tight">
              {d.priceUnit}
            </span>
          )}
        </p>
      </div>

      {/* Actions: two-part View / Compare box, then Save */}
      <div
        className={cn(
          col,
          '!flex-row items-center !justify-start gap-2 max-xl:!justify-end max-xl:[grid-area:act]',
        )}
      >
        <div className="flex overflow-hidden rounded-[10px] border border-[#cdd6df]">
          <ResultLink
            id={result.id}
            href={d.href}
            className="flex min-h-11 items-center justify-center gap-0.5 bg-orange px-4 text-[15px] font-bold text-on-orange transition-colors hover:bg-orange-hover"
          >
            View <span className="sr-only">{result.name}</span>
            <ChevronRight className="size-4" aria-hidden />
          </ResultLink>
          <div className="w-11 [&>span]:flex [&>span]:h-full [&>span]:w-full">
            <CompareButton
              id={result.id}
              name={result.name}
              category={d.compare}
              className="h-full min-h-0 w-full gap-0 rounded-none border-0 border-l border-[#cdd6df] bg-white px-0 text-[0px] text-navy shadow-none hover:bg-[#f1f7f3] [&_svg]:size-5"
            />
          </div>
        </div>
        <ShortlistButton
          targetType={d.shortlist}
          targetId={result.id}
          className="min-h-11 shrink-0 gap-1.5 rounded-full border-0 bg-white size-11 gap-0 px-0 text-[0px] text-navy ring-1 ring-[#cdd6df] hover:bg-[#f1f7f3] hover:text-navy"
        />
      </div>
    </article>
  );
}

const TELLING_TYPES = new Set([
  'DAYCARE_NURSERY',
  'DAYCARE_NURSERY_PRIMARY',
  'INTERNATIONAL_SCHOOL',
  'JUNIOR_SCHOOL',
  'SPECIAL_NEEDS_SCHOOL',
  'VOCATIONAL_SCHOOL',
]);

/** Schools with both secondary levels get one chip instead of two. */
function levelChips(levels: string[]): string[] {
  const both = levels.includes('O_LEVEL') && levels.includes('A_LEVEL');
  if (!both) return levels.map((l) => label(l));
  return [...levels.filter((l) => l !== 'O_LEVEL' && l !== 'A_LEVEL').map((l) => label(l)), 'O & A-Level'];
}

/** "about": the listing has no map pin, so it is the distance to its village. */
const km = (r: SearchResult) => `${r.distanceAbout ? 'about ' : ''}${r.distanceKm} km`;

/** "Naalya, Wakiso": the address with its district, once. */
const placeOf = (r: { address: string | null; district: string }) =>
  !r.address
    ? r.district
    : r.address.toLowerCase().includes(r.district.toLowerCase())
      ? r.address
      : `${r.address}, ${r.district}`;

function school(r: SchoolResult): RowData {
  return {
    href: `/schools/${r.slug}`,
    kindLabel: 'School',
    verified: r.verified,
    subtitle: (
      <span className="inline-flex min-w-0 items-center gap-1" title={placeOf(r)}>
        <MapPin className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">{placeOf(r)}</span>
        {r.distanceKm !== null && <span className="shrink-0">· {km(r)}</span>}
      </span>
    ),
    chips: [
      // Only the types the levels do not tell.
      r.type && TELLING_TYPES.has(r.type) && label(r.type),
      ...levelChips(r.levels),
      label(r.boardingType),
      // Mixed schools and UNEB are the usual case: only the others are named.
      r.gender !== 'MIXED' && label(r.gender),
      ...r.curricula.filter((c) => c !== 'UNEB').map((c) => label(c)),
    ],
    priceLabel: r.feesFrom === null ? 'Fees' : 'Fees from',
    price: r.feesFrom === null ? ASK_FEES : ugx(r.feesFrom),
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
      <span className="min-w-0 truncate" title={`${r.institutionName} · ${r.district}`}>
        <a href={`/institutions/${r.institutionSlug}`} className="font-medium text-navy hover:underline">
          {r.institutionName}
        </a>{' '}
        · {r.district}
        {r.distanceKm !== null && ` · ${km(r)}`}
      </span>
    ),
    chips: [
      label(r.awardLevel),
      duration(r.durationMonths, r.duration),
      ...r.studyModes.map((m) => label(m)),
    ],
    priceLabel: 'Tuition',
    price: tuition(r.tuitionPerSemester),
    priceUnit: r.tuitionPerSemester ? '/ semester' : undefined,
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
      <span className="inline-flex min-w-0 items-center gap-1" title={placeOf(r)}>
        <MapPin className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">
          {/* Phones: the name already says it, and the rating stays on the same line. */}
          <span className="max-xl:sr-only">{label(r.type)} · </span>
          {placeOf(r)}
        </span>
      </span>
    ),
    chips: [
      `${r.programmeCount} ${r.programmeCount === 1 ? 'programme' : 'programmes'}`,
      r.hostels && 'Hostels',
    ],
    priceLabel: 'Tuition from',
    price: tuition(r.tuitionFrom),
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
      <span className="inline-flex min-w-0 items-center gap-1">
        <Icon className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">
          {r.pages ? `${r.pages} pages` : minutes(r.videoDurationSec)} · by {r.providerName}
        </span>
      </span>
    ),
    chips: [label(r.type), label(r.level), r.classLabel, r.subject],
    priceLabel: 'Price',
    price: r.priceUGX === 0 ? <span className="text-ok">Free</span> : ugx(r.priceUGX),
    shortlist: 'MATERIAL',
    compare: 'materials',
  };
}

export function ResultCard({
  result,
  rank = null,
  medals,
}: {
  result: SearchResult;
  rank?: number | null;
  medals?: boolean;
}) {
  const d =
    result.kind === 'school'
      ? school(result)
      : result.kind === 'programme'
        ? programme(result)
        : result.kind === 'institution'
          ? institution(result)
          : material(result);
  return <ListingRow item={result} rank={result.featured ? null : rank} d={d} medals={medals} />;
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
  const price =
    category === 'schools'
      ? 'Fees from'
      : category === 'materials'
        ? 'Price'
        : category === 'institution-list'
          ? 'Tuition from'
          : 'Tuition';
  return (
    <div
      aria-hidden
      className={cn(
        'grid gap-x-3 rounded-[12px] bg-navy px-3 py-2 text-xs font-semibold tracking-wide text-white uppercase max-xl:hidden',
        RANK_COLS,
      )}
    >
      <span className="text-center">#</span>
      <span>{name}</span>
      <span className="text-center">Rating</span>
      <span className="pl-3">Details</span>
      <span className="pl-3">{price}</span>
      <span className="text-center">Actions</span>
    </div>
  );
}

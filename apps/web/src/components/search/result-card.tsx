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
  'xl:grid-cols-[44px_minmax(0,2.2fr)_112px_minmax(0,1.5fr)_minmax(118px,0.9fr)_232px]';
/** The same row without the number column (similar items on profile pages). */
const PLAIN_COLS = 'xl:grid-cols-[minmax(0,2.2fr)_112px_minmax(0,1.5fr)_minmax(118px,0.9fr)_232px]';

const MEDAL = [
  {
    row: 'bg-[linear-gradient(90deg,#2a2210_0%,#151413_42%)] ring-[#e0a82e]/40',
    trophy: 'text-[#f5c542]',
    logo: 'ring-[#e0a82e]',
  },
  {
    row: 'bg-[linear-gradient(90deg,#1f2328_0%,#151413_42%)] ring-[#aab4c3]/30',
    trophy: 'text-[#c9d2de]',
    logo: 'ring-[#aab4c3]',
  },
  {
    row: 'bg-[linear-gradient(90deg,#2a1c12_0%,#151413_42%)] ring-[#c27a45]/40',
    trophy: 'text-[#e09a62]',
    logo: 'ring-[#c27a45]',
  },
];

/** Thin line between the columns on desktop. */
const col = 'xl:flex xl:flex-col xl:justify-center xl:self-stretch xl:border-l xl:border-white/10 xl:pl-4';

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
  if (!count) return <p className="text-[12.5px] text-white/75">No reviews yet</p>;
  const r = Math.round(value * 10) / 10;
  return (
    <div
      role="img"
      aria-label={`Rated ${r} out of 5 from ${count} reviews`}
      className="flex items-center gap-2 xl:flex-col xl:gap-1"
    >
      <span className="rounded-full px-2.5 py-0.5 text-[15px] leading-tight font-[800] text-white ring-1 ring-[#5fc48a]/60">
        {r.toFixed(1)}
      </span>
      <span className="flex gap-px" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => (
          <Star
            key={i}
            className={cn('size-3.5', i < Math.round(r) ? 'fill-orange text-orange' : 'text-white/25')}
          />
        ))}
      </span>
      <span className="text-[12px] font-semibold text-[#ffc46e]" aria-hidden>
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
  const showLead = numbered || !!result.featured;
  const chips = d.chips.filter(Boolean) as string[];
  const more = chips.length - 4;
  return (
    <article
      className={cn(
        'grid items-center gap-x-3 gap-y-3 rounded-[16px] p-3 text-white ring-1 xl:min-h-[96px] xl:gap-x-4 xl:px-4 xl:py-3',
        showLead ? 'grid-cols-[auto_minmax(0,1fr)]' : 'grid-cols-[minmax(0,1fr)]',
        showLead ? RANK_COLS : PLAIN_COLS,
        medal?.row ??
          (result.featured
            ? 'bg-[linear-gradient(90deg,#2a1d0c_0%,#151413_42%)] ring-[#f39c32]/40'
            : 'bg-[#151413] ring-white/[.08]'),
      )}
      data-testid="result-card"
      data-featured={result.featured || undefined}
    >
      {/* Rank (trophy for the top three) or Featured */}
      <div className={cn('flex items-center justify-center', !showLead && 'hidden')}>
        {result.featured ? (
          <span className="inline-flex flex-col items-center gap-0.5 rounded-[8px] bg-[#3a2a12] px-1 py-0.5 text-[9px] font-bold tracking-wide text-[#ffc46e] uppercase xl:text-[10px]">
            <Sparkles className="size-3" aria-hidden />
            Featured
          </span>
        ) : medal ? (
          <span className="flex flex-col items-center" aria-label={`Rank ${rank}`}>
            <Trophy className={cn('size-6', medal.trophy)} aria-hidden />
            <span className="text-[11px] font-bold text-white/85" aria-hidden>
              {rank}
            </span>
          </span>
        ) : (
          <span
            className="inline-flex size-8 items-center justify-center rounded-full bg-white/[.08] text-[13px] font-extrabold text-white"
            aria-label={`Rank ${rank}`}
          >
            {rank}
          </span>
        )}
      </div>

      {/* Logo, name, place */}
      <div className="flex min-w-0 items-center gap-3">
        <ResultLink
          id={result.id}
          href={d.href}
          className={cn(
            'block size-14 shrink-0 overflow-hidden rounded-[12px] bg-white text-base ring-2',
            medal?.logo ?? 'ring-white/10',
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
          <h3 className="text-[16px] leading-snug font-[800] text-white">
            <ResultLink id={result.id} href={d.href} className="hover:underline">
              {result.name}
            </ResultLink>
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-white/75">
            {d.verified && (
              <span className="inline-flex items-center gap-1 font-semibold text-[#7fe0a0]">
                <BadgeCheck className="size-3.5" aria-hidden /> Verified
              </span>
            )}
            {d.subtitle}
          </p>
        </div>
      </div>

      {/* Rating */}
      <div className={cn('col-span-full xl:col-span-1 xl:items-center', col)}>
        <Rating value={result.rating} count={result.reviewCount} />
      </div>

      {/* Key facts */}
      <div className={cn('col-span-full xl:col-span-1', col)}>
        <ul className="flex flex-wrap gap-1.5" aria-label={`${d.kindLabel} details`}>
          {chips.slice(0, 4).map((c) => (
            <li
              key={c}
              className="rounded-full bg-white/[.08] px-2.5 py-1 text-[12px] leading-4 font-medium whitespace-nowrap text-white/90"
            >
              {c}
            </li>
          ))}
          {more > 0 && (
            <li
              className="rounded-full bg-[#3a2a12] px-2 py-1 text-[12px] leading-4 font-semibold text-[#ffc46e]"
              title={chips.slice(4).join(', ')}
            >
              +{more}
            </li>
          )}
        </ul>
      </div>

      {/* Price */}
      <div className={cn('col-span-full flex items-baseline gap-2 xl:col-span-1', col)}>
        <p className="text-[12px] text-white/75 xl:order-first">{d.priceLabel}</p>
        <p data-testid={d.priceTestId}>
          <strong className="text-[16px] font-[800] whitespace-nowrap text-white">{d.price}</strong>
          {d.priceUnit && (
            <span className="ml-1 text-[12px] text-white/75 xl:ml-0 xl:block">{d.priceUnit}</span>
          )}
        </p>
        <span
          aria-hidden
          className="mt-1.5 hidden h-1 w-full max-w-[120px] rounded-full bg-[linear-gradient(90deg,#2a7a4f,#5fc48a)] xl:block"
        />
      </div>

      {/* Actions: two-part View / Compare box, then Save */}
      <div
        className={cn(
          'col-span-full flex items-center gap-2 xl:col-span-1 xl:!flex-row xl:!justify-start',
          col,
        )}
      >
        <div className="min-w-0 flex-1 rounded-[12px] bg-[linear-gradient(135deg,#f39c32,#5fc48a)] p-[1.5px] xl:w-[118px] xl:flex-none">
          <ResultLink
            id={result.id}
            href={d.href}
            className="flex min-h-9 items-center justify-center gap-0.5 rounded-t-[10.5px] bg-[linear-gradient(90deg,#f7b55e,#f39c32)] px-2 text-[14px] font-extrabold text-on-orange transition-[filter] hover:brightness-105"
          >
            View <span className="sr-only">{result.name}</span>
            <ChevronRight className="size-4" aria-hidden />
          </ResultLink>
          <div className="[&>span]:flex [&>span]:w-full">
            <CompareButton
              id={result.id}
              name={result.name}
              category={d.compare}
              className="min-h-8 w-full gap-1 rounded-t-none rounded-b-[10.5px] border-0 bg-[#100e0f] px-2 text-[11px] font-bold tracking-[0.08em] text-white uppercase shadow-none hover:bg-[#1f2a22] [&_svg]:size-3.5"
            />
          </div>
        </div>
        <ShortlistButton
          targetType={d.shortlist}
          targetId={result.id}
          className="min-h-11 shrink-0 gap-1.5 rounded-full border-0 bg-transparent px-4 text-[13px] font-bold text-white ring-1 ring-[#5fc48a]/60 hover:bg-white/10 hover:text-white"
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
        <a href={`/institutions/${r.institutionSlug}`} className="font-medium text-[#8fe0b0] hover:underline">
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
    price: r.priceUGX === 0 ? <span className="text-[#7fe0a0]">Free</span> : ugx(r.priceUGX),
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
        'hidden gap-x-4 rounded-[12px] bg-[#100e0f] px-4 py-2.5 text-xs font-semibold tracking-wide text-white/85 uppercase xl:grid',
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

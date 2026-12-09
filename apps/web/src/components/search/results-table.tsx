import { BadgeCheck, ChevronRight, Sparkles } from 'lucide-react';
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
import { duration, label, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ResultLink } from './result-link';

export type TableKind = 'school' | 'programme' | 'institution' | 'material';

type Cell = { head: string; value: React.ReactNode; testId?: string };
type RowData = {
  href: string;
  sub?: React.ReactNode;
  verified?: boolean;
  /** Middle columns (the same heads for every row of a kind). */
  cells: Cell[];
  shortlist: Parameters<typeof ShortlistButton>[0]['targetType'];
  compare: Parameters<typeof CompareButton>[0]['category'];
};

const join = (xs: (string | null | undefined | false)[]) => xs.filter(Boolean).join(', ') || '—';

function school(r: SchoolResult): RowData {
  return {
    href: `/schools/${r.slug}`,
    verified: r.verified,
    cells: [
      {
        head: 'District',
        value: `${r.district}${r.distanceKm !== null ? ` · ${r.distanceKm} km` : ''}`,
      },
      { head: 'Level', value: join(r.levels.map((l) => label(l))) },
      { head: 'Day / boarding', value: join([label(r.boardingType), label(r.gender)]) },
      {
        head: 'Fees from',
        value: (
          <>
            <strong className="font-extrabold whitespace-nowrap text-ink">{ugx(r.feesFrom)}</strong>
            {r.feesFrom !== null && <span className="block text-[12px] text-muted">per term</span>}
          </>
        ),
        testId: 'fees-from',
      },
    ],
    shortlist: 'SCHOOL',
    compare: 'schools',
  };
}

function programme(r: ProgrammeResult): RowData {
  return {
    href: `/programmes/${r.slug}`,
    sub: (
      <a href={`/institutions/${r.institutionSlug}`} className="font-medium text-navy hover:underline">
        {r.institutionName}
      </a>
    ),
    cells: [
      { head: 'Award', value: label(r.awardLevel) },
      { head: 'Duration', value: duration(r.durationMonths) },
      {
        head: 'Study mode',
        value: join(r.studyModes.map((m) => label(m))),
      },
      {
        head: 'Tuition',
        value: (
          <>
            <strong className="font-extrabold whitespace-nowrap text-ink">{ugx(r.tuitionPerSemester)}</strong>
            <span className="block text-[12px] text-muted">per semester</span>
          </>
        ),
      },
    ],
    shortlist: 'PROGRAMME',
    compare: 'programmes',
  };
}

function institution(r: InstitutionResult): RowData {
  return {
    href: `/institutions/${r.slug}`,
    verified: true,
    cells: [
      { head: 'District', value: r.district },
      { head: 'Type', value: join([label(r.type), r.accredited && 'Accredited']) },
      { head: 'Programmes', value: join([String(r.programmeCount), r.hostels && 'Hostels']) },
      {
        head: 'Tuition from',
        value: (
          <>
            <strong className="font-extrabold whitespace-nowrap text-ink">{ugx(r.tuitionFrom)}</strong>
            {r.tuitionFrom !== null && <span className="block text-[12px] text-muted">per semester</span>}
          </>
        ),
      },
    ],
    shortlist: 'INSTITUTION',
    compare: 'institutions',
  };
}

function material(r: MaterialResult): RowData {
  return {
    href: `/materials/${r.slug}`,
    sub: <span>by {r.providerName}</span>,
    cells: [
      { head: 'Type', value: label(r.type) },
      { head: 'Level', value: join([label(r.level), r.classLabel]) },
      { head: 'Subject', value: r.subject },
      {
        head: 'Price',
        value:
          r.priceUGX === 0 ? (
            <strong className="font-extrabold text-ok">Free</strong>
          ) : (
            <strong className="font-extrabold whitespace-nowrap text-ink">{ugx(r.priceUGX)}</strong>
          ),
      },
    ],
    shortlist: 'MATERIAL',
    compare: 'materials',
  };
}

function rowData(r: SearchResult): RowData {
  return r.kind === 'school'
    ? school(r)
    : r.kind === 'programme'
      ? programme(r)
      : r.kind === 'institution'
        ? institution(r)
        : material(r);
}

const NAME_HEAD: Record<TableKind, string> = {
  school: 'School',
  programme: 'Programme',
  institution: 'University / college',
  material: 'Material',
};

/** Heads of the middle columns, in the order the row builders above return their cells. */
const HEADS: Record<TableKind, string[]> = {
  school: ['District', 'Level', 'Day / boarding', 'Fees from'],
  programme: ['Award', 'Duration', 'Study mode', 'Tuition'],
  institution: ['District', 'Type', 'Programmes', 'Tuition from'],
  material: ['Type', 'Level', 'Subject', 'Price'],
};

const cellBase =
  'px-3 py-3 align-middle text-[13.5px] text-ink max-md:block max-md:p-0 max-md:before:block max-md:before:text-[11px] max-md:before:font-semibold max-md:before:tracking-wide max-md:before:text-muted max-md:before:uppercase max-md:before:content-[attr(data-label)]';

/**
 * Search results as a table (S/N, name, key facts, price, actions), like a directory listing. On phones each row
 * becomes a card. Featured (paid) rows show "Featured" instead of a number, so payment never looks like a rank.
 */
export function ResultsTable({
  kind,
  results,
  numbers,
  head = true,
}: {
  kind: TableKind;
  results: SearchResult[];
  /** S/N per result; null for featured rows. */
  numbers: (number | null)[];
  head?: boolean;
}) {
  const cols = HEADS[kind];
  return (
    <div className="overflow-hidden md:rounded-[14px] md:border md:border-line md:bg-white">
      <div className="md:overflow-x-auto">
        <table className="w-full border-collapse text-left max-md:block" aria-label="Results">
          {head && (
            <thead className="bg-navy text-white max-md:hidden">
              <tr>
                <th scope="col" className="w-14 px-3 py-3 text-center text-[12.5px] font-bold">
                  S/N
                </th>
                <th scope="col" className="px-3 py-3 text-[12.5px] font-bold">
                  {NAME_HEAD[kind]}
                </th>
                {cols.map((c) => (
                  <th key={c} scope="col" className="px-3 py-3 text-[12.5px] font-bold">
                    {c}
                  </th>
                ))}
                <th scope="col" className="px-3 py-3 text-[12.5px] font-bold">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
          )}
          <tbody className="max-md:block max-md:space-y-3">
            {results.map((r, i) => {
              const d = rowData(r);
              const n = r.featured ? null : (numbers[i] ?? null);
              return (
                <tr
                  key={r.id}
                  data-testid="result-card"
                  data-featured={r.featured || undefined}
                  className={cn(
                    'border-line max-md:grid max-md:grid-cols-2 max-md:gap-x-3 max-md:gap-y-2.5 max-md:rounded-[14px] max-md:border max-md:p-3 md:border-t md:first:border-t-0',
                    r.featured ? 'bg-[#fff8ee]' : 'bg-white md:hover:bg-[#f7f9fc]',
                  )}
                >
                  <td className="px-3 py-3 text-center align-middle max-md:hidden">
                    {n === null ? <FeaturedBadge /> : <span className="text-[13.5px] text-muted">{n}</span>}
                  </td>
                  <td className="px-3 py-3 align-middle max-md:col-span-2 max-md:p-0">
                    <div className="flex min-w-0 items-center gap-3">
                      <ResultLink
                        id={r.id}
                        href={d.href}
                        className="block size-11 shrink-0 overflow-hidden rounded-full border border-line text-sm"
                        tabIndex={-1}
                        aria-hidden
                      >
                        <ImageOrPlaceholder src={r.imageUrl} alt={r.name} className="text-sm text-navy/70" />
                      </ResultLink>
                      <div className="min-w-0">
                        {r.featured && (
                          <span className="md:hidden">
                            <FeaturedBadge />
                          </span>
                        )}
                        <h3 className="text-[14.5px] leading-snug font-extrabold text-ink uppercase md:max-w-[260px]">
                          <ResultLink id={r.id} href={d.href} className="hover:text-navy hover:underline">
                            {r.name}
                          </ResultLink>
                        </h3>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-muted">
                          {d.verified && (
                            <span className="inline-flex items-center gap-1 font-semibold text-ok">
                              <BadgeCheck className="size-3.5" aria-hidden /> Verified
                            </span>
                          )}
                          {d.sub}
                          {r.reviewCount > 0 && <Stars value={r.rating} count={r.reviewCount} />}
                        </p>
                      </div>
                    </div>
                  </td>
                  {d.cells.map((c) => (
                    <td key={c.head} data-label={c.head} className={cellBase} data-testid={c.testId}>
                      {c.value}
                    </td>
                  ))}
                  <td className="px-3 py-3 align-middle max-md:col-span-2 max-md:p-0">
                    <div className="grid grid-cols-2 gap-1.5 md:w-[188px] md:ml-auto">
                      <ResultLink
                        id={r.id}
                        href={d.href}
                        className="col-span-2 inline-flex min-h-10 items-center justify-center gap-0.5 rounded-[9px] bg-orange px-4 text-[13.5px] font-bold text-navy transition-colors hover:bg-orange-hover"
                      >
                        View <span className="sr-only">{r.name}</span>
                        <ChevronRight className="size-4" aria-hidden />
                      </ResultLink>
                      <CompareButton
                        id={r.id}
                        name={r.name}
                        category={d.compare}
                        className="min-h-9 w-full rounded-[9px] px-2 text-[12px] font-semibold"
                      />
                      <ShortlistButton
                        targetType={d.shortlist}
                        targetId={r.id}
                        className="min-h-9 w-full rounded-[9px] border border-line bg-white px-2 text-[12px] font-semibold text-navy hover:bg-page"
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FeaturedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-warn-bg px-2 py-0.5 text-[10.5px] font-bold tracking-wide text-warn uppercase">
      <Sparkles className="size-3" aria-hidden /> Featured
    </span>
  );
}

export function tableKind(category: string, view: string | undefined): TableKind {
  return category === 'schools'
    ? 'school'
    : category === 'materials'
      ? 'material'
      : view === 'institutions'
        ? 'institution'
        : 'programme';
}

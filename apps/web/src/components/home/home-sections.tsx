import Link from 'next/link';
import { ChevronRight, MapPin } from 'lucide-react';
import { DISTRICTS } from '@edu/shared';
import { FeeBudget } from './fee-budget';

/** Main towns first; slugs that are not in the district list are skipped. */
const TOP_DISTRICTS = [
  'kampala',
  'wakiso',
  'mukono',
  'jinja',
  'mbarara',
  'gulu',
  'mbale',
  'masaka',
  'lira',
  'arua',
  'kabarole',
  'hoima',
]
  .map((slug) => DISTRICTS.find((d) => d.slug === slug))
  .filter((d): d is (typeof DISTRICTS)[number] => Boolean(d));

/** "Schools by district" link grid beside the fee budget slider. */
export function DistrictsAndBudget() {
  return (
    <section aria-labelledby="by-district" className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="rounded-[14px] border border-line bg-white p-4 md:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="by-district" className="text-[19px] font-extrabold text-ink">
            Schools by district
          </h2>
          <Link href="/schools" className="text-[14px] font-semibold text-navy hover:underline">
            All districts
          </Link>
        </div>
        <ul className="mt-3 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {TOP_DISTRICTS.map((d) => (
            <li key={d.slug}>
              <Link
                href={`/schools?district=${d.slug}`}
                className="group flex min-h-12 items-center gap-2.5 rounded-[10px] border border-line px-3 py-2 hover:border-navy/30 hover:bg-page"
              >
                <MapPin className="size-4 shrink-0 text-orange-text" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-bold text-ink">{d.name}</span>
                  <span className="block truncate text-[12px] text-muted">
                    {d.region.charAt(0) + d.region.slice(1).toLowerCase()} region
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted group-hover:text-navy" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <FeeBudget />
    </section>
  );
}

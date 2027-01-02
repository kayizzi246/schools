import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import type { DistrictCount } from '@edu/shared';
import { HomeHeading, homeButton } from './heading';

const SHOWN = 12;

/** One district and how many schools it has. Also on the page with all districts. */
export function DistrictLink({ d }: { d: DistrictCount }) {
  return (
    <Link
      href={`/schools/${d.slug}`}
      className="group flex min-h-12 items-center gap-2 rounded-[12px] bg-white px-3 ring-1 ring-[#e6e9e3] hover:bg-[#e6f4e9] hover:ring-navy/40 focus-visible:ring-4 focus-visible:ring-navy/40 focus-visible:outline-none"
    >
      <MapPin className="size-4 shrink-0 text-orange-text" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-[15.5px] font-bold text-ink">{d.name}</span>
      <span className="text-[14px] text-muted tabular-nums">
        {d.schools.toLocaleString('en-US')}
        <span className="sr-only"> {d.schools === 1 ? 'school' : 'schools'}</span>
      </span>
    </Link>
  );
}

/** "Schools by district" (owner, 2027-01-02: very easy to find something): most parents start from a place. */
export function ByDistrict({ districts }: { districts: DistrictCount[] }) {
  if (!districts.length) return null;
  return (
    <section aria-labelledby="by-district" className="section-t container-page">
      <HomeHeading id="by-district" before="Schools by" mark="district" />
      <ul className="mt-3.5 grid grid-cols-2 gap-2 md:mt-5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {districts.slice(0, SHOWN).map((d) => (
          <li key={d.slug}>
            <DistrictLink d={d} />
          </li>
        ))}
      </ul>
      {districts.length > SHOWN && (
        <p className="mt-3 text-center">
          <Link href="/districts" className={homeButton}>
            All {districts.length} districts <ArrowRight className="size-4" aria-hidden />
          </Link>
        </p>
      )}
    </section>
  );
}

import type { Metadata } from 'next';
import { DistrictLink } from '@/components/home/by-district';
import { GlowBand } from '@/components/layout/glow-band';
import { JsonLd } from '@/components/listing/json-ld';
import { HeroSearch } from '@/components/search/search-box';
import { getDistricts } from '@/lib/search-data';
import { SITE } from '@/lib/seo';

// Not at build time: the API cannot be reached then.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Schools by district in Uganda',
  description:
    'Every district of Uganda with its nursery, primary and secondary schools. Pick a district, compare school fees and call the school.',
  alternates: { canonical: '/districts' },
};

/** Every district that has schools, by region: for parents who start from a place, and a way in for Google. */
export default async function DistrictsPage() {
  const districts = await getDistricts();
  const byName = [...districts].sort((a, b) => a.name.localeCompare(b.name));
  const regions = [...new Set(byName.map((d) => d.region))]
    .sort()
    .map((region) => [region, byName.filter((d) => d.region === region)] as const);
  return (
    <div className="page-end bg-[#f4f7f5]">
      <GlowBand>
        <div className="container-page py-3 md:py-4 md:text-center">
          <h1 className="text-[24px] leading-tight tracking-[-0.025em] text-white md:text-[32px]">
            Schools by district
          </h1>
          <p className="mt-1 text-[15px] text-white/85 md:text-[16px]">Pick a district, or type an area.</p>
          <HeroSearch category="schools" params={{}} live={false} quick={[]} />
        </div>
      </GlowBand>
      <div className="container-page list-y space-y-4">
        {!districts.length && (
          <p className="rounded-[14px] bg-white p-4 text-muted">
            We could not load the districts. Try again.
          </p>
        )}
        {regions.map(([region, rows]) => (
          <section key={region} aria-label={region}>
            <h2 className="mb-2 text-[19px] font-[800] text-ink">{region}</h2>
            <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {rows.map((d) => (
                <li key={d.slug}>
                  <DistrictLink d={d} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'Schools by district in Uganda',
          itemListElement: districts.map((d, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: `Schools in ${d.name}`,
            url: `${SITE}/schools/${d.slug}`,
          })),
        }}
      />
    </div>
  );
}

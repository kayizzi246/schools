import type { Metadata } from 'next';
import { Hero } from '@/components/home/hero';
import { TrustStrip } from '@/components/home/trust-strip';
import { RecentListings } from '@/components/home/recent';
import { TopRanked, type RankedTab } from '@/components/home/top-ranked';
import { HomeCta } from '@/components/home/home-cta';
import { Promo2027 } from '@/components/home/promo-2027';
import type { SearchResult } from '@edu/shared';
import { ByDistrict } from '@/components/home/by-district';
import { ExploreBlocks } from '@/components/home/explore-blocks';
import { SectionReveal } from '@/components/motion/section-reveal';
import { getDistricts } from '@/lib/search-data';
import { serverApi } from '@/lib/server-api';
import { siteContent } from '@/lib/site-content';
import { JsonLd } from '@/components/listing/json-ld';
import { BRAND } from '@/lib/brand';
import { SITE } from '@/lib/seo';

/** Home shows the top 10 of each list; "See all" opens the full ranking (owner, 2026-12-15; was 5). */
const TOP = 10;

/** How people write our name. Tells Google that they are the same. */
const OTHER_NAMES = ['SchoolsPortal Uganda', 'Schools Portal Uganda', 'School Portal UG', 'schoolsportalug'];

/** "parents love in 2027": already next year (owner, 2026-12-15); after 2027 it follows the calendar. */
const HEADING_YEAR = Math.max(2027, new Date().getFullYear());

/** Top-rated lists for the home comparison table: ranked by reviews only, Featured never included. */
async function topRanked(): Promise<RankedTab[]> {
  const get = (category: RankedTab['key']) =>
    serverApi<{ results: SearchResult[] }>(`/search/top?category=${category}&limit=${TOP}`, {
      revalidate: 300,
      tags: ['home'],
    })
      .then((r) => r?.results ?? [])
      .catch(() => []);
  const [schools, institutions, materials] = await Promise.all([
    get('schools'),
    get('institutions'),
    get('materials'),
  ]);
  return [
    {
      key: 'schools',
      label: 'Schools',
      title: 'schools',
      results: schools,
      href: '/schools?sort=rating',
    },
    {
      key: 'institutions',
      label: 'Universities & Colleges',
      title: 'universities and colleges',
      results: institutions,
      href: '/institutions?view=institutions&sort=rating',
    },
    {
      key: 'materials',
      label: 'E-Learning',
      title: 'study materials',
      results: materials,
      href: '/materials?sort=rating',
    },
  ];
}

export const revalidate = 300;
export async function generateMetadata(): Promise<Metadata> {
  const schools = (await getDistricts()).reduce((n, d) => n + d.schools, 0);
  const about = schools >= 1000 ? `over ${(Math.floor(schools / 1000) * 1000).toLocaleString('en-US')} ` : '';
  return {
    alternates: { canonical: '/' },
    description: `Find a school in Uganda: ${about}nursery, primary and secondary schools with fees, phone numbers and reviews. Also universities, courses, past papers and bursaries.`,
  };
}

export default async function HomePage() {
  const [ranked, content, districts] = await Promise.all([topRanked(), siteContent(), getDistricts()]);
  return (
    <>
      <Hero content={content} districts={districts} />
      <TrustStrip />

      {/* One background and one distance between the blocks, down to the footer (owner, 2026-12-29: uniform). */}
      <div className="page-end bg-[#f8f7f3]">
        {/* Each section fades and rises in as it scrolls into view (owner, 2026-12-18). */}
        <SectionReveal>
          <ExploreBlocks />
        </SectionReveal>
        <RecentListings />
        <SectionReveal>
          <ByDistrict districts={districts} />
        </SectionReveal>
        <SectionReveal>
          <TopRanked tabs={ranked} year={HEADING_YEAR} />
        </SectionReveal>
        <SectionReveal>
          <div className="section-t container-page">
            <Promo2027 />
          </div>
        </SectionReveal>
        <SectionReveal>
          <HomeCta audience="home" />
        </SectionReveal>
      </div>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebSite',
              '@id': `${SITE}/#website`,
              name: BRAND,
              alternateName: OTHER_NAMES,
              url: SITE,
              inLanguage: 'en-UG',
            },
            {
              '@type': 'Organization',
              '@id': `${SITE}/#organization`,
              name: BRAND,
              alternateName: OTHER_NAMES,
              url: SITE,
              logo: `${SITE}/icons/icon-512.png`,
              areaServed: { '@type': 'Country', name: 'Uganda' },
            },
          ],
        }}
      />
    </>
  );
}

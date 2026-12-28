import type { Metadata } from 'next';
import { Hero } from '@/components/home/hero';
import { TrustStrip } from '@/components/home/trust-strip';
import { TopRanked, type RankedTab } from '@/components/home/top-ranked';
import { HomeCta } from '@/components/home/home-cta';
import type { SearchResult } from '@edu/shared';
import { Promo2027 } from '@/components/home/promo-2027';
import { SectionReveal } from '@/components/motion/section-reveal';
import { serverApi } from '@/lib/server-api';
import { siteContent } from '@/lib/site-content';
import { JsonLd } from '@/components/listing/json-ld';
import { BRAND } from '@/lib/brand';
import { SITE } from '@/lib/seo';

/** Home shows the top 10 of each list; "See all" opens the full ranking (owner, 2026-12-15; was 5). */
const TOP = 10;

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
export const metadata: Metadata = { alternates: { canonical: '/' } };

export default async function HomePage() {
  const [ranked, content] = await Promise.all([topRanked(), siteContent()]);
  return (
    <>
      <Hero content={content} />
      <TrustStrip />

      <div>
        {/* Each section fades and rises in as it scrolls into view (owner, 2026-12-18). */}
        <SectionReveal>
          {/* The "Start here" tiles above the promo are gone: the directory in the hero has the same links (owner, 2026-12-28). */}
          <section aria-labelledby="promo-title" className="section-y bg-[#f8f7f3]">
            <div className="container-page">
              <div className="mx-auto max-w-[1480px]">
                <Promo2027 />
              </div>
            </div>
          </section>
        </SectionReveal>
        <SectionReveal>
          <TopRanked tabs={ranked} year={HEADING_YEAR} />
        </SectionReveal>
        <SectionReveal>
          <HomeCta />
        </SectionReveal>
      </div>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'WebSite', '@id': `${SITE}/#website`, name: BRAND, url: SITE, inLanguage: 'en-UG' },
            {
              '@type': 'Organization',
              '@id': `${SITE}/#organization`,
              name: BRAND,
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

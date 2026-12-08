import Link from 'next/link';
import { ArrowRight, BookOpen, GraduationCap, School, Sparkles, Wrench } from 'lucide-react';
import { Bento } from '@/components/home/bento';
import BlurText from '@/components/react-bits/BlurText';
import { BenefitsAccordion } from '@/components/home/benefits';
import { Bubble, Swirl } from '@/components/home/decor';
import { Hero } from '@/components/home/hero';
import { PhoneFrame, SearchScreen, WelcomeScreen } from '@/components/home/phone';
import { Reveal } from '@/components/home/reveal';
import { Testimonials } from '@/components/home/testimonials';
import type { HomeData } from '@/components/home/types';
import { Popular } from '@/components/home/popular';
import { TopRanked, type RankedTab } from '@/components/home/top-ranked';
import type { SearchResult } from '@edu/shared';
import { serverApi } from '@/lib/server-api';

const TOP = 5;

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
      href: '/search?category=schools&sort=rating',
    },
    {
      key: 'institutions',
      label: 'Universities & Colleges',
      title: 'universities and colleges',
      results: institutions,
      href: '/search?category=institutions&view=institutions&sort=rating',
    },
    {
      key: 'materials',
      label: 'E-Learning',
      title: 'study materials',
      results: materials,
      href: '/search?category=materials&sort=rating',
    },
  ];
}

export const revalidate = 300;

/** Quick links strip under the hero (in place of a logo row). */
const QUICK = [
  { Icon: Sparkles, label: 'Nursery', href: '/search?category=schools&level=KINDERGARTEN' },
  { Icon: School, label: 'Primary', href: '/search?category=schools&level=PRIMARY' },
  { Icon: School, label: 'O-Level', href: '/search?category=schools&level=O_LEVEL' },
  { Icon: School, label: 'A-Level', href: '/search?category=schools&level=A_LEVEL' },
  { Icon: GraduationCap, label: 'Degrees', href: '/search?category=institutions&award=DEGREE' },
  { Icon: Wrench, label: 'Diplomas', href: '/search?category=institutions&award=DIPLOMA' },
  { Icon: BookOpen, label: 'Past papers', href: '/search?category=materials&type=PAST_PAPER' },
];

export default async function HomePage() {
  const [data, ranked] = await Promise.all([
    serverApi<HomeData>('/home', { revalidate: 300, tags: ['home'] }).catch(() => null),
    topRanked(),
  ]);
  const testimonials = data?.testimonials ?? [];
  return (
    <>
      <Hero data={data} />

      <TopRanked tabs={ranked} year={new Date().getFullYear()} />

      <nav aria-label="Browse by level" className="border-b border-line bg-white">
        <ul className="container-page flex gap-2 overflow-x-auto py-6 md:justify-between md:gap-4">
          {QUICK.map((q) => (
            <li key={q.label} className="shrink-0">
              <Link
                href={q.href}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 font-display text-[17px] font-bold text-[#6b7685] transition-colors hover:bg-page hover:text-navy md:text-[19px]"
              >
                <q.Icon className="size-5" aria-hidden />
                {q.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {data && <Bento data={data} />}

      <section
        aria-labelledby="why-title"
        className="relative isolate overflow-hidden bg-cream py-16 md:py-24"
      >
        <Swirl className="bottom-10 -left-16 w-56 text-navy/70" />
        <div className="container-page grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <BlurText
              as="h2"
              id="why-title"
              text="Why parents and students use us"
              delay={90}
              className="text-[30px] leading-tight font-extrabold tracking-tight text-navy md:text-[42px]"
            />
            <BenefitsAccordion />
          </Reveal>
          {data && (
            <Reveal
              delay={0.1}
              className="relative mx-auto flex h-[470px] w-full max-w-[460px] justify-center"
            >
              <PhoneFrame className="absolute top-14 left-0 w-[200px] -rotate-3 sm:left-6">
                <WelcomeScreen count={data.counts.schools} />
              </PhoneFrame>
              <PhoneFrame className="absolute top-0 right-0 z-10 w-[215px] rotate-2 sm:right-4">
                <SearchScreen schools={data.popularSchools} />
              </PhoneFrame>
              <Bubble className="right-0 bottom-10 z-20 size-20" />
            </Reveal>
          )}
        </div>
      </section>

      {data && (
        <Popular
          schools={data.popularSchools}
          programmes={data.popularProgrammes}
          materials={data.popularMaterials}
        />
      )}

      {testimonials.length > 0 && (
        <section
          aria-labelledby="reviews-title"
          className="relative isolate overflow-hidden bg-white py-16 md:py-20"
        >
          <Bubble className="top-1/2 -left-10 size-24" />
          <div className="container-page">
            <Reveal className="text-center">
              <p className="inline-flex items-center gap-2 rounded-full bg-page px-3 py-1 text-xs font-semibold text-navy">
                <span className="size-2 rounded-full bg-orange" aria-hidden /> Reviews
              </p>
              <BlurText
                as="h2"
                id="reviews-title"
                text="What parents and students are saying"
                delay={90}
                className="justify-center mx-auto mt-3 max-w-xl text-[28px] leading-tight font-extrabold tracking-tight text-ink md:text-[38px]"
              />
            </Reveal>
            <Testimonials items={testimonials} />
          </div>
        </section>
      )}

      <section aria-labelledby="cta-title" className="relative isolate overflow-hidden bg-cream">
        <Swirl className="-top-6 -right-12 w-72 text-navy/70" />
        <div className="container-page grid items-center gap-10 pt-14 lg:grid-cols-2 lg:pt-16">
          <Reveal className="pb-4 lg:pb-16">
            <BlurText
              as="h2"
              id="cta-title"
              text="Ready to find the right school?"
              delay={90}
              className="text-[30px] leading-tight font-extrabold tracking-tight text-navy md:text-[40px]"
            />
            <p className="mt-3 max-w-md text-muted">
              Search verified schools, universities, colleges and study materials across Uganda. Save a
              shortlist, compare and enquire in minutes.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/search?category=schools"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-navy px-6 font-display text-[14px] font-bold text-white hover:bg-navy-deep"
              >
                Start searching <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/for-schools"
                className="inline-flex min-h-12 items-center rounded-full bg-orange px-6 font-display text-[14px] font-bold text-navy hover:bg-orange-hover"
              >
                List your school, free
              </Link>
            </div>
          </Reveal>
          {data && (
            <div className="relative mx-auto h-[300px] w-full max-w-[420px] overflow-hidden">
              <PhoneFrame className="absolute top-0 left-1/2 w-[230px] -translate-x-1/2">
                <SearchScreen schools={data.popularSchools} />
              </PhoneFrame>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

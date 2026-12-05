import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  GitCompareArrows,
  GraduationCap,
  MessageSquare,
  School,
  Search,
} from 'lucide-react';
import {
  Popular,
  type PopularMaterial,
  type PopularProgramme,
  type PopularSchool,
} from '@/components/home/popular';
import { TopRanked, type RankedTab } from '@/components/home/top-ranked';
import { HeroSearch } from '@/components/search/hero-search';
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

interface HomeData {
  counts: { schools: number; institutions: number; programmes: number; materials: number };
  popularSchools: PopularSchool[];
  popularProgrammes: PopularProgramme[];
  popularMaterials: PopularMaterial[];
}

export default async function HomePage() {
  const [data, ranked] = await Promise.all([
    serverApi<HomeData>('/home', { revalidate: 300, tags: ['home'] }).catch(() => null),
    topRanked(),
  ]);
  return (
    <>
      <section className="relative isolate overflow-hidden bg-[#050a24]">
        <div className="container-page pt-14 pb-16 text-center md:pt-20 md:pb-24">
          <h1 className="mx-auto max-w-4xl text-[38px] leading-[1.06] font-semibold tracking-tight text-white md:text-[56px] xl:text-[64px]">
            Find the right school,
            <br />
            <span className="bg-[linear-gradient(90deg,#f39c32_0%,#e0739a_45%,#6d8bff_100%)] bg-clip-text font-bold text-transparent">
              shape their future
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/85 md:text-xl">
            Verified schools, universities, colleges and study materials. Fees, reviews and admissions in one
            place.
          </p>
          <HeroSearch />
        </div>
      </section>

      <TopRanked tabs={ranked} year={new Date().getFullYear()} />

      {data && (
        <section aria-labelledby="explore-title" className="bg-white py-16">
          <div className="container-page">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-[0.14em] text-orange-text uppercase">Explore</p>
              <h2
                id="explore-title"
                className="mt-2 text-[26px] font-extrabold tracking-tight text-navy md:text-[32px]"
              >
                Start with what you need
              </h2>
              <p className="mt-2 text-muted">
                Every listing below has been checked by our team before going live.
              </p>
            </div>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {[
                {
                  Icon: School,
                  title: 'Schools',
                  count: `${data.counts.schools.toLocaleString('en-UG')} verified schools`,
                  text: 'Nursery, primary, O-Level and A-Level. Compare fees, boarding and results.',
                  href: '/search?category=schools',
                  tone: 'from-[#091e6c] to-[#1d3fb8]',
                  links: [
                    ['Primary', '/search?category=schools&level=PRIMARY'],
                    ['O-Level', '/search?category=schools&level=O_LEVEL'],
                    ['Boarding', '/search?category=schools&boarding=BOARDING'],
                  ],
                },
                {
                  Icon: GraduationCap,
                  title: 'Universities & Colleges',
                  count: `${data.counts.institutions.toLocaleString('en-UG')} institutions · ${data.counts.programmes.toLocaleString('en-UG')} programmes`,
                  text: 'Degrees, diplomas and certificates with tuition, intakes and entry requirements.',
                  href: '/search?category=institutions',
                  tone: 'from-[#4b2fa3] to-[#b8457a]',
                  links: [
                    ['Degrees', '/search?category=institutions&award=DEGREE'],
                    ['Diplomas', '/search?category=institutions&award=DIPLOMA'],
                    ['Evening', '/search?category=institutions&mode=EVENING'],
                  ],
                },
                {
                  Icon: BookOpen,
                  title: 'E-Learning',
                  count: `${data.counts.materials.toLocaleString('en-UG')} study materials`,
                  text: 'Past papers, notes, revision guides and video lessons. Pay with Mobile Money.',
                  href: '/search?category=materials',
                  tone: 'from-[#b25a00] to-[#d9621a]',
                  links: [
                    ['Past papers', '/search?category=materials&type=PAST_PAPER'],
                    ['Free', '/search?category=materials&price=FREE'],
                    ['Videos', '/search?category=materials&type=VIDEO'],
                  ],
                },
              ].map((c) => (
                <li
                  key={c.title}
                  className="group relative flex flex-col overflow-hidden rounded-[22px] border border-line bg-page p-6 transition-shadow hover:shadow-[0_24px_50px_-30px_rgba(9,30,108,.5)]"
                >
                  <span
                    className={`grid size-12 place-items-center rounded-[14px] bg-gradient-to-br text-white shadow-lg ${c.tone}`}
                  >
                    <c.Icon className="size-6" aria-hidden />
                  </span>
                  <h3 className="mt-5 text-xl font-bold text-ink">
                    <Link href={c.href} className="after:absolute after:inset-0 after:rounded-[22px]">
                      {c.title}
                    </Link>
                  </h3>
                  <p className="mt-1 text-sm font-semibold text-navy">{c.count}</p>
                  <p className="mt-3 flex-1 text-muted">{c.text}</p>
                  <div className="relative z-10 mt-5 flex flex-wrap gap-2">
                    {c.links.map(([l, h]) => (
                      <Link
                        key={l}
                        href={h!}
                        className="inline-flex min-h-9 items-center rounded-full border border-line bg-white px-3 text-[13px] font-semibold text-ink hover:border-navy hover:text-navy"
                      >
                        {l}
                      </Link>
                    ))}
                  </div>
                  <ArrowUpRight
                    className="absolute top-6 right-6 size-6 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-navy"
                    aria-hidden
                  />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {data && (
        <Popular
          schools={data.popularSchools}
          programmes={data.popularProgrammes}
          materials={data.popularMaterials}
        />
      )}

      <section id="how-it-works" aria-labelledby="how-title" className="bg-[#050a24] py-16 text-white">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold tracking-[0.14em] text-orange uppercase">How it works</p>
            <h2
              id="how-title"
              className="mt-2 text-[26px] font-extrabold tracking-tight text-white md:text-[32px]"
            >
              From search to the first day of term
            </h2>
          </div>
          <ol className="relative mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
            <span
              aria-hidden
              className="absolute top-7 right-[16%] left-[16%] hidden border-t border-dashed border-white/25 md:block"
            />
            {[
              {
                Icon: Search,
                title: 'Search',
                text: 'Filter by area, fees, boarding, course, intake or subject.',
              },
              {
                Icon: GitCompareArrows,
                title: 'Compare',
                text: 'Put up to 3 options side by side. Every listing is checked by our team.',
              },
              {
                Icon: MessageSquare,
                title: 'Enquire or download',
                text: 'Message schools directly, or get materials with Mobile Money.',
              },
            ].map((s, i) => (
              <li key={s.title} className="relative text-center">
                <span className="relative mx-auto grid size-14 place-items-center rounded-full bg-[linear-gradient(135deg,#f39c32,#b8457a_55%,#4f6bff)] p-[2px]">
                  <span className="grid size-full place-items-center rounded-full bg-[#050a24]">
                    <s.Icon className="size-6 text-white" aria-hidden />
                  </span>
                </span>
                <p className="mt-4 text-xs font-bold tracking-[0.14em] text-white/60 uppercase">
                  Step {i + 1}
                </p>
                <h3 className="mt-1 text-lg font-bold text-white">{s.title}</h3>
                <p className="mx-auto mt-2 max-w-xs text-white/75">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="providers-title" className="container-page py-16">
        <div className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(120deg,#091e6c_0%,#1d3fb8_60%,#4b2fa3_100%)] p-6 text-white md:p-10">
          <div
            aria-hidden
            className="absolute -top-24 -right-24 size-72 rounded-full bg-[radial-gradient(closest-side,rgba(243,156,50,.45),transparent)]"
          />
          <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center">
            <div>
              <p className="text-xs font-bold tracking-[0.14em] text-orange uppercase">For providers</p>
              <h2
                id="providers-title"
                className="mt-2 text-[26px] leading-tight font-extrabold text-white md:text-[32px]"
              >
                Run a school, a college, or sell study materials?
              </h2>
              <p className="mt-3 max-w-md text-white/80">
                Listing is free. Our team checks every listing, usually within 2 working days.
              </p>
              <Link
                href="/for-schools"
                className="mt-6 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-orange px-6 font-display text-[14px] font-bold text-navy hover:bg-orange-hover"
              >
                See plans <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            <ul className="grid gap-3">
              {[
                {
                  Icon: School,
                  title: 'List your school',
                  text: 'Get found by parents and receive enquiries.',
                  href: '/register?type=SCHOOL_ADMIN',
                },
                {
                  Icon: Building2,
                  title: 'List your university or college',
                  text: 'Publish programmes and intakes for students across Uganda.',
                  href: '/register?type=INSTITUTION_ADMIN',
                },
                {
                  Icon: BookOpen,
                  title: 'Sell study materials',
                  text: 'Notes, past papers and videos. Paid by Mobile Money.',
                  href: '/register?type=PROVIDER',
                },
              ].map((c) => (
                <li key={c.title}>
                  <Link
                    href={c.href}
                    className="group flex items-center gap-4 rounded-[18px] bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur transition-colors hover:bg-white/15"
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-white text-navy">
                      <c.Icon className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-display font-bold">{c.title}</span>
                      <span className="block text-sm text-white/75">{c.text}</span>
                    </span>
                    <ArrowRight
                      className="size-5 shrink-0 transition-transform group-hover:translate-x-1"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}

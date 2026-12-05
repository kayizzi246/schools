import Link from 'next/link';
import { Building2, GitCompareArrows, MessageSquare, School, Search, BookOpen } from 'lucide-react';
import Image from 'next/image';
import heroImage from '../../../public/images/hero.png';
import { MaterialMiniCard, ProgrammeMiniCard, SchoolMiniCard } from '@/components/listing/mini-cards';
import { TopRanked, type RankedTab } from '@/components/home/top-ranked';
import { HeroSearch } from '@/components/search/hero-search';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
  popularSchools: Parameters<typeof SchoolMiniCard>[0]['s'][];
  popularProgrammes: Parameters<typeof ProgrammeMiniCard>[0]['p'][];
  popularMaterials: Parameters<typeof MaterialMiniCard>[0]['m'][];
}

export default async function HomePage() {
  const [data, ranked] = await Promise.all([
    serverApi<HomeData>('/home', { revalidate: 300, tags: ['home'] }).catch(() => null),
    topRanked(),
  ]);
  return (
    <>
      <section className="relative isolate overflow-hidden bg-[#061450]">
        {/* Colour: deep navy into royal blue, with soft glows and a faint dot grid */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(70%_80%_at_85%_20%,#2c4fd6_0%,rgba(44,79,214,0)_60%),radial-gradient(50%_60%_at_10%_100%,#4b2fa3_0%,rgba(75,47,163,0)_70%),linear-gradient(135deg,#061450_0%,#091e6c_55%,#0d2a8f_100%)]"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 opacity-[0.12] [background-image:radial-gradient(#ffffff_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(180deg,#000_0%,transparent_85%)]"
        />
        <div className="container-page grid items-center gap-10 pt-12 pb-16 md:pt-16 md:pb-20 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
              <span className="size-2 rounded-full bg-orange" aria-hidden />
              Schools, universities and study materials in Uganda
            </p>
            <h1 className="mt-5 text-[36px] leading-[1.04] font-extrabold tracking-tight text-white md:text-[44px] xl:text-[50px]">
              Find the right school.
              <br />
              <span className="text-orange">Shape their future.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#c9d4f5] md:text-xl">
              Compare verified schools, universities, colleges and study materials across Uganda, with fees,
              reviews and admissions in one place.
            </p>
            <HeroSearch tone="dark" />
          </div>
          <div className="relative">
            <div
              aria-hidden
              className="absolute inset-x-[8%] top-[12%] bottom-[4%] -z-10 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,.22),rgba(255,255,255,0))]"
            />
            <Image
              src={heroImage}
              alt=""
              priority
              sizes="(min-width: 1024px) 560px, 100vw"
              className="h-auto w-full drop-shadow-[0_30px_40px_rgba(0,0,0,.35)]"
            />
          </div>
        </div>
      </section>

      <TopRanked tabs={ranked} year={new Date().getFullYear()} />

      {data && (
        <>
          <section className="container-page py-12">
            <div className="mb-5 flex items-end justify-between gap-4">
              <h2 className="text-2xl font-bold">Popular schools near Kampala</h2>
              <Link
                href="/search?category=schools&where=kampala"
                className="text-sm font-semibold text-navy hover:underline"
              >
                See all
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {data.popularSchools.map((s) => (
                <SchoolMiniCard key={s.slug} s={s} />
              ))}
            </div>
          </section>
          <section className="container-page grid gap-10 pb-12 lg:grid-cols-2">
            <div>
              <h2 className="mb-4 text-xl font-bold">Popular programmes</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {data.popularProgrammes.map((p) => (
                  <ProgrammeMiniCard key={p.slug} p={p} />
                ))}
              </div>
            </div>
            <div>
              <h2 className="mb-4 text-xl font-bold">Popular study materials</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {data.popularMaterials.map((m) => (
                  <MaterialMiniCard key={m.slug} m={m} />
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      <section id="how-it-works" className="bg-white py-12">
        <div className="container-page">
          <h2 className="mb-6 text-2xl font-bold">How it works</h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {[
              {
                icon: Search,
                title: '1. Search',
                text: 'Filter by area, fees, boarding, course, intake or subject.',
              },
              {
                icon: GitCompareArrows,
                title: '2. Compare',
                text: 'Put up to 3 options side by side. Every listing is checked by our team.',
              },
              {
                icon: MessageSquare,
                title: '3. Enquire or download',
                text: 'Message schools directly, or get materials with Mobile Money.',
              },
            ].map((s) => (
              <li key={s.title}>
                <Card className="h-full p-5">
                  <s.icon className="size-7 text-orange-text" aria-hidden />
                  <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
                  <p className="mt-1 text-muted">{s.text}</p>
                </Card>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container-page py-12">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: School,
              title: 'For schools',
              text: 'Get found by parents, receive enquiries and fill your places.',
              href: '/register?type=SCHOOL_ADMIN',
              cta: 'List your school',
            },
            {
              icon: Building2,
              title: 'For universities & colleges',
              text: 'Publish programmes and intakes, and reach students across Uganda.',
              href: '/register?type=INSTITUTION_ADMIN',
              cta: 'List your institution',
            },
            {
              icon: BookOpen,
              title: 'For teachers & publishers',
              text: 'Sell notes, past papers and video lessons. Get paid by Mobile Money.',
              href: '/register?type=PROVIDER',
              cta: 'Start selling',
            },
          ].map((c) => (
            <Card key={c.title} className="flex flex-col p-6">
              <c.icon className="size-8 text-navy" aria-hidden />
              <h2 className="mt-3 text-lg font-bold">{c.title}</h2>
              <p className="mt-1 flex-1 text-muted">{c.text}</p>
              <Link
                href={c.href}
                className={buttonVariants({ variant: 'primary', className: 'mt-4 self-start' })}
              >
                {c.cta}
              </Link>
            </Card>
          ))}
        </div>
      </section>
    </>
  );
}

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
      <section className="overflow-hidden bg-white">
        <div className="container-page grid items-center gap-12 pt-10 pb-14 md:pt-16 md:pb-20 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-12">
          <div>
            <h1 className="text-[34px] leading-[1.05] font-extrabold tracking-tight text-navy md:text-[42px] xl:text-[46px]">
              Find the right school.
              <br />
              Shape their future.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted md:text-xl">
              Compare verified schools, universities, colleges and study materials across Uganda, with fees,
              reviews and admissions in one place.
            </p>
            <HeroSearch tone="light" />
          </div>
          <div className="relative">
            <Image
              src={heroImage}
              alt=""
              priority
              sizes="(min-width: 1024px) 520px, 100vw"
              className="h-auto w-full"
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

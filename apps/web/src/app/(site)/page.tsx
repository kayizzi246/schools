import Link from 'next/link';
import { Building2, GitCompareArrows, MessageSquare, School, Search, BookOpen } from 'lucide-react';
import { MaterialMiniCard, ProgrammeMiniCard, SchoolMiniCard } from '@/components/listing/mini-cards';
import { HeroSearch } from '@/components/search/hero-search';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { serverApi } from '@/lib/server-api';

export const revalidate = 300;

interface HomeData {
  counts: { schools: number; institutions: number; programmes: number; materials: number };
  popularSchools: Parameters<typeof SchoolMiniCard>[0]['s'][];
  popularProgrammes: Parameters<typeof ProgrammeMiniCard>[0]['p'][];
  popularMaterials: Parameters<typeof MaterialMiniCard>[0]['m'][];
}

export default async function HomePage() {
  const data = await serverApi<HomeData>('/home', { revalidate: 300, tags: ['home'] }).catch(() => null);
  return (
    <>
      <section className="bg-navy pt-10 pb-14 text-white md:pt-14 md:pb-20">
        <div className="container-page">
          <h1 className="max-w-3xl text-3xl leading-tight font-bold text-white md:text-5xl">
            Find the right school, course or study material in Uganda
          </h1>
          {data && (
            <p className="mt-3 text-[#c7d3e0]">
              {data.counts.schools} verified schools · {data.counts.programmes} programmes ·{' '}
              {data.counts.materials} learning materials
            </p>
          )}
          <HeroSearch />
        </div>
      </section>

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

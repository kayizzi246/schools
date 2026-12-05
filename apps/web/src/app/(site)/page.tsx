import Link from 'next/link';
import {
  Building2,
  GitCompareArrows,
  MessageSquare,
  School,
  Search,
  BookOpen,
  ShieldCheck,
} from 'lucide-react';
import { HeroBoard } from '@/components/home/hero-board';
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
            <hr className="mt-8 w-24 border-line" />
            <div className="mt-6 flex items-start gap-3">
              <ShieldCheck className="mt-0.5 size-6 shrink-0 text-ok" aria-hidden />
              <div>
                <p className="font-display text-lg font-bold text-ink">
                  Every listing is checked before it goes live
                </p>
                {data && (
                  <p className="text-muted">
                    {data.counts.schools} verified schools · {data.counts.programmes} programmes ·{' '}
                    {data.counts.materials} learning materials
                  </p>
                )}
              </div>
            </div>
          </div>
          {data && data.popularSchools.length >= 2 && (
            <div className="hidden px-8 pt-6 pb-16 md:block">
              <HeroBoard schools={data.popularSchools.slice(0, 2)} material={data.popularMaterials[0]} />
            </div>
          )}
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

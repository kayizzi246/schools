import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  GitCompareArrows,
  GraduationCap,
  MessageSquareQuote,
  School,
  Store,
} from 'lucide-react';
import BlurText from '@/components/react-bits/BlurText';
import CountUp from '@/components/react-bits/CountUp';
import SpotlightCard from '@/components/react-bits/SpotlightCard';
import { initials } from '@/lib/format';
import { Bubble, Swirl } from './decor';
import { FeeBudget } from './fee-budget';
import { PhoneFrame, SearchScreen } from './phone';
import { Reveal } from './reveal';
import type { HomeData } from './types';

const card = 'rounded-[22px] bg-white p-5 shadow-[0_20px_50px_-35px_rgba(9,30,108,.45)]';

/** "Everything in one place" grid of feature cards (bento layout), filled with live counts. */
export function Bento({ data }: { data: HomeData }) {
  const { counts } = data;
  const rated = [...data.popularSchools]
    .filter((s) => s.reviewCount > 0)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 2);
  const voices = (data.testimonials ?? []).slice(0, 3);

  return (
    <section aria-labelledby="bento-title" className="bg-white py-16 md:py-20">
      <div className="container-page">
        <BlurText
          as="h2"
          id="bento-title"
          text="Everything for the right choice, in one place"
          delay={90}
          className="mx-auto max-w-2xl justify-center text-center text-[28px] leading-tight font-extrabold tracking-tight text-ink md:text-[38px]"
        />

        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.15fr]">
          <Reveal className="lg:row-span-1">
            <FeeBudget />
          </Reveal>

          <Reveal delay={0.05}>
            <Link
              href="/search?category=institutions"
              className={`group flex h-full flex-col ${card} hover:ring-2 hover:ring-navy/10`}
            >
              <span className="grid size-10 place-items-center rounded-[10px] border border-line text-navy">
                <GraduationCap className="size-5" aria-hidden />
              </span>
              <span className="mt-4 text-xs text-muted">Universities &amp; colleges</span>
              <span className="font-display text-[26px] font-extrabold text-navy">
                <CountUp to={counts.programmes} separator="," duration={1.6} />
              </span>
              <span className="text-sm text-ink">
                programmes at <CountUp to={counts.institutions} separator="," duration={1.2} /> institutions
              </span>
              <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-orange-text">
                Tuition, intakes &amp; entry needs
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </Link>
          </Reveal>

          <Reveal delay={0.1}>
            <SpotlightCard theme="light" spotlightColor="#f39c32" className={`flex h-full flex-col ${card}`}>
              <h3 className="text-[15px] font-bold text-ink">Real reviews from parents</h3>
              <div className="mt-4 flex -space-x-2" aria-hidden>
                {(voices.length ? voices.map((v) => v.author) : ['A', 'B', 'C']).map((name, i) => (
                  <span
                    key={`${name}-${i}`}
                    className={`grid size-9 place-items-center rounded-full text-xs font-bold ring-2 ring-white ${
                      ['bg-info-bg text-info', 'bg-warn-bg text-warn', 'bg-violet-bg text-violet'][i % 3]
                    }`}
                  >
                    {initials(name) || name}
                  </span>
                ))}
                <span className="grid size-9 place-items-center rounded-full bg-navy text-white ring-2 ring-white">
                  <MessageSquareQuote className="size-4" />
                </span>
              </div>
              <p className="mt-auto pt-4 text-sm text-muted">
                Every review is read by our team before it goes live. One review per person.
              </p>
            </SpotlightCard>
          </Reveal>

          <Reveal delay={0.15} className="md:row-span-1">
            <Link
              href="/search?category=materials"
              className="group relative flex h-full min-h-[190px] flex-col overflow-hidden rounded-[22px] bg-navy p-5 text-white"
            >
              <span className="grid size-11 place-items-center rounded-[10px] bg-orange text-navy">
                <BookOpen className="size-5" aria-hidden />
              </span>
              <span className="mt-auto text-white/75">Study materials</span>
              <span className="font-display text-[28px] font-extrabold">
                <CountUp to={counts.materials} separator="," duration={1.6} />
              </span>
              <span className="text-sm text-white/75">
                Past papers, notes and videos. Pay with Mobile Money.
              </span>
              <Bubble className="-right-6 -bottom-6 size-24 opacity-80" />
            </Link>
          </Reveal>

          <Reveal>
            <div className="relative flex h-full flex-col overflow-hidden rounded-[22px] bg-orange text-navy">
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-[15px] font-bold text-navy">Compare side by side</h3>
                <GitCompareArrows className="mx-auto mt-5 size-10" aria-hidden />
                <p className="mt-3 text-center font-display text-[26px] font-extrabold">Up to 3</p>
                <p className="text-center text-xs font-semibold">schools, colleges or materials</p>
                <div className="mt-5 flex justify-center gap-2">
                  <Link
                    href="/search?category=schools"
                    className="inline-flex min-h-11 items-center rounded-full bg-white px-4 text-[13px] font-semibold text-navy hover:bg-white/85"
                  >
                    Schools
                  </Link>
                  <Link
                    href="/compare"
                    className="inline-flex min-h-11 items-center rounded-full bg-navy px-4 text-[13px] font-semibold text-white hover:bg-navy-deep"
                  >
                    My compare list
                  </Link>
                </div>
              </div>
              <p className="bg-navy px-5 py-3 text-center text-xs text-white/85">
                Fees, boarding, results and reviews
              </p>
            </div>
          </Reveal>

          <div className="grid gap-4 md:col-span-2">
            <Reveal delay={0.05}>
              <SpotlightCard
                spotlightColor="#f39c32"
                intensity={0.35}
                className="rounded-[22px] p-6 text-white"
                style={{ '--spotlight-card-surface': '#091e6c' } as React.CSSProperties}
              >
                <Swirl className="-top-6 -right-10 w-64 text-white/40" />
                <span className="grid size-10 place-items-center rounded-[10px] bg-white/10">
                  <Store className="size-5" aria-hidden />
                </span>
                <h3 className="mt-4 max-w-sm text-xl font-bold text-white">
                  Run a school, a college or sell study materials?
                </h3>
                <p className="mt-1 max-w-sm text-sm text-white/75">
                  Listing is free. Our team checks every listing, usually within 2 working days.
                </p>
                <Link
                  href="/for-schools"
                  className="mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-5 font-display text-[13px] font-bold text-navy hover:bg-cream"
                >
                  Get listed <ArrowRight className="size-4" aria-hidden />
                </Link>
              </SpotlightCard>
            </Reveal>
            {rated.length > 0 && (
              <Reveal delay={0.1}>
                <SpotlightCard theme="light" spotlightColor="#091e6c" className={card}>
                  <h3 className="text-[15px] font-bold text-ink">Top rated around Kampala</h3>
                  <ul className="mt-4 space-y-3">
                    {rated.map((s, i) => (
                      <li
                        key={s.slug}
                        className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3"
                      >
                        <Link
                          href={`/schools/${s.slug}`}
                          className="truncate text-sm text-ink hover:underline"
                        >
                          {s.name}
                        </Link>
                        <span className="h-3 overflow-hidden rounded-full bg-page" aria-hidden>
                          <span
                            className={`block h-full rounded-full ${i === 0 ? 'bg-orange' : 'bg-navy'}`}
                            style={{ width: `${(s.rating / 5) * 100}%` }}
                          />
                        </span>
                        <span className="text-xs font-semibold text-muted">
                          {s.rating.toFixed(1)} / 5{' '}
                          <span className="sr-only">from {s.reviewCount} reviews</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </SpotlightCard>
              </Reveal>
            )}
          </div>

          <Reveal delay={0.15}>
            <div className="relative flex h-full min-h-[300px] items-end justify-center overflow-hidden rounded-[22px] bg-page pt-6">
              <PhoneFrame className="w-[170px] translate-y-10">
                <SearchScreen schools={data.popularSchools} />
              </PhoneFrame>
              <p className="absolute top-4 left-5 flex items-center gap-1.5 text-xs font-semibold text-navy">
                <School className="size-4" aria-hidden /> Add to your phone&apos;s home screen
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

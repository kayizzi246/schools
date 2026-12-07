import { BadgeCheck, Star } from 'lucide-react';
import CountUp from '@/components/react-bits/CountUp';
import ShinyText from '@/components/react-bits/ShinyText';
import { HeroSearch } from '@/components/search/hero-search';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { ugx } from '@/lib/format';
import { Bubble, Swirl } from './decor';
import { Float } from './reveal';
import type { HomeData } from './types';

/** Home hero: headline + search on the left, a stack of floating listing cards on the right. */
export function Hero({ data }: { data: HomeData | null }) {
  const schools = data?.popularSchools ?? [];
  const first = schools[0];
  const rated = [...schools].filter((s) => s.reviewCount > 0).sort((a, b) => b.rating - a.rating)[0];
  const faces = schools.filter((s) => s.imageUrl).slice(0, 3);

  return (
    <section className="relative isolate -mt-[76px] overflow-hidden bg-cream">
      {/* Starts behind the floating header (76px = header top gap + pill height). */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(60%_70%_at_75%_0%,rgba(243,156,50,.38),transparent_70%),radial-gradient(45%_60%_at_10%_0%,rgba(255,190,140,.45),transparent_70%)]"
      />
      <Bubble className="top-[58%] -left-8 size-16 md:size-20" />
      <div className="container-page grid items-center gap-12 pt-[124px] pb-14 md:pt-[140px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:pb-20">
        <div>
          <p className="font-display text-xs font-bold tracking-[0.18em] text-navy uppercase">
            Schools · Universities · Study materials
          </p>
          <h1 className="mt-4 text-[40px] leading-[1.04] font-semibold tracking-tight text-navy md:text-[52px] xl:text-[58px]">
            Find the right school,
            <br />
            <ShinyText
              text="shape their future"
              className="font-extrabold"
              color="#091e6c"
              shineColor="#f39c32"
              speed={2.4}
              delay={2.5}
              shineWidth={30}
            />
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted">
            Verified schools, universities, colleges and study materials across Uganda. Fees, reviews and
            admissions in one place.
          </p>

          {data && (
            <div className="mt-7 flex items-center gap-3">
              {faces.length > 0 && (
                <span className="flex -space-x-3" aria-hidden>
                  {faces.map((s) => (
                    <span
                      key={s.slug}
                      className="size-10 overflow-hidden rounded-full bg-white ring-2 ring-cream"
                    >
                      <ImageOrPlaceholder src={s.imageUrl} alt="" className="text-xs" />
                    </span>
                  ))}
                </span>
              )}
              <p className="text-muted">
                <span className="font-display text-xl font-extrabold text-navy">
                  <CountUp to={data.counts.schools} separator="," duration={1.6} />
                </span>{' '}
                verified schools
                <span className="mx-2 text-line">|</span>
                <span className="font-display text-xl font-extrabold text-navy">
                  <CountUp to={data.counts.programmes} separator="," duration={1.8} />
                </span>{' '}
                programmes
              </p>
            </div>
          )}
        </div>

        {/* Decorative card stack (the same facts are in the text and listings below). */}
        <div
          aria-hidden
          className="relative order-2 mx-auto h-[340px] lg:order-none w-full max-w-[460px] sm:h-[380px]"
        >
          <Swirl className="top-[34%] -left-6 z-20 w-[105%] text-navy" />
          <div className="absolute top-0 right-6 bottom-6 left-14 overflow-hidden rounded-[26px] bg-navy shadow-[0_40px_70px_-35px_rgba(9,30,108,.7)] sm:left-20">
            <div className="flex items-center gap-2.5 p-6">
              <span className="grid size-9 place-items-center rounded-[10px] bg-orange text-navy">
                <BadgeCheck className="size-5" />
              </span>
              <p className="font-display text-sm font-extrabold tracking-wide text-white">
                EDUCATION <span className="text-orange">LISTING</span>
              </p>
            </div>
            <div className="absolute right-6 bottom-[72px] text-right text-white">
              <p className="font-display text-[40px] leading-none font-extrabold">
                <CountUp to={data?.counts.schools ?? 0} separator="," duration={2} mode="roll" />
              </p>
              <p className="mt-1 text-sm text-white/70">schools checked by our team</p>
            </div>
            <div className="absolute inset-x-0 bottom-0 flex h-14 items-center justify-end bg-orange px-6 font-display text-[13px] font-bold text-navy">
              Nursery to university
            </div>
          </div>

          {first && (
            <Float className="absolute top-[72px] -right-2 z-30 w-[220px]" duration={6}>
              <div className="flex items-center gap-3 rounded-[14px] bg-white p-3 shadow-[0_20px_40px_-20px_rgba(9,30,108,.45)]">
                <span className="size-11 shrink-0 overflow-hidden rounded-[10px]">
                  <ImageOrPlaceholder src={first.imageUrl} alt="" className="text-sm" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold text-ink">{first.name}</span>
                  <span className="block text-xs text-muted">{first.district}</span>
                  {first.feesFrom ? (
                    <span className="block text-xs font-semibold text-orange-text">
                      From {ugx(first.feesFrom)}
                    </span>
                  ) : null}
                </span>
              </div>
            </Float>
          )}

          {rated && (
            <Float className="absolute bottom-0 left-0 z-30 w-[210px]" distance={10} duration={7}>
              <div className="rounded-[14px] bg-white p-4 shadow-[0_24px_44px_-20px_rgba(9,30,108,.5)]">
                <span className="grid size-8 place-items-center rounded-lg bg-warn-bg text-orange-text">
                  <Star className="size-4 fill-current" />
                </span>
                <p className="mt-2 text-xs font-semibold text-ink">Top rated near Kampala</p>
                <p className="truncate text-[11px] text-muted">{rated.name}</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-navy">
                  {rated.rating.toFixed(1)}
                  <span className="text-sm font-semibold text-muted"> / 5</span>
                </p>
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line">
                  <span
                    className="block h-full rounded-full bg-orange"
                    style={{ width: `${(rated.rating / 5) * 100}%` }}
                  />
                </span>
                <p className="mt-1.5 text-[11px] text-muted">{rated.reviewCount} checked reviews</p>
              </div>
            </Float>
          )}
          <Bubble className="right-0 bottom-2 z-30 size-20" />
        </div>

        <HeroSearch tone="light" className="order-1 mt-0 w-full max-w-none lg:order-none lg:col-span-2" />
      </div>
    </section>
  );
}

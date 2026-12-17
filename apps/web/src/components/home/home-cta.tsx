import Link from 'next/link';
import { ArrowRight, BadgeCheck, MessageCircle, School, Scale } from 'lucide-react';

/**
 * Last section of the home page (owner, 2026-12-14: "at the last section add a CTA"). A light, warm band: the parent
 * call to action on the left (find a school, see how it works) and a card for schools on the right (list free).
 * Light on purpose: the green footer comes right after it.
 */
/** Wording for the parent side: schools (home, schools pages) or universities & colleges. */
const COPY = {
  schools: {
    title: 'Find the right school for your child, today.',
    body: 'Compare real fees, read parents’ reviews and message the admissions office on WhatsApp. Free for parents.',
    href: '/schools',
    button: 'Find a school',
  },
  institutions: {
    title: 'Find the right university or college, today.',
    body: 'Compare tuition, programmes and intakes, read student reviews and message the admissions office on WhatsApp. Free for students.',
    href: '/institutions',
    button: 'Find a course',
  },
} as const;

export function HomeCta({ audience = 'schools' }: { audience?: keyof typeof COPY }) {
  const copy = COPY[audience];
  return (
    <section aria-labelledby="home-cta" className="container-page pt-12 md:pt-20">
      <div className="relative isolate grid gap-6 overflow-hidden rounded-[28px] bg-[linear-gradient(120deg,#fff4e3_0%,#fdf8ef_45%,#e8f5ec_100%)] p-6 ring-1 ring-[#f1e2c8] md:p-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-center lg:gap-10 lg:p-14">
        <span
          aria-hidden
          className="pointer-events-none absolute -top-24 -left-24 -z-10 size-80 rounded-full bg-orange/20 blur-3xl"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -right-20 -bottom-28 -z-10 size-96 rounded-full bg-[#2a7a4f]/15 blur-3xl"
        />

        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[14px] font-bold text-orange-text shadow-sm">
            <BadgeCheck className="size-4" aria-hidden /> Every school checked by our team
          </p>
          <h2
            id="home-cta"
            className="mt-4 text-[25.5px] leading-[1.1] font-[900] tracking-[-0.025em] text-[#111111] md:text-[34px]"
          >
            {copy.title}
          </h2>
          <p className="mt-3 max-w-xl text-[17px] leading-relaxed text-muted md:text-[18.5px]">{copy.body}</p>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[15.5px] font-semibold text-ink max-md:hidden">
            <li className="inline-flex items-center gap-1.5">
              <Scale className="size-4 text-[#2a7a4f]" aria-hidden /> Compare up to 3 schools
            </li>
            <li className="inline-flex items-center gap-1.5">
              <MessageCircle className="size-4 text-[#2a7a4f]" aria-hidden /> Ask, visit and apply online
            </li>
          </ul>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href={copy.href}
              className="inline-flex min-h-12 items-center gap-2 rounded-[10px] bg-orange px-6 text-[17px] font-bold text-on-orange shadow-[0_10px_24px_-12px_rgba(243,156,50,.9)] transition-colors hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/40 focus-visible:outline-none"
            >
              {copy.button} <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/how-it-works"
              className="inline-flex min-h-12 max-md:hidden items-center gap-2 rounded-[10px] border-2 border-navy bg-white px-6 text-[17px] font-bold text-navy transition-colors hover:bg-[#e6f4e9] focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/30 focus-visible:outline-none"
            >
              How it works
            </Link>
          </div>
        </div>

        <div className="rounded-[22px] bg-white p-6 shadow-[0_20px_50px_-28px_rgba(15,63,34,.45)] ring-1 ring-black/[0.04] md:p-7">
          <span className="grid size-12 place-items-center rounded-[14px] bg-[#e6f4ea] text-navy">
            <School className="size-6" aria-hidden />
          </span>
          <h3 className="mt-4 text-[21.5px] leading-tight font-[900] tracking-[-0.01em] text-[#111111] md:text-[23.5px]">
            Run a school or college?
          </h3>
          <p className="mt-2 text-[16px] leading-relaxed text-muted">
            List it free. Parents find you by fees, level and district, and their messages come straight to
            your WhatsApp.
          </p>
          <Link
            href="/for-schools"
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-navy px-5 text-[16.5px] font-bold text-white transition-colors hover:bg-navy-deep focus-visible:ring-4 focus-visible:ring-[#2a7a4f]/40 focus-visible:outline-none"
          >
            List your school free <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}

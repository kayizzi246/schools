import Link from 'next/link';
import { searchHref } from '@/lib/search-url';
import { ArrowRight, ArrowUpRight, ChevronDown, Mail, Sparkles } from 'lucide-react';
import { BRAND, SUPPORT_EMAIL } from '@/components/legal/legal-page';
import { Logo } from './logo';

type Group = { title: string; links: readonly (readonly [string, string])[] };
const q = (p: Record<string, string>) => searchHref(p);

/** Main link columns; each column holds one or two groups, stacked. */
const COLS: Group[][] = [
  [
    {
      title: 'Find & compare',
      links: [
        ['All schools', q({ category: 'schools' })],
        ['Top-rated this year', q({ category: 'schools', sort: 'rating' })],
        ['Boarding schools', q({ category: 'schools', boarding: 'BOARDING' })],
        ['International curriculum', q({ category: 'schools', curriculum: 'CAMBRIDGE,IB' })],
        ['Compare side by side', '/compare'],
      ],
    },
    {
      title: 'By level',
      links: [
        ['Nursery & kindergarten', q({ category: 'schools', level: 'KINDERGARTEN' })],
        ['Primary schools', q({ category: 'schools', level: 'PRIMARY' })],
        ['O-Level schools', q({ category: 'schools', level: 'O_LEVEL' })],
        ['A-Level schools', q({ category: 'schools', level: 'A_LEVEL' })],
      ],
    },
  ],
  [
    {
      title: 'Universities & colleges',
      links: [
        ['All institutions', q({ category: 'institutions' })],
        ['Degrees', q({ category: 'institutions', award: 'DEGREE' })],
        ['Diplomas', q({ category: 'institutions', award: 'DIPLOMA' })],
        ['Certificates', q({ category: 'institutions', award: 'CERTIFICATE' })],
        ['Evening classes', q({ category: 'institutions', mode: 'EVENING' })],
        ['Nursing courses', '/courses/degree/health'],
      ],
    },
    {
      title: 'By district',
      links: ['Kampala', 'Wakiso', 'Mukono', 'Jinja', 'Mbarara', 'Gulu'].map(
        (d) => [`Schools in ${d}`, q({ category: 'schools', where: d.toLowerCase() })] as const,
      ),
    },
  ],
  [
    {
      title: 'E-Learning',
      links: [
        ['All materials', q({ category: 'materials' })],
        ['Past papers', q({ category: 'materials', type: 'PAST_PAPER' })],
        ['Free materials', q({ category: 'materials', price: 'FREE' })],
        ['Video lessons', q({ category: 'materials', type: 'VIDEO' })],
        ['Bursaries & scholarships', '/bursaries'],
      ],
    },
    {
      title: 'Your account',
      links: [
        ['Create an account', '/register'],
        ['Log in', '/login'],
      ],
    },
  ],
];

/** Last column: help links under the "How it works" mini card. */
const HELP: Group = {
  title: 'Help & support',
  links: [
    ['How it works', '/how-it-works'],
    ['Contact us', `mailto:${SUPPORT_EMAIL}`],
    ['Refund policy', '/refunds'],
    ['Privacy', '/privacy'],
    ['Terms of use', '/terms'],
  ],
};

/** "For schools & providers" row. */
const PROVIDERS: Group[] = [
  {
    title: 'Schools & institutions',
    links: [
      ['List your school', '/register?type=SCHOOL_ADMIN'],
      ['List your institution', '/register?type=INSTITUTION_ADMIN'],
    ],
  },
  { title: 'Teachers & publishers', links: [['Sell study materials', '/register?type=PROVIDER']] },
  { title: 'Plans', links: [['Plans & pricing', '/for-schools']] },
];

/** Social links appear only when a real account is configured (no placeholder links). */
const SOCIALS = [
  {
    name: 'Facebook',
    href: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK,
    path: 'M14 8.5V6.8c0-.8.2-1.3 1.4-1.3H17V2.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v1.9H8V12h2.6v9.5H14V12h2.7l.4-3.5H14z',
  },
  {
    name: 'X',
    href: process.env.NEXT_PUBLIC_SOCIAL_X,
    path: 'M17.8 3H21l-7 8 8.2 10h-6.4l-5-6.2L5 21H1.8l7.5-8.6L1.5 3H8l4.5 5.7L17.8 3zm-1.1 16.2h1.8L7.4 4.7H5.5l11.2 14.5z',
  },
  {
    name: 'LinkedIn',
    href: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN,
    path: 'M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3V9.5zm6.5 0h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.1c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7V21h-4V9.5z',
  },
  {
    name: 'YouTube',
    href: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE,
    path: 'M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.8 15V9l5.7 3-5.7 3z',
  },
].filter((s): s is typeof s & { href: string } => Boolean(s.href));
const link = 'inline-flex min-h-8 items-center text-[13px] text-white/85 transition-colors hover:text-white';
const heading = 'mb-2.5 font-display text-[12px] font-extrabold tracking-[0.12em] text-white uppercase';

/**
 * One group of links. Phones: a row that opens on tap (the full footer would be very long), with 44px links.
 * From 768px: a plain heading and list.
 */
function Links({ g }: { g: Group }) {
  const items = g.links.map(([label, href]) => (
    <li key={label}>
      <Link href={href} className={`${link} max-md:min-h-11 max-md:text-[14px]`}>
        {label}
      </Link>
    </li>
  ));
  return (
    <>
      <details className="group border-b border-white/10 md:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <h2 className="font-display text-[12.5px] font-extrabold tracking-[0.12em] text-white uppercase">
            {g.title}
          </h2>
          <ChevronDown
            className="size-5 text-white/85 transition-transform group-open:rotate-180 motion-reduce:transition-none"
            aria-hidden
          />
        </summary>
        <ul className="pb-3">{items}</ul>
      </details>
      <div className="max-md:hidden">
        <h2 className={heading}>{g.title}</h2>
        <ul>{items}</ul>
      </div>
    </>
  );
}

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="on-green relative isolate mt-16 overflow-hidden bg-[#100e0f] text-white/85">
      {/* Green glow at the sides, like the dark bands at the top of the pages. */}
      <span
        aria-hidden
        className="glow-blob pointer-events-none absolute top-[5%] -left-[160px] -z-10 h-[560px] w-[460px] rounded-full bg-[#22a35a] opacity-45 blur-[120px]"
      />
      <span
        aria-hidden
        className="glow-blob glow-blob-2 pointer-events-none absolute -right-[160px] bottom-[10%] -z-10 h-[560px] w-[460px] rounded-full bg-[#22a35a] opacity-40 blur-[120px]"
      />
      <div className="container-page pt-10">
        {/* Call to action card with soft glows (no newsletter: there is no mailing list to subscribe to). */}
        <section
          aria-labelledby="footer-cta"
          className="relative isolate overflow-hidden rounded-[20px] bg-[linear-gradient(160deg,#1c4a30_0%,#123222_45%,#0e1f16_100%)] px-6 py-12 ring-1 ring-[#3f9d68]/60 text-center md:py-14"
        >
          <span
            aria-hidden
            className="absolute -top-24 -left-24 -z-10 size-80 rounded-full bg-[radial-gradient(circle,rgba(95,196,138,.45),transparent_68%)]"
          />
          <span
            aria-hidden
            className="absolute -right-24 -bottom-28 -z-10 size-96 rounded-full bg-[radial-gradient(circle,rgba(243,156,50,.45),transparent_68%)]"
          />
          <p className="font-display text-[12px] font-extrabold tracking-[0.18em] text-orange uppercase">
            Stay connected
          </p>
          <h2
            id="footer-cta"
            className="mx-auto mt-3 max-w-xl font-display text-[24px] leading-tight font-extrabold text-white md:text-[30px]"
          >
            Save schools, compare them and get replies from admissions
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[14px]">
            Create a free account to save schools and follow your messages in one place.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/register"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-gradient-to-r from-orange to-[#ffb45c] px-6 font-display text-[14px] font-bold text-navy"
            >
              Create a free account <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-6 font-display text-[14px] font-bold text-white hover:bg-white/10"
            >
              Log in
            </Link>
          </div>
        </section>

        <div className="grid gap-6 pt-10 pb-8 md:gap-10 md:pt-12 md:pb-10 lg:grid-cols-[200px_1fr]">
          <div>
            <Logo />
            <p className="mt-3 max-w-[220px] text-[13px] leading-relaxed">
              Verified schools, universities, colleges and study materials across Uganda.
            </p>
          </div>
          <div className="grid border-t border-white/10 md:grid-cols-4 md:gap-x-6 md:gap-y-8 md:border-0">
            {COLS.map((col, i) => (
              <div key={i} className="md:space-y-8">
                {col.map((g) => (
                  <Links key={g.title} g={g} />
                ))}
              </div>
            ))}
            <div className="md:space-y-6">
              <div className="max-md:hidden">
                <h2 className={heading}>About {BRAND}</h2>
                <Link
                  href="/how-it-works"
                  className="group block rounded-[12px] bg-white/[.04] p-3 hover:bg-white/[.08]"
                >
                  <span className="block text-[11px] font-extrabold tracking-[0.12em] text-orange uppercase">
                    Learn more about
                  </span>
                  <span className="mt-0.5 flex items-center justify-between text-[14px] font-bold text-white">
                    How it works
                    <ArrowUpRight className="size-4 text-white/85 group-hover:text-white" aria-hidden />
                  </span>
                </Link>
              </div>
              <Links g={HELP} />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-[14px] bg-white/[.04] p-3 sm:flex-row sm:items-center sm:justify-between sm:pl-4">
          <p className="flex items-start gap-2 text-[13px] sm:items-center">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-orange sm:mt-0" aria-hidden />
            <span>
              <span className="font-bold text-orange">Free listing</span>
              <span className="font-bold text-white"> for schools.</span> Add your fees, photos and
              admissions; we verify within 2 working days and parents can enquire straight away.
            </span>
          </p>
          <Link
            href="/register?type=SCHOOL_ADMIN"
            className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-orange to-[#ffb45c] px-5 font-display text-[13px] font-bold text-navy"
          >
            List your school
          </Link>
        </div>

        <div className="grid gap-4 py-8 md:gap-8 md:py-10 lg:grid-cols-[200px_1fr_260px] lg:items-start">
          <p className="font-display text-[15px] font-extrabold text-white">
            For schools <span className="text-orange">&amp; providers</span>
          </p>
          <div className="grid border-t border-white/10 md:grid-cols-3 md:gap-x-6 md:gap-y-6 md:border-0">
            {PROVIDERS.map((g) => (
              <Links key={g.title} g={g} />
            ))}
          </div>
          <div className="rounded-[14px] bg-[linear-gradient(135deg,#1a5c39,#134a2a)] p-4">
            <p className="text-[11px] font-extrabold tracking-[0.12em] text-orange uppercase">
              Have questions?
            </p>
            <p className="mt-0.5 font-display text-[15px] font-bold text-white">Contact us for more.</p>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-orange/60 px-4 text-[13px] font-bold text-white hover:bg-orange/10"
            >
              <Mail className="size-4" aria-hidden /> Contact us
            </a>
          </div>
        </div>

        <div className="flex flex-col gap-4 py-6 md:flex-row md:items-center md:justify-between">
          {SOCIALS.length > 0 ? (
            <ul className="-ml-2.5 flex items-center">
              {SOCIALS.map((s) => (
                <li key={s.name}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${BRAND} on ${s.name}`}
                    className="inline-flex size-10 items-center justify-center rounded-full text-white/80 hover:bg-white/10 hover:text-white"
                  >
                    <svg viewBox="0 0 24 24" className="size-[17px]" fill="currentColor" aria-hidden="true">
                      <path d={s.path} />
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <a href={`mailto:${SUPPORT_EMAIL}`} className={`${link} gap-2`}>
              <Mail className="size-4" aria-hidden /> {SUPPORT_EMAIL}
            </a>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px]">
            <p className="text-white/80">
              © {year} {BRAND}. All rights reserved.
            </p>
            <nav aria-label="Legal" className="flex flex-wrap gap-x-5">
              {[
                ['Privacy policy', '/privacy'],
                ['Terms of use', '/terms'],
                ['Refunds', '/refunds'],
              ].map(([l, h]) => (
                <Link key={l} href={h!} className="inline-flex min-h-9 items-center hover:text-white">
                  {l}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
}

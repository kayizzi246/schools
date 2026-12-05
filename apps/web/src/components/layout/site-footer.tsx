import Link from 'next/link';
import { ChevronDown, Mail } from 'lucide-react';
import { BRAND, SUPPORT_EMAIL } from '@/components/legal/legal-page';
import { Logo } from './logo';

type Group = { title: string; links: readonly (readonly [string, string])[] };
const q = (p: Record<string, string>) => `/search?${new URLSearchParams(p)}`;

/** Each column holds one or two link groups, stacked. */
const COLS: Group[][] = [
  [
    {
      title: 'Schools',
      links: [
        ['All schools', q({ category: 'schools' })],
        ['Nursery & kindergarten', q({ category: 'schools', level: 'KINDERGARTEN' })],
        ['Primary schools', q({ category: 'schools', level: 'PRIMARY' })],
        ['O-Level schools', q({ category: 'schools', level: 'O_LEVEL' })],
        ['A-Level schools', q({ category: 'schools', level: 'A_LEVEL' })],
        ['Boarding schools', q({ category: 'schools', boarding: 'BOARDING' })],
      ],
    },
    {
      title: 'Compare',
      links: [
        ['Compare side by side', '/compare'],
        ['Top-rated this year', '/#top-ranked'],
      ],
    },
  ],
  [
    {
      title: 'Universities & Colleges',
      links: [
        ['All institutions', q({ category: 'institutions' })],
        ['Degrees', q({ category: 'institutions', award: 'DEGREE' })],
        ['Diplomas', q({ category: 'institutions', award: 'DIPLOMA' })],
        ['Certificates', q({ category: 'institutions', award: 'CERTIFICATE' })],
        ['Evening classes', q({ category: 'institutions', mode: 'EVENING' })],
        ['Nursing courses', '/courses/degree/health'],
      ],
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
      ],
    },
    {
      title: 'For providers',
      links: [
        ['List your school', '/register?type=SCHOOL_ADMIN'],
        ['List your institution', '/register?type=INSTITUTION_ADMIN'],
        ['Sell study materials', '/register?type=PROVIDER'],
        ['Plans & pricing', '/for-schools'],
      ],
    },
  ],
  [
    {
      title: 'Help',
      links: [
        ['How it works', '/#how-it-works'],
        ['Create an account', '/register'],
        ['Log in', '/login'],
        ['Contact us', `mailto:${SUPPORT_EMAIL}`],
        ['Refund policy', '/refunds'],
      ],
    },
  ],
];

const DISTRICTS = ['Kampala', 'Wakiso', 'Mukono', 'Jinja', 'Mbarara', 'Gulu', 'Masaka', 'Mbale'];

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

const link = 'inline-flex min-h-8 items-center text-[#a9b3cc] transition-colors hover:text-white';

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-[#050a24] text-sm text-[#a9b3cc]">
      <div className="container-page grid gap-12 pt-16 pb-12 lg:grid-cols-[minmax(0,300px)_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-[260px] leading-relaxed">
            Verified schools, universities, colleges and study materials across Uganda.
          </p>
          {SOCIALS.length > 0 && (
            <>
              <p className="mt-6">Follow us on:</p>
              <ul className="mt-1 -ml-3 flex items-center">
                {SOCIALS.map((s) => (
                  <li key={s.name}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${BRAND} on ${s.name}`}
                      className="inline-flex size-11 items-center justify-center rounded-full hover:bg-white/10 hover:text-white"
                    >
                      <svg viewBox="0 0 24 24" className="size-[18px]" fill="currentColor" aria-hidden="true">
                        <path d={s.path} />
                      </svg>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
          <a href={`mailto:${SUPPORT_EMAIL}`} className={`${link} mt-4 gap-2`}>
            <Mail className="size-4" aria-hidden /> {SUPPORT_EMAIL}
          </a>
          <div className="mt-6">
            <Link
              href="/register?type=SCHOOL_ADMIN"
              className="inline-flex min-h-11 items-center rounded-full bg-orange px-6 font-display text-[14px] font-bold text-navy hover:bg-orange-hover"
            >
              List your school for free
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
          {COLS.map((col, i) => (
            <div key={i} className="space-y-10">
              {col.map((g) => (
                <div key={g.title}>
                  <h2 className="mb-3 font-display text-[15px] font-semibold text-white">{g.title}</h2>
                  <ul>
                    {g.links.map(([label, href]) => (
                      <li key={label}>
                        <Link href={href} className={link}>
                          {label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="container-page">
        <details className="group border-y border-white/10">
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 font-display font-semibold text-white [&::-webkit-details-marker]:hidden">
            Find schools by district
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <ul className="flex flex-wrap gap-x-6 pb-5">
            {DISTRICTS.map((d) => (
              <li key={d}>
                <Link href={q({ category: 'schools', where: d.toLowerCase() })} className={link}>
                  Schools in {d}
                </Link>
              </li>
            ))}
          </ul>
        </details>
        <div className="flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label="Legal" className="-ml-1 flex flex-wrap items-center gap-x-5">
            {[
              ['Privacy', '/privacy'],
              ['Terms', '/terms'],
              ['Refunds', '/refunds'],
              ['Contact', `mailto:${SUPPORT_EMAIL}`],
            ].map(([l, h]) => (
              <Link key={l} href={h!} className={`${link} min-h-11 px-1`}>
                {l}
              </Link>
            ))}
          </nav>
          <p className="text-white">
            © {new Date().getFullYear()} {BRAND}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

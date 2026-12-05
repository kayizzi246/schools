import Link from 'next/link';
import { BRAND, SUPPORT_EMAIL } from '@/components/legal/legal-page';
import { Logo } from './logo';

const COLS = [
  {
    title: 'Schools',
    links: [
      ['All schools', '/search?category=schools'],
      ['Schools in Kampala', '/schools/kampala'],
      ['Schools in Wakiso', '/schools/wakiso'],
      ['Compare schools', '/compare'],
    ],
  },
  {
    title: 'Universities & Colleges',
    links: [
      ['All institutions', '/search?category=institutions'],
      ['Nursing courses', '/courses/degree/health'],
    ],
  },
  {
    title: 'E-Learning',
    links: [
      ['All materials', '/search?category=materials'],
      ['PLE past papers', '/materials/primary/mathematics'],
      ['Sell materials', '/register?type=PROVIDER'],
    ],
  },
  {
    title: 'For providers',
    links: [
      ['List your school', '/register?type=SCHOOL_ADMIN'],
      ['List your institution', '/register?type=INSTITUTION_ADMIN'],
      ['Plans & pricing', '/for-schools'],
    ],
  },
  {
    title: 'Help',
    links: [
      ['How it works', '/#how-it-works'],
      ['Contact us', `mailto:${SUPPORT_EMAIL}`],
      ['Refund policy', '/refunds'],
    ],
  },
] as const;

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

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-[#040d36] text-[#b9c3d9]">
      <div className="container-page grid gap-10 pt-14 pb-10 lg:grid-cols-[220px_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-[220px] text-sm leading-relaxed">
            Verified schools, universities, colleges and study materials across Uganda.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {COLS.map((c) => (
            <div key={c.title}>
              <h2 className="mb-4 font-sans text-sm font-semibold text-white">{c.title}</h2>
              <ul className="space-y-1 text-sm">
                {c.links.map(([label, href]) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="inline-flex min-h-8 items-center transition-colors hover:text-white"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-center gap-3 py-6 text-sm sm:flex-row sm:gap-6">
          <p>
            © {new Date().getFullYear()} {BRAND}
          </p>
          <nav aria-label="Legal" className="flex items-center gap-5">
            <Link href="/privacy" className="hover:text-white">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms
            </Link>
            <Link href="/refunds" className="hover:text-white">
              Refunds
            </Link>
          </nav>
          {SOCIALS.length > 0 && (
            <ul className="flex items-center gap-1">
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
          )}
        </div>
      </div>
    </footer>
  );
}

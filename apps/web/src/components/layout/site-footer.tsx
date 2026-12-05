import Link from 'next/link';
import { Logo } from './logo';

const COLS = [
  {
    title: 'Find',
    links: [
      ['Schools', '/search?category=schools'],
      ['Universities & Colleges', '/search?category=institutions'],
      ['E-Learning', '/search?category=materials'],
      ['Compare', '/compare'],
    ],
  },
  {
    title: 'For providers',
    links: [
      ['List your school', '/register?type=SCHOOL_ADMIN'],
      ['List your institution', '/register?type=INSTITUTION_ADMIN'],
      ['Sell materials', '/register?type=PROVIDER'],
      ['Plans & pricing', '/for-schools'],
    ],
  },
  {
    title: 'Popular',
    links: [
      ['Schools in Kampala', '/schools/kampala'],
      ['Schools in Wakiso', '/schools/wakiso'],
      ['Nursing courses', '/courses/degree/health'],
      ['PLE past papers', '/materials/primary/mathematics'],
    ],
  },
  {
    title: 'Help',
    links: [
      ['How it works', '/#how-it-works'],
      ['Contact us', 'mailto:support@example.ug'],
      ['Privacy', '/privacy'],
      ['Terms', '/terms'],
      ['Refunds', '/refunds'],
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-navy-deep text-[#c7d3e0]">
      <div className="container-page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <Logo />
          <p className="mt-3 text-sm">
            Verified schools, universities, colleges and study materials across Uganda.
          </p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <h2 className="mb-3 text-sm font-semibold tracking-wide text-white uppercase">{c.title}</h2>
            <ul className="space-y-2 text-sm">
              {c.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="hover:text-white">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs">
        © {new Date().getFullYear()} Education Listing · Kampala, Uganda
      </div>
    </footer>
  );
}

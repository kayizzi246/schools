import Link from 'next/link';
import {
  ArrowRight,
  Baby,
  Building2,
  FileText,
  GraduationCap,
  HandCoins,
  School,
  type LucideIcon,
} from 'lucide-react';

type Start = { label: string; hint: string; href: string; Icon: LucideIcon };

/** The six things most visitors come for, in plain words. One tap goes straight to the results. */
const STARTS: Start[] = [
  { label: 'Nursery', hint: 'Baby class to top class', href: '/schools/nursery', Icon: Baby },
  { label: 'Primary school', hint: 'P1 to P7', href: '/schools/primary', Icon: School },
  { label: 'Secondary school', hint: 'S1 to S6', href: '/schools/secondary', Icon: Building2 },
  {
    label: 'University or college',
    hint: 'Degrees, diplomas, courses',
    href: '/institutions',
    Icon: GraduationCap,
  },
  { label: 'Past papers', hint: 'UNEB papers and notes', href: '/materials/past-papers', Icon: FileText },
  { label: 'Bursaries', hint: 'Help with school fees', href: '/bursaries', Icon: HandCoins },
];

/** Home: big, simple start buttons under the search box ("What are you looking for?"). */
export function QuickStart() {
  return (
    <nav aria-labelledby="quick-start" className="mx-auto mt-7 max-w-5xl">
      <h2 id="quick-start" className="text-center text-[15px] font-bold text-ink md:text-[16px]">
        Or tap what you are looking for
      </h2>
      <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {STARTS.map(({ label, hint, href, Icon }) => (
          <li key={label}>
            <Link
              href={href}
              className="group flex h-full min-h-[104px] flex-col items-center justify-center gap-1.5 rounded-[14px] bg-white/90 px-2 py-3 text-center ring-1 ring-navy/10 backdrop-blur-sm transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-white hover:ring-navy/30 focus-visible:ring-2 focus-visible:ring-orange focus-visible:outline-none active:scale-[.98]"
            >
              <span className="grid size-11 place-items-center rounded-full bg-[#e6f4e6] text-navy transition-colors group-hover:bg-navy group-hover:text-white">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="text-[15px] leading-tight font-bold text-ink">{label}</span>
              <span className="text-[12.5px] leading-tight text-muted">{hint}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-center text-[13px] text-muted">
        Free for parents and students. Every school is checked by our team.{' '}
        <Link
          href="/how-it-works"
          className="inline-flex items-center gap-1 font-semibold text-navy hover:underline"
        >
          How it works <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </p>
    </nav>
  );
}

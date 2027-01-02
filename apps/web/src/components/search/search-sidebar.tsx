import { ClaimList } from '@/components/layout/claim-list';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronRight,
  FileText,
  GitCompareArrows,
  GraduationCap,
  HelpCircle,
  School,
  type LucideIcon,
} from 'lucide-react';
import type { Category } from '@edu/shared';
import { ClaimAnimation } from './claim-animation';

type Help = { title: string; href: string; Icon: LucideIcon; tone: string };

const CTA: Record<Category, { title: string; text: string; button: string; href: string }> = {
  schools: {
    title: 'Compare schools',
    text: 'Up to 3.',
    button: 'Compare schools',
    href: '#compare',
  },
  institutions: {
    title: 'Compare courses',
    text: 'Up to 3.',
    button: 'Compare programmes',
    href: '#compare',
  },
  materials: {
    title: 'Revise for free',
    text: 'Papers and notes.',
    button: 'Free materials',
    href: '/materials?price=FREE',
  },
};

const HELP: (Help & { not?: Category })[] = [
  {
    title: 'Schools',
    href: '/schools',
    Icon: School,
    tone: 'bg-[#e3ebf8] text-[#22488f]',
    not: 'schools',
  },
  {
    title: 'Universities & institutes',
    href: '/institutions',
    Icon: GraduationCap,
    tone: 'bg-[#e7e2fb] text-[#4b2fa3]',
    not: 'institutions',
  },
  {
    title: 'Past papers',
    href: '/materials/past-papers',
    Icon: FileText,
    tone: 'bg-[#fdf0df] text-[#8a4b00]',
  },
  {
    title: 'Compare',
    href: '#compare',
    Icon: GitCompareArrows,
    tone: 'bg-[#dff3e6] text-[#1d6b37]',
  },
  {
    title: 'How it works',
    href: '/how-it-works',
    Icon: HelpCircle,
    tone: 'bg-[#eef2f8] text-navy',
  },
];

/** Right column of the search pages: a dark call-to-action card and a short list of links (titles only: owner, 2026-12-21). */
export function SearchSidebar({ category }: { category: Category }) {
  const cta = CTA[category];
  return (
    <aside
      aria-label="More from us"
      className="space-y-3 lg:sticky lg:top-[calc(var(--header-offset)+112px)] lg:self-start"
    >
      <div className="on-green rounded-[14px] bg-navy-deep p-3.5 text-white">
        <h2 className="text-[19px] leading-snug font-extrabold text-white">{cta.title}</h2>
        <p className="mt-1 text-[14.5px] leading-relaxed text-white/90">{cta.text}</p>
        <Link
          href={cta.href}
          className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[9px] bg-orange px-4 text-[15px] font-bold text-on-orange transition-colors hover:bg-orange-hover"
        >
          {cta.button} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>

      <ClaimCard />

      <nav aria-labelledby="more-ways" className="rounded-[14px] border border-line bg-white p-3">
        <h2 id="more-ways" className="text-[12.5px] font-bold tracking-[0.1em] text-muted uppercase">
          More
        </h2>
        <ul className="mt-2 divide-y divide-line">
          {HELP.filter((h) => h.not !== category && h.href !== cta.href).map(
            ({ title, href, Icon, tone }) => (
              <li key={href}>
                <Link href={href} className="group flex min-h-12 items-center gap-3 py-1.5">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${tone}`}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 text-[14.5px] font-bold text-ink group-hover:text-navy">
                    {title}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ),
          )}
        </ul>
      </nav>
    </aside>
  );
}

/** For schools: claim the page that is here, or list a new one, with a moving picture (owner, 2026-12-30). */
function ClaimCard() {
  return (
    <section className="overflow-hidden rounded-[14px] border border-line bg-white" data-testid="claim-card">
      <ClaimAnimation />
      <div className="p-3.5 text-center">
        <h2 className="text-[19px] leading-snug text-ink">
          <ClaimList />
        </h2>
        <p className="mt-2 text-[14.5px] leading-snug text-muted">Free. Parents find you here.</p>
        <Link
          href="/for-schools"
          className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[9px] bg-navy px-4 text-[15px] font-bold text-white transition-colors hover:bg-navy-deep"
        >
          Start now <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}

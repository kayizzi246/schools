import Link from 'next/link';
import {
  ArrowRight,
  ChevronRight,
  FileText,
  GitCompareArrows,
  GraduationCap,
  HelpCircle,
  School,
  Store,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Category } from '@edu/shared';

type Help = { title: string; text: string; href: string; Icon: LucideIcon; tone: string };

const CTA: Record<Category, { title: string; text: string; button: string; href: string }> = {
  schools: {
    title: 'Not sure which school fits?',
    text: 'Compare up to 3 schools side by side: fees, day or boarding, results and parent reviews.',
    button: 'Compare schools',
    href: '#compare',
  },
  institutions: {
    title: 'Choosing a course?',
    text: 'Compare programmes side by side: tuition, duration, intakes and entry requirements.',
    button: 'Compare programmes',
    href: '#compare',
  },
  materials: {
    title: 'Revise for free',
    text: 'Past papers, notes and revision guides you can download today, checked by our team.',
    button: 'Free materials',
    href: '/materials?price=FREE',
  },
};

const HELP: (Help & { not?: Category })[] = [
  {
    title: 'Schools',
    text: 'Nursery, primary and secondary',
    href: '/schools',
    Icon: School,
    tone: 'bg-[#e3ebf8] text-[#22488f]',
    not: 'schools',
  },
  {
    title: 'Universities & colleges',
    text: 'Degrees, diplomas and certificates',
    href: '/institutions',
    Icon: GraduationCap,
    tone: 'bg-[#e7e2fb] text-[#4b2fa3]',
    not: 'institutions',
  },
  {
    title: 'Past papers',
    text: 'UNEB papers, many with answers',
    href: '/materials/past-papers',
    Icon: FileText,
    tone: 'bg-[#fdf0df] text-[#8a4b00]',
  },
  {
    title: 'Compare side by side',
    text: 'Fees, reviews and facts in one table',
    href: '#compare',
    Icon: GitCompareArrows,
    tone: 'bg-[#dff3e6] text-[#1d6b37]',
  },
  {
    title: 'List your school',
    text: 'Free listing for schools and colleges',
    href: '/for-schools',
    Icon: Store,
    tone: 'bg-[#fbe3e1] text-[#a3261b]',
  },
  {
    title: 'How it works',
    text: 'Search, compare, enquire and apply',
    href: '/how-it-works',
    Icon: HelpCircle,
    tone: 'bg-[#eef2f8] text-navy',
  },
];

/** Right column of the search pages: a dark call-to-action card and "More ways we help". */
export function SearchSidebar({ category }: { category: Category }) {
  const cta = CTA[category];
  return (
    <aside
      aria-label="More from us"
      className="space-y-3 lg:sticky lg:top-[calc(var(--header-offset)+112px)] lg:self-start"
    >
      <div className="on-green relative overflow-hidden rounded-[14px] bg-[linear-gradient(160deg,#1f6b43_0%,#0f3f22_70%)] p-5 text-white">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-orange/15 blur-2xl"
        />
        <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] text-orange uppercase">
          <span className="size-1.5 rounded-full bg-orange" aria-hidden /> We can help
        </p>
        <span className="mt-4 grid size-10 place-items-center rounded-[10px] bg-white/10 ring-1 ring-white/15">
          <Users className="size-5 text-orange" aria-hidden />
        </span>
        <h2 className="mt-3 text-[18px] leading-snug font-extrabold text-white">{cta.title}</h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/90">{cta.text}</p>
        <Link
          href={cta.href}
          className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[9px] bg-orange px-4 text-[14px] font-bold text-on-orange transition-colors hover:bg-orange-hover"
        >
          {cta.button} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>

      <nav aria-labelledby="more-ways" className="rounded-[14px] border border-line bg-white p-4">
        <h2 id="more-ways" className="text-[11.5px] font-bold tracking-[0.1em] text-muted uppercase">
          More ways we help
        </h2>
        <ul className="mt-2 divide-y divide-line">
          {HELP.filter((h) => h.not !== category).map(({ title, text, href, Icon, tone }) => (
            <li key={href}>
              <Link href={href} className="group flex min-h-14 items-center gap-3 py-2.5">
                <span className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${tone}`}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-bold text-ink group-hover:text-navy">
                    {title}
                  </span>
                  <span className="block truncate text-[12.5px] text-muted">{text}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}

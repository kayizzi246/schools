import { MessagesSquare, Search, ShieldCheck, Star, type LucideIcon } from 'lucide-react';

/** Four plain, always-true trust signals (no counts, so it reads the same whatever the data). */
const ITEMS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: ShieldCheck,
    title: 'Checked by our team',
    text: 'Every listing is verified before it goes live',
  },
  {
    icon: Search,
    title: 'Free to search',
    text: 'Browse schools, courses and materials at no cost',
  },
  {
    icon: MessagesSquare,
    title: 'Contact directly',
    text: 'Call or WhatsApp a school straight from its page',
  },
  {
    icon: Star,
    title: 'Real reviews',
    text: 'Moderated, one review per parent or student',
  },
];

/**
 * A light strip right under the home hero: four trust signals that build confidence before a parent searches.
 * Qualitative on purpose (no "X schools" numbers), so nothing here depends on the data being loaded.
 */
export function TrustStrip() {
  return (
    <section aria-label="Why SchoolsPortal UG" className="border-b border-line bg-white">
      <div className="container-page py-5 md:py-7">
        <ul className="grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-4 md:gap-6">
          {ITEMS.map((it) => (
            <li key={it.title} className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-[13px] bg-[#e6f4ea] text-[#1d6b37] md:size-12">
                <it.icon className="size-[22px]" aria-hidden strokeWidth={2.1} />
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] leading-tight font-[800] tracking-[-0.01em] text-ink md:text-[16px]">
                  {it.title}
                </span>
                <span className="mt-1 block text-[13px] leading-snug text-muted md:text-[14px]">
                  {it.text}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

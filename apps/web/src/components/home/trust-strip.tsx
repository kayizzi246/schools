import { MessagesSquare, Search, ShieldCheck, Star, type LucideIcon } from 'lucide-react';

/** Four plain, always-true trust signals (no counts, so it reads the same whatever the data). */
const ITEMS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: ShieldCheck,
    title: 'Verified',
    text: 'See the green tick',
  },
  {
    icon: Search,
    title: 'Free',
    text: 'To search',
  },
  {
    icon: MessagesSquare,
    title: 'Direct',
    text: 'Call or WhatsApp',
  },
  {
    icon: Star,
    title: 'Real reviews',
    text: 'One per person',
  },
];

/**
 * A light strip right under the home hero: four trust signals that build confidence before a parent searches.
 * Qualitative on purpose (no "X schools" numbers), so nothing here depends on the data being loaded.
 */
export function TrustStrip() {
  return (
    <section aria-label="Why SchoolsPortal UG" className="border-b border-line bg-white">
      <div className="container-page py-2.5 md:py-3.5">
        <ul className="grid grid-cols-4 gap-2 md:grid-cols-2 md:gap-x-4 md:gap-y-3 lg:grid-cols-4">
          {ITEMS.map((it) => (
            <li
              key={it.title}
              className="flex items-center gap-3 max-md:flex-col max-md:gap-1 max-md:text-center"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-[#e6f4ea] text-[#14532d] md:size-11">
                <it.icon className="size-[22px]" aria-hidden strokeWidth={2.1} />
              </span>
              <span className="min-w-0">
                <span className="block text-[13.5px] leading-tight font-[800] tracking-[-0.01em] text-ink md:text-[16px]">
                  {it.title}
                </span>
                <span className="mt-0.5 block text-[14px] leading-snug text-muted max-md:sr-only">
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

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';

const COLORS = ['#e07b12', '#3b66f0', '#1f8a4c', '#c43d5b'];

export interface QuickTile {
  href: string;
  label: string;
  icon: LucideIcon;
  /** How many are waiting there. */
  badge?: number;
}

/** The first thing on every dashboard home (owner, 2026-12-28: very easy to use): big buttons, two words each. */
export function QuickTiles({ items, label = 'Shortcuts' }: { items: QuickTile[]; label?: string }) {
  return (
    <nav aria-label={label}>
      <ul className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {items.map(({ href, label: text, icon: Icon, badge }, i) => (
          <li key={href}>
            <Link href={href} className="quick-tile h-full">
              <span className="quick-icon" style={{ backgroundColor: COLORS[i % COLORS.length] }} aria-hidden>
                <Icon className="size-7" strokeWidth={2} />
              </span>
              {text}
              {badge ? (
                <span className="absolute top-4 right-4 rounded-full bg-[#c62f35] px-2.5 py-1 text-[14px] leading-none font-bold text-white tabular-nums">
                  {badge > 99 ? '99+' : badge}
                  <span className="sr-only"> new</span>
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

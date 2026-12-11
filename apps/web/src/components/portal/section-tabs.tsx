'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import type { Kind } from './types';

export type TabGroup = { label: string; tabs: { href: string; label: string }[] };

/**
 * Pages that sit together under one menu item, shown as tabs at the top of each (owner, 2026-12-11: a short,
 * task-first menu). The menu links to the first tab; every tab keeps its own URL.
 */
export function tabGroups(kind: Kind): TabGroup[] {
  const b = `/dashboard/${kind}`;
  if (kind === 'school')
    return [
      {
        label: 'My school',
        tabs: [
          { href: `${b}/profile`, label: 'Details' },
          { href: `${b}/photos`, label: 'Photos & documents' },
          { href: `${b}/fees`, label: 'Fees & classes' },
          { href: `${b}/admissions`, label: 'Admissions' },
        ],
      },
      {
        label: 'Results & activities',
        tabs: [
          { href: `${b}/results`, label: 'UNEB performance' },
          { href: `${b}/activities`, label: 'Co-curricular' },
          { href: `${b}/personnel`, label: 'Personnel' },
          { href: `${b}/bursaries`, label: 'Bursaries' },
        ],
      },
      {
        label: 'Plan & stats',
        tabs: [
          { href: `${b}/plans`, label: 'Plan & payments' },
          { href: `${b}/analytics`, label: 'Visitors & stats' },
        ],
      },
    ];
  return [
    {
      label: 'My institution',
      tabs: [
        { href: `${b}/profile`, label: 'Details' },
        { href: `${b}/photos`, label: 'Photos & documents' },
        { href: `${b}/programmes`, label: 'Programmes' },
        { href: `${b}/campuses`, label: 'Campuses' },
        { href: `${b}/bursaries`, label: 'Bursaries' },
      ],
    },
    {
      label: 'Plan & stats',
      tabs: [
        { href: `${b}/plans`, label: 'Plan & payments' },
        { href: `${b}/analytics`, label: 'Visitors & stats' },
      ],
    },
  ];
}

const inTab = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** The tab row for the group the current page belongs to (nothing on pages outside a group). */
export function PortalTabs({ kind }: { kind: Kind }) {
  const pathname = usePathname();
  const group = tabGroups(kind).find((g) => g.tabs.some((t) => inTab(pathname, t.href)));
  if (!group) return null;
  return (
    <nav
      aria-label={group.label}
      className="-mx-3 mb-6 overflow-x-auto px-3 [scrollbar-width:none] md:mx-0 md:px-0"
    >
      <ul className="inline-flex min-w-max gap-1 rounded-[14px] bg-white p-1.5 shadow-[0_2px_10px_-4px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]">
        {group.tabs.map((t) => {
          const on = inTab(pathname, t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-[10px] px-4 text-[14.5px] font-semibold whitespace-nowrap transition-colors',
                  on ? 'bg-navy text-white' : 'text-ink/80 hover:bg-page hover:text-ink',
                )}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

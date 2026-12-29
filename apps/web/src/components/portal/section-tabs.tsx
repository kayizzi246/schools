'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import type { Kind } from './types';

export type TabGroup = { label: string; tabs: { href: string; label: string }[] };

/**
 * Pages that sit together under one menu item, shown as tabs at the top of each (owner, 2026-12-11: a short,
 * task-first menu). The menu links to the first tab; every tab keeps its own URL.
 */
export function tabGroups(kind: Kind, b = `/dashboard/${kind}`): TabGroup[] {
  if (kind === 'school')
    return [
      {
        label: 'My school',
        tabs: [
          { href: `${b}/profile`, label: 'Details' },
          { href: `${b}/photos`, label: 'Photos & documents' },
          { href: `${b}/fees`, label: 'School fees' },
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
        label: 'Plan & numbers',
        tabs: [
          { href: `${b}/plans`, label: 'Plan & payments' },
          { href: `${b}/analytics`, label: 'My numbers' },
        ],
      },
    ];
  return [
    {
      label: 'My institution',
      tabs: [
        { href: `${b}/profile`, label: 'Details' },
        { href: `${b}/photos`, label: 'Photos & documents' },
        { href: `${b}/programmes`, label: 'Courses' },
        { href: `${b}/campuses`, label: 'Campuses' },
        { href: `${b}/bursaries`, label: 'Bursaries' },
      ],
    },
    {
      label: 'Plan & numbers',
      tabs: [
        { href: `${b}/plans`, label: 'Plan & payments' },
        { href: `${b}/analytics`, label: 'My numbers' },
      ],
    },
  ];
}

const inTab = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** The tab row for the group the current page belongs to (nothing on pages outside a group). */
export function PortalTabs({ kind }: { kind: Kind }) {
  const pathname = usePathname();
  const group = tabGroups(kind).find((g) => g.tabs.some((t) => inTab(pathname, t.href)));
  const row = useRef<HTMLElement>(null);
  // Phones: the open tab stands in the middle, not half outside. Only the row moves.
  useEffect(() => {
    const on = row.current?.querySelector<HTMLElement>('[aria-current]');
    if (row.current && on)
      row.current.scrollLeft = on.offsetLeft - (row.current.clientWidth - on.clientWidth) / 2;
  }, [pathname]);
  if (!group) return null;
  return (
    <nav
      ref={row}
      aria-label={group.label}
      className="relative -mx-3 mb-5 overflow-x-auto px-3 py-px [scrollbar-width:none] md:mx-0 md:px-px"
    >
      <ul className="dash-card inline-flex min-w-max gap-1 p-1.5">
        {group.tabs.map((t) => {
          const on = inTab(pathname, t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-[10px] px-4 text-[14px] font-semibold whitespace-nowrap transition-colors',
                  on ? 'bg-navy text-white' : 'dash-row',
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

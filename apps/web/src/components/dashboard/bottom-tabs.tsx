'use client';

import {
  GraduationCap,
  House,
  Image as ImageIcon,
  Inbox,
  BookOpen,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  Menu,
  MessageSquare,
  Receipt,
  School,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

type Tab = { href: string; label: string; icon: LucideIcon; exact?: boolean; badge?: number };

/** The four places each person needs most; the rest is behind "Menu". */
function tabsFor(pathname: string, role: string, fresh: number): Tab[] {
  if (role === 'SUPER_ADMIN' || pathname.startsWith('/dashboard/admin'))
    return [
      { href: '/dashboard/admin', label: 'Home', icon: LayoutDashboard, exact: true },
      { href: '/dashboard/admin/queue', label: 'Approve', icon: ListChecks },
      ...(role === 'SUPER_ADMIN'
        ? [
            { href: '/dashboard/admin/schools', label: 'Schools', icon: School },
            { href: '/dashboard/admin/marketing', label: 'SMS', icon: Megaphone },
          ]
        : []),
    ];
  if (/^\/dashboard\/(school|institution)/.test(pathname)) {
    const b = pathname.startsWith('/dashboard/school') ? '/dashboard/school' : '/dashboard/institution';
    return [
      { href: b, label: 'Home', icon: House, exact: true },
      { href: `${b}/enquiries`, label: 'Messages', icon: Inbox, badge: fresh },
      { href: `${b}/photos`, label: 'Photos', icon: ImageIcon },
      b === '/dashboard/school'
        ? { href: `${b}/fees`, label: 'Fees', icon: Wallet }
        : { href: `${b}/programmes`, label: 'Courses', icon: GraduationCap },
    ];
  }
  return [
    { href: '/dashboard', label: 'Home', icon: House, exact: true },
    { href: '/dashboard/enquiries', label: 'Messages', icon: MessageSquare },
    { href: '/dashboard/library', label: 'Library', icon: BookOpen },
    { href: '/dashboard/orders', label: 'Paid', icon: Receipt },
  ];
}

/**
 * Phones and tablets: the main places at the bottom of the screen, under the thumb, like in a phone app (owner,
 * 2026-12-29: "super responsive on mobile"). The save bar of a form stands above it (dashboard.css).
 */
export function BottomTabs({
  pathname,
  role,
  fresh,
  onMenu,
}: {
  pathname: string;
  role: string;
  /** New messages of the school or institution. */
  fresh: number;
  onMenu: () => void;
}) {
  const tabs = tabsFor(pathname, role, fresh);
  const item =
    'flex min-h-14 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-[14px] text-[12.5px] leading-none font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-orange focus-visible:outline-none';
  return (
    <nav
      aria-label="Main pages"
      className="dash-tabs fixed inset-x-0 bottom-0 z-30 border-t border-[var(--dash-edge)] bg-[var(--panel)] px-2 pt-1.5 pb-[max(6px,env(safe-area-inset-bottom))] lg:hidden"
    >
      <ul className="mx-auto grid max-w-xl auto-cols-fr grid-flow-col gap-1">
        {tabs.map((t) => {
          const on = t.exact ? pathname === t.href : pathname.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={on ? 'page' : undefined}
                className={cn(item, on ? 'dash-tab-on' : 'text-muted')}
              >
                <span className="relative">
                  <t.icon className="size-[22px]" strokeWidth={on ? 2.3 : 1.9} aria-hidden />
                  {Boolean(t.badge) && (
                    <span className="absolute -top-1.5 -right-2.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-[#c92a2a] px-1 text-[11px] font-bold text-white tabular-nums">
                      {t.badge! > 99 ? '99+' : t.badge}
                      <span className="sr-only"> new</span>
                    </span>
                  )}
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
        <li>
          <button type="button" onClick={onMenu} className={cn(item, 'text-muted')}>
            <Menu className="size-[22px]" strokeWidth={1.9} aria-hidden />
            Menu
          </button>
        </li>
      </ul>
    </nav>
  );
}

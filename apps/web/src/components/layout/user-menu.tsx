'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, LayoutDashboard, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { homeFor } from '@/lib/roles';
import { cn } from '@/lib/utils';

type Item = { label: string; href: string; hint?: string };
type Entry = { label: string; href: string; tag?: string } | { label: string; items: Item[]; all: Item };

const q = (p: Record<string, string>) => `/search?${new URLSearchParams(p)}`;

const NAV: Entry[] = [
  {
    label: 'Schools',
    items: [
      { label: 'Nursery & kindergarten', href: q({ category: 'schools', level: 'KINDERGARTEN' }) },
      { label: 'Primary schools', href: q({ category: 'schools', level: 'PRIMARY' }) },
      { label: 'O-Level (S1–S4)', href: q({ category: 'schools', level: 'O_LEVEL' }) },
      { label: 'A-Level (S5–S6)', href: q({ category: 'schools', level: 'A_LEVEL' }) },
      { label: 'Boarding schools', href: q({ category: 'schools', boarding: 'BOARDING' }) },
      { label: 'International curriculum', href: q({ category: 'schools', curriculum: 'CAMBRIDGE,IB' }) },
      { label: 'Schools in Kampala', href: '/schools/kampala' },
      { label: 'Schools in Wakiso', href: '/schools/wakiso' },
    ],
    all: { label: 'Browse all schools', href: q({ category: 'schools' }) },
  },
  {
    label: 'Universities & Colleges',
    items: [
      { label: 'Degrees', href: q({ category: 'institutions', award: 'DEGREE' }) },
      { label: 'Diplomas', href: q({ category: 'institutions', award: 'DIPLOMA' }) },
      { label: 'Certificates', href: q({ category: 'institutions', award: 'CERTIFICATE' }) },
      { label: 'Evening & weekend study', href: q({ category: 'institutions', mode: 'EVENING,WEEKEND' }) },
      { label: 'Online courses', href: q({ category: 'institutions', mode: 'ONLINE' }) },
      { label: 'January intake', href: q({ category: 'institutions', intake: 'JAN' }) },
    ],
    all: { label: 'Browse all programmes', href: q({ category: 'institutions' }) },
  },
  {
    label: 'E-Learning',
    items: [
      {
        label: 'Past papers',
        hint: 'PLE · UCE · UACE',
        href: q({ category: 'materials', type: 'PAST_PAPER' }),
      },
      { label: 'Notes', href: q({ category: 'materials', type: 'NOTES' }) },
      { label: 'Revision guides', href: q({ category: 'materials', type: 'REVISION_GUIDE' }) },
      { label: 'Video lessons', href: q({ category: 'materials', type: 'VIDEO' }) },
      { label: 'Free materials', href: q({ category: 'materials', price: 'FREE' }) },
    ],
    all: { label: 'Browse the library', href: q({ category: 'materials' }) },
  },
  { label: 'Compare', href: '/compare' },
  { label: 'For schools', href: '/for-schools', tag: 'FREE' },
];

/** Desktop dropdown: opens on click or hover, closes on Escape, outside click or navigation. */
function Dropdown({
  entry,
  open,
  onOpen,
  onClose,
}: {
  entry: Extract<Entry, { items: Item[] }>;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const id = `menu-${entry.label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div className="relative" onMouseEnter={onOpen} onMouseLeave={onClose}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => (open ? onClose() : onOpen())}
        className={cn(
          'inline-flex min-h-11 items-center gap-1 rounded-[9px] px-2 text-[13px] font-semibold whitespace-nowrap xl:px-2.5 xl:text-[14px] text-white/90 hover:text-white',
          open && 'text-white',
        )}
      >
        {entry.label}
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div id={id} className="absolute top-full left-0 z-40 pt-2">
          <div className="w-72 rounded-[14px] border border-line bg-white p-2 shadow-[0_18px_40px_-12px_rgba(9,30,108,0.25)]">
            <ul>
              {entry.items.map((i) => (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    onClick={onClose}
                    className="flex min-h-10 items-center justify-between gap-3 rounded-[9px] px-3 text-[14px] text-ink hover:bg-page hover:text-navy"
                  >
                    {i.label}
                    {i.hint && <span className="text-xs text-muted">{i.hint}</span>}
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href={entry.all.href}
              onClick={onClose}
              className="mt-1 flex min-h-10 items-center gap-1.5 rounded-[9px] border-t border-line px-3 pt-1 text-sm font-semibold text-navy hover:underline"
            >
              {entry.all.label} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function Tag({ children, dark = false }: { children: string; dark?: boolean }) {
  return (
    <sup
      className={cn(
        'ml-1 text-[10px] font-extrabold tracking-wide',
        dark ? 'text-orange' : 'text-orange-text',
      )}
    >
      {children}
    </sup>
  );
}

export function HeaderActions() {
  const { user, loading, logout } = useAuth();
  const path = usePathname();
  const [mobile, setMobile] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setMobile(false);
    setOpenMenu(null);
  }, [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (setOpenMenu(null), setMobile(false));
    const onClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, []);

  /** Account buttons: pills on the dark header (dark=true), full-width buttons in the white phone menu. */
  const account = (dark: boolean) =>
    user ? (
      <>
        <Link
          href={homeFor(user.role)}
          className={cn(
            'inline-flex min-h-11 items-center gap-1.5 rounded-full px-5 text-[14px] font-bold whitespace-nowrap',
            dark ? 'bg-orange text-navy hover:bg-orange-hover' : 'bg-navy text-white hover:bg-navy-deep',
          )}
        >
          <LayoutDashboard className="size-4" aria-hidden /> Dashboard
        </Link>
        {dark && <span className="h-6 w-px bg-white/30" aria-hidden />}
        <button
          type="button"
          onClick={() => void logout()}
          className={cn(
            'inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[14px] font-semibold whitespace-nowrap',
            dark ? 'text-white hover:underline' : 'text-ink hover:text-navy',
          )}
        >
          <LogOut className="size-4" aria-hidden /> Log out
        </button>
      </>
    ) : (
      <>
        <Link
          href="/register?type=SCHOOL_ADMIN"
          className={cn(
            'inline-flex min-h-11 items-center rounded-full border px-5 text-[14px] font-bold whitespace-nowrap',
            dark
              ? 'hidden border-white/80 text-white hover:bg-white/10 xl:inline-flex'
              : 'border-line text-ink hover:bg-page',
          )}
        >
          List your school
        </Link>
        <Link
          href="/register"
          className="inline-flex min-h-11 items-center rounded-full bg-orange px-5 text-[14px] font-bold whitespace-nowrap text-navy shadow-[0_8px_20px_-10px_#f39c32] hover:bg-orange-hover"
        >
          Sign up
        </Link>
        {dark && <span className="h-6 w-px bg-white/30" aria-hidden />}
        <Link
          href="/login"
          className={cn(
            'inline-flex min-h-11 items-center rounded-full px-2 text-[14px] font-bold whitespace-nowrap',
            dark ? 'text-white hover:underline' : 'text-navy hover:underline',
          )}
        >
          Log in
        </Link>
      </>
    );

  return (
    <>
      <nav ref={navRef} aria-label="Main" className="hidden flex-1 items-center gap-1 font-display lg:flex">
        {NAV.map((n) =>
          'items' in n ? (
            <Dropdown
              key={n.label}
              entry={n}
              open={openMenu === n.label}
              onOpen={() => setOpenMenu(n.label)}
              onClose={() => setOpenMenu((m) => (m === n.label ? null : m))}
            />
          ) : (
            <Link
              key={n.href}
              href={n.href}
              className="inline-flex min-h-11 items-center rounded-[9px] px-2 text-[13px] font-semibold whitespace-nowrap xl:px-2.5 xl:text-[14px] text-white/90 hover:text-white"
            >
              {n.label}
              {n.tag && <Tag dark>{n.tag}</Tag>}
            </Link>
          ),
        )}
      </nav>
      <div
        className={cn(
          'ml-auto hidden shrink-0 items-center gap-2 font-display xl:gap-3 lg:flex',
          loading && 'invisible',
        )}
      >
        {account(true)}
      </div>
      <button
        type="button"
        className="ml-auto inline-flex size-11 items-center justify-center rounded-[9px] text-white hover:bg-white/10 lg:hidden"
        aria-label={mobile ? 'Close menu' : 'Open menu'}
        aria-expanded={mobile}
        onClick={() => setMobile(!mobile)}
      >
        {mobile ? <X /> : <Menu />}
      </button>
      {mobile && (
        <div className="absolute inset-x-0 top-full z-40 h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-white px-4 py-4 lg:hidden">
          <nav aria-label="Mobile" className="flex flex-col font-display">
            {NAV.map((n) =>
              'items' in n ? (
                <details key={n.label} className="group border-b border-line">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-2 text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden">
                    {n.label}
                    <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <ul className="pb-2">
                    {[...n.items, n.all].map((i) => (
                      <li key={i.href}>
                        <Link
                          href={i.href}
                          className="flex min-h-11 items-center rounded-[9px] px-4 text-[14px] text-ink hover:bg-page"
                        >
                          {i.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : (
                <Link
                  key={n.href}
                  href={n.href}
                  className="flex min-h-12 items-center border-b border-line px-2 text-lg font-semibold text-ink"
                >
                  {n.label}
                  {n.tag && <Tag>{n.tag}</Tag>}
                </Link>
              ),
            )}
          </nav>
          <div className="mt-6 flex flex-col gap-2 font-display [&>*]:justify-center">{account(false)}</div>
        </div>
      )}
    </>
  );
}

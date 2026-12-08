'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { motion, useReducedMotion } from 'motion/react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { AnnouncementBar } from './announcement-bar';
import { CommandSearch } from './command-search';
import { Logo } from './logo';
import { AccountActions, MenuDrawer } from './user-menu';

type Where = { path: string; params: URLSearchParams };
type NavLink = { label: string; href: string; on: (w: Where) => boolean; tag?: string };

const q = (p: Record<string, string>) => `/search?${new URLSearchParams(p)}`;
const cat = (w: Where) => (w.path === '/search' ? (w.params.get('category') ?? 'schools') : null);

/** The category switch in the top row (like a market switch). */
const SEGMENTS: NavLink[] = [
  {
    label: 'Schools',
    href: q({ category: 'schools' }),
    on: (w) => cat(w) === 'schools' || w.path.startsWith('/schools'),
  },
  {
    label: 'Universities',
    href: q({ category: 'institutions' }),
    on: (w) => cat(w) === 'institutions' || /^\/(institutions|programmes|courses)(\/|$)/.test(w.path),
  },
  {
    label: 'E-Learning',
    href: q({ category: 'materials' }),
    on: (w) => cat(w) === 'materials' || w.path.startsWith('/materials'),
  },
];

/** Second row: page tabs with an underline on the current one. */
const TABS: NavLink[] = [
  { label: 'Home', href: '/', on: (w) => w.path === '/' },
  {
    label: 'Top rated',
    href: q({ category: 'schools', sort: 'rating' }),
    on: (w) => cat(w) === 'schools' && w.params.get('sort') === 'rating',
  },
  {
    label: 'Boarding',
    href: q({ category: 'schools', boarding: 'BOARDING' }),
    on: (w) => cat(w) === 'schools' && w.params.get('boarding') === 'BOARDING',
  },
  {
    label: 'Degrees',
    href: q({ category: 'institutions', award: 'DEGREE' }),
    on: (w) => cat(w) === 'institutions' && w.params.get('award') === 'DEGREE',
  },
  {
    label: 'Diplomas',
    href: q({ category: 'institutions', award: 'DIPLOMA' }),
    on: (w) => cat(w) === 'institutions' && w.params.get('award') === 'DIPLOMA',
  },
  {
    label: 'Past papers',
    href: q({ category: 'materials', type: 'PAST_PAPER' }),
    on: (w) => cat(w) === 'materials' && w.params.get('type') === 'PAST_PAPER',
  },
  {
    label: 'Free materials',
    href: q({ category: 'materials', price: 'FREE' }),
    on: (w) => cat(w) === 'materials' && w.params.get('price') === 'FREE',
  },
  { label: 'Compare', href: '/compare', on: (w) => w.path.startsWith('/compare') },
  { label: 'For schools', href: '/for-schools', on: (w) => w.path.startsWith('/for-schools'), tag: 'FREE' },
];

function useWhere(): Where {
  const path = usePathname();
  const params = useSearchParams();
  return { path, params: new URLSearchParams(params.toString()) };
}

function Segments() {
  const w = useWhere();
  const reduce = useReducedMotion();
  return (
    <nav
      aria-label="Category"
      className="hidden items-center gap-0.5 rounded-full border border-orange/50 bg-white/[.04] p-1 font-display lg:flex"
    >
      {SEGMENTS.map((s) => {
        const on = s.on(w);
        return (
          <Link
            key={s.label}
            href={s.href}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'relative isolate inline-flex h-8 items-center rounded-full px-3.5 text-[14px] font-bold transition-colors',
              on ? 'text-navy' : 'text-white hover:text-orange',
            )}
          >
            {on && (
              <motion.span
                layoutId="segment"
                aria-hidden
                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 40 }}
                className="absolute inset-0 -z-10 rounded-full bg-gradient-to-r from-orange to-[#ffb45c]"
              />
            )}
            {s.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Tabs() {
  const w = useWhere();
  const reduce = useReducedMotion();
  return (
    <ul className="flex min-w-max items-stretch md:min-w-0 md:justify-between">
      {TABS.map((t) => {
        const on = t.on(w);
        return (
          <li key={t.label} className="md:flex-1">
            <Link
              href={t.href}
              aria-current={on ? 'page' : undefined}
              className={cn(
                'relative flex h-11 items-center justify-center px-3.5 text-[14px] whitespace-nowrap transition-colors',
                on ? 'font-bold text-white' : 'font-medium text-white/65 hover:text-white',
              )}
            >
              {t.label}
              {t.tag && (
                <span className="ml-1.5 rounded-full bg-orange/20 px-1.5 py-px text-[9px] font-extrabold tracking-wide text-orange">
                  {t.tag}
                </span>
              )}
              {on && (
                <motion.span
                  layoutId="tab-underline"
                  aria-hidden
                  transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 40 }}
                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-orange"
                />
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Announcement strip (scrolls away, can be closed) + a dark two-row header:
 *   row 1: logo · search (Ctrl/⌘ K) · category switch · Log in / Sign up · menu drawer
 *   row 2: page tabs with an orange underline on the current page (scrolls sideways on phones)
 * Scrolling down hides the header, scrolling up brings it back; a thin orange line shows page progress.
 */
export function SiteHeader() {
  const ref = useRef<HTMLElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      const el = ref.current;
      const busy = !!el && el.contains(document.activeElement) && document.activeElement !== document.body;
      if (busy || y < 200) setHidden(false);
      else if (y > last + 6) setHidden(true);
      else if (y < last - 6) setHidden(false);
      last = y;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <>
      <AnnouncementBar />
      <header
        ref={ref}
        className={cn(
          'sticky top-0 z-30 border-b border-white/10 bg-[#040b2e]/95 text-white backdrop-blur-xl transition-transform duration-300 ease-out motion-reduce:transition-none',
          hidden && '-translate-y-full',
        )}
      >
        <div className="container-page flex h-16 items-center gap-3 lg:gap-4">
          <Logo className="shrink-0" />
          <span aria-hidden className="hidden h-6 w-px bg-white/15 md:block" />
          <div className="hidden w-[260px] md:block xl:w-[300px]">
            <CommandSearch />
          </div>
          <div className="flex flex-1 justify-center">
            <Suspense fallback={null}>
              <Segments />
            </Suspense>
          </div>
          <div className="md:hidden">
            <CommandSearch compact />
          </div>
          <AccountActions />
          <MenuDrawer />
        </div>
        <nav aria-label="Main" className="container-page overflow-x-auto [scrollbar-width:none]">
          <Suspense fallback={<div className="h-11" />}>
            <Tabs />
          </Suspense>
        </nav>
        <span aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-px h-[2px]">
          <span
            ref={bar}
            className="block h-full origin-left scale-x-0 bg-gradient-to-r from-orange to-[#ffbf6b]"
          />
        </span>
      </header>
    </>
  );
}

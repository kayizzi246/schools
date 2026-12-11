'use client';

import Link from 'next/link';
import { categoryOfPath, searchHref } from '@/lib/search-url';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { GraduationCap, Heart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AnnouncementBar } from './announcement-bar';
import { CommandSearch } from './command-search';
import { AccountActions, MenuDrawer } from './user-menu';

type Where = { path: string; params: URLSearchParams };
type NavLink = { label: string; href: string; on: (w: Where) => boolean; wide?: boolean };

const cat = (w: Where) => categoryOfPath(w.path);

/** The main links in the bar. `wide` ones only show on very wide screens (the rest are in the menu). */
const LINKS: NavLink[] = [
  { label: 'Home', href: '/', on: (w) => w.path === '/' },
  {
    label: 'Schools',
    href: '/schools',
    on: (w) => cat(w) === 'schools' || w.path.startsWith('/schools'),
  },
  {
    label: 'Universities',
    href: '/institutions',
    on: (w) =>
      cat(w) === 'institutions' ||
      /^\/(institutions|universities|colleges|vocational|programmes|courses)(\/|$)/.test(w.path),
  },
  {
    label: 'E-Learning',
    href: '/materials',
    on: (w) => cat(w) === 'materials' || w.path.startsWith('/materials'),
  },
  { label: 'Bursaries', href: '/bursaries', on: (w) => w.path.startsWith('/bursaries') },
  {
    label: 'Top rated',
    href: searchHref({ category: 'schools', sort: 'rating' }),
    on: (w) => cat(w) === 'schools' && w.params.get('sort') === 'rating',
    wide: true,
  },
  { label: 'Compare', href: '/compare', on: (w) => w.path.startsWith('/compare'), wide: true },
  { label: 'For schools', href: '/for-schools', on: (w) => w.path.startsWith('/for-schools') },
];

function Links() {
  const path = usePathname();
  const params = useSearchParams();
  const w = { path, params: new URLSearchParams(params.toString()) };
  return (
    <ul className="flex items-center gap-0.5">
      {LINKS.map((l) => {
        const on = l.on(w);
        return (
          <li key={l.label} className={cn(l.wide && 'hidden 2xl:block')}>
            <Link
              href={l.href}
              aria-current={on ? 'page' : undefined}
              className={cn(
                'relative inline-flex h-9 items-center rounded-[8px] px-3 text-[14px] whitespace-nowrap transition-colors',
                on
                  ? 'bg-[#e6f4e9] font-semibold text-navy'
                  : 'font-medium text-ink hover:bg-[#f1f7f3] hover:text-navy',
              )}
            >
              {l.label}
              {on && (
                <span aria-hidden className="absolute inset-x-3 bottom-1 h-[2px] rounded-full bg-navy" />
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Logo: a green mark with a cap, then the name (EDUCATION in green, LISTING in orange). */
function Brand() {
  return (
    <Link href="/" className="flex min-w-0 shrink items-center gap-1.5 min-[360px]:gap-2">
      <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-navy text-white min-[360px]:size-9">
        <GraduationCap className="size-5" aria-hidden />
      </span>
      <span className="truncate font-display text-[14px] leading-none font-[900] tracking-[0.01em] text-navy min-[360px]:text-[15.5px] min-[400px]:text-[17px] min-[400px]:tracking-[0.03em] sm:text-[20px]">
        EDUCATION<span className="text-orange-text">LISTING</span>
      </span>
      <span className="sr-only">, home</span>
    </Link>
  );
}

/**
 * Hide the header while the user scrolls down the page and bring it back as soon as they scroll up (or reach the
 * top). Sets `data-header-hidden` on <html> so sticky parts move up into its place (--header-offset). Stays shown
 * while focus is inside it, so keyboard users never lose it.
 */
function useHideOnScroll(ref: React.RefObject<HTMLElement | null>) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      const d = y - last;
      if (Math.abs(d) < 6) return;
      const focused = ref.current?.contains(document.activeElement) ?? false;
      setHidden(d > 0 && y > 120 && !focused);
      last = y;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [ref]);
  useEffect(() => {
    const root = document.documentElement;
    if (hidden) root.setAttribute('data-header-hidden', '');
    else root.removeAttribute('data-header-hidden');
    return () => root.removeAttribute('data-header-hidden');
  }, [hidden]);
  return [hidden, () => setHidden(false)] as const;
}

/**
 * A white header bar that floats a little below the top edge with rounded corners and stays pinned while
 * scrolling: logo · main links (active one in a pale-green pill) · Sign up / Log in · Saved · search · menu.
 * The page shows through the gap around it (on the home page, the green hero). It slides away while scrolling
 * down and comes back on scroll up.
 */
export function SiteHeader() {
  const ref = useRef<HTMLElement>(null);
  const [hidden, show] = useHideOnScroll(ref);
  return (
    <>
      <AnnouncementBar />
      <header
        ref={ref}
        onFocus={show}
        className={cn(
          'sticky top-0 z-30 px-1.5 pt-2 transition-transform duration-300 ease-out min-[360px]:px-2 motion-reduce:transition-none sm:px-4 sm:pt-3',
          hidden && '-translate-y-[calc(100%+4px)]',
        )}
      >
        <div className="mx-auto flex h-14 max-w-[1560px] items-center gap-2 rounded-[14px] bg-white px-2.5 ring-1 min-[360px]:gap-3 min-[360px]:px-3 ring-black/5 sm:h-16 sm:rounded-[16px] sm:px-5">
          <Brand />
          <nav aria-label="Main" className="hidden flex-1 justify-center xl:flex">
            <Suspense fallback={null}>
              <Links />
            </Suspense>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2 xl:ml-0">
            <AccountActions />
            <Link
              href="/dashboard/shortlist"
              aria-label="Saved schools"
              className="hidden size-10 place-items-center rounded-[10px] text-navy ring-1 ring-[#d9e2dc] hover:bg-[#f1f7f3] sm:grid"
            >
              <Heart className="size-5" aria-hidden />
            </Link>
            <CommandSearch compact />
            <MenuDrawer />
          </div>
        </div>
      </header>
    </>
  );
}

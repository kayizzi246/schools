'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Ticket,
  UserRound,
  X,
} from 'lucide-react';
import { useAccess } from '@/components/access/access-provider';
import { useAuth } from '@/components/auth-provider';
import { homeFor } from '@/lib/roles';
import { openSaved, useSavedCount } from '@/lib/saved-store';
import { cn } from '@/lib/utils';
import { Logo } from './logo';
import { NAV, isMenu } from './nav-data';

const EASE = [0.22, 1, 0.36, 1] as const;

const outline =
  'inline-flex min-h-10 items-center gap-1.5 rounded-[10px] bg-white px-3.5 text-[14px] font-semibold text-navy ring-1 ring-[#d9e2dc] transition-colors hover:bg-[#f1f7f3]';

const signUp =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-orange font-bold whitespace-nowrap text-on-orange transition-[filter] hover:brightness-105';

/** Parents and students have no dashboard: their pass and payments live in the "My pass" pop-up. */
const isParent = (role: string | undefined) => !role || role === 'LEARNER';

/** My pass + Log in (or Dashboard / My pass + Log out) for the white floating header bar. */
export function AccountActions() {
  const { user, loading, logout } = useAuth();
  const { openMyPass, passRequired } = useAccess();
  return (
    <div className={cn('hidden items-center gap-1.5 font-display sm:flex', loading && 'invisible')}>
      {user && isParent(user.role) ? (
        <>
          {passRequired && (
            <button
              type="button"
              onClick={openMyPass}
              className={cn(signUp, 'min-h-10 rounded-[10px] px-4 text-[14px]')}
            >
              <Ticket className="size-4" aria-hidden /> My pass
            </button>
          )}
          <button type="button" onClick={() => void logout()} className={outline}>
            <LogOut className="size-4" aria-hidden /> Log out
          </button>
        </>
      ) : user ? (
        <>
          <Link href={homeFor(user.role)} className={cn(signUp, 'min-h-10 rounded-[10px] px-4 text-[14px]')}>
            <LayoutDashboard className="size-4" aria-hidden /> Dashboard
          </Link>
          <button type="button" onClick={() => void logout()} className={outline}>
            <LogOut className="size-4" aria-hidden /> Log out
          </button>
        </>
      ) : (
        <>
          {passRequired && (
            <button
              type="button"
              onClick={openMyPass}
              className={cn(signUp, 'min-h-10 rounded-[10px] px-4 text-[14px]')}
            >
              <Ticket className="size-4" aria-hidden /> My pass
            </button>
          )}
          <Link href="/login" className={outline}>
            <UserRound className="size-4" aria-hidden /> Log in
          </Link>
        </>
      )}
    </div>
  );
}

/** Menu button (all screen sizes) that opens a drawer from the right with every section and link. */
export function MenuDrawer() {
  const { user, logout } = useAuth();
  const savedCount = useSavedCount();
  const { openMyPass, passRequired } = useAccess();
  const path = usePathname();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded={open}
        aria-controls="menu-drawer"
        onClick={() => setOpen(true)}
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] text-navy ring-1 ring-[#d9e2dc] hover:bg-[#f1f7f3]"
      >
        <Menu className="size-5" aria-hidden />
      </button>

      {/* Portal: the header has backdrop-filter and transform, which would trap a fixed drawer inside it. */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <>
                <motion.div
                  key="scrim"
                  aria-hidden
                  onClick={() => setOpen(false)}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-40 bg-[#04140b]/60"
                />
                <motion.div
                  key="drawer"
                  id="menu-drawer"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Menu"
                  initial={reduce ? { opacity: 0 } : { x: '100%' }}
                  animate={reduce ? { opacity: 1 } : { x: 0 }}
                  exit={reduce ? { opacity: 0 } : { x: '100%' }}
                  transition={{ duration: 0.32, ease: EASE }}
                  className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[400px] flex-col bg-white text-ink"
                >
                  <div className="on-green flex h-16 shrink-0 items-center justify-between bg-[#0f3f22] px-4">
                    <Logo />
                    <button
                      type="button"
                      autoFocus
                      aria-label="Close menu"
                      onClick={() => setOpen(false)}
                      className="inline-flex size-11 items-center justify-center rounded-full text-white hover:bg-white/10"
                    >
                      <X className="size-6" aria-hidden />
                    </button>
                  </div>

                  <nav
                    aria-label="Menu"
                    className="flex-1 overflow-y-auto p-3 font-display"
                    // Compare opens a pop-up on this page (no navigation), so close the drawer for it.
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('a[href$="#compare"]')) setOpen(false);
                    }}
                  >
                    {NAV.map((n, i) => (
                      <motion.div
                        key={n.label}
                        initial={reduce ? false : { opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: reduce ? 0 : 0.05 * i + 0.1, duration: 0.3, ease: EASE }}
                      >
                        {isMenu(n) ? (
                          <details className="group rounded-[16px] open:bg-page" open={i === 0}>
                            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between rounded-[16px] px-3 text-[18px] font-bold [&::-webkit-details-marker]:hidden">
                              {n.label}
                              <span className="grid size-8 place-items-center rounded-full bg-page group-open:bg-white">
                                <ChevronDown
                                  className="size-4 transition-transform group-open:rotate-180"
                                  aria-hidden
                                />
                              </span>
                            </summary>
                            <ul className="grid gap-0.5 px-1.5 pb-2">
                              {n.items.map(({ label, desc, href, Icon }) => (
                                <li key={href}>
                                  <Link
                                    href={href}
                                    className="group/i flex items-center gap-3 rounded-[12px] p-2 hover:bg-white"
                                  >
                                    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-white text-navy ring-1 ring-navy/5 group-hover/i:bg-navy group-hover/i:text-orange">
                                      <Icon className="size-4" aria-hidden />
                                    </span>
                                    <span className="min-w-0">
                                      <span className="block text-[15px] font-semibold">{label}</span>
                                      <span className="block truncate text-[14px] font-normal text-muted">
                                        {desc}
                                      </span>
                                    </span>
                                  </Link>
                                </li>
                              ))}
                              <li>
                                <Link
                                  href={n.all.href}
                                  className="flex min-h-11 items-center gap-1.5 px-2 text-[15px] font-bold text-navy"
                                >
                                  {n.all.label} <ArrowRight className="size-4" aria-hidden />
                                </Link>
                              </li>
                              <li>
                                <Link
                                  href={n.promo.href}
                                  className="mt-1 flex items-center justify-between gap-3 rounded-[12px] bg-navy p-3 text-white"
                                >
                                  <span className="min-w-0">
                                    <span className="block text-[13px] font-bold tracking-wider text-orange uppercase">
                                      {n.promo.eyebrow}
                                    </span>
                                    <span className="block text-[14px] leading-snug font-semibold">
                                      {n.promo.title}
                                    </span>
                                  </span>
                                  <ArrowUpRight className="size-5 shrink-0 text-orange" aria-hidden />
                                </Link>
                              </li>
                            </ul>
                          </details>
                        ) : (
                          <Link
                            href={n.href}
                            className="flex min-h-14 items-center rounded-[16px] px-3 text-[18px] font-bold hover:bg-page"
                          >
                            {n.label}
                            {n.tag && (
                              <span className="ml-2 rounded-full bg-orange/15 px-1.5 py-px text-[12px] font-extrabold text-orange-text">
                                {n.tag}
                              </span>
                            )}
                          </Link>
                        )}
                      </motion.div>
                    ))}
                    {/* Phones have no heart in the header bar, so Saved opens from here. */}
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        openSaved();
                      }}
                      className="flex min-h-14 w-full items-center gap-2 rounded-[16px] px-3 text-[18px] font-bold hover:bg-page sm:hidden"
                    >
                      <Heart className="size-5 text-navy" aria-hidden /> Saved
                      {savedCount > 0 && (
                        <span className="grid h-6 min-w-6 place-items-center rounded-full bg-orange px-1.5 text-[13px] leading-none font-bold text-on-orange tabular-nums">
                          {savedCount > 99 ? '99+' : savedCount}
                        </span>
                      )}
                    </button>
                  </nav>

                  <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-line p-3 font-display">
                    {user ? (
                      <>
                        {isParent(user.role) ? (
                          passRequired && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpen(false);
                                openMyPass();
                              }}
                              className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-navy text-[16px] font-bold text-white"
                            >
                              <Ticket className="size-4" aria-hidden /> My pass
                            </button>
                          )
                        ) : (
                          <Link
                            href={homeFor(user.role)}
                            className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-navy text-[16px] font-bold text-white"
                          >
                            <LayoutDashboard className="size-4" aria-hidden /> Dashboard
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => void logout()}
                          className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full border border-line text-[16px] font-bold"
                        >
                          <LogOut className="size-4" aria-hidden /> Log out
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          href="/login"
                          className="inline-flex min-h-12 items-center justify-center rounded-full border border-line text-[16px] font-bold text-navy"
                        >
                          Log in
                        </Link>
                        {passRequired && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              openMyPass();
                            }}
                            className={cn(signUp, 'min-h-12 text-[16px]')}
                          >
                            <Ticket className="size-4" aria-hidden /> My pass
                          </button>
                        )}
                        <Link
                          href="/register?type=SCHOOL_ADMIN"
                          className="col-span-2 inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-navy text-[16px] font-bold text-white"
                        >
                          List your school, free <ArrowRight className="size-4" aria-hidden />
                        </Link>
                      </>
                    )}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}

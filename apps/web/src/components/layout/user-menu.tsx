'use client';

import Link from 'next/link';
import { useState } from 'react';
import { LayoutDashboard, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { buttonVariants } from '@/components/ui/button';
import { homeFor } from '@/lib/roles';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '/search?category=schools', label: 'Schools' },
  { href: '/search?category=institutions', label: 'Universities & Colleges' },
  { href: '/search?category=materials', label: 'E-Learning' },
  { href: '/for-schools', label: 'For schools' },
];

export function HeaderActions() {
  const { user, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const account = user ? (
    <>
      <Link
        href={homeFor(user.role)}
        className={cn(buttonVariants({ variant: 'ghostLight', size: 'sm' }), 'gap-1.5')}
      >
        <LayoutDashboard className="size-4" aria-hidden /> Dashboard
      </Link>
      <button
        onClick={() => void logout()}
        className={cn(buttonVariants({ variant: 'ghostLight', size: 'sm' }))}
      >
        <LogOut className="size-4" aria-hidden /> <span className="sr-only md:not-sr-only">Log out</span>
      </button>
    </>
  ) : (
    <>
      <Link href="/login" className={buttonVariants({ variant: 'ghostLight', size: 'sm' })}>
        Log in
      </Link>
      <Link href="/register?type=SCHOOL_ADMIN" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
        List your school
      </Link>
    </>
  );

  return (
    <>
      <nav aria-label="Main" className="font-display hidden flex-1 items-center gap-6 lg:flex">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className="text-[15px] font-medium text-[#dbe4ee] hover:text-white"
          >
            {n.label}
          </Link>
        ))}
      </nav>
      <div className={cn('hidden items-center gap-2 md:flex', loading && 'invisible')}>{account}</div>
      <button
        className="ml-auto inline-flex size-11 items-center justify-center rounded-[9px] text-white md:hidden"
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      {open && (
        <div className="fixed inset-x-0 top-16 bottom-0 z-40 bg-navy px-4 py-6 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col gap-1 font-display">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className="rounded-[9px] px-3 py-3 text-lg text-white hover:bg-white/10"
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="mt-6 flex flex-col gap-2" onClick={() => setOpen(false)}>
            {account}
          </div>
        </div>
      )}
    </>
  );
}

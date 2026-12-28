'use client';

import { School, Settings2 } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/components/auth-provider';
import { homeFor } from '@/lib/roles';
import { cn } from '@/lib/utils';
import { manageLabel, useManage } from './manage-button';

/** On an empty dashboard: "Your number is on Hope Primary School", with one button. */
export function ManageMine({ className }: { className?: string }) {
  const { list, open } = useManage();
  if (!list.length) return null;
  return (
    <section
      aria-label={manageLabel(list)}
      className={cn(
        'on-green flex flex-wrap items-center gap-3.5 rounded-[18px] bg-hero p-4 text-white sm:p-5',
        className,
      )}
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-white/12">
        <School className="size-6 text-[#ffc46e]" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 basis-52">
        <p className="text-[19px] leading-tight font-extrabold text-white">
          {list.length === 1 ? list[0]!.name : `${list.length} pages have your number`}
        </p>
        <p className="mt-0.5 text-[15px] text-white/90">
          {list.length === 1 ? 'Already here, with your number on it.' : 'Pick yours.'}
        </p>
      </div>
      <button
        type="button"
        onClick={() => open()}
        className="inline-flex min-h-12 cursor-pointer items-center rounded-full bg-orange px-6 text-[16px] font-bold text-on-orange hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/50 focus-visible:outline-none max-sm:w-full max-sm:justify-center"
      >
        {manageLabel(list)}
      </button>
    </section>
  );
}

const link =
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[15px] font-bold focus-visible:ring-4 focus-visible:ring-orange/50 focus-visible:outline-none';

/**
 * On the public page of a school or institution, only for its own people (owner, 2026-12-28): its team goes to the
 * dashboard, and somebody logged in with a number that is on it can take it on. Everybody else sees nothing.
 */
export function ManageHere({ kind, id }: { kind: 'school' | 'institution'; id: string }) {
  const { user, loading } = useAuth();
  const { list, open } = useManage();
  const text = kind === 'school' ? 'Manage my school' : 'Manage my institution';
  if (loading || !user) return null;
  if (user.memberships.some((m) => (m.school ?? m.institution)?.id === id))
    return (
      <Link href={homeFor(user.role)} className={cn(link, 'bg-navy text-white hover:bg-navy-deep')}>
        <Settings2 className="size-4" aria-hidden /> {text}
      </Link>
    );
  if (!list.some((l) => l.id === id)) return null;
  return (
    <button
      type="button"
      onClick={() => open(id)}
      className={cn(link, 'bg-orange text-on-orange hover:bg-orange-hover')}
    >
      <Settings2 className="size-4" aria-hidden /> {text}
    </button>
  );
}

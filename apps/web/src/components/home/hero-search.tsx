'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import { BookOpen, GraduationCap, School, Search, type LucideIcon } from 'lucide-react';
import { DISTRICTS, MATERIAL_LEVELS } from '@edu/shared';
import { label } from '@/lib/format';
import { cn } from '@/lib/utils';

type Tab = {
  key: 'schools' | 'institutions' | 'materials';
  label: string;
  icon: LucideIcon;
  action: string;
  placeholder: string;
};

const TABS: Tab[] = [
  {
    key: 'schools',
    label: 'Schools',
    icon: School,
    action: '/schools',
    placeholder: 'School name, level or town',
  },
  {
    key: 'institutions',
    label: 'Universities',
    icon: GraduationCap,
    action: '/institutions',
    placeholder: 'University, college or course',
  },
  {
    key: 'materials',
    label: 'E-Learning',
    icon: BookOpen,
    action: '/materials',
    placeholder: 'Subject, past paper or topic',
  },
];

const SORTED_DISTRICTS = [...DISTRICTS].sort((a, b) => a.name.localeCompare(b.name));

/** Popular searches under the box: plain links to filtered result pages. */
const POPULAR: { label: string; href: string }[] = [
  { label: 'Primary boarding in Wakiso', href: '/schools?level=PRIMARY&boarding=BOARDING&district=wakiso' },
  { label: 'Secondary schools in Kampala', href: '/schools/secondary?district=kampala' },
  { label: 'Nursery schools', href: '/schools/nursery' },
  { label: 'Universities', href: '/universities' },
  { label: 'UCE past papers', href: '/materials/past-papers?level=O_LEVEL' },
];

const field =
  'h-12 w-full min-w-0 rounded-[9px] border border-line bg-white px-3 text-[15px] text-ink outline-none focus-visible:border-navy focus-visible:ring-2 focus-visible:ring-[#2a7a4f]/30';

/**
 * Home hero search: three tabs (schools, universities, e-learning), a text box and a place (or level for
 * materials), then Search. A plain GET form to the category page, so it works before JavaScript loads (Schools).
 */
export function HeroSearch() {
  const id = useId();
  const [key, setKey] = useState<Tab['key']>('schools');
  const tab = TABS.find((t) => t.key === key) ?? TABS[0]!;

  return (
    <div className="mx-auto w-full max-w-[880px] text-left">
      <div role="tablist" aria-label="What are you looking for?" className="flex gap-1">
        {TABS.map((t) => {
          const on = t.key === key;
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`${id}-${t.key}`}
              aria-selected={on}
              aria-controls={`${id}-panel`}
              onClick={() => setKey(t.key)}
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-t-[10px] px-3 text-[14px] font-bold sm:px-4',
                on ? 'bg-white text-navy' : 'text-white/90 hover:bg-white/10',
              )}
            >
              <Icon className="size-4" aria-hidden /> {t.label}
            </button>
          );
        })}
      </div>

      <form
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-${key}`}
        action={tab.action}
        method="get"
        className="grid gap-2 rounded-[14px] rounded-tl-none bg-white p-2.5 sm:p-3 md:grid-cols-[minmax(0,1fr)_220px_auto]"
      >
        <label className="min-w-0">
          <span className="sr-only">Search {tab.label.toLowerCase()}</span>
          <span className="relative block">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              key={key}
              type="search"
              name="q"
              placeholder={tab.placeholder}
              autoComplete="off"
              className={cn(field, 'pl-10')}
            />
          </span>
        </label>

        {key === 'materials' ? (
          <label className="min-w-0">
            <span className="sr-only">Level</span>
            <select key="level" name="level" defaultValue="" className={field}>
              <option value="">All levels</option>
              {MATERIAL_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {label(l)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="min-w-0">
            <span className="sr-only">District</span>
            <select key="district" name="district" defaultValue="" className={field}>
              <option value="">All of Uganda</option>
              {SORTED_DISTRICTS.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <button
          type="submit"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-[9px] bg-orange px-6 text-[15px] font-bold text-on-orange hover:bg-[#e58d22] focus-visible:ring-4 focus-visible:ring-orange/40 focus-visible:outline-none"
        >
          <Search className="size-[18px]" aria-hidden /> Search
        </button>
      </form>

      <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-2 text-[13px] text-white/90">
        <span className="font-semibold">Popular:</span>
        {POPULAR.map((p) => (
          <Link
            key={p.href}
            href={p.href}
            className="rounded-full bg-white/10 px-3 py-1 font-medium text-white ring-1 ring-white/25 hover:bg-white/20"
          >
            {p.label}
          </Link>
        ))}
      </p>
    </div>
  );
}

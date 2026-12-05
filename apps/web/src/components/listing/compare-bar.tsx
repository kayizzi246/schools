'use client';

import Link from 'next/link';
import { X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { clearCompare, toggleCompare, useCompare } from '@/lib/compare-store';

export function CompareBar() {
  const items = useCompare();
  if (!items.length) return null;
  const href = `/compare?category=${items[0]!.category}&ids=${items.map((i) => i.id).join(',')}`;
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 bg-navy text-white shadow-[0_-4px_16px_rgba(0,0,0,.2)]"
      role="region"
      aria-label="Compare"
    >
      <div className="container-page flex flex-wrap items-center gap-3 py-3">
        <span className="font-semibold">{items.length} of 3 selected</span>
        <ul className="hidden flex-1 flex-wrap gap-2 md:flex">
          {items.map((i) => (
            <li
              key={i.id}
              className="inline-flex items-center gap-1 rounded-full bg-white/10 py-1 pr-1 pl-3 text-sm"
            >
              <span className="max-w-48 truncate">{i.name}</span>
              <button
                type="button"
                onClick={() => toggleCompare(i)}
                className="inline-flex size-7 items-center justify-center rounded-full hover:bg-white/20"
                aria-label={`Remove ${i.name}`}
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={clearCompare}
            className={buttonVariants({ variant: 'ghostLight', size: 'sm' })}
          >
            Clear
          </button>
          <Link
            href={href}
            className={buttonVariants({ variant: 'primary', size: 'sm' })}
            aria-disabled={items.length < 2}
          >
            Compare now
          </Link>
        </div>
      </div>
    </div>
  );
}

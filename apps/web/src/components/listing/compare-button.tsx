'use client';

import { track } from '@/lib/analytics';
import { Check, Plus } from 'lucide-react';
import { useState } from 'react';
import { useAccess } from '@/components/access/access-provider';
import { Button } from '@/components/ui/button';
import { toggleCompare, useCompare, type CompareCategory } from '@/lib/compare-store';

export function CompareButton({
  id,
  name,
  category,
  size = 'sm',
  label = 'Compare',
  className,
}: {
  id: string;
  name: string;
  category: CompareCategory;
  size?: 'sm' | 'md';
  /** Button text when not yet added, e.g. 'Compare side by side'. */
  label?: string;
  className?: string;
}) {
  const items = useCompare();
  const active = items.some((i) => i.id === id);
  const [msg, setMsg] = useState<string | null>(null);
  const { unlocked, requirePass } = useAccess();
  const toggle = () => {
    const r = toggleCompare({ id, name, category });
    setMsg(r.ok ? null : (r.message ?? null));
    if (r.ok && !active) track('compare', { category, item_id: id });
    if (!r.ok) setTimeout(() => setMsg(null), 4000);
  };
  return (
    <span className="relative inline-flex">
      <Button
        variant="outline"
        size={size}
        aria-pressed={active}
        data-compare-toggle
        className={className}
        onClick={() =>
          // Comparing institutions and programmes needs a pass; schools, materials and removing do not.
          active || unlocked || category === 'materials' || category === 'schools'
            ? toggle()
            : requirePass(toggle)
        }
      >
        {active ? <Check className="size-4 text-ok" aria-hidden /> : <Plus className="size-4" aria-hidden />}
        {active ? 'Comparing' : label}
      </Button>
      {msg && (
        <span
          role="alert"
          className="absolute top-full left-0 z-20 mt-1 w-64 rounded-[9px] bg-ink px-3 py-2 text-xs text-white"
        >
          {msg}
        </span>
      )}
    </span>
  );
}

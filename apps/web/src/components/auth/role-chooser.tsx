'use client';

import { BookOpen, Building2, School } from 'lucide-react';
import type { SelfRegisterRole } from '@edu/shared';
import { cn } from '@/lib/utils';

/** Parents and students are not here (owner, 2026-12-17): they come in through the pass pop-up, or from a page. */
export const ACCOUNT_TYPES: { role: SelfRegisterRole; title: string; text: string; icon: typeof School }[] = [
  { role: 'SCHOOL_ADMIN', title: 'A school', text: 'Nursery, primary, secondary', icon: School },
  {
    role: 'INSTITUTION_ADMIN',
    title: 'University or college',
    text: 'Institution and programmes',
    icon: Building2,
  },
  { role: 'PROVIDER', title: 'Teacher or publisher', text: 'Sell learning materials', icon: BookOpen },
];

export function initialRole(type: string | null): SelfRegisterRole {
  return ACCOUNT_TYPES.find((t) => t.role === type)?.role ?? 'LEARNER';
}

/** Account type as compact radio tiles; nothing picked = parent or student. */
export function RoleChooser({
  value,
  onChange,
}: {
  value: SelfRegisterRole;
  onChange: (r: SelfRegisterRole) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">
        I work for <span className="font-normal text-muted">(parents and students: leave this empty)</span>
      </legend>
      <div className="grid grid-cols-2 gap-2.5">
        {ACCOUNT_TYPES.map((t) => (
          <label
            key={t.role}
            className={cn(
              'flex min-h-11 cursor-pointer gap-2.5 rounded-[12px] border-2 p-3 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-orange',
              value === t.role ? 'border-navy bg-info-bg' : 'border-line bg-white hover:border-navy/50',
            )}
          >
            <input
              type="radio"
              name="role"
              value={t.role}
              checked={value === t.role}
              onChange={() => onChange(t.role)}
              className="sr-only"
            />
            <t.icon className="mt-0.5 size-5 shrink-0 text-navy" aria-hidden />
            <span className="min-w-0">
              <span className="block text-sm leading-snug font-semibold">{t.title}</span>
              <span className="block text-xs leading-snug text-muted">{t.text}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

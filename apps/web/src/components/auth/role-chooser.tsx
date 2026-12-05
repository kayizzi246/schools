'use client';

import { BookOpen, Building2, GraduationCap, School } from 'lucide-react';
import type { SelfRegisterRole } from '@edu/shared';
import { cn } from '@/lib/utils';

export const ACCOUNT_TYPES: { role: SelfRegisterRole; title: string; text: string; icon: typeof School }[] = [
  { role: 'LEARNER', title: 'Parent or student', text: 'Search, compare, enquire', icon: GraduationCap },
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

/** Account type as four compact radio tiles (2 × 2). */
export function RoleChooser({
  value,
  onChange,
}: {
  value: SelfRegisterRole;
  onChange: (r: SelfRegisterRole) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">I am</legend>
      <div className="grid grid-cols-2 gap-2.5">
        {ACCOUNT_TYPES.map((t) => (
          <label
            key={t.role}
            className={cn(
              'flex min-h-11 cursor-pointer gap-2.5 rounded-[12px] border-2 p-3 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-orange',
              value === t.role ? 'border-navy bg-info-bg/60' : 'border-line bg-white hover:border-navy/30',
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

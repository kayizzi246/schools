'use client';

import { ChevronRight, Loader2, Plus, School } from 'lucide-react';
import { useState } from 'react';
import { FormAlert, useSubmit } from '@/components/forms';
import { useManage, type Manageable } from './manage-button';
import { planStep } from '@/lib/onboarding';
import { takeOn } from './take-on';

/** Sign-up: the schools with this person's number. One tap leads to the plans; an old code asks for a new one first. */
export function ManageList({
  list,
  plan = '',
  onOther,
}: {
  list: Manageable[];
  /** The plan picked on the prices page. */
  plan?: string;
  onOther: () => void;
}) {
  const { open } = useManage();
  const [busy, setBusy] = useState('');
  const { error, run } = useSubmit();
  const pick = async (l: Manageable) => {
    setBusy(l.id);
    const r = await run(() => takeOn(l));
    if (r === 'done') window.location.href = planStep(l.kind, plan);
    else setBusy('');
    if (r === 'code') open(l.id);
  };
  return (
    <div className="space-y-3">
      <FormAlert>{error}</FormAlert>
      {list.map((l) => (
        <button
          key={l.id}
          type="button"
          disabled={Boolean(busy)}
          onClick={() => void pick(l)}
          className="ob-role group"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-[#e6f4ea] text-[#14532d]">
            <School className="size-[22px]" strokeWidth={1.75} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[18px] leading-tight font-[800] break-words text-ink">{l.name}</span>
            <span className="mt-1 block text-[14.5px] font-[600] text-muted">{l.district}</span>
          </span>
          {busy === l.id ? (
            <Loader2 className="size-5 shrink-0 animate-spin text-navy" aria-label="Opening" />
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 text-[16px] font-bold text-navy">
              Yes <ChevronRight className="size-5" aria-hidden />
            </span>
          )}
        </button>
      ))}
      <button
        type="button"
        onClick={onOther}
        disabled={Boolean(busy)}
        className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-[10px] px-2 text-[16px] font-semibold text-navy hover:underline"
      >
        <Plus className="size-5" aria-hidden /> No, add another
      </button>
    </div>
  );
}

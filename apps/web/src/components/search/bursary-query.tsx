'use client';

import { useState } from 'react';
import { useTypingHint } from '@/lib/use-typing-hint';

const TRY = ['Orphans', 'Girls in science', 'A-Level', 'Sports talent', 'University'];

/** Keyword box of the bursaries search, with example searches typed into it while it is empty. */
export function BursaryQuery({ defaultValue }: { defaultValue?: string }) {
  const [q, setQ] = useState(defaultValue ?? '');
  const [focus, setFocus] = useState(false);
  const hint = useTypingHint('School or keyword', 'Try: ', TRY, !q && !focus);
  return (
    <input
      name="q"
      value={q}
      onChange={(e) => setQ(e.target.value)}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      placeholder={hint}
      className="w-full bg-transparent text-[16px] outline-none placeholder:text-muted md:text-[15px]"
    />
  );
}

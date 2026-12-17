'use client';

import { useRef, useState } from 'react';
import { useTypingHint } from '@/lib/use-typing-hint';

const TRY = ['Orphans', 'Girls in science', 'A-Level', 'Sports talent', 'University'];

/** Keyword box of the bursaries search, with example searches typed into it while it is empty. */
export function BursaryQuery({
  defaultValue,
  id,
  className,
}: {
  defaultValue?: string;
  id?: string;
  /** Replaces the default (borderless) look, e.g. the search-bar box. */
  className?: string;
}) {
  const [q, setQ] = useState(defaultValue ?? '');
  const [focus, setFocus] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useTypingHint(ref, 'School or keyword', 'Try: ', TRY, !q && !focus);
  return (
    <input
      ref={ref}
      id={id}
      type="search"
      name="q"
      autoComplete="off"
      enterKeyHint="search"
      value={q}
      onChange={(e) => setQ(e.target.value)}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      placeholder="School or keyword"
      className={
        className ??
        'w-full bg-transparent text-[17.5px] outline-none placeholder:text-muted md:text-[16.5px]'
      }
    />
  );
}

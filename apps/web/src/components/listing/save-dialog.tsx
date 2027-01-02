'use client';

import { useEffect, useRef, useState } from 'react';
import { PhoneDialog } from '@/components/access/phone-dialog';
import { ASK_PHONE, forgetWaiting, type SavedType } from '@/lib/saved-store';

const WHAT: Record<SavedType, string> = {
  SCHOOL: 'this school',
  INSTITUTION: 'this page',
  PROGRAMME: 'this course',
  MATERIAL: 'this',
};

/**
 * The pop-up behind every heart for a visitor without an account: phone number, SMS code, saved (owner, 2027-01-02:
 * "pop up to register with number and SMS, not redirect"; before: the sign-up page). One for the whole site.
 */
export function SaveDialog() {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<SavedType | null>(null);
  const done = useRef(false);

  useEffect(() => {
    const ask = (e: Event) => {
      done.current = false;
      setType((e as CustomEvent<SavedType | null>).detail);
      setOpen(true);
    };
    window.addEventListener(ASK_PHONE, ask);
    return () => window.removeEventListener(ASK_PHONE, ask);
  }, []);

  return (
    <PhoneDialog
      open={open}
      title={type ? `Save ${WHAT[type]}` : 'See what you saved'}
      why="Free. Enter your phone number and we text you a code."
      onClose={() => {
        // Also runs when the pop-up closes after the code was right: the item still has to be saved then.
        if (!done.current) forgetWaiting();
        setOpen(false);
      }}
      onDone={() => {
        done.current = true;
        setOpen(false);
      }}
    />
  );
}

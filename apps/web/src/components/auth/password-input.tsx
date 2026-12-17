'use client';

import { forwardRef, useState } from 'react';
import { ArrowBigUp, Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { FieldBox } from '@/components/auth/field-box';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** A password field with an eye button to show or hide what was typed, and a word when Caps Lock is on. */
export const PasswordInput = forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'onKeyDown' | 'onKeyUp' | 'onBlur'>
>(({ className, ...props }, ref) => {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  // Browsers filling in a password send key events without getModifierState.
  const readCaps = (e: React.KeyboardEvent) => setCaps(e.nativeEvent.getModifierState?.('CapsLock') ?? false);
  return (
    <>
      <FieldBox icon={LockKeyhole}>
        <Input
          ref={ref}
          type={show ? 'text' : 'password'}
          className={cn('pr-12', className)}
          {...props}
          onKeyDown={readCaps}
          onKeyUp={readCaps}
          onBlur={() => setCaps(false)}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-pressed={show}
          className="absolute inset-y-0 right-1 grid w-11 place-items-center rounded-full text-muted transition-colors hover:text-ink"
        >
          {show ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
        </button>
      </FieldBox>
      <p role="status" className="text-[14.5px] font-medium text-[#8a4b00]">
        {caps && (
          <span className="mt-1.5 flex items-center gap-1">
            <ArrowBigUp className="size-4" aria-hidden /> Caps Lock is on
          </span>
        )}
      </p>
    </>
  );
});
PasswordInput.displayName = 'PasswordInput';

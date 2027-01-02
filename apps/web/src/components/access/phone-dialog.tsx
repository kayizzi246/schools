'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Loader2, Smartphone, X } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { FieldBox, isPhone } from '@/components/auth/field-box';
import { PasswordInput } from '@/components/auth/password-input';
import { FormAlert, useSubmit } from '@/components/forms';
import { BIG } from '@/components/payments/pay-parts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';

type Step = 'phone' | 'code' | 'password';

/**
 * Phone number, then the SMS code, without leaving the page (owner, 2026-12-30): for a visitor without an account
 * who sends a review or buys. A new number gets an account, a known one is logged in; then `onDone` goes on with what
 * they were doing. Put it beside the form it belongs to, never inside it. Without SMS (testing) it asks a password.
 */
export function PhoneDialog({
  open,
  title = 'Enter your phone number',
  why,
  onClose,
  onDone,
}: {
  open: boolean;
  /** Heading of the first step. */
  title?: string;
  /** One line: "Then your review goes live." */
  why: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { reload } = useAuth();
  const { pending, error, run, setError } = useSubmit();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [sent, setSent] = useState({ phone: '', masked: '' });
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [sms, setSms] = useState<boolean | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setStep('phone');
      setCode('');
      setPassword('');
      setError(null);
      d.showModal();
      d.querySelector<HTMLElement>('input[type="tel"]')?.focus();
    }
    if (!open && d.open) d.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it opens or closes
  }, [open]);

  useEffect(() => {
    if (!open || sms !== null) return;
    api<{ sms?: boolean }>('/auth/providers')
      .then((r) => setSms(r.sms !== false))
      .catch(() => setSms(true));
  }, [open, sms]);

  const sendCode = async () => {
    const r = await run(() =>
      api<{ phone: string; masked: string }>('/access/phone', { method: 'POST', json: { phone } }),
    );
    if (!r) return;
    setSent(r);
    setCode('');
    setStep('code');
  };

  const enter = async (path: string, json: object) => {
    const ok = await run(async () => {
      await api(path, { method: 'POST', json });
      return Boolean(await reload());
    });
    if (ok) onDone();
    else if (ok === false) setError('Something went wrong. Please try again.');
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 'code') return void enter('/access/phone/verify', { phone: sent.phone, code });
    if (step === 'password') return void enter('/access/phone/password', { phone, password });
    if (sms) return void sendCode();
    setError(null);
    setStep('password');
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="phone-dialog-title"
      onClose={onClose}
      className="mx-0 mt-auto mb-0 max-h-[94dvh] w-full max-w-none overflow-y-auto rounded-t-[26px] bg-white p-0 text-left text-ink shadow-[0_30px_80px_rgb(5_42_27/0.35)] backdrop:bg-[#05170f]/60 open:animate-[review-pop_200ms_cubic-bezier(0.23,1,0.32,1)] motion-reduce:open:animate-none sm:m-auto sm:w-[min(460px,calc(100vw-32px))] sm:rounded-[26px]"
    >
      {open && (
        <div className="relative px-4 py-5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 grid size-11 place-items-center rounded-full border border-line bg-white hover:bg-page"
          >
            <X className="size-5" aria-hidden />
          </button>
          {step !== 'phone' && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep('phone');
              }}
              className="-ml-2 mb-1 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[15px] font-semibold text-navy hover:underline"
            >
              <ArrowLeft className="size-4" aria-hidden /> Change number
            </button>
          )}
          <h2 id="phone-dialog-title" className="pr-14 text-[22px] leading-tight font-[800] tracking-tight">
            {step === 'code' ? 'Enter the SMS code' : step === 'password' ? 'Your password' : title}
          </h2>
          <form onSubmit={submit} className="mt-2 space-y-3">
            <FormAlert>{error}</FormAlert>
            {step === 'phone' && (
              <>
                <p className="text-[15.5px] text-muted">{why}</p>
                <label className="block">
                  <span className="mb-1.5 block text-[15px] font-semibold">Phone number</span>
                  <FieldBox icon={Smartphone} ok={isPhone(phone)}>
                    <Input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      placeholder="0772 123 456"
                      className="min-h-14 pl-12 text-[18px]"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </FieldBox>
                </label>
              </>
            )}
            {step === 'code' && (
              <>
                <p className="text-[15.5px] text-muted">
                  We sent a 6-digit code to <strong className="text-ink">{sent.masked}</strong>.
                </p>
                <label className="block">
                  <span className="mb-1.5 block text-[15px] font-semibold">Code</span>
                  <Input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    required
                    maxLength={6}
                    pattern="\d{6}"
                    className="min-h-14 text-center text-[23px] font-bold tracking-[0.4em]"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                </label>
              </>
            )}
            {step === 'password' && (
              <>
                <input type="text" name="username" autoComplete="username" value={phone} readOnly hidden />
                <label htmlFor="phone-password" className="block text-[15px] font-semibold">
                  Password
                </label>
                <PasswordInput
                  id="phone-password"
                  autoComplete="current-password"
                  autoFocus
                  required
                  className="min-h-14 pl-12 text-[18px]"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-describedby="phone-password-hint"
                />
                <p id="phone-password-hint" className="text-[14px] text-muted">
                  New here? Choose one: at least 8 characters with a letter and a number.
                </p>
              </>
            )}
            <Button
              type="submit"
              className={BIG}
              disabled={
                pending ||
                (step === 'phone'
                  ? sms === null || !isPhone(phone)
                  : step === 'code'
                    ? code.length !== 6
                    : !password)
              }
            >
              {pending && <Loader2 className="size-5 animate-spin" aria-hidden />}
              {step === 'phone' && sms ? 'Send me a code' : 'Continue'}
            </Button>
            {step === 'code' && (
              <button
                type="button"
                onClick={() => void sendCode()}
                disabled={pending}
                className="min-h-11 w-full text-[15px] font-semibold text-navy underline"
              >
                Send a new code
              </button>
            )}
          </form>
        </div>
      )}
    </dialog>
  );
}

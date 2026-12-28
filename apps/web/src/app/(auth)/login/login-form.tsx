'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Loader2, LockKeyhole, Mail, Phone, Smartphone } from 'lucide-react';
import { maskPhone, safeNextPath, type Role } from '@edu/shared';
import { AuthHeading, GoogleButton, OrDivider, SwitchLine, authSubmit } from '@/components/auth/auth-ui';
import { FieldBox, isEmail, isPhone } from '@/components/auth/field-box';
import { PasswordInput } from '@/components/auth/password-input';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { api } from '@/lib/api';
import { createKeptListing } from '@/lib/onboarding';
import { homeFor } from '@/lib/roles';
import { cn } from '@/lib/utils';

type LoginResponse = { user?: { role: Role }; next?: 'verify_phone' | 'verify_device'; phone?: string };
type Mode = 'phone' | 'code' | 'email';

const GOOGLE_ERRORS: Record<string, string> = {
  google: 'Google sign-in did not work. Please try again or use your phone number.',
  blocked: 'This account is suspended or locked. Contact support.',
};

/** With SMS on: phone number and a code by SMS first (owner, 2026-12-17). Otherwise, and as other ways: password, Google, email. */
export function LoginForm({ google, sms = true }: { google: boolean; sms?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get('next'));
  const [mode, setMode] = useState<Mode>(sms ? 'code' : 'phone');
  // From the sign-up, when the number already has an account.
  const known = (params.get('phone') ?? '').slice(0, 20);
  const [identifier, setIdentifier] = useState(known);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const { pending, error, run } = useSubmit();
  const done = async (role: Role, phone = identifier) => {
    // A school described in the sign-up goes on this account.
    window.location.href = (await createKeptListing(phone, role)) ?? next ?? homeFor(role);
  };

  function switchTo(m: Mode) {
    setMode(m);
    setInfo(null);
    setCode('');
    setCodeSentTo(null);
    if (m === 'email' || identifier.includes('@')) setIdentifier('');
  }

  async function onPasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    const res = await run(() =>
      api<LoginResponse>('/auth/login', { method: 'POST', json: { identifier, password } }),
    );
    if (!res) return;
    if (res.next) {
      const q = new URLSearchParams({
        phone: res.phone!,
        purpose: res.next === 'verify_phone' ? 'VERIFY_PHONE' : 'NEW_DEVICE',
      });
      if (next) q.set('next', next);
      router.push(`/verify?${q}`);
      return;
    }
    await done(res.user!.role);
  }

  async function sendCode() {
    const res = await run(() =>
      api<{ masked: string }>('/auth/login/code/request', { method: 'POST', json: { phone: identifier } }),
    );
    if (!res) return;
    setCodeSentTo(identifier);
    setInfo(`Code sent to ${res.masked}, if it has an account.`);
  }

  async function onCodeLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!codeSentTo) return void sendCode();
    const res = await run(() =>
      api<{ user: { role: Role } }>('/auth/login/code', {
        method: 'POST',
        json: { phone: codeSentTo, code },
      }),
    );
    if (res) await done(res.user.role, codeSentTo);
  }

  const signUp = (
    <SwitchLine text="New here?" href={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}>
      Create a free account
    </SwitchLine>
  );
  const urlError = GOOGLE_ERRORS[params.get('error') ?? ''];
  /** Small link on the right of a field's name. */
  const side =
    'inline-flex min-h-9 cursor-pointer items-center text-[15px] font-semibold text-navy hover:underline';
  const phoneField = (
    <div>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="identifier" required>
          Phone number
        </Label>
        {mode === 'phone' && (
          <button type="button" onClick={() => switchTo('email')} className={side}>
            Use email
          </button>
        )}
      </div>
      <FieldBox icon={Phone} ok={isPhone(identifier)}>
        <Input
          id="identifier"
          name="identifier"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="07XX XXX XXX"
          value={identifier}
          onChange={(e) => {
            setIdentifier(e.target.value);
            if (codeSentTo) setCodeSentTo(null);
          }}
          required
        />
      </FieldBox>
    </div>
  );
  const passwordField = (
    <div>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="password" required>
          Password
        </Label>
        <Link href="/forgot-password" className={side}>
          Forgot it?
        </Link>
      </div>
      <PasswordInput
        id="password"
        name="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
    </div>
  );
  /** Log in button, then the way to a new account. */
  const submitRow = (label: string, busy: string) => (
    <div className="pt-2">
      <Button type="submit" variant="navy" className={authSubmit} disabled={pending}>
        {pending && <Loader2 className="size-5 animate-spin" aria-hidden />}
        {pending ? busy : label}
      </Button>
      <div className="mt-3">{signUp}</div>
    </div>
  );

  return (
    <div>
      <AuthHeading
        title={known ? 'Continue with your account' : 'Log in'}
        text={known ? 'Your number is already registered.' : 'Welcome back.'}
      />

      {/* Two ways in, one tap apart (only with SMS on). */}
      {sms && (
        <div
          role="group"
          aria-label="How to log in"
          className="mt-6 grid grid-cols-2 gap-1 rounded-full bg-[#eef2ef] p-1"
        >
          {(
            [
              ['code', 'SMS code', Smartphone],
              ['phone', 'Password', LockKeyhole],
            ] as const
          ).map(([m, text, Icon]) => {
            const on = m === 'code' ? mode === 'code' : mode !== 'code';
            return (
              <button
                key={m}
                type="button"
                aria-pressed={on}
                onClick={() => !on && switchTo(m)}
                className={cn(
                  'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full text-[16px] font-bold transition-colors',
                  on ? 'bg-navy text-white' : 'text-ink hover:text-navy',
                )}
              >
                <Icon className="size-[18px]" aria-hidden /> {text}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-6 space-y-4">
        <FormAlert>{error ?? urlError}</FormAlert>
        <FormAlert tone="success">{info}</FormAlert>

        {mode === 'phone' && (
          <form method="post" onSubmit={onPasswordLogin} className="space-y-4" noValidate>
            {phoneField}
            {passwordField}
            {submitRow('Log in', 'Logging in…')}
          </form>
        )}

        {mode === 'code' && (
          <form method="post" onSubmit={onCodeLogin} className="space-y-4" noValidate>
            {phoneField}
            {codeSentTo && (
              <div>
                <Label htmlFor="code">6-digit code</Label>
                <Input
                  id="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  className="text-center text-xl tracking-[0.4em]"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  aria-describedby="code-hint"
                  required
                />
                <p id="code-hint" className="mt-1 text-sm text-muted">
                  Sent to {maskPhone(codeSentTo)}. Nothing after 1 minute? Check the number.
                </p>
                <button
                  type="button"
                  className="mt-2 inline-flex min-h-11 items-center rounded-[9px] border border-line bg-white px-4 text-sm font-medium text-navy"
                  onClick={() => void sendCode()}
                  disabled={pending}
                >
                  Send a new code
                </button>
              </div>
            )}
            <Button
              type="submit"
              variant="navy"
              className={authSubmit}
              disabled={pending || (!!codeSentTo && code.length !== 6)}
            >
              {codeSentTo ? (pending ? 'Checking…' : 'Log in') : pending ? 'Sending…' : 'Send me a code'}
            </Button>
            {signUp}
          </form>
        )}

        {mode === 'email' && (
          <form method="post" onSubmit={onPasswordLogin} className="space-y-4" noValidate>
            <div>
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="identifier" required>
                  Email
                </Label>
                <button type="button" onClick={() => switchTo('phone')} className={side}>
                  Use phone
                </button>
              </div>
              <FieldBox icon={Mail} ok={isEmail(identifier)}>
                <Input
                  id="identifier"
                  name="identifier"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
              </FieldBox>
            </div>
            {passwordField}
            {submitRow('Log in', 'Logging in…')}
          </form>
        )}
      </div>

      {google && (
        <>
          <OrDivider />
          <GoogleButton next={next} />
        </>
      )}
    </div>
  );
}

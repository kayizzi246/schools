'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { LockKeyhole, Mail, Phone, Smartphone } from 'lucide-react';
import { maskPhone, safeNextPath, type Role } from '@edu/shared';
import {
  AltButton,
  AuthHeading,
  GoogleButton,
  OrDivider,
  SwitchLine,
  authLink,
  authSubmit,
} from '@/components/auth/auth-ui';
import { FieldBox, isEmail, isPhone } from '@/components/auth/field-box';
import { PasswordInput } from '@/components/auth/password-input';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { api } from '@/lib/api';
import { homeFor } from '@/lib/roles';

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
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const { pending, error, run } = useSubmit();
  const done = (role: Role) => (window.location.href = next ?? homeFor(role));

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
    done(res.user!.role);
  }

  async function sendCode() {
    const res = await run(() =>
      api<{ masked: string }>('/auth/login/code/request', { method: 'POST', json: { phone: identifier } }),
    );
    if (!res) return;
    setCodeSentTo(identifier);
    setInfo(`If ${res.masked} has an account, a 6-digit code is on its way by SMS.`);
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
    if (res) done(res.user.role);
  }

  /** The only other way in gets a full sentence; side by side the names are short. */
  const alone = !google && !sms;
  const signUp = (
    <SwitchLine text="New here?" href={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}>
      Create a free account
    </SwitchLine>
  );
  const urlError = GOOGLE_ERRORS[params.get('error') ?? ''];
  const phoneField = (
    <div>
      <Label htmlFor="identifier" required>
        Phone number
      </Label>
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
      <Label htmlFor="password" required>
        Password
      </Label>
      <PasswordInput
        id="password"
        name="password"
        autoComplete="current-password"
        placeholder="At least 8 characters"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
    </div>
  );
  /** Log in button, then the ways out: a new account or a new password. */
  const submitRow = (label: string, busy: string) => (
    <div className="pt-2">
      <Button type="submit" variant="navy" className={authSubmit} disabled={pending}>
        {pending ? busy : label}
      </Button>
      <div className="mt-2">{signUp}</div>
      <p className="text-center text-[16.5px]">
        <Link href="/forgot-password" className={`${authLink} inline-flex min-h-11 items-center`}>
          Forgot password?
        </Link>
      </p>
    </div>
  );

  return (
    <div>
      <AuthHeading
        title="Log in"
        text={
          sms
            ? 'Welcome back. Log in with a code by SMS, or with your email.'
            : 'Welcome back. Log in with your phone number or email.'
        }
      />

      <div className="mt-8 space-y-5 md:mt-12">
        <FormAlert>{error ?? urlError}</FormAlert>
        <FormAlert tone="success">{info}</FormAlert>

        {mode === 'phone' && (
          <form method="post" onSubmit={onPasswordLogin} className="space-y-5" noValidate>
            {phoneField}
            {passwordField}
            {submitRow('Log in', 'Logging in…')}
          </form>
        )}

        {mode === 'code' && (
          <form method="post" onSubmit={onCodeLogin} className="space-y-5" noValidate>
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
                  Sent to {maskPhone(codeSentTo)}. No SMS after 1 minute? Check the number, send a new code,
                  or{' '}
                  <Link
                    href={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}
                    className="font-medium text-navy underline underline-offset-4"
                  >
                    create a free account
                  </Link>
                  .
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
          <form method="post" onSubmit={onPasswordLogin} className="space-y-5" noValidate>
            <div>
              <Label htmlFor="identifier" required>
                Email
              </Label>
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

      <OrDivider />
      <div className="grid gap-3 sm:grid-flow-col sm:auto-cols-fr">
        {google && <GoogleButton next={next} label="Google" />}
        {mode !== 'code' && sms && (
          <AltButton onClick={() => switchTo('code')}>
            <Smartphone className="size-5" aria-hidden />
            SMS code
          </AltButton>
        )}
        {mode !== 'email' && (
          <AltButton onClick={() => switchTo('email')}>
            <Mail className="size-5" aria-hidden />
            {alone ? 'Log in with email' : 'Email'}
          </AltButton>
        )}
        {mode !== 'phone' && (
          <AltButton onClick={() => switchTo('phone')}>
            {alone ? (
              <Phone className="size-5" aria-hidden />
            ) : (
              <LockKeyhole className="size-5" aria-hidden />
            )}
            {alone ? 'Log in with phone number' : 'Password'}
          </AltButton>
        )}
      </div>
    </div>
  );
}

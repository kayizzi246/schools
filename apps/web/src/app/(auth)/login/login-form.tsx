'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Mail, Smartphone } from 'lucide-react';
import { maskPhone, safeNextPath, type Role } from '@edu/shared';
import { AltButton, AuthHeading, GoogleButton, OrDivider } from '@/components/auth/auth-ui';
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

/** Phone number first (password or SMS code), then Google, then email as the last option. */
export function LoginForm({ google }: { google: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get('next'));
  const [mode, setMode] = useState<Mode>('phone');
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

  const urlError = GOOGLE_ERRORS[params.get('error') ?? ''];
  const phoneField = (
    <div>
      <Label htmlFor="identifier">Phone number</Label>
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
    </div>
  );
  const passwordField = (
    <div>
      <Label htmlFor="password">Password</Label>
      <PasswordInput
        id="password"
        name="password"
        autoComplete="current-password"
        placeholder="At least 8 characters"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      <div className="mt-2 text-right">
        <Link
          href="/forgot-password"
          className="inline-flex min-h-11 items-center text-sm font-medium text-navy underline-offset-4 hover:underline"
        >
          Forgot password?
        </Link>
      </div>
    </div>
  );

  return (
    <div>
      <AuthHeading
        title="Welcome back"
        text="Log in to see your saved schools, messages and study materials."
      />

      {google && (
        <div className="mt-7">
          <GoogleButton next={next} />
          <OrDivider label={mode === 'email' ? 'or log in with email' : 'or log in with your phone'} />
        </div>
      )}

      <div className={google ? 'space-y-4' : 'mt-7 space-y-4'}>
        <FormAlert>{error ?? urlError}</FormAlert>
        <FormAlert tone="success">{info}</FormAlert>

        {mode === 'phone' && (
          <form onSubmit={onPasswordLogin} className="space-y-4" noValidate>
            {phoneField}
            {passwordField}
            <Button type="submit" variant="navy" className="w-full" disabled={pending}>
              {pending ? 'Logging in…' : 'Log in'}
            </Button>
            <AltButton onClick={() => switchTo('code')}>
              <Smartphone className="size-5 text-navy" aria-hidden />
              Get a login code by SMS
            </AltButton>
          </form>
        )}

        {mode === 'code' && (
          <form onSubmit={onCodeLogin} className="space-y-4" noValidate>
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
                <p id="code-hint" className="mt-1 text-xs text-muted">
                  Sent to {maskPhone(codeSentTo)}.{' '}
                  <button
                    type="button"
                    className="font-medium text-navy underline-offset-4 hover:underline"
                    onClick={() => void sendCode()}
                    disabled={pending}
                  >
                    Send a new code
                  </button>
                </p>
              </div>
            )}
            <Button
              type="submit"
              variant="navy"
              className="w-full"
              disabled={pending || (!!codeSentTo && code.length !== 6)}
            >
              {codeSentTo ? (pending ? 'Checking…' : 'Log in') : pending ? 'Sending…' : 'Send me a code'}
            </Button>
            <AltButton onClick={() => switchTo('phone')}>
              <Smartphone className="size-5 text-navy" aria-hidden />
              Use my password instead
            </AltButton>
          </form>
        )}

        {mode === 'email' && (
          <form onSubmit={onPasswordLogin} className="space-y-4" noValidate>
            <div>
              <Label htmlFor="identifier">Email</Label>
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
            </div>
            {passwordField}
            <Button type="submit" variant="navy" className="w-full" disabled={pending}>
              {pending ? 'Logging in…' : 'Log in'}
            </Button>
          </form>
        )}
      </div>

      <div className="mt-3">
        {mode === 'email' ? (
          <AltButton onClick={() => switchTo('phone')}>
            <Smartphone className="size-5 text-navy" aria-hidden />
            Continue with phone number
          </AltButton>
        ) : (
          <AltButton onClick={() => switchTo('email')}>
            <Mail className="size-5 text-navy" aria-hidden />
            Continue with email
          </AltButton>
        )}
      </div>

      <p className="mt-8 text-center text-sm text-muted">
        Don’t have an account?{' '}
        <Link
          href={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}
          className="font-semibold text-navy hover:underline"
        >
          Sign up
        </Link>
      </p>
    </div>
  );
}

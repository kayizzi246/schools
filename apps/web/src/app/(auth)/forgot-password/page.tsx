'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Mail, UserRound } from 'lucide-react';
import { normalizeUgPhone } from '@edu/shared';
import { FieldBox, isEmail, isPhone } from '@/components/auth/field-box';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { api } from '@/lib/api';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [sent, setSent] = useState(false);
  const { pending, error, run } = useSubmit();
  /** false = SMS switched off on the server: reset by email only. */
  const [sms, setSms] = useState(true);
  /** false = no mail server: reset by SMS only. */
  const [mail, setMail] = useState(true);
  const [local, setLocal] = useState<string | null>(null);
  useEffect(() => {
    api<{ sms?: boolean; email?: boolean }>('/auth/providers')
      .then((r) => {
        setSms(r.sms !== false);
        setMail(r.email !== false);
      })
      .catch(() => undefined);
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocal(null);
    if (!mail && !normalizeUgPhone(identifier)) {
      setLocal('Enter the phone number of your account, like 0772 123 456.');
      return;
    }
    if (!sms && normalizeUgPhone(identifier)) {
      setLocal('SMS codes are switched off for now. Enter the email on your account, or contact support.');
      return;
    }
    const ok = await run(() => api('/auth/forgot-password', { method: 'POST', json: { identifier } }));
    if (!ok) return;
    const phone = normalizeUgPhone(identifier);
    if (phone) router.push(`/reset-password?identifier=${encodeURIComponent(phone)}`);
    else setSent(true);
  }

  return (
    <div className="w-full">
      <h1 className="text-balance text-[36px] leading-[1.08] font-[900] tracking-[-0.025em] md:text-[44px]">
        Reset your password
      </h1>
      <p className="mt-3 text-[17.5px] leading-relaxed text-muted">
        {!sms && !mail
          ? 'This works as soon as our SMS service is on. Please try again later.'
          : !mail
            ? 'Enter your phone number to get a code by SMS.'
            : sms
              ? 'Enter your phone number to get an SMS code, or your email to get a link.'
              : 'Enter the email on your account to get a reset link.'}
      </p>
      {(sms || mail) && (
        <form method="post" onSubmit={onSubmit} className="mt-8 space-y-5">
          <FormAlert>{local ?? error}</FormAlert>
          <FormAlert tone="success">
            {sent
              ? 'If an account exists for that email, we have sent a reset link. Check your inbox.'
              : null}
          </FormAlert>
          <div>
            <Label htmlFor="identifier">
              {!mail ? 'Phone number' : sms ? 'Phone number or email' : 'Email'}
            </Label>
            <FieldBox icon={sms ? UserRound : Mail} ok={isEmail(identifier) || (sms && isPhone(identifier))}>
              <Input
                id="identifier"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                required
              />
            </FieldBox>
          </div>
          <Button type="submit" variant="navy" className="w-full" disabled={pending}>
            {pending ? 'Sending…' : sms ? 'Send code' : 'Send link'}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center font-semibold text-navy hover:underline"
        >
          Back to log in
        </Link>
      </p>
    </div>
  );
}

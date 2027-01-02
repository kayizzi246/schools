'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Phone } from 'lucide-react';
import { homeFor, safeNextPath, type Role, type SelfRegisterRole } from '@edu/shared';
import { AuthHeading } from '@/components/auth/auth-ui';
import { FieldBox, isPhone } from '@/components/auth/field-box';
import { isVisitor, planStep } from '@/lib/onboarding';
import { RoleChooser, initialRole } from '@/components/auth/role-chooser';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';
import { api } from '@/lib/api';

/** First Google sign-in: every account still needs a phone number, confirmed by SMS. */
export function GoogleFinishForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get('next'));
  const [who, setWho] = useState<{ name: string; email: string | null } | null | 'expired'>(null);
  const [role, setRole] = useState<SelfRegisterRole>(initialRole(params.get('type')));
  const [phone, setPhone] = useState('');
  /** A school or institution goes on with the plans and its questions. */
  const after =
    next ??
    (role === 'SCHOOL_ADMIN'
      ? planStep('school')
      : role === 'INSTITUTION_ADMIN'
        ? planStep('institution')
        : null);
  const { pending, error, fieldErrors, run } = useSubmit();

  useEffect(() => {
    api<{ name: string; email: string | null }>('/auth/google/pending')
      .then(setWho)
      .catch(() => setWho('expired'));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await run(() =>
      api<{ phone?: string; user?: { role: Role } }>('/auth/google/register', {
        method: 'POST',
        json: { phone, role },
      }),
    );
    if (res?.user) {
      // SMS switched off: the account is ready and logged in.
      window.location.href = after ?? homeFor(res.user.role);
      return;
    }
    if (res?.phone) {
      const q = new URLSearchParams({ phone: res.phone, purpose: 'VERIFY_PHONE' });
      if (after) q.set('next', after);
      router.push(`/verify?${q}`);
    }
  }

  if (who === 'expired')
    return (
      <div>
        <AuthHeading title="Please start again" text="Your Google sign-in has expired." />
        <Link
          href="/login"
          className="mt-5 inline-flex min-h-11 items-center font-semibold text-navy hover:underline"
        >
          Back to log in
        </Link>
      </div>
    );

  return (
    <div>
      <AuthHeading
        title={who ? `Hi ${who.name.split(' ')[0]}, one more step` : 'One more step'}
        text="Add your phone number. Schools reply to your messages by SMS, so we confirm it with a code."
      />
      {who?.email && (
        <p className="mt-3 text-sm text-muted">
          Google account: <strong className="text-ink">{who.email}</strong>
        </p>
      )}
      <form method="post" onSubmit={onSubmit} className="mt-5 space-y-3" noValidate>
        <FormAlert>{error}</FormAlert>
        {!isVisitor(next) && <RoleChooser value={role} onChange={setRole} />}
        <div>
          <Label htmlFor="phone">Phone number</Label>
          <FieldBox icon={Phone} ok={isPhone(phone)}>
            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="07XX XXX XXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={!!fieldErrors.phone}
            />
          </FieldBox>
          <FieldError>{fieldErrors.phone}</FieldError>
        </div>
        <Button type="submit" variant="navy" className="w-full" disabled={pending || !who}>
          {pending ? 'Sending code…' : 'Send me a code'}
        </Button>
      </form>
    </div>
  );
}

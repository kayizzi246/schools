'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { homeFor, registerSchema, safeNextPath, type Role, type SelfRegisterRole } from '@edu/shared';
import { AuthHeading, GoogleButton, OrDivider, SwitchLink, authSubmit } from '@/components/auth/auth-ui';
import { PasswordInput } from '@/components/auth/password-input';
import { RoleChooser, initialRole } from '@/components/auth/role-chooser';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';
import { api } from '@/lib/api';

/** Sign up with a phone number (confirmed by SMS); Google is the alternative; email is optional and last. */
export function RegisterForm({ google }: { google: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get('next'));
  const [role, setRole] = useState<SelfRegisterRole>(initialRole(params.get('type')));
  const [form, setForm] = useState({
    name: '',
    // Pre-filled from the "For schools" page's phone box; the API still validates it.
    phone: (params.get('phone') ?? '').slice(0, 20),
    email: '',
    password: '',
  });
  const [local, setLocal] = useState<Record<string, string>>({});
  const { pending, error, fieldErrors, run } = useSubmit();
  const errors = { ...fieldErrors, ...local };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = registerSchema.safeParse({ ...form, role });
    if (!parsed.success) {
      setLocal(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setLocal({});
    const res = await run(() =>
      api<{ phone?: string; user?: { role: Role } }>('/auth/register', {
        method: 'POST',
        json: { ...form, role },
      }),
    );
    if (res?.user) {
      // SMS switched off: the account is ready and logged in.
      window.location.href = next ?? homeFor(res.user.role);
      return;
    }
    if (res?.phone) {
      const q = new URLSearchParams({ phone: res.phone, purpose: 'VERIFY_PHONE' });
      if (next) q.set('next', next);
      router.push(`/verify?${q}`);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <AuthHeading
        title="Create account"
        text="Free for parents and students. Schools, colleges and teachers can list here too."
      />
      <p className="mt-3 text-[14px] leading-relaxed text-muted">
        By signing up you agree to our{' '}
        <Link href="/terms" className="font-semibold text-navy hover:underline">
          Terms
        </Link>{' '}
        and{' '}
        <Link href="/privacy" className="font-semibold text-navy hover:underline">
          Privacy Policy
        </Link>
        .
      </p>

      {google && (
        <div className="mt-7">
          <GoogleButton next={next} label="Sign up with Google" />
          <OrDivider label="or sign up with your phone" />
        </div>
      )}

      <form method="post" onSubmit={onSubmit} className={google ? 'space-y-4' : 'mt-7 space-y-4'} noValidate>
        <FormAlert>{error}</FormAlert>
        <RoleChooser value={role} onChange={setRole} />
        <div>
          <Label htmlFor="name">
            {role === 'LEARNER' || role === 'PROVIDER' ? 'Your full name' : 'Contact person’s name'}
          </Label>
          <Input
            id="name"
            autoComplete="name"
            value={form.name}
            onChange={set('name')}
            aria-invalid={!!errors.name}
          />
          <FieldError>{errors.name}</FieldError>
        </div>
        <div>
          <Label htmlFor="phone">Phone number</Label>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="07XX XXX XXX"
            value={form.phone}
            onChange={set('phone')}
            aria-invalid={!!errors.phone}
            aria-describedby="phone-hint"
          />
          <p id="phone-hint" className="mt-1 text-xs text-muted">
            We’ll send a code by SMS to confirm it.
          </p>
          <FieldError>{errors.phone}</FieldError>
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={form.password}
            onChange={set('password')}
            aria-invalid={!!errors.password}
            aria-describedby="pw-hint"
          />
          <p id="pw-hint" className="mt-1 text-xs text-muted">
            At least 8 characters with a letter and a number.
          </p>
          <FieldError>{errors.password}</FieldError>
        </div>
        <div>
          <Label htmlFor="email">Email (optional)</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={set('email')}
            aria-invalid={!!errors.email}
          />
          <FieldError>{errors.email}</FieldError>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Button type="submit" variant="navy" className={authSubmit} disabled={pending}>
            {pending ? 'Creating account…' : 'Sign up'} <ArrowRight className="size-5" aria-hidden />
          </Button>
          <p className="text-[14px] text-muted">One account per person.</p>
        </div>
      </form>

      <SwitchLink href={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}>
        I already have an account
      </SwitchLink>
    </div>
  );
}

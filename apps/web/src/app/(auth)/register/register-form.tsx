'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { BookOpen, Building2, GraduationCap, School } from 'lucide-react';
import { registerSchema, type SelfRegisterRole } from '@edu/shared';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { FieldError, Input, Label } from '@/components/ui/input';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

const TYPES: { role: SelfRegisterRole; title: string; text: string; icon: typeof School }[] = [
  {
    role: 'LEARNER',
    title: 'Parent or student',
    text: 'Search, compare, enquire and get study materials.',
    icon: GraduationCap,
  },
  {
    role: 'SCHOOL_ADMIN',
    title: 'I represent a school',
    text: 'List a nursery, primary or secondary school.',
    icon: School,
  },
  {
    role: 'INSTITUTION_ADMIN',
    title: 'University or college',
    text: 'List your institution and programmes.',
    icon: Building2,
  },
  {
    role: 'PROVIDER',
    title: 'Teacher or publisher',
    text: 'Upload and sell learning materials.',
    icon: BookOpen,
  },
];

export function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initial = TYPES.find((t) => t.role === params.get('type'))?.role ?? 'LEARNER';
  const [role, setRole] = useState<SelfRegisterRole>(initial);
  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '' });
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
      api<{ phone: string }>('/auth/register', { method: 'POST', json: { ...form, role } }),
    );
    if (res) {
      const q = new URLSearchParams({ phone: res.phone, purpose: 'VERIFY_PHONE' });
      const next = params.get('next');
      if (next) q.set('next', next);
      router.push(`/verify?${q}`);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  return (
    <Card className="w-full max-w-2xl">
      <CardBody className="p-6 md:p-8">
        <h1 className="text-2xl font-bold">Create an account</h1>
        <fieldset className="mt-6">
          <legend className="mb-3 text-sm font-semibold">Choose your account type</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {TYPES.map((t) => (
              <label
                key={t.role}
                className={cn(
                  'flex cursor-pointer gap-3 rounded-[14px] border-2 p-4 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-orange',
                  role === t.role
                    ? 'border-orange bg-warn-bg/50'
                    : 'border-line bg-white hover:border-navy/30',
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={t.role}
                  checked={role === t.role}
                  onChange={() => setRole(t.role)}
                  className="sr-only"
                />
                <t.icon className="mt-0.5 size-6 shrink-0 text-navy" aria-hidden />
                <span>
                  <span className="block font-semibold">{t.title}</span>
                  <span className="block text-sm text-muted">{t.text}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <form onSubmit={onSubmit} className="mt-6 grid gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2">
            <FormAlert>{error}</FormAlert>
          </div>
          <div className="sm:col-span-2">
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
            <Label htmlFor="email">Email (optional)</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={set('email')}
              aria-invalid={!!errors.email}
            />
            <FieldError>{errors.email}</FieldError>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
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
          <div className="sm:col-span-2">
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? 'Creating account…' : 'Create account'}
            </Button>
          </div>
        </form>
        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-navy hover:underline">
            Log in
          </Link>
        </p>
      </CardBody>
    </Card>
  );
}

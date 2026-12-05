'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import type { Role } from '@edu/shared';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { api } from '@/lib/api';
import { homeFor } from '@/lib/roles';

type LoginResponse = { user?: { role: Role }; next?: 'verify_phone' | 'verify_device'; phone?: string };

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const { pending, error, run } = useSubmit();

  async function onSubmit(e: React.FormEvent) {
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
    window.location.href = next && next.startsWith('/') ? next : homeFor(res.user!.role);
  }

  return (
    <Card className="w-full max-w-md">
      <CardBody className="p-6 md:p-8">
        <h1 className="text-2xl font-bold">Log in</h1>
        <p className="mt-1 text-sm text-muted">Use your phone number or email.</p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
          <FormAlert>{error}</FormAlert>
          <div>
            <Label htmlFor="identifier">Phone number or email</Label>
            <Input
              id="identifier"
              name="identifier"
              autoComplete="username"
              inputMode="email"
              placeholder="07XX XXX XXX"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-sm font-medium text-navy underline-offset-4 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? 'Logging in…' : 'Log in'}
          </Button>
        </form>
        <p className="mt-6 text-center text-sm text-muted">
          New here?{' '}
          <Link
            href={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}
            className="font-semibold text-navy hover:underline"
          >
            Create an account
          </Link>
        </p>
      </CardBody>
    </Card>
  );
}

'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { PasswordInput } from '@/components/auth/password-input';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { api } from '@/lib/api';

function ResetForm() {
  const params = useSearchParams();
  const identifier = params.get('identifier') ?? '';
  const fromLink = params.get('code');
  const [code, setCode] = useState(fromLink ?? '');
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const { pending, error, run } = useSubmit();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(() =>
      api('/auth/reset-password', { method: 'POST', json: { identifier, code, password } }),
    );
    if (ok) setDone(true);
  }

  return (
    <div className="w-full">
      <h1 className="text-balance text-[36px] leading-[1.08] font-[900] tracking-[-0.025em] md:text-[44px]">
        Choose a new password
      </h1>
      {done ? (
        <div className="mt-8 space-y-5">
          <FormAlert tone="success">
            Your password was changed. You have been logged out on all devices.
          </FormAlert>
          <a href="/login" className="block text-center font-semibold text-navy hover:underline">
            Log in
          </a>
        </div>
      ) : (
        <form method="post" onSubmit={onSubmit} className="mt-8 space-y-5">
          <FormAlert>{error}</FormAlert>
          {!fromLink && (
            <div>
              <Label htmlFor="code">SMS code</Label>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value.trim())}
                required
              />
            </div>
          )}
          <div>
            <Label htmlFor="password">New password</Label>
            <PasswordInput
              id="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <p className="mt-1 text-xs text-muted">At least 8 characters with a letter and a number.</p>
          </div>
          <Button type="submit" variant="navy" className="w-full" disabled={pending}>
            {pending ? 'Saving…' : 'Save new password'}
          </Button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}

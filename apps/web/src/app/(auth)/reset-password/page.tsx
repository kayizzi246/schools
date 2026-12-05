'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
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
    <Card className="w-full max-w-md">
      <CardBody className="p-6 md:p-8">
        <h1 className="text-2xl font-bold">Choose a new password</h1>
        {done ? (
          <div className="mt-6 space-y-4">
            <FormAlert tone="success">
              Your password was changed. You have been logged out on all devices.
            </FormAlert>
            <a href="/login" className="block text-center font-semibold text-navy hover:underline">
              Log in
            </a>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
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
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <p className="mt-1 text-xs text-muted">At least 8 characters with a letter and a number.</p>
            </div>
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? 'Saving…' : 'Save new password'}
            </Button>
          </form>
        )}
      </CardBody>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}

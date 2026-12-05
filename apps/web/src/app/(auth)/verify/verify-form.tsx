'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { maskPhone, type Role } from '@edu/shared';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { api } from '@/lib/api';
import { homeFor } from '@/lib/roles';

export function VerifyForm() {
  const params = useSearchParams();
  const phone = params.get('phone') ?? '';
  const purpose = params.get('purpose') === 'NEW_DEVICE' ? 'NEW_DEVICE' : 'VERIFY_PHONE';
  const next = params.get('next');
  const [code, setCode] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const { pending, error, run } = useSubmit();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const path = purpose === 'NEW_DEVICE' ? '/auth/verify-device' : '/auth/verify-phone';
    const res = await run(() =>
      api<{ user: { role: Role } }>(path, { method: 'POST', json: { phone, code } }),
    );
    if (res) window.location.href = next && next.startsWith('/') ? next : homeFor(res.user.role);
  }

  async function resend() {
    const ok = await run(() => api('/auth/resend-otp', { method: 'POST', json: { phone, purpose } }));
    if (ok) setInfo('A new code is on its way.');
  }

  return (
    <Card className="w-full max-w-md">
      <CardBody className="p-6 md:p-8">
        <h1 className="text-2xl font-bold">
          {purpose === 'NEW_DEVICE' ? 'Confirm it’s you' : 'Confirm your phone'}
        </h1>
        <p className="mt-1 text-sm text-muted">
          Enter the 6-digit code we sent by SMS to{' '}
          <strong className="text-ink">{phone ? maskPhone(phone) : 'your phone'}</strong>.
        </p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <FormAlert>{error}</FormAlert>
          <FormAlert tone="success">{info}</FormAlert>
          <div>
            <Label htmlFor="code">Code</Label>
            <Input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              className="text-center text-2xl tracking-[0.5em]"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending || code.length !== 6}>
            {pending ? 'Checking…' : 'Confirm'}
          </Button>
          <Button variant="link" onClick={() => void resend()} disabled={pending} className="w-full">
            Didn’t get it? Send a new code
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}

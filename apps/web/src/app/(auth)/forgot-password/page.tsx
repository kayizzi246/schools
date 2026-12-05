'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { normalizeUgPhone } from '@edu/shared';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { api } from '@/lib/api';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [sent, setSent] = useState(false);
  const { pending, error, run } = useSubmit();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(() => api('/auth/forgot-password', { method: 'POST', json: { identifier } }));
    if (!ok) return;
    const phone = normalizeUgPhone(identifier);
    if (phone) router.push(`/reset-password?identifier=${encodeURIComponent(phone)}`);
    else setSent(true);
  }

  return (
    <Card className="w-full max-w-md">
      <CardBody className="p-6 md:p-8">
        <h1 className="text-2xl font-bold">Reset your password</h1>
        <p className="mt-1 text-sm text-muted">
          Enter your phone number to get an SMS code, or your email to get a link.
        </p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <FormAlert>{error}</FormAlert>
          <FormAlert tone="success">
            {sent
              ? 'If an account exists for that email, we have sent a reset link. Check your inbox.'
              : null}
          </FormAlert>
          <div>
            <Label htmlFor="identifier">Phone number or email</Label>
            <Input
              id="identifier"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username"
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? 'Sending…' : 'Send code'}
          </Button>
        </form>
        <p className="mt-6 text-center text-sm">
          <Link href="/login" className="font-semibold text-navy hover:underline">
            Back to log in
          </Link>
        </p>
      </CardBody>
    </Card>
  );
}

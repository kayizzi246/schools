'use client';

import { useEffect, useState } from 'react';
import { maskPhone } from '@edu/shared';
import { useAuth } from '@/components/auth-provider';
import { TextField, SelectField } from '@/components/dashboard/fields';
import { PageHeader, Panel, Toast } from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';

export default function AccountSettings() {
  const { user, reload } = useAuth();
  const lists = useApi<{ districts: { id: string; name: string }[] }>('/lists');
  const [form, setForm] = useState({ name: '', email: '', districtId: '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [saved, setSaved] = useState<string | null>(null);
  const profile = useSubmit();
  const password = useSubmit();

  useEffect(() => {
    if (user) setForm({ name: user.name, email: user.email ?? '', districtId: user.districtId ?? '' });
  }, [user]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(null);
    const ok = await profile.run(() =>
      api('/me', {
        method: 'PATCH',
        json: { name: form.name, email: form.email || null, districtId: form.districtId || null },
      }),
    );
    if (ok) {
      await reload();
      setSaved('Saved');
    }
  };
  const change = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(null);
    const ok = await password.run(() => api('/me/password', { method: 'POST', json: pw }));
    if (ok) {
      setPw({ currentPassword: '', newPassword: '' });
      setSaved('Password changed. Other devices were logged out.');
    }
  };

  return (
    <>
      <PageHeader title="Account" intro={user ? `Phone ${maskPhone(user.phone)}` : undefined} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Your details">
          <form onSubmit={save} className="space-y-3" noValidate>
            <FormAlert>{profile.error}</FormAlert>
            <TextField
              label="Name"
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
              error={profile.fieldErrors.name}
              autoComplete="name"
            />
            <TextField
              label="Email (optional)"
              type="email"
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
              error={profile.fieldErrors.email}
              autoComplete="email"
            />
            <SelectField
              label="Your district (optional)"
              value={form.districtId}
              onChange={(v) => setForm({ ...form, districtId: v })}
              placeholder="Not set"
              options={(lists.data?.districts ?? []).map((d) => ({ value: d.id, label: d.name }))}
            />
            <Button type="submit" disabled={profile.pending}>
              {profile.pending ? 'Saving…' : 'Save'}
            </Button>
          </form>
        </Panel>
        <Panel title="Change password">
          <form onSubmit={change} className="space-y-3" noValidate>
            <FormAlert>{password.error}</FormAlert>
            <TextField
              label="Current password"
              type="password"
              value={pw.currentPassword}
              onChange={(v) => setPw({ ...pw, currentPassword: v })}
              autoComplete="current-password"
            />
            <TextField
              label="New password"
              type="password"
              value={pw.newPassword}
              onChange={(v) => setPw({ ...pw, newPassword: v })}
              error={password.fieldErrors.newPassword}
              hint="At least 8 characters with a letter and a number"
              autoComplete="new-password"
            />
            <Button type="submit" variant="navy" disabled={password.pending}>
              {password.pending ? 'Saving…' : 'Change password'}
            </Button>
          </form>
        </Panel>
      </div>
      <div className="mt-4">
        <Toast>{saved}</Toast>
      </div>
    </>
  );
}

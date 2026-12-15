'use client';

import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { maskPhone } from '@edu/shared';
import { useAuth } from '@/components/auth-provider';
import { TextField } from '@/components/dashboard/fields';
import {
  ConfirmButton,
  Loading,
  PageHeader,
  Panel,
  TableBox,
  Td,
  Th,
  Toast,
} from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { NeedsListing } from './pages';
import { type Kind } from './types';
import { UpgradeCard } from './plan-lock';
import { nextPlan } from './sales';
import { useListing } from './use-listing';

export function StaffPage({ kind }: { kind: Kind }) {
  const { user } = useAuth();
  const { data, error, loading, reload } = useListing(kind);
  const [f, setF] = useState({ name: '', phone: '' });
  const [done, setDone] = useState<string | null>(null);
  const { pending, error: saveError, fieldErrors, run } = useSubmit();

  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind={kind} error={error} retry={reload} />;
  const isOwner = data.staff.some((s) => s.userId === user?.id && s.role === 'OWNER');

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setDone(null);
    const ok = await run(() => api(`/manage/${kind}/staff`, { method: 'POST', json: f }));
    if (ok) {
      setDone(`${f.name} was added and got an SMS. They set their password with “Forgot password”.`);
      setF({ name: '', phone: '' });
      await reload();
    }
  };

  return (
    <>
      <PageHeader
        title="Staff"
        intro="Staff can reply to messages and edit the profile. Only the owner can add or remove staff."
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Panel title="Team">
          <TableBox minWidth={480}>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Phone</Th>
                <Th>Role</Th>
                <Th>Last login</Th>
                <Th>
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {data.staff.map((s) => (
                <tr key={s.userId}>
                  <Td className="font-semibold">{s.name}</Td>
                  <Td>{maskPhone(s.phone)}</Td>
                  <Td>
                    <Badge tone={s.role === 'OWNER' ? 'blue' : 'grey'}>
                      {s.role === 'OWNER' ? 'Owner' : 'Staff'}
                    </Badge>
                  </Td>
                  <Td>{s.lastLoginAt ? dateTime(s.lastLoginAt) : 'Never'}</Td>
                  <Td>
                    {isOwner && s.role !== 'OWNER' && (
                      <ConfirmButton
                        variant="danger"
                        confirmLabel="Remove"
                        onConfirm={async () => {
                          await api(`/manage/${kind}/staff/${s.userId}`, { method: 'DELETE' });
                          await reload();
                        }}
                      >
                        Remove
                      </ConfirmButton>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableBox>
        </Panel>
        <Panel title="Add a staff member">
          {!isOwner ? (
            <p className="text-sm text-muted">Ask the owner of this account to add staff.</p>
          ) : data.planCode === 'FREE' ? (
            <UpgradeCard kind={kind} to={nextPlan(kind, data.planCode) ?? 'FEATURED'} title="Add your team">
              {kind === 'school'
                ? 'Give teachers or the bursar their own login to answer parents.'
                : 'Give the admissions office their own logins to answer students.'}
            </UpgradeCard>
          ) : (
            <form onSubmit={invite} className="space-y-3" noValidate>
              <FormAlert>{saveError}</FormAlert>
              <TextField
                label="Name"
                value={f.name}
                onChange={(v) => setF({ ...f, name: v })}
                error={fieldErrors.name}
              />
              <TextField
                label="Phone"
                type="tel"
                inputMode="tel"
                value={f.phone}
                onChange={(v) => setF({ ...f, phone: v })}
                error={fieldErrors.phone}
                placeholder="07XX XXX XXX"
              />
              <Button type="submit" disabled={pending}>
                <UserPlus className="size-4" aria-hidden /> {pending ? 'Adding…' : 'Add staff'}
              </Button>
              <Toast>{done}</Toast>
            </form>
          )}
        </Panel>
      </div>
    </>
  );
}

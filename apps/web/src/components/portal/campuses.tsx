'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { campusSchema } from '@edu/shared';
import { SelectField, TextField, Toggle } from '@/components/dashboard/fields';
import { ConfirmButton, Empty, Loading, PageHeader, Panel } from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { NeedsListing } from './pages';
import type { Campus } from './types';
import { useListing } from './use-listing';

type Draft = {
  name: string;
  districtSlug: string;
  address: string;
  lat: string;
  lng: string;
  isMain: boolean;
};
const blank: Draft = { name: '', districtSlug: '', address: '', lat: '', lng: '', isMain: false };

export function Campuses() {
  const { data, error, loading, reload } = useListing('institution');
  const lists = useApi<{ districts: { slug: string; name: string }[] }>('/lists');
  const [edit, setEdit] = useState<{ id: string | null; f: Draft } | null>(null);
  const { pending, error: saveError, fieldErrors, run, setError } = useSubmit();

  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind="institution" error={error} retry={reload} />;

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!edit) return;
    const check = campusSchema.safeParse({ ...edit.f, lat: edit.f.lat || null, lng: edit.f.lng || null });
    if (!check.success)
      return setError(check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
    const ok = await run(() =>
      api(edit.id ? `/manage/institution/campuses/${edit.id}` : '/manage/institution/campuses', {
        method: edit.id ? 'PUT' : 'POST',
        json: check.data,
      }),
    );
    if (ok) {
      setEdit(null);
      await reload();
    }
  };
  const toDraft = (c: Campus): Draft => ({
    name: c.name,
    districtSlug: c.districtSlug,
    address: c.address ?? '',
    lat: c.lat?.toString() ?? '',
    lng: c.lng?.toString() ?? '',
    isMain: c.isMain,
  });

  return (
    <>
      <PageHeader
        title="Campuses"
        actions={
          <Button onClick={() => setEdit({ id: null, f: blank })}>
            <Plus className="size-4" aria-hidden /> Add campus
          </Button>
        }
      />
      <div className="space-y-5">
        {edit && (
          <Panel title={edit.id ? 'Edit campus' : 'New campus'}>
            <form onSubmit={save} className="grid gap-4 md:grid-cols-2" noValidate>
              <div className="md:col-span-2">
                <FormAlert>{saveError}</FormAlert>
              </div>
              <TextField
                label="Campus name"
                value={edit.f.name}
                onChange={(v) => setEdit({ ...edit, f: { ...edit.f, name: v } })}
                error={fieldErrors.name}
              />
              <SelectField
                label="District"
                value={edit.f.districtSlug}
                onChange={(v) => setEdit({ ...edit, f: { ...edit.f, districtSlug: v } })}
                placeholder="Choose…"
                options={(lists.data?.districts ?? []).map((d) => ({ value: d.slug, label: d.name }))}
                error={fieldErrors.districtSlug}
              />
              <TextField
                label="Address"
                value={edit.f.address}
                onChange={(v) => setEdit({ ...edit, f: { ...edit.f, address: v } })}
                className="md:col-span-2"
              />
              <TextField
                label="Latitude (optional)"
                inputMode="decimal"
                value={edit.f.lat}
                onChange={(v) => setEdit({ ...edit, f: { ...edit.f, lat: v } })}
              />
              <TextField
                label="Longitude (optional)"
                inputMode="decimal"
                value={edit.f.lng}
                onChange={(v) => setEdit({ ...edit, f: { ...edit.f, lng: v } })}
              />
              <Toggle
                label="Main campus"
                checked={edit.f.isMain}
                onChange={(v) => setEdit({ ...edit, f: { ...edit.f, isMain: v } })}
              />
              <div className="flex gap-2 md:col-span-2">
                <Button type="submit" disabled={pending}>
                  {pending ? 'Saving…' : 'Save campus'}
                </Button>
                <Button variant="outline" onClick={() => setEdit(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          </Panel>
        )}
        <Panel>
          {data.campuses.length === 0 ? (
            <Empty>No campuses yet.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {data.campuses.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="flex-1">
                    <p className="font-semibold">
                      {c.name} {c.isMain && <Badge tone="blue">Main</Badge>}
                    </p>
                    <p className="text-sm text-muted">{[c.address, c.district].filter(Boolean).join(', ')}</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setEdit({ id: c.id, f: toDraft(c) })}>
                    Edit
                  </Button>
                  <ConfirmButton
                    variant="danger"
                    confirmLabel="Delete"
                    onConfirm={async () => {
                      await api(`/manage/institution/campuses/${c.id}`, { method: 'DELETE' });
                      await reload();
                    }}
                  >
                    Delete
                  </ConfirmButton>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import {
  BOARDING_TYPES,
  CURRICULA,
  GENDERS,
  INSTITUTION_TYPES,
  RELIGIONS,
  SCHOOL_LEVELS,
  SCHOOL_OWNERSHIPS,
  institutionProfileSchema,
  label,
  schoolProfileSchema,
} from '@edu/shared';
import { CheckGroup, RadioGroup, SelectField, TextField, Toggle, num } from '@/components/dashboard/fields';
import { Panel, Toast } from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { PlanLock } from './plan-lock';
import type { Kind } from './types';

const Picker = dynamic(() => import('./location-picker'), {
  ssr: false,
  loading: () => <div className="h-64 animate-pulse rounded-[9px] bg-line" />,
});
const opts = (v: readonly string[]) => v.map((x) => ({ value: x, label: label(x) }));
/** Subject lists are edited as comma-separated text and sent as arrays. */
const LIST_FIELDS = ['subjectsOLevel', 'combinationsALevel', 'vocationalSubjects'] as const;
const toList = (v: unknown) =>
  String(v ?? '')
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

type Form = Record<string, unknown> & {
  name: string;
  description: string;
  address: string;
  districtSlug: string;
  lat: number | null;
  lng: number | null;
  phone: string;
  email: string;
  website: string;
  whatsapp: string;
  foundedYear: string | number | null;
  studentsCount: string | number | null;
};

const EMPTY: Record<Kind, Form> = {
  school: {
    name: '',
    description: '',
    address: '',
    districtSlug: '',
    lat: null,
    lng: null,
    phone: '',
    email: '',
    website: '',
    whatsapp: '',
    foundedYear: '',
    studentsCount: '',
    levels: [],
    boardingType: 'DAY',
    gender: 'MIXED',
    curricula: ['UNEB'],
    religion: '',
    ownership: '',
    registrationNo: '',
    facilities: [],
    subjectsOLevel: '',
    combinationsALevel: '',
    vocationalSubjects: '',
  },
  institution: {
    name: '',
    description: '',
    address: '',
    districtSlug: '',
    lat: null,
    lng: null,
    phone: '',
    email: '',
    website: '',
    whatsapp: '',
    foundedYear: '',
    studentsCount: '',
    shortName: '',
    type: 'UNIVERSITY',
    accreditationNo: '',
    hostels: false,
  },
};

/** School / institution profile editor. Also used to create the listing (mode="create"). */
export function ProfileForm({
  kind,
  initial,
  mode,
  onSaved,
  plan,
}: {
  kind: Kind;
  initial?: Record<string, unknown>;
  mode: 'create' | 'edit';
  onSaved: () => void;
  /** Schools: the current plan, to explain sections parents don't see yet. */
  plan?: 'FREE' | 'STANDARD' | 'FEATURED';
}) {
  const lists = useApi<{
    districts: { slug: string; name: string }[];
    facilities: { slug: string; name: string }[];
  }>('/lists');
  const [f, setF] = useState<Form>(() => {
    const start = { ...EMPTY[kind], ...(initial ?? {}) } as Form;
    for (const k of Object.keys(start)) if (start[k] === null && !['lat', 'lng'].includes(k)) start[k] = '';
    for (const k of LIST_FIELDS) if (Array.isArray(start[k])) start[k] = (start[k] as string[]).join(', ');
    return start;
  });
  const [done, setDone] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const { pending, error, fieldErrors, run, setError } = useSubmit();
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const errors = { ...fieldErrors, ...clientErrors };
  const set = (k: string) => (v: unknown) => setF((prev) => ({ ...prev, [k]: v }));

  const payload = () => ({
    ...f,
    foundedYear: typeof f.foundedYear === 'string' ? num(f.foundedYear) : f.foundedYear,
    studentsCount: typeof f.studentsCount === 'string' ? num(f.studentsCount) : f.studentsCount,
    ...(kind === 'school'
      ? {
          religion: f.religion || null,
          ownership: f.ownership || null,
          ...Object.fromEntries(LIST_FIELDS.map((k) => [k, toList(f[k])])),
        }
      : {}),
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDone(null);
    // Same rules as the API (shared zod schema), so mistakes show before sending.
    const check = (kind === 'school' ? schoolProfileSchema : institutionProfileSchema).safeParse(payload());
    if (!check.success) {
      setClientErrors(Object.fromEntries(check.error.issues.map((i) => [i.path.join('.'), i.message])));
      setError('Please check the highlighted fields.');
      return;
    }
    setClientErrors({});
    const ok = await run(() =>
      api(mode === 'create' ? `/manage/${kind}` : `/manage/${kind}/profile`, {
        method: mode === 'create' ? 'POST' : 'PATCH',
        json: payload(),
      }),
    );
    if (ok) {
      setDone(
        mode === 'create'
          ? 'Created. Add photos and fees, then submit for review.'
          : 'Saved. Changes are live.',
      );
      onSaved();
    }
  };

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setF((prev) => ({
          ...prev,
          lat: Number(p.coords.latitude.toFixed(6)),
          lng: Number(p.coords.longitude.toFixed(6)),
        }));
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const name = kind === 'school' ? 'School' : 'Institution';
  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <FormAlert>{error}</FormAlert>
      <Panel title="Basics">
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            label={`${name} name`}
            value={f.name}
            onChange={set('name')}
            error={errors.name}
            className="md:col-span-2"
            required
          />
          {kind === 'institution' && (
            <TextField
              label="Short name (e.g. LSU)"
              value={f.shortName as string}
              onChange={set('shortName')}
              error={errors.shortName}
            />
          )}
          {kind === 'institution' && (
            <RadioGroup
              legend="Type"
              options={opts(INSTITUTION_TYPES)}
              value={f.type as string}
              onChange={set('type')}
              error={errors.type}
            />
          )}
          <TextField
            label="About"
            value={f.description}
            onChange={set('description')}
            error={errors.description}
            multiline
            rows={6}
            className="md:col-span-2"
            hint="What makes you different? Parents read this first. 150+ characters recommended."
            maxLength={4000}
          />
          <TextField
            label="Year founded"
            inputMode="numeric"
            value={f.foundedYear}
            onChange={set('foundedYear')}
            error={errors.foundedYear}
          />
          <TextField
            label="Number of students"
            inputMode="numeric"
            value={f.studentsCount}
            onChange={set('studentsCount')}
            error={errors.studentsCount}
          />
          {kind === 'school' ? (
            <TextField
              label="Registration number"
              value={f.registrationNo as string}
              onChange={set('registrationNo')}
              error={errors.registrationNo}
            />
          ) : (
            <TextField
              label="Accreditation number (NCHE)"
              value={f.accreditationNo as string}
              onChange={set('accreditationNo')}
              error={errors.accreditationNo}
              hint="Shown as “Accredited” once our team checks your certificate."
            />
          )}
          {kind === 'institution' && (
            <Toggle label="We have hostels" checked={Boolean(f.hostels)} onChange={set('hostels')} />
          )}
        </div>
      </Panel>

      {kind === 'school' && (
        <Panel title="School type">
          <div className="grid gap-5 md:grid-cols-2">
            <CheckGroup
              legend="Levels"
              options={opts(SCHOOL_LEVELS)}
              value={f.levels as string[]}
              onChange={set('levels')}
              error={errors.levels}
            />
            <CheckGroup
              legend="Curriculum"
              options={opts(CURRICULA)}
              value={f.curricula as string[]}
              onChange={set('curricula')}
              error={errors.curricula}
            />
            <RadioGroup
              legend="Day or boarding"
              options={opts(BOARDING_TYPES)}
              value={f.boardingType as string}
              onChange={set('boardingType')}
              error={errors.boardingType}
            />
            <RadioGroup
              legend="Gender"
              options={opts(GENDERS)}
              value={f.gender as string}
              onChange={set('gender')}
              error={errors.gender}
            />
            <SelectField
              label="Religious founding body"
              value={f.religion as string}
              onChange={set('religion')}
              options={opts(RELIGIONS)}
              placeholder="None / not applicable"
            />
            <SelectField
              label="Ownership"
              value={f.ownership as string}
              onChange={set('ownership')}
              options={opts(SCHOOL_OWNERSHIPS)}
              placeholder="Choose…"
              error={errors.ownership}
            />
          </div>
          <div className="mt-5">
            <CheckGroup
              legend="Facilities"
              columns={3}
              options={(lists.data?.facilities ?? []).map((x) => ({ value: x.slug, label: x.name }))}
              value={f.facilities as string[]}
              onChange={set('facilities')}
            />
          </div>
        </Panel>
      )}

      {kind === 'school' && (
        <Panel title="Subjects and combinations">
          {plan && (
            <PlanLock plan={plan} feature="subjects">
              Your subjects and combinations are saved, but parents see them only on this plan.
            </PlanLock>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              label="O-Level subjects"
              value={f.subjectsOLevel as string}
              onChange={set('subjectsOLevel')}
              error={errors.subjectsOLevel}
              multiline
              rows={3}
              className="md:col-span-2"
              hint="Separate with commas, e.g. Chemistry, Physics, Agriculture, Mathematics, Geography"
            />
            <TextField
              label="A-Level combinations"
              value={f.combinationsALevel as string}
              onChange={set('combinationsALevel')}
              error={errors.combinationsALevel}
              hint="e.g. PEM, MEG, PCB, PCM"
            />
            <TextField
              label="Vocational subjects"
              value={f.vocationalSubjects as string}
              onChange={set('vocationalSubjects')}
              error={errors.vocationalSubjects}
              hint="e.g. Carpentry, Cookery, Hair dressing, Plumbing"
            />
          </div>
        </Panel>
      )}

      <Panel title="Contact & location">
        {kind === 'school' && plan && (
          <>
            <PlanLock plan={plan} feature="chat">
              Parents see the “Chat on WhatsApp” button only on this plan.
            </PlanLock>
            <PlanLock plan={plan} feature="map">
              Your location is used for “near me” search, but the map on your page shows only on this plan.
            </PlanLock>
          </>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            label="Phone"
            type="tel"
            inputMode="tel"
            value={f.phone}
            onChange={set('phone')}
            error={errors.phone}
            placeholder="07XX XXX XXX"
          />
          <TextField
            label="WhatsApp number"
            type="tel"
            inputMode="tel"
            value={f.whatsapp}
            onChange={set('whatsapp')}
            error={errors.whatsapp}
            placeholder="07XX XXX XXX"
            hint="Parents see a “Chat on WhatsApp” button. Leave empty if you don't use WhatsApp."
          />
          <TextField
            label="Email"
            type="email"
            value={f.email}
            onChange={set('email')}
            error={errors.email}
          />
          <TextField
            label="Website"
            value={f.website}
            onChange={set('website')}
            error={errors.website}
            placeholder="www.example.ug"
          />
          <SelectField
            label="District"
            value={f.districtSlug}
            onChange={set('districtSlug')}
            error={errors.districtSlug}
            placeholder="Choose…"
            options={(lists.data?.districts ?? []).map((d) => ({ value: d.slug, label: d.name }))}
          />
          <TextField
            label="Address / directions"
            value={f.address}
            onChange={set('address')}
            error={errors.address}
            className="md:col-span-2"
            placeholder="e.g. Plot 12, Gayaza Road, near the Total station"
          />
        </div>
        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">
              Map location{' '}
              {f.lat !== null && (
                <span className="font-normal text-muted">
                  ({f.lat}, {f.lng})
                </span>
              )}
            </p>
            <Button variant="outline" size="sm" onClick={locate} disabled={locating}>
              <LocateFixed className="size-4" aria-hidden />{' '}
              {locating ? 'Finding you…' : 'Use my current location'}
            </Button>
          </div>
          <Picker lat={f.lat} lng={f.lng} onChange={(lat, lng) => setF((prev) => ({ ...prev, lat, lng }))} />
          <p className="text-xs text-muted">
            Click the map or drag the pin to your gate. This powers “Near me” search.
          </p>
          {(errors.lat || errors.lng) && (
            <p className="text-sm text-bad">The location must be inside Uganda.</p>
          )}
        </div>
      </Panel>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Saving…' : mode === 'create' ? `Create ${name.toLowerCase()}` : 'Save profile'}
        </Button>
        <Toast>{done}</Toast>
      </div>
    </form>
  );
}

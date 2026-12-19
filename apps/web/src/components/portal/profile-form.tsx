'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import {
  Backpack,
  Baby,
  BedDouble,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileText,
  Globe,
  GraduationCap,
  Hash,
  House,
  LocateFixed,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  School,
  Sun,
  Users,
  type LucideIcon,
} from 'lucide-react';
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
  schoolPlan,
  schoolProfileSchema,
} from '@edu/shared';
import {
  CheckGroup,
  FormSection,
  RadioGroup,
  SelectField,
  TagField,
  TextField,
  Toggle,
  num,
} from '@/components/dashboard/fields';
import { featureIcon } from '@/lib/feature-icons';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { PlanGate } from './plan-lock';
import type { Kind } from './types';

const Picker = dynamic(() => import('./location-picker'), {
  ssr: false,
  loading: () => <div className="h-64 animate-pulse rounded-[9px] bg-line" />,
});
const ICONS: Record<string, LucideIcon> = {
  KINDERGARTEN: Baby,
  PRIMARY: Backpack,
  O_LEVEL: BookOpen,
  A_LEVEL: GraduationCap,
  DAY: Sun,
  BOARDING: BedDouble,
  BOTH: House,
};
const opts = (v: readonly string[]) => v.map((x) => ({ value: x, label: label(x), icon: ICONS[x] }));
/** One-click suggestions under the subject fields (common in Uganda). */
const SUGGEST = {
  subjectsOLevel: [
    'English',
    'Mathematics',
    'Physics',
    'Chemistry',
    'Biology',
    'Geography',
    'History',
    'CRE',
    'IRE',
    'Agriculture',
    'Entrepreneurship',
    'ICT',
    'Literature',
    'Kiswahili',
    'Fine Art',
    'Luganda',
    'French',
    'Physical Education',
  ],
  combinationsALevel: ['PCM', 'PCB', 'PEM', 'BCM', 'BCG', 'MEG', 'HEG', 'HEL', 'HGL', 'DEG', 'LEG', 'MPG'],
  vocationalSubjects: [
    'Carpentry',
    'Cookery',
    'Hair dressing',
    'Plumbing',
    'Tailoring',
    'Welding',
    'Bricklaying',
    'Electrical installation',
    'Motor vehicle mechanics',
  ],
} as const;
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

/**
 * School / institution profile editor. Also used to create the listing (mode="create"), and by the super admin to
 * add a school that is live at once (mode="admin": POST /admin/schools; the form empties for the next one).
 */
export function ProfileForm({
  kind,
  initial,
  mode,
  onSaved,
  plan,
  extra,
  extraPayload,
}: {
  kind: Kind;
  initial?: Record<string, unknown>;
  mode: 'create' | 'edit' | 'admin';
  onSaved: (created?: { id: string; slug: string; name: string }) => void;
  /** Admin: more fields above the save bar (fees), and what they add to the request. */
  extra?: React.ReactNode;
  extraPayload?: () => Record<string, unknown>;
  /** Schools: the current plan, to explain sections parents don't see yet. */
  plan?: 'FREE' | 'STANDARD' | 'FEATURED';
}) {
  const lists = useApi<{
    districts: { slug: string; name: string }[];
    facilities: { slug: string; name: string }[];
  }>('/lists');
  const toForm = (init?: Record<string, unknown>) => {
    const start = { ...EMPTY[kind], ...(init ?? {}) } as Form;
    for (const k of Object.keys(start)) if (start[k] === null && !['lat', 'lng'].includes(k)) start[k] = '';
    for (const k of LIST_FIELDS) if (Array.isArray(start[k])) start[k] = (start[k] as string[]).join(', ');
    return start;
  };
  const [saved, setSaved] = useState<Form>(() => toForm(initial));
  const [f, setF] = useState<Form>(saved);
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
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
    if (mode === 'admin') {
      const created = await run(() =>
        api<{ id: string; slug: string }>('/admin/schools', {
          method: 'POST',
          json: { ...payload(), ...extraPayload?.() },
        }),
      );
      if (created) {
        const empty = toForm();
        setSaved(empty);
        setF(empty);
        setDone(`${String(f.name)} is live. Add the next one.`);
        onSaved({ ...created, name: String(f.name) });
      }
      return;
    }
    const ok = await run(() =>
      api(mode === 'create' ? `/manage/${kind}` : `/manage/${kind}/profile`, {
        method: mode === 'create' ? 'POST' : 'PATCH',
        json: payload(),
      }),
    );
    if (ok) {
      setSaved(f);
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
      <FormSection
        icon={FileText}
        step={1}
        title="Basics"
        description="Your name and the story parents read first. A clear, warm “About” gets more enquiries."
      >
        <div className="grid gap-x-3 gap-y-4 md:grid-cols-2">
          <TextField
            label={`${name} name`}
            value={f.name}
            onChange={set('name')}
            error={errors.name}
            className="md:col-span-2"
            icon={kind === 'school' ? School : Building2}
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
            icon={CalendarDays}
            placeholder="e.g. 1995"
          />
          <TextField
            label="Number of students"
            inputMode="numeric"
            value={f.studentsCount}
            onChange={set('studentsCount')}
            error={errors.studentsCount}
            icon={Users}
            suffix={kind === 'school' ? 'learners' : 'students'}
          />
          {kind === 'school' ? (
            <TextField
              label="Registration number"
              value={f.registrationNo as string}
              onChange={set('registrationNo')}
              error={errors.registrationNo}
              icon={Hash}
            />
          ) : (
            <TextField
              label="Accreditation number (NCHE)"
              value={f.accreditationNo as string}
              onChange={set('accreditationNo')}
              error={errors.accreditationNo}
              icon={Hash}
              hint="Shown as “Accredited” once our team checks your certificate."
            />
          )}
          {kind === 'institution' && (
            <Toggle label="We have hostels" checked={Boolean(f.hostels)} onChange={set('hostels')} />
          )}
        </div>
      </FormSection>

      {kind === 'school' && (
        <FormSection
          icon={GraduationCap}
          tone="blue"
          step={2}
          title="School type"
          description="Levels, curriculum and what kind of school you are. Parents filter search results by these."
        >
          <div className="grid gap-x-5 gap-y-5 lg:grid-cols-2">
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
          <div className="pt-1">
            <CheckGroup
              legend="Facilities"
              columns={3}
              options={(lists.data?.facilities ?? []).map((x) => ({
                value: x.slug,
                label: x.name,
                icon: featureIcon(x.name),
              }))}
              value={f.facilities as string[]}
              onChange={set('facilities')}
            />
          </div>
        </FormSection>
      )}

      {kind === 'school' && (
        <FormSection
          icon={BookOpen}
          tone="purple"
          step={3}
          title="Subjects and combinations"
          description="What learners can study here. Type a subject and press Enter, or tap a suggestion."
        >
          <PlanGate
            plan={plan ?? 'FEATURED'}
            feature="subjects"
            title="Show your subjects and combinations"
            text="Parents see what learners can study at your school. What you saved before stays saved."
          >
            <div className="grid gap-x-3 gap-y-4 md:grid-cols-2">
              <TagField
                label="O-Level subjects"
                value={f.subjectsOLevel as string}
                onChange={set('subjectsOLevel')}
                error={errors.subjectsOLevel}
                className="md:col-span-2"
                placeholder="e.g. Chemistry"
                suggestions={SUGGEST.subjectsOLevel}
              />
              <TagField
                label="A-Level combinations"
                value={f.combinationsALevel as string}
                onChange={set('combinationsALevel')}
                error={errors.combinationsALevel}
                placeholder="e.g. PCM"
                suggestions={SUGGEST.combinationsALevel}
              />
              <TagField
                label="Vocational subjects"
                value={f.vocationalSubjects as string}
                onChange={set('vocationalSubjects')}
                error={errors.vocationalSubjects}
                placeholder="e.g. Carpentry"
                suggestions={SUGGEST.vocationalSubjects}
              />
            </div>
          </PlanGate>
        </FormSection>
      )}

      <FormSection
        icon={MapPin}
        tone="orange"
        step={kind === 'school' ? 4 : 2}
        title="Contact & location"
        description="How parents reach you and find your gate. Your pin powers “Near me” search."
      >
        {kind === 'school' && plan && (
          <>
            <PlanGate
              plan={plan}
              feature="chat"
              compact
              title="WhatsApp chat button"
              text="Parents chat with you in one tap from your page."
            />
            <PlanGate
              plan={plan}
              feature="map"
              compact
              title="Map on your school page"
              text="Pin your school below anyway: it puts you in “near me” searches on every plan."
            />
          </>
        )}
        <div className="grid gap-x-3 gap-y-4 md:grid-cols-2">
          <TextField
            label="Phone"
            icon={Phone}
            type="tel"
            inputMode="tel"
            value={f.phone}
            onChange={set('phone')}
            error={errors.phone}
            placeholder="07XX XXX XXX"
          />
          {(kind !== 'school' || !plan || schoolPlan(plan).chat) && (
            <TextField
              label="WhatsApp number"
              icon={MessageCircle}
              type="tel"
              inputMode="tel"
              value={f.whatsapp}
              onChange={set('whatsapp')}
              error={errors.whatsapp}
              placeholder="07XX XXX XXX"
              hint="Parents see a “Chat on WhatsApp” button. Leave empty if you don't use WhatsApp."
            />
          )}
          <TextField
            label="Email"
            type="email"
            icon={Mail}
            placeholder="office@yourschool.ug"
            value={f.email}
            onChange={set('email')}
            error={errors.email}
          />
          <TextField
            label="Website"
            icon={Globe}
            value={f.website}
            onChange={set('website')}
            error={errors.website}
            placeholder="www.example.ug"
          />
          <SelectField
            label="District"
            icon={MapPin}
            value={f.districtSlug}
            onChange={set('districtSlug')}
            error={errors.districtSlug}
            placeholder="Choose…"
            options={(lists.data?.districts ?? []).map((d) => ({ value: d.slug, label: d.name }))}
          />
          <TextField
            label="Address / directions"
            icon={MapPin}
            value={f.address}
            onChange={set('address')}
            error={errors.address}
            className="md:col-span-2"
            placeholder="e.g. Plot 12, Gayaza Road, near the Total station"
          />
        </div>
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              Map location
              {f.lat !== null ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-ok-bg px-2.5 py-0.5 text-[13px] font-semibold text-ok">
                  <CheckCircle2 className="size-3.5" aria-hidden /> Pinned ({f.lat.toFixed(5)},{' '}
                  {Number(f.lng).toFixed(5)})
                </span>
              ) : (
                <span className="rounded-full bg-warn-bg px-2.5 py-0.5 text-[13px] font-semibold text-warn">
                  Not set
                </span>
              )}
            </p>
            <Button variant="outline" size="sm" onClick={locate} disabled={locating}>
              <LocateFixed className="size-4" aria-hidden />{' '}
              {locating ? 'Finding you…' : 'Use my current location'}
            </Button>
          </div>
          <div className="isolate overflow-hidden rounded-[12px]">
            <Picker
              lat={f.lat}
              lng={f.lng}
              onChange={(lat, lng) => setF((prev) => ({ ...prev, lat, lng }))}
            />
          </div>
          <p className="text-xs text-muted">
            Click the map or drag the pin to your gate. This powers “Near me” search.
          </p>
          {(errors.lat || errors.lng) && (
            <p className="text-sm text-bad">The location must be inside Uganda.</p>
          )}
        </div>
      </FormSection>

      {extra}

      <div className="save-bar sticky bottom-3 z-20 flex items-center gap-2 rounded-[12px] p-2 pl-4 sm:gap-3 sm:p-2.5 sm:pl-5 shadow-[0_0_0_1px_rgb(16_24_40/0.06),0_16px_36px_-14px_rgb(16_24_40/0.35)]">
        <p className="flex min-w-0 items-center gap-2 text-[14px] font-semibold" aria-live="polite">
          {dirty ? (
            <>
              <span aria-hidden className="size-2.5 shrink-0 animate-pulse rounded-full bg-orange" />
              Unsaved<span className="max-sm:hidden"> changes</span>
            </>
          ) : done || mode === 'edit' ? (
            <>
              <CheckCircle2 aria-hidden className="size-[18px] shrink-0 text-ok" />
              {done ? (
                <span className="text-ok">{done}</span>
              ) : (
                <>
                  <span className="max-sm:hidden">All changes saved</span>
                  <span className="sm:hidden">Saved</span>
                </>
              )}
            </>
          ) : (
            <span className="font-medium text-muted max-sm:hidden">Fill in the basics, then create.</span>
          )}
        </p>
        <div className="ml-auto flex shrink-0 gap-2">
          {dirty && mode === 'edit' && (
            <Button variant="outline" onClick={() => setF(saved)} disabled={pending}>
              Discard
            </Button>
          )}
          <Button type="submit" disabled={pending || (mode === 'edit' && !dirty)}>
            {pending ? (
              'Saving…'
            ) : mode === 'admin' ? (
              'Add school (goes live)'
            ) : mode === 'create' ? (
              `Create ${name.toLowerCase()}`
            ) : (
              <>
                Save<span className="max-sm:hidden"> changes</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}

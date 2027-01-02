'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import {
  Award,
  Backpack,
  Baby,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  Church,
  FileText,
  Flag,
  FlaskConical,
  Globe,
  GraduationCap,
  HandCoins,
  Hash,
  Landmark,
  LocateFixed,
  Mail,
  MapPin,
  MessageCircle,
  Palette,
  Phone,
  School,
  Trophy,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import {
  CATEGORY_OPTIONS,
  COMBINATIONS,
  COMB_TYPES,
  combTypeOf,
  COUNTRIES,
  CURRICULUM_OPTIONS,
  FAITH_OPTIONS,
  OWNERSHIP_OPTIONS,
  SCHOOL_LEVELS,
  SCHOOL_TYPES,
  SUBJECT_SUGGESTIONS,
  VOCATIONAL_STATUSES,
  categoryLabel,
  categoryParts,
  institutionProfileSchema,
  label,
  schoolPlan,
  schoolProfileSchema,
  levelsOfType,
  typeAsksLevels,
  type SchoolCategory,
  type SchoolLevel,
  type SchoolType,
  AWARD_SUGGESTIONS,
  FACULTIES,
  instituteOptions,
  isArtsCombination,
  institutionGroup,
  type FieldKey,
  type InstituteType,
} from '@edu/shared';
import {
  CheckGroup,
  FormSection,
  SelectField,
  TagField,
  TextField,
  Toggle,
  num,
} from '@/components/dashboard/fields';
import { SectionJump } from '@/components/dashboard/section-jump';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { featureIcon } from '@/lib/feature-icons';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { PlanGate } from './plan-lock';
import type { Kind } from './types';

const Picker = dynamic(() => import('./location-picker'), {
  ssr: false,
  loading: () => <div className="shimmer h-64 rounded-[9px]" />,
});
const ICONS: Record<string, LucideIcon> = {
  KINDERGARTEN: Baby,
  PRIMARY: Backpack,
  O_LEVEL: BookOpen,
  A_LEVEL: GraduationCap,
};
const opts = (v: readonly string[]) => v.map((x) => ({ value: x, label: label(x), icon: ICONS[x] }));
/** One-click suggestions under the subject fields: the owner's lists; any other can be typed. */
const SUGGEST = {
  subjectsOLevel: SUBJECT_SUGGESTIONS,
  combinationsScience: Object.keys(COMBINATIONS).filter((c) => !isArtsCombination(c)),
  combinationsArts: Object.keys(COMBINATIONS).filter(isArtsCombination),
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
const LIST_FIELDS = [
  'subjectsOLevel',
  'combinationsScience',
  'combinationsArts',
  'vocationalSubjects',
  'academicUnits',
  'awards',
  'otherFacilities',
  'otherPhones',
] as const;
const toList = (v: unknown) =>
  String(v ?? '')
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

type Form = Record<string, unknown> & {
  name: string;
  description?: string;
  address: string;
  districtSlug: string;
  lat: number | null;
  lng: number | null;
  phone: string;
  email: string;
  website: string;
  whatsapp: string;
  foundedYear?: string | number | null;
  studentsCount?: string | number | null;
};

const EMPTY: Record<Kind, Form> = {
  school: {
    name: '',
    address: '',
    districtSlug: '',
    lat: null,
    lng: null,
    phone: '',
    email: '',
    website: '',
    whatsapp: '',
    type: '',
    category: '',
    religion: '',
    curriculum: 'UNEB_ONLY',
    ownership: '',
    country: 'UGANDA',
    levels: [],
    bursariesNote: '',
    unebCentre: '',
    unebCentreNo: '',
    unebRanking: '',
    subjectsOLevel: '',
    combType: '',
    combinationsScience: '',
    combinationsArts: '',
    vocationalStatus: '',
    vocationalSubjects: '',
    otherPhones: '',
    bursarPhone: '',
    directorPhone: '',
    facilities: [],
    otherFacilities: '',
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
    instituteType: '',
    category: '',
    ownership: '',
    country: 'UGANDA',
    academicUnits: '',
    awards: '',
    registrarPhone: '',
    vcPhone: '',
    deanPhone: '',
    accreditationNo: '',
    hostels: false,
  },
};

/** The steps of the home page that are answered with this form, in a pop-up (step-dialog.tsx). */
export type QuickField = Exclude<
  FieldKey,
  | 'logo'
  | 'photos'
  | 'fees'
  | 'admissions'
  | 'programmes'
  | 'activities'
  | 'staff'
  | 'offers'
  | 'results'
  | 'video'
  | 'flier'
  | 'campuses'
>;
type Options = readonly { value: string; label: string }[];
type Quick = { k: string; label: string; icon?: LucideIcon; className?: string } & (
  | { as: 'select'; options: Options }
  | { as: 'tags'; placeholder?: string; suggestions?: readonly string[] }
  | { as: 'toggle' }
  | ({ as?: 'text' } & Pick<React.ComponentProps<typeof TextField>, 'hint' | 'type' | 'multiline' | 'rows'> &
      Pick<React.InputHTMLAttributes<HTMLInputElement>, 'placeholder' | 'inputMode' | 'maxLength'>)
);
const tel = (k: string, text: string, hint?: string): Quick => ({
  k,
  label: text,
  hint,
  icon: Phone,
  type: 'tel',
  inputMode: 'tel',
  placeholder: '07XX XXX XXX',
});
const ours = 'Only for our team. Nobody else sees it.';
/** The fields of each step; the ones with a part of their own in this form (map, type, subjects …) are not here. */
const QUICK: Partial<Record<QuickField, (kind: Kind) => Quick[]>> = {
  phone: () => [tel('phone', 'Phone number', 'People see this number and call it.')],
  morePhones: (kind) =>
    kind === 'school'
      ? [
          {
            k: 'otherPhones',
            label: 'Other phone numbers',
            icon: Phone,
            placeholder: '07XX XXX XXX, 07XX XXX XXX',
            hint: 'Parents see these too. Put a comma between two numbers.',
          },
          tel('bursarPhone', 'Bursar’s phone', ours),
          tel('directorPhone', 'Director’s phone', ours),
        ]
      : [
          tel('registrarPhone', 'Registrar’s phone', ours),
          tel('vcPhone', 'Vice Chancellor’s phone', ours),
          tel('deanPhone', 'Dean’s phone', ours),
        ],
  whatsapp: () => [
    { ...tel('whatsapp', 'WhatsApp number', 'For the “Chat on WhatsApp” button.'), icon: MessageCircle },
  ],
  email: () => [
    { k: 'email', label: 'Email', icon: Mail, type: 'email', placeholder: 'office@yourschool.ug' },
  ],
  website: () => [{ k: 'website', label: 'Website', icon: Globe, placeholder: 'www.example.ug' }],
  address: () => [{ k: 'address', label: 'Address', icon: MapPin, placeholder: 'e.g. Plot 12, Gayaza Road' }],
  about: () => [
    {
      k: 'description',
      label: 'About',
      multiline: true,
      rows: 7,
      maxLength: 4000,
      hint: 'What makes you different? 150+ characters.',
    },
  ],
  founded: () => [
    {
      k: 'foundedYear',
      label: 'Year founded',
      icon: CalendarDays,
      inputMode: 'numeric',
      placeholder: 'e.g. 1995',
    },
  ],
  faith: () => [{ k: 'religion', label: 'Faith', icon: Church, as: 'select', options: FAITH_OPTIONS }],
  ownership: () => [
    { k: 'ownership', label: 'Ownership', icon: Landmark, as: 'select', options: OWNERSHIP_OPTIONS },
  ],
  category: (kind) => [
    {
      k: 'category',
      label: 'Category',
      icon: Users,
      as: 'select',
      options: kind === 'school' ? CATEGORY_OPTIONS : instituteOptions('category'),
    },
  ],
  curriculum: () => [
    { k: 'curriculum', label: 'Curriculum', icon: BookOpen, as: 'select', options: CURRICULUM_OPTIONS },
  ],
  country: () => [{ k: 'country', label: 'Country', icon: Flag, as: 'select', options: opts(COUNTRIES) }],
  name: (kind) => [
    {
      k: 'name',
      label: kind === 'school' ? 'School name' : 'Institution name',
      icon: kind === 'school' ? School : Building2,
      maxLength: 120,
    },
  ],
  shortName: () => [{ k: 'shortName', label: 'Short name', placeholder: 'e.g. LSU' }],
  bursaries: () => [
    { k: 'bursariesNote', label: 'Bursaries', icon: HandCoins, placeholder: 'e.g. Half bursaries' },
  ],
  unebCentre: () => [
    { k: 'unebCentreNo', label: 'UNEB centre number', icon: Hash, placeholder: 'e.g. U0512' },
  ],
  unebRanking: () => [
    { k: 'unebRanking', label: 'UNEB ranking', icon: Trophy, placeholder: 'e.g. 12th in the district' },
  ],
  awards: () => [
    {
      k: 'awards',
      label: 'Awards',
      as: 'tags',
      placeholder: 'e.g. Bachelors',
      suggestions: AWARD_SUGGESTIONS,
    },
  ],
  units: () => [
    {
      k: 'academicUnits',
      label: 'Academic units',
      as: 'tags',
      placeholder: 'e.g. Engineering',
      suggestions: FACULTIES.map((x) => x.name),
    },
  ],
  students: () => [
    { k: 'studentsCount', label: 'Number of students', icon: Users, inputMode: 'numeric' },
    { k: 'hostels', label: 'We have hostels', as: 'toggle' },
  ],
  accreditation: () => [
    {
      k: 'accreditationNo',
      label: 'Accreditation number (NCHE)',
      icon: Hash,
      hint: 'Shown after our check.',
    },
  ],
};
/** What the steps with a part of their own change: their mistakes show in the pop-up. */
const OWN: Partial<Record<QuickField, string[]>> = {
  map: ['lat', 'lng'],
  type: ['type', 'instituteType', 'levels'],
  district: ['districtSlug'],
  facilities: ['facilities', 'otherFacilities'],
  subjects: [
    'subjectsOLevel',
    'combinationsALevel',
    'combinationsArts',
    'combType',
    'vocationalStatus',
    'vocationalSubjects',
  ],
};

/** The levels that follow from what is chosen in the form; none until there is a type. */
const levelsOf = (f: Form): SchoolLevel[] =>
  f.type
    ? levelsOfType(f.type as SchoolType, {
        levels: (f.levels as SchoolLevel[]) ?? [],
        combinations: [...toList(f.combinationsScience), ...toList(f.combinationsArts)],
        combType: f.combType as string,
      })
    : [];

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
  head,
  only,
}: {
  /** In the pop-up of a step on the home page: just this answer. The rest is sent as it is saved. */
  only?: QuickField;
  kind: Kind;
  initial?: Record<string, unknown>;
  mode: 'create' | 'edit' | 'admin';
  onSaved: (created?: { id: string; slug: string; name: string }) => void;
  /** Admin: the fees, step 2 of the school form (owner, 2026-12-28: above the bursaries), and what they add to the request. */
  extra?: (school: { levels: SchoolLevel[]; boardingType: string }) => React.ReactNode;
  extraPayload?: () => Record<string, unknown>;
  /** Schools: logo and number, at the top of the form. */
  head?: React.ReactNode;
  /** Schools: the current plan, to explain sections parents don't see yet. */
  plan?: 'FREE' | 'STANDARD' | 'FEATURED';
}) {
  const lists = useApi<{
    districts: { slug: string; name: string }[];
    facilities: { slug: string; name: string }[];
  }>('/lists');
  const toForm = (init?: Record<string, unknown>) => {
    const start = { ...EMPTY[kind], ...(init ?? {}) } as Form;
    // One list is saved, with which of them are Arts; the form has a box for each (owner, 2026-12-29).
    if (Array.isArray(start.combinationsALevel)) {
      const arts = (start.combinationsArts as string[]) || [];
      start.combinationsScience = (start.combinationsALevel as string[]).filter((c) => !arts.includes(c));
      delete start.combinationsALevel;
    }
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
    ...Object.fromEntries(LIST_FIELDS.filter((k) => k in f).map((k) => [k, toList(f[k])])),
    ...(kind === 'school'
      ? {
          combinationsALevel: [...toList(f.combinationsScience), ...toList(f.combinationsArts)],
          combType: combTypeOf(
            toList(f.combinationsScience).length,
            toList(f.combinationsArts).length,
            f.combType,
          ),
          // An answer from before the lists changed (e.g. mixed boarding) stays until another is chosen.
          ...(f.curriculum ? { curricula: undefined } : {}),
          ...(f.category ? { boardingType: undefined, gender: undefined } : {}),
        }
      : {
          foundedYear: typeof f.foundedYear === 'string' ? num(f.foundedYear) : f.foundedYear,
          studentsCount: typeof f.studentsCount === 'string' ? num(f.studentsCount) : f.studentsCount,
        }),
  });

  const boardingType = f.category
    ? categoryParts(f.category as SchoolCategory).boardingType
    : String(f.boardingType || 'BOTH');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDone(null);
    // Same rules as the API (shared zod schema), so mistakes show before sending.
    const check = (kind === 'school' ? schoolProfileSchema : institutionProfileSchema).safeParse(payload());
    if (!check.success) {
      setClientErrors(Object.fromEntries(check.error.issues.map((i) => [i.path.join('.'), i.message])));
      // In the pop-up the wrong answer may be one that is not on the screen: say which.
      const here = only ? (OWN[only] ?? QUICK[only]?.(kind).map((q) => q.k) ?? []) : [];
      const wrong = check.error.issues.find((i) => !here.includes(String(i.path[0])));
      setError(
        !only
          ? 'Please check the highlighted fields.'
          : wrong
            ? `${wrong.message} (${label(String(wrong.path[0]))}, in the details of your page)`
            : null,
      );
      return;
    }
    setClientErrors({});
    if (mode === 'admin') {
      const created = await run(() =>
        api<{ id: string; slug: string }>(kind === 'school' ? '/admin/schools' : '/admin/institutions', {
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
  const mapPart = (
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
        <Picker lat={f.lat} lng={f.lng} onChange={(lat, lng) => setF((prev) => ({ ...prev, lat, lng }))} />
      </div>
      <p className="text-xs text-muted">Put the pin on your gate.</p>
      {(errors.lat || errors.lng) && <p className="text-sm text-bad">The location must be inside Uganda.</p>}
    </div>
  );
  const instituteType = (
    <SelectField
      label="Type"
      icon={GraduationCap}
      value={f.instituteType as string}
      onChange={(v) =>
        setF((prev) => ({
          ...prev,
          instituteType: v,
          type: (v && institutionGroup(v as InstituteType)) || prev.type,
        }))
      }
      options={instituteOptions('type')}
      placeholder="Choose…"
      error={errors.instituteType ?? errors.type}
    />
  );
  if (only) {
    const parts = { f, set, errors };
    return (
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormAlert>{error}</FormAlert>
        {only === 'map' && mapPart}
        {only === 'facilities' && <Facilities {...parts} facilities={lists.data?.facilities ?? []} />}
        {only === 'subjects' && <Subjects {...parts} />}
        {only === 'type' && (kind === 'school' ? <SchoolType {...parts} /> : instituteType)}
        {only === 'district' && (
          <SelectField
            label="District"
            icon={MapPin}
            value={f.districtSlug}
            onChange={set('districtSlug')}
            error={errors.districtSlug}
            placeholder="Choose…"
            options={(lists.data?.districts ?? []).map((d) => ({ value: d.slug, label: d.name }))}
          />
        )}
        {QUICK[only]?.(kind).map((q, i) => (
          <QuickInput key={q.k} q={q} {...parts} first={i === 0} />
        ))}
        <Button type="submit" className="w-full" disabled={pending || !dirty}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </form>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-3.5" noValidate>
      <SectionJump watch={kind} />
      <FormAlert>{error}</FormAlert>
      {kind === 'school' && (
        <SchoolParts
          fees={extra?.({ levels: levelsOf(f), boardingType })}
          f={f}
          set={set}
          errors={errors}
          plan={plan}
          head={head}
          districts={lists.data?.districts ?? []}
          facilities={lists.data?.facilities ?? []}
        />
      )}
      {kind === 'institution' && (
        <FormSection icon={FileText} step={1} title="Basics">
          <div className="grid gap-x-3 gap-y-4 md:grid-cols-2">
            <TextField
              label={`${name} name`}
              value={f.name}
              onChange={set('name')}
              error={errors.name}
              className="md:col-span-2"
              icon={Building2}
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
            {instituteType}
            {(
              [
                ['category', 'Category', Award, instituteOptions('category')],
                ['ownership', 'Ownership', Landmark, [...OWNERSHIP_OPTIONS]],
                ['country', 'Country', Flag, opts(COUNTRIES)],
              ] as const
            ).map(([k, text, icon, options]) => (
              <SelectField
                key={k}
                label={text}
                icon={icon}
                value={f[k] as string}
                onChange={set(k)}
                options={[...options]}
                placeholder="Choose…"
                error={errors[k]}
              />
            ))}
            <TagField
              label="Awards"
              value={f.awards as string}
              onChange={set('awards')}
              error={errors.awards}
              placeholder="e.g. Bachelors"
              suggestions={[...AWARD_SUGGESTIONS]}
            />
            <TagField
              label="Academic units"
              value={f.academicUnits as string}
              onChange={set('academicUnits')}
              error={errors.academicUnits}
              placeholder="e.g. Engineering"
              suggestions={FACULTIES.map((x) => x.name)}
            />
            <TextField
              label="About"
              value={f.description}
              onChange={set('description')}
              error={errors.description}
              multiline
              rows={6}
              className="md:col-span-2"
              hint="What makes you different? 150+ characters."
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
              suffix="students"
            />
            <TextField
              label="Accreditation number (NCHE)"
              value={f.accreditationNo as string}
              onChange={set('accreditationNo')}
              error={errors.accreditationNo}
              icon={Hash}
              hint="Shown after our check."
            />
            {kind === 'institution' && (
              <Toggle label="We have hostels" checked={Boolean(f.hostels)} onChange={set('hostels')} />
            )}
          </div>
        </FormSection>
      )}

      <FormSection
        icon={MapPin}
        tone="orange"
        step={kind === 'school' ? (extra ? 5 : 4) : 2}
        title={kind === 'school' ? 'Contact info' : 'Contact & location'}
      >
        {kind === 'school' && plan && (
          <>
            <PlanGate
              plan={plan}
              feature="chat"
              compact
              title="WhatsApp chat button"
              text="One tap from your page."
            />
            <PlanGate
              plan={plan}
              feature="map"
              compact
              title="Map on your school page"
              text="Pin your school anyway, for “Near me” search."
            />
          </>
        )}
        <div className="grid gap-x-3 gap-y-4 md:grid-cols-2">
          <TextField
            label={kind === 'school' ? 'Head teacher’s phone' : 'Inquiries phone'}
            hint={kind === 'school' ? 'Parents see this one.' : 'Students see this one.'}
            icon={Phone}
            type="tel"
            inputMode="tel"
            value={f.phone}
            onChange={set('phone')}
            error={errors.phone}
            placeholder="07XX XXX XXX"
          />
          {kind === 'school' && (
            <TextField
              label="Other phone numbers"
              hint="Parents see these too. Put a comma between two numbers."
              icon={Phone}
              type="text"
              inputMode="text"
              value={f.otherPhones as string}
              onChange={set('otherPhones')}
              error={errors.otherPhones}
              placeholder="07XX XXX XXX, 07XX XXX XXX"
            />
          )}
          {(kind === 'school'
            ? [
                ['bursarPhone', 'Bursar’s phone'],
                ['directorPhone', 'Director’s phone'],
              ]
            : [
                ['registrarPhone', 'Registrar’s phone'],
                ['vcPhone', 'Vice Chancellor’s phone'],
                ['deanPhone', 'Dean’s phone'],
              ]
          ).map(([k = '', text = '']) => (
            <TextField
              key={k}
              label={text}
              hint={`Only for our team. ${kind === 'school' ? 'Parents' : 'Students'} never see it.`}
              icon={Phone}
              type="tel"
              inputMode="tel"
              value={f[k] as string}
              onChange={set(k)}
              error={errors[k]}
              placeholder="07XX XXX XXX"
            />
          ))}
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
              hint="For the “Chat on WhatsApp” button."
            />
          )}
          <TextField
            label={kind === 'school' ? 'School email' : 'Email'}
            type="email"
            icon={Mail}
            placeholder="office@yourschool.ug"
            value={f.email}
            onChange={set('email')}
            error={errors.email}
          />
          <TextField
            label={kind === 'school' ? 'School website' : 'Website'}
            icon={Globe}
            value={f.website}
            onChange={set('website')}
            error={errors.website}
            placeholder="www.example.ug"
          />
          {kind === 'institution' && (
            <SelectField
              label="District"
              icon={MapPin}
              value={f.districtSlug}
              onChange={set('districtSlug')}
              error={errors.districtSlug}
              placeholder="Choose…"
              options={(lists.data?.districts ?? []).map((d) => ({ value: d.slug, label: d.name }))}
            />
          )}
          <TextField
            label={kind === 'school' ? 'Address' : 'Address / directions'}
            icon={MapPin}
            value={f.address}
            onChange={set('address')}
            error={errors.address}
            className="md:col-span-2"
            placeholder="e.g. Plot 12, Gayaza Road, near the Total station"
          />
        </div>
        {mapPart}
      </FormSection>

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
              'Save and go live'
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

/** The parts only a school has, in the order of the owner's Access form (2026-12-28; packages/shared/src/school-fields.ts). */
function SchoolParts({
  f,
  set,
  errors,
  plan,
  head,
  districts,
  facilities,
  fees,
}: {
  f: Form;
  set: (k: string) => (v: unknown) => void;
  errors: Record<string, string | undefined>;
  plan?: 'FREE' | 'STANDARD' | 'FEATURED';
  head?: React.ReactNode;
  /** Between "School" and "Bursaries & UNEB". */
  fees?: React.ReactNode;
  districts: { slug: string; name: string }[];
  /** To tick, by the school's team and the super admin (owner, 2026-12-30). */
  facilities: { slug: string; name: string }[];
}) {
  const select = (
    k: string,
    text: string,
    icon: LucideIcon,
    options: readonly { value: string; label: string }[],
    placeholder = 'Choose…',
  ) => (
    <SelectField
      label={text}
      icon={icon}
      value={f[k] as string}
      onChange={set(k)}
      options={[...options]}
      placeholder={placeholder}
      error={errors[k]}
    />
  );
  const field = (k: string, text: string, icon: LucideIcon, placeholder: string, className?: string) => (
    <TextField
      label={text}
      icon={icon}
      value={f[k] as string}
      onChange={set(k)}
      error={errors[k]}
      placeholder={placeholder}
      className={className}
    />
  );
  return (
    <>
      <FormSection icon={School} step={1} title="School">
        {head}
        <div className="grid gap-x-3 gap-y-4 md:grid-cols-2">
          <TextField
            label="School name"
            value={f.name}
            onChange={set('name')}
            error={errors.name}
            className="md:col-span-2"
            icon={School}
            maxLength={120}
            required
          />
          {select('type', 'Type', GraduationCap, opts(SCHOOL_TYPES))}
          {select(
            'category',
            'Category',
            Users,
            CATEGORY_OPTIONS,
            // Saved before the list changed, e.g. "Mixed Boarding": shown until another is chosen.
            f.gender && f.boardingType && !f.category
              ? categoryLabel(String(f.gender), String(f.boardingType))
              : undefined,
          )}
          <Levels f={f} set={set} errors={errors} />
          {select('religion', 'Faith', Church, FAITH_OPTIONS)}
          {select('curriculum', 'Curriculum', BookOpen, CURRICULUM_OPTIONS)}
          {select(
            'districtSlug',
            'District',
            MapPin,
            districts.map((d) => ({ value: d.slug, label: d.name })),
          )}
          {select('ownership', 'Ownership', Landmark, OWNERSHIP_OPTIONS)}
          {select('country', 'Country', Flag, opts(COUNTRIES))}
        </div>
        <Facilities f={f} set={set} errors={errors} facilities={facilities} />
      </FormSection>

      {fees}

      <FormSection icon={Award} tone="blue" step={fees ? 3 : 2} title="Bursaries & UNEB">
        <div className="grid gap-x-3 gap-y-4 md:grid-cols-2">
          {field('bursariesNote', 'Bursaries', HandCoins, 'e.g. Half bursaries', 'md:col-span-2')}
          {field('unebCentreNo', 'UNEB centre number', Hash, 'e.g. U0512')}
          {field('unebRanking', 'UNEB ranking', Trophy, 'e.g. 12th in the district')}
        </div>
      </FormSection>

      <FormSection
        icon={BookOpen}
        tone="purple"
        step={fees ? 4 : 3}
        title="Subjects"
        description="Type and press Enter, or tap one."
      >
        <PlanGate
          plan={plan ?? 'FEATURED'}
          feature="subjects"
          title="Show your subjects"
          text="What you saved stays saved."
        >
          <Subjects f={f} set={set} errors={errors} />
        </PlanGate>
      </FormSection>
    </>
  );
}

/** What the parts of the form share. */
interface PartProps {
  f: Form;
  set: (k: string) => (v: unknown) => void;
  errors: Record<string, string | undefined>;
}

/** One field of a step in the pop-up. */
function QuickInput({ q, f, set, errors, first }: PartProps & { q: Quick; first: boolean }) {
  const value = f[q.k] as string;
  if (q.as === 'toggle') return <Toggle label={q.label} checked={Boolean(value)} onChange={set(q.k)} />;
  const common = { label: q.label, value, onChange: set(q.k), error: errors[q.k] };
  if (q.as === 'select')
    return <SelectField {...common} icon={q.icon} options={[...q.options]} placeholder="Choose…" />;
  if (q.as === 'tags')
    return <TagField {...common} placeholder={q.placeholder} suggestions={q.suggestions} />;
  const { k: _k, as: _as, ...rest } = q;
  return <TextField {...rest} {...common} autoFocus={first} />;
}

/** Asked only for a type that can have several. */
function Levels({ f, set, errors }: PartProps) {
  if (!typeAsksLevels(f.type as string)) return null;
  return (
    <div className="md:col-span-2">
      <CheckGroup
        legend="Which levels do you teach?"
        columns={4}
        options={opts(SCHOOL_LEVELS)}
        value={(f.levels as string[]) ?? []}
        onChange={set('levels')}
        error={errors.levels}
      />
    </div>
  );
}

function SchoolType(p: PartProps) {
  return (
    <div className="grid gap-4">
      <SelectField
        label="Type"
        icon={GraduationCap}
        value={p.f.type as string}
        onChange={p.set('type')}
        options={opts(SCHOOL_TYPES)}
        placeholder="Choose…"
        error={p.errors.type}
      />
      <Levels {...p} />
    </div>
  );
}

function Facilities({
  f,
  set,
  errors,
  facilities,
}: PartProps & { facilities: { slug: string; name: string }[] }) {
  const ticked = (f.facilities as string[]) ?? [];
  /** One that is in the list is ticked there, not added a second time. */
  const addOther = (v: string) => {
    const inList = (name: string) => facilities.find((x) => x.name.toLowerCase() === name.toLowerCase());
    const names = toList(v);
    const found = names.flatMap((n) => inList(n)?.slug ?? []);
    if (found.length) set('facilities')([...new Set([...ticked, ...found])]);
    set('otherFacilities')(names.filter((n) => !inList(n)).join(', '));
  };
  return (
    <>
      {facilities.length > 0 && (
        <CheckGroup
          legend="Facilities"
          columns={3}
          options={facilities.map((x) => ({ value: x.slug, label: x.name, icon: featureIcon(x.name) }))}
          value={ticked}
          onChange={set('facilities')}
          error={errors.facilities}
        />
      )}
      <TagField
        label="Other facilities"
        value={f.otherFacilities as string}
        onChange={addOther}
        error={errors.otherFacilities}
        placeholder="e.g. Chess room"
        hint="Not in the list? Type it and press Enter."
      />
    </>
  );
}

function Subjects({ f, set, errors }: PartProps) {
  // A primary school has just "Subjects"; until a type is chosen the box reads O-Level.
  const levels = levelsOf(f);
  const oLevel = !levels.length || levels.includes('O_LEVEL');
  // Not for a nursery or primary school, unless something is saved there.
  const aLevel =
    !levels.length ||
    levels.some((l) => l === 'O_LEVEL' || l === 'A_LEVEL') ||
    Boolean(f.combinationsScience || f.combinationsArts || (f.combType && f.combType !== 'NOT_APPLICABLE'));
  const select = (k: string, text: string, icon: LucideIcon, options: Options) => (
    <SelectField
      label={text}
      icon={icon}
      value={f[k] as string}
      onChange={set(k)}
      options={[...options]}
      placeholder="Choose…"
      error={errors[k]}
    />
  );
  return (
    <>
      {/* One block per level, never mixed (owner, 2026-12-28). */}
      <div className="space-y-4">
        <SubjectBlock
          icon={BookOpen}
          title={oLevel ? 'O-Level' : 'Subjects'}
          text={oLevel ? 'S1 to S4' : undefined}
        >
          <TagField
            label={oLevel ? 'O-Level subjects' : 'Subjects taught'}
            value={f.subjectsOLevel as string}
            onChange={set('subjectsOLevel')}
            error={errors.subjectsOLevel}
            className="md:col-span-2"
            placeholder="e.g. Chemistry"
            suggestions={SUGGEST.subjectsOLevel}
          />
        </SubjectBlock>
        {aLevel && (
          <SubjectBlock icon={GraduationCap} title="A-Level" text="S5 and S6">
            {/* Asked only while both boxes are empty: they say it themselves (combTypeOf). */}
            {!f.combinationsScience &&
              !f.combinationsArts &&
              select('combType', 'A-Level combination type', GraduationCap, opts(COMB_TYPES))}
            {/* Sciences and Arts: a box and a colour each, never mixed (owner, 2026-12-29). */}
            <CombinationBox icon={FlaskConical} title="Sciences" color="#0369a1" className="md:col-start-1">
              <TagField
                label="Sciences combinations"
                value={f.combinationsScience as string}
                onChange={set('combinationsScience')}
                error={errors.combinationsALevel}
                placeholder="e.g. PCM"
                suggestions={SUGGEST.combinationsScience}
              />
            </CombinationBox>
            <CombinationBox icon={Palette} title="Arts" color="#c2410c">
              <TagField
                label="Arts combinations"
                value={f.combinationsArts as string}
                onChange={set('combinationsArts')}
                error={errors.combinationsArts}
                placeholder="e.g. HEG"
                suggestions={SUGGEST.combinationsArts}
              />
            </CombinationBox>
          </SubjectBlock>
        )}
        <SubjectBlock icon={Wrench} title="Vocational" text="Hands-on skills">
          {select('vocationalStatus', 'Vocational status', Wrench, opts(VOCATIONAL_STATUSES))}
          <TagField
            label="Vocational subjects"
            value={f.vocationalSubjects as string}
            onChange={set('vocationalSubjects')}
            error={errors.vocationalSubjects}
            placeholder="e.g. Carpentry"
            suggestions={SUGGEST.vocationalSubjects}
          />
        </SubjectBlock>
      </div>
    </>
  );
}

/** Sciences or Arts inside A-Level: a card with its own colour, icon and name. */
function CombinationBox({
  icon: Icon,
  title,
  color,
  className,
  children,
}: {
  icon: LucideIcon;
  title: string;
  color: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={cn('comb-box rounded-[16px] border-t-4 p-4', className)}
      style={{ '--c': color } as React.CSSProperties}
    >
      <h4 className="mb-3 flex items-center gap-2.5 text-[17px] font-bold text-ink">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[var(--c)] text-white">
          <Icon className="size-5" aria-hidden />
        </span>
        {title}
      </h4>
      {children}
    </section>
  );
}

/** One level inside "Subjects": its own box with a heading, so O-Level and A-Level are never mixed up. */
function SubjectBlock({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon: LucideIcon;
  title: string;
  text?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="rounded-[18px] bg-[color-mix(in_srgb,currentColor_5%,transparent)] p-4"
    >
      <h3 className="mb-4 flex flex-wrap items-center gap-x-2 text-[17px] font-bold text-ink">
        <Icon className="size-5 shrink-0" aria-hidden /> {title}
        {text && <span className="text-[14px] font-normal text-muted">{text}</span>}
      </h3>
      <div className="grid gap-x-3 gap-y-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

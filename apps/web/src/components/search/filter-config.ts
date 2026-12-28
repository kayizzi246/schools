import {
  AWARD_LEVELS,
  BOARDING_TYPES,
  CLASS_LABELS,
  CURRICULA,
  FAITH_OPTIONS,
  FACULTIES,
  GENDERS,
  INSTITUTION_TYPES,
  instituteOptions,
  INTAKES,
  label,
  MATERIAL_LEVELS,
  MATERIAL_TYPES,
  PROVIDER_TYPES,
  OWNERSHIP_OPTIONS,
  SCHOOL_LEVELS,
  SCHOOL_TYPES,
  STUDY_MODES,
  type Category,
} from '@edu/shared';
import { ugx } from '@/lib/format';

export type Opt = { value: string; label: string };
export type FilterDef =
  | {
      kind: 'multi';
      key: string;
      label: string;
      options: Opt[] | 'districts' | 'subjects';
      collapsed?: boolean;
    }
  | { kind: 'single'; key: string; label: string; options: Opt[]; collapsed?: boolean }
  | {
      kind: 'range';
      keys: [string, string];
      label: string;
      unit: 'ugx' | 'year';
      step: number;
      placeholder: [string, string];
    }
  | { kind: 'bool'; key: string; label: string }
  | { kind: 'radius'; key: 'radiusKm'; label: string };

const o = (vals: readonly string[]): Opt[] => vals.map((v) => ({ value: v, label: label(v) }));
const ratings: Opt[] = [
  { value: '3', label: '3★ and up' },
  { value: '4', label: '4★ and up' },
  { value: '4.5', label: '4.5★ and up' },
];

export const FILTERS: Record<Category, FilterDef[]> = {
  schools: [
    { kind: 'multi', key: 'level', label: 'Level', options: o(SCHOOL_LEVELS) },
    { kind: 'multi', key: 'schoolType', label: 'Type of school', options: o(SCHOOL_TYPES) },
    { kind: 'multi', key: 'district', label: 'Location', options: 'districts' },
    { kind: 'radius', key: 'radiusKm', label: 'Distance' },
    {
      kind: 'range',
      keys: ['feesMin', 'feesMax'],
      label: 'Fees per term (UGX)',
      unit: 'ugx',
      step: 50_000,
      placeholder: ['Min', 'Max'],
    },
    { kind: 'single', key: 'boarding', label: 'Day or boarding', options: o(BOARDING_TYPES) },
    { kind: 'single', key: 'gender', label: 'Gender', options: o(GENDERS) },
    { kind: 'multi', key: 'curriculum', label: 'Curriculum', options: o(CURRICULA) },
    { kind: 'multi', key: 'religion', label: 'Religion', options: [...FAITH_OPTIONS], collapsed: true },
    {
      kind: 'multi',
      key: 'ownership',
      label: 'Ownership',
      options: [...OWNERSHIP_OPTIONS],
      collapsed: true,
    },
    { kind: 'single', key: 'ratingMin', label: 'Rating', options: ratings },
  ],
  institutions: [
    { kind: 'multi', key: 'type', label: 'Institution type', options: o(INSTITUTION_TYPES) },
    {
      kind: 'multi',
      key: 'instituteType',
      label: 'Exact type',
      options: instituteOptions('type'),
      collapsed: true,
    },
    {
      kind: 'multi',
      key: 'awarding',
      label: 'Awarding category',
      options: instituteOptions('category'),
      collapsed: true,
    },
    {
      kind: 'multi',
      key: 'courseCategory',
      label: 'Course category',
      options: instituteOptions('course'),
      collapsed: true,
    },
    {
      kind: 'multi',
      key: 'ownership',
      label: 'Ownership',
      options: [...OWNERSHIP_OPTIONS],
      collapsed: true,
    },
    { kind: 'multi', key: 'award', label: 'Award', options: o(AWARD_LEVELS) },
    {
      kind: 'multi',
      key: 'faculty',
      label: 'Field / faculty',
      options: FACULTIES.map((f) => ({ value: f.slug, label: f.name })),
    },
    { kind: 'multi', key: 'mode', label: 'Study mode', options: o(STUDY_MODES) },
    { kind: 'multi', key: 'intake', label: 'Intake', options: o(INTAKES) },
    {
      kind: 'range',
      keys: ['tuitionMin', 'tuitionMax'],
      label: 'Tuition per semester (UGX)',
      unit: 'ugx',
      step: 100_000,
      placeholder: ['Min', 'Max'],
    },
    {
      kind: 'single',
      key: 'durationMax',
      label: 'Duration',
      options: [
        { value: '6', label: 'Up to 6 months' },
        { value: '12', label: 'Up to 1 year' },
        { value: '24', label: 'Up to 2 years' },
        { value: '36', label: 'Up to 3 years' },
        { value: '48', label: 'Up to 4 years' },
      ],
    },
    { kind: 'multi', key: 'district', label: 'Location', options: 'districts', collapsed: true },
    { kind: 'radius', key: 'radiusKm', label: 'Distance' },
    { kind: 'bool', key: 'accredited', label: 'Accredited only' },
    { kind: 'bool', key: 'hostels', label: 'Has hostels' },
    { kind: 'single', key: 'ratingMin', label: 'Rating', options: ratings },
  ],
  materials: [
    { kind: 'multi', key: 'level', label: 'Level', options: o(MATERIAL_LEVELS) },
    {
      kind: 'multi',
      key: 'class',
      label: 'Class',
      options: [
        ...CLASS_LABELS.PRIMARY,
        ...CLASS_LABELS.O_LEVEL,
        ...CLASS_LABELS.A_LEVEL,
        ...CLASS_LABELS.TERTIARY,
      ].map((c) => ({ value: c, label: c })),
      collapsed: true,
    },
    { kind: 'multi', key: 'subject', label: 'Subject', options: 'subjects' },
    { kind: 'multi', key: 'type', label: 'Type', options: o(MATERIAL_TYPES) },
    { kind: 'multi', key: 'curriculum', label: 'Curriculum', options: o(['UNEB', 'CAMBRIDGE', 'OTHER']) },
    {
      kind: 'single',
      key: 'price',
      label: 'Price',
      options: [
        { value: 'FREE', label: 'Free' },
        { value: 'PAID', label: 'Paid' },
      ],
    },
    {
      kind: 'range',
      keys: ['priceMin', 'priceMax'],
      label: 'Price range (UGX)',
      unit: 'ugx',
      step: 1000,
      placeholder: ['Min', 'Max'],
    },
    { kind: 'multi', key: 'providerType', label: 'Provider', options: o(PROVIDER_TYPES), collapsed: true },
    { kind: 'single', key: 'ratingMin', label: 'Rating', options: ratings },
    {
      kind: 'range',
      keys: ['yearMin', 'yearMax'],
      label: 'Exam year (past papers)',
      unit: 'year',
      step: 1,
      placeholder: ['From', 'To'],
    },
  ],
};

export const RADII = [2, 5, 10, 25, 50];

/** Human label for an active filter chip. */
export function chipLabel(
  key: string,
  value: string,
  lookup: (key: string, value: string) => string | undefined,
): string {
  const n = Number(value);
  switch (key) {
    case 'feesMin':
    case 'tuitionMin':
    case 'priceMin':
      return `From ${ugx(n)}`;
    case 'feesMax':
    case 'tuitionMax':
    case 'priceMax':
      return `Up to ${ugx(n)}`;
    case 'yearMin':
      return `From ${value}`;
    case 'yearMax':
      return `Until ${value}`;
    case 'radiusKm':
      return `Within ${value} km`;
    case 'ratingMin':
      return `${value}★ and up`;
    case 'durationMax':
      return `Up to ${n % 12 === 0 ? `${n / 12} yr` : `${n} months`}`;
    case 'accredited':
      return 'Accredited';
    case 'hostels':
      return 'Hostels';
    case 'where':
      return value.replace(/\b\w/g, (c) => c.toUpperCase());
    default:
      return lookup(key, value) ?? label(value);
  }
}

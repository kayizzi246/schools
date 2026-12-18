import { z } from 'zod';
import {
  AWARD_LEVELS,
  BOARDING_TYPES,
  BURSARY_COVERS,
  BURSARY_LEVELS,
  CURRICULA,
  GENDERS,
  INSTITUTION_TYPES,
  INTAKES,
  MATERIAL_LEVELS,
  MATERIAL_TYPES,
  PROVIDER_TYPES,
  ACTIVITY_KINDS,
  EXAM_KINDS,
  RELIGIONS,
  SCHOOL_LEVELS,
  SCHOOL_OWNERSHIPS,
  STUDY_MODES,
} from './constants';
import { phoneSchema } from './schemas';

/** Schemas for the school / institution / provider / admin dashboards (shared by web forms and API pipes). */

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));
const optInt = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
    z.number().int().min(min).max(max).nullable(),
  );
const ugx = (max: number) => z.coerce.number().int('Whole shillings only').min(0).max(max);
const optUrl = z
  .string()
  .trim()
  .max(200)
  .optional()
  .nullable()
  .transform((v) => (v ? (/^https?:\/\//.test(v) ? v : `https://${v}`) : null))
  .pipe(z.string().url('Enter a valid website').nullable());
const optEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))
  .pipe(z.string().email('Enter a valid email').nullable());
const optPhone = z
  .string()
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))
  .pipe(phoneSchema.nullable());
const coord = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
    z.number().min(min).max(max).nullable(),
  );

/** A list of short names (subjects, combinations): trimmed, blanks and repeats dropped. */
const names = (max: number) =>
  z
    .array(z.string().trim().max(60))
    .max(max)
    .default([])
    .transform((xs) => [...new Set(xs.filter(Boolean))]);

const listingBase = {
  name: z.string().trim().min(3, 'Enter the full name').max(120),
  description: optText(4000),
  address: optText(200),
  districtSlug: z.string().min(2).max(60),
  lat: coord(-1.6, 4.3), // Uganda bounding box
  lng: coord(29.5, 35.1),
  phone: optPhone,
  email: optEmail,
  website: optUrl,
  whatsapp: optPhone,
  foundedYear: optInt(1850, 2100),
  studentsCount: optInt(0, 200_000),
};

export const schoolProfileSchema = z.object({
  ...listingBase,
  levels: z.array(z.enum(SCHOOL_LEVELS)).min(1, 'Pick at least one level'),
  boardingType: z.enum(BOARDING_TYPES),
  gender: z.enum(GENDERS),
  curricula: z.array(z.enum(CURRICULA)).min(1, 'Pick at least one curriculum'),
  religion: z.enum(RELIGIONS).nullable().optional(),
  registrationNo: optText(60),
  ownership: z.enum(SCHOOL_OWNERSHIPS).nullable().optional(),
  facilities: z.array(z.string().max(60)).max(40).default([]),
  subjectsOLevel: names(40),
  combinationsALevel: names(40),
  vocationalSubjects: names(30),
});
export type SchoolProfileInput = z.infer<typeof schoolProfileSchema>;

export const institutionProfileSchema = z.object({
  ...listingBase,
  shortName: optText(20),
  type: z.enum(INSTITUTION_TYPES),
  accreditationNo: optText(60),
  hostels: z.boolean().default(false),
});
export type InstitutionProfileInput = z.infer<typeof institutionProfileSchema>;

export const feeRowSchema = z.object({
  classLabel: z.string().trim().min(1).max(60),
  boardingType: z.enum(['DAY', 'BOARDING'] as const),
  tuitionUGX: ugx(20_000_000),
  requirementsUGX: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : v),
    ugx(20_000_000).nullable(),
  ),
});
export const feesSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  fees: z.array(feeRowSchema).min(1, 'Add at least one class').max(60),
});
export type FeesInput = z.infer<typeof feesSchema>;

/**
 * A school the super admin adds (one form, or one row of an uploaded PDF / Excel table). It goes live at once:
 * no owner, status VERIFIED (owner, 2026-12-18). Fees are optional: one row per class, for one year.
 */
export const adminSchoolSchema = schoolProfileSchema.extend({
  feeYear: z.coerce.number().int().min(2020).max(2100).optional(),
  fees: z.array(feeRowSchema).max(60).default([]),
});
export type AdminSchoolInput = z.infer<typeof adminSchoolSchema>;
/** Many at once, after the admin checked the upload preview. */
export const adminSchoolsImportSchema = z.object({
  schools: z.array(z.unknown()).min(1, 'Nothing to add').max(1000),
});

/** A bursary a school or institution offers; every save goes to a moderator before it is listed. */
export const bursarySchema = z
  .object({
    title: z.string().trim().min(5, 'Give the bursary a name').max(120),
    levels: z.array(z.enum(BURSARY_LEVELS)).min(1, 'Pick at least one level').max(4),
    cover: z.enum(BURSARY_COVERS),
    percentOff: optInt(1, 99),
    amountUGX: optInt(1_000, 100_000_000),
    places: optInt(1, 10_000),
    deadline: z
      .string()
      .date('Pick a date')
      .nullable()
      .optional()
      .or(z.literal('').transform(() => null)),
    eligibility: z.string().trim().min(20, 'Say who can apply (at least 20 characters)').max(2000),
    howToApply: z.string().trim().min(10, 'Say how to apply (at least 10 characters)').max(1500),
  })
  .refine((b) => b.cover === 'FULL' || b.percentOff !== null || b.amountUGX !== null, {
    path: ['percentOff'],
    message: 'For a partial bursary give the % of fees covered or an amount',
  })
  .transform((b) => (b.cover === 'FULL' ? { ...b, percentOff: null, amountUGX: null } : b));
export type BursaryInput = z.infer<typeof bursarySchema>;

/** Public bursaries directory filters (/bursaries?level=&district=&q=&page=). */
export const bursarySearchSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  level: z.enum(BURSARY_LEVELS).optional().catch(undefined),
  district: z.string().trim().max(60).optional().catch(undefined),
  cover: z.enum(BURSARY_COVERS).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(100).default(1).catch(1),
});
export type BursarySearch = z.infer<typeof bursarySearchSchema>;

export const admissionsSchema = z.object({
  items: z
    .array(
      z.object({
        classLabel: z.string().trim().min(1).max(60),
        requirements: optText(1000),
        interviewDate: z.string().date().nullable().optional(),
        reportingDate: z.string().date().nullable().optional(),
        placesLeft: optInt(0, 5000),
        year: z.coerce.number().int().min(2020).max(2100),
      }),
    )
    .max(30),
});
export type AdmissionsInput = z.infer<typeof admissionsSchema>;

/** People on the school page (head teacher, bursar …). photoKey: an uploaded "person" photo. */
export const personnelSchema = z.object({
  items: z
    .array(
      z.object({
        name: z.string().trim().min(2, 'Enter the name').max(80),
        title: z.string().trim().min(2, 'Enter the role, e.g. Head teacher').max(80),
        caption: optText(200),
        photoKey: z.string().max(300).nullable().optional(),
      }),
    )
    .max(30),
});
export type PersonnelInput = z.infer<typeof personnelSchema>;

/** Co-curricular activities (fee per term; empty = free) and games. */
export const activitiesSchema = z.object({
  items: z
    .array(
      z.object({
        kind: z.enum(ACTIVITY_KINDS),
        name: z.string().trim().min(2, 'Enter the name').max(60),
        feeUGX: z.preprocess(
          (v) => (v === '' || v === null || v === undefined || v === 0 || v === '0' ? null : v),
          ugx(5_000_000).nullable(),
        ),
      }),
    )
    .max(60),
});
export type ActivitiesInput = z.infer<typeof activitiesSchema>;

/** UNEB performance: first grades (Division 1 / principal passes) out of the candidates, per exam and year. */
export const resultsSchema = z.object({
  items: z
    .array(
      z
        .object({
          exam: z.enum(EXAM_KINDS),
          year: z.coerce.number().int().min(2000).max(2100),
          candidates: optInt(1, 20_000),
          firstGrades: z.coerce.number().int('Whole number').min(0).max(20_000),
        })
        .refine((r) => r.candidates === null || r.firstGrades <= r.candidates, {
          path: ['firstGrades'],
          message: 'Cannot be more than the candidates',
        }),
    )
    .max(40)
    .refine((xs) => new Set(xs.map((r) => `${r.exam}-${r.year}`)).size === xs.length, {
      message: 'Each exam and year only once',
    }),
});
export type ResultsInput = z.infer<typeof resultsSchema>;

export const programmeSchema = z.object({
  name: z.string().trim().min(3).max(160),
  code: optText(30),
  facultyName: optText(120),
  facultyField: z.string().max(40).nullable().optional(),
  awardLevel: z.enum(AWARD_LEVELS),
  durationMonths: z.coerce.number().int().min(1).max(96),
  studyModes: z.array(z.enum(STUDY_MODES)).min(1, 'Pick at least one study mode'),
  intakes: z.array(z.enum(INTAKES)).min(1, 'Pick at least one intake'),
  tuitionPerSemesterUGX: ugx(50_000_000),
  entryRequirements: optText(2000),
  description: optText(4000),
  careers: optText(1000),
});
export type ProgrammeInput = z.infer<typeof programmeSchema>;

export const campusSchema = z.object({
  name: z.string().trim().min(2).max(120),
  districtSlug: z.string().min(2).max(60),
  address: optText(200),
  lat: coord(-1.6, 4.3),
  lng: coord(29.5, 35.1),
  isMain: z.boolean().default(false),
});

export const staffInviteSchema = z.object({ name: z.string().trim().min(2).max(80), phone: phoneSchema });

export const UPLOAD_KINDS = {
  photo: { types: ['image/jpeg', 'image/png', 'image/webp'], maxMB: 8 },
  document: { types: ['application/pdf', 'image/jpeg', 'image/png'], maxMB: 10 },
  materialFile: { types: ['application/pdf', 'video/mp4'], maxMB: 500 },
  cover: { types: ['image/jpeg', 'image/png', 'image/webp'], maxMB: 4 },
  /** Personnel photos on the school page. */
  person: { types: ['image/jpeg', 'image/png', 'image/webp'], maxMB: 4 },
  /** Public school flier / prospectus (Premium plan): a PDF or a picture. */
  brochure: { types: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], maxMB: 10 },
  /** School / institution logo (no SVG: it could carry scripts). */
  logo: { types: ['image/png', 'image/jpeg', 'image/webp'], maxMB: 2 },
  /** School video (Premium plan), compressed after the upload. 100 MB is also Cloudflare's limit for one upload. */
  schoolVideo: {
    types: ['video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp', 'video/x-matroska'],
    maxMB: 100,
  },
} as const;
export type UploadKind = keyof typeof UPLOAD_KINDS;
export const uploadRequestSchema = z.object({
  kind: z.enum(['photo', 'document', 'materialFile', 'cover', 'person', 'brochure', 'logo', 'schoolVideo']),
  contentType: z.string().max(100),
  size: z.coerce.number().int().positive(),
  filename: z.string().max(200).default('file'),
});

export const materialSchema = z
  .object({
    title: z.string().trim().min(5).max(160),
    type: z.enum(MATERIAL_TYPES),
    level: z.enum(MATERIAL_LEVELS),
    classLabel: optText(30),
    subjectSlug: z.string().min(2).max(60),
    curriculum: z.enum(['UNEB', 'CAMBRIDGE', 'OTHER']),
    year: optInt(1990, 2100),
    description: z.string().trim().min(20, 'Describe what is inside (at least 20 characters)').max(4000),
    priceUGX: ugx(1_000_000),
    pages: optInt(1, 5000),
  })
  .refine((m) => m.priceUGX === 0 || m.priceUGX >= 500, {
    path: ['priceUGX'],
    message: 'Paid materials cost at least UGX 500',
  });
export type MaterialInput = z.infer<typeof materialSchema>;

export const providerProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  type: z.enum(PROVIDER_TYPES),
  bio: optText(1000),
  payoutMethod: z.enum(['MTN_MOMO', 'AIRTEL_MONEY', 'BANK']).nullable().optional(),
  payoutAccountName: optText(80),
  payoutNumber: optText(40),
});

export const payoutRequestSchema = z.object({ amountUGX: ugx(100_000_000) });

export const reasonSchema = z.object({
  reason: z.string().trim().min(5, 'Give a reason the owner can act on').max(1000),
});
export const decisionSchema = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('approve'), reason: z.string().max(1000).optional() }),
  z.object({
    decision: z.literal('reject'),
    reason: z.string().trim().min(5, 'Give a reason the owner can act on').max(1000),
  }),
  z.object({
    decision: z.literal('changes'),
    reason: z.string().trim().min(5, 'Say what needs to change').max(1000),
  }),
]);
export type DecisionInput = z.infer<typeof decisionSchema>;

/** Profile strength 0–100 with tips (shown in dashboards and used as a ranking signal). */
export interface StrengthInput {
  description?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  lat?: number | null;
  photos: number;
  hasCover: boolean;
  fees?: number; // schools: fee rows
  admissions?: number;
  facilities?: number;
  programmes?: number; // institutions
  documents: number;
  foundedYear?: number | null;
}
export function profileStrength(
  x: StrengthInput,
  kind: 'school' | 'institution',
): { score: number; tips: string[] } {
  const checks: [boolean, number, string][] = [
    [(x.description?.length ?? 0) >= 150, 15, 'Write a description of at least 150 characters'],
    [x.photos >= 3, 15, 'Add at least 3 photos'],
    [x.hasCover, 5, 'Choose a cover photo'],
    [Boolean(x.phone), 10, 'Add a phone number'],
    [Boolean(x.email), 5, 'Add an email address'],
    [Boolean(x.website), 5, 'Add your website'],
    [x.lat !== null && x.lat !== undefined, 10, 'Set your location on the map'],
    [x.documents > 0, 10, 'Upload your registration or licence document'],
    [Boolean(x.foundedYear), 5, 'Add the year you were founded'],
  ];
  if (kind === 'school') {
    checks.push(
      [(x.fees ?? 0) > 0, 10, 'Add fees for each class'],
      [(x.facilities ?? 0) >= 3, 5, 'Tick your facilities'],
      [(x.admissions ?? 0) > 0, 5, 'Add admissions information'],
    );
  } else {
    checks.push([(x.programmes ?? 0) >= 3, 20, 'Add your programmes (at least 3)']);
  }
  const total = checks.reduce((a, [, w]) => a + w, 0);
  const got = checks.reduce((a, [ok, w]) => a + (ok ? w : 0), 0);
  return { score: Math.round((got / total) * 100), tips: checks.filter(([ok]) => !ok).map(([, , t]) => t) };
}

/** Minimal CSV parser (quotes, escaped quotes, CRLF) for the programmes import. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === ';') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((v) => v.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v.trim() !== '')) rows.push(row);
  return rows;
}

export const PROGRAMME_CSV_HEADERS = [
  'name',
  'code',
  'faculty',
  'field',
  'award',
  'duration_months',
  'study_modes',
  'intakes',
  'tuition_per_semester_ugx',
  'entry_requirements',
  'description',
  'careers',
] as const;

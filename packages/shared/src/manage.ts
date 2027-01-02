import { z } from 'zod';
import { niceName } from './names';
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
import {
  COURSE_AWARDS,
  COURSE_CATEGORIES,
  COURSE_DURATIONS,
  INSTITUTE_CATEGORIES,
  INSTITUTE_TYPES,
} from './institute-fields';
import { normalizeUgPhone } from './phone';
import { phoneSchema } from './schemas';
import {
  COMB_TYPES,
  COUNTRIES,
  CURRICULUM_CHOICES,
  SCHOOL_CATEGORIES,
  SCHOOL_TYPES,
  VOCATIONAL_STATUSES,
} from './school-fields';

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
/** A school may be in Kenya, Rwanda or Tanzania too (the Country list of the form). */
const readSchoolPhone = (v: string) => {
  const near = v.replace(/[\s\-().]/g, '').match(/^(?:\+|00)(25[045]\d{9})$/);
  return near ? `+${near[1]}` : normalizeUgPhone(v);
};
const schoolPhone = z
  .string()
  .max(20)
  .optional()
  .nullable()
  .transform((v, ctx) => {
    if (!v?.trim()) return null;
    const phone = readSchoolPhone(v);
    if (phone) return phone;
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid phone number, like 0772 123 456' });
    return z.NEVER;
  });
/** The other numbers of a school (owner, 2026-12-30): at most five, each one once. */
const morePhones = z.array(z.string().max(40)).transform((xs, ctx) => {
  const phones: string[] = [];
  for (const x of xs.filter((v) => v.trim())) {
    const phone = readSchoolPhone(x);
    if (phone) phones.push(phone);
    else {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${x.trim()} is not a valid phone number` });
      return z.NEVER;
    }
  }
  if (new Set(phones).size > 5) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Five more numbers at most' });
    return z.NEVER;
  }
  return [...new Set(phones)];
});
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
  name: z.string().trim().min(3, 'Enter the full name').max(120).transform(niceName),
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

const pick = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess((v) => (v === '' ? null : v), z.enum(values).nullable().optional());

/**
 * A school, field by field as in the owner's Access form (owner, 2026-12-28; school-fields.ts), with WhatsApp and the
 * map pin. The fields after "Before the new form" are no longer asked: left out, they stay as they were saved.
 */
export const schoolProfileFields = z.object({
  name: listingBase.name,
  type: pick(SCHOOL_TYPES),
  category: pick(SCHOOL_CATEGORIES),
  religion: pick(RELIGIONS),
  curriculum: pick(CURRICULUM_CHOICES),
  districtSlug: listingBase.districtSlug,
  ownership: pick(SCHOOL_OWNERSHIPS),
  country: z.enum(COUNTRIES).default('UGANDA'),
  bursariesNote: optText(255),
  // No longer asked in the form; kept as saved. As long as the Access file allows, so an old name never blocks saving.
  unebCentre: optText(120),
  unebCentreNo: optText(20),
  unebRanking: optText(60),
  subjectsOLevel: names(40),
  combType: pick(COMB_TYPES),
  /** All of them; `combinationsArts` says which are Arts, the rest are Sciences. Left out: worked out from the letters. */
  combinationsALevel: names(40),
  combinationsArts: z.array(z.string().trim().max(60)).max(40).optional(),
  vocationalStatus: pick(VOCATIONAL_STATUSES),
  vocationalSubjects: names(30),
  address: listingBase.address,
  email: listingBase.email,
  website: listingBase.website,
  /** The head teacher's phone: the one parents see. */
  phone: schoolPhone,
  /** More numbers parents see. Left out: they stay as saved. */
  otherPhones: morePhones.optional(),
  /** For us and the school only, never on the public page. */
  bursarPhone: schoolPhone,
  directorPhone: schoolPhone,
  whatsapp: schoolPhone,
  lat: listingBase.lat,
  lng: listingBase.lng,
  /** Asked only for types that do not say it (international, special needs, vocational). */
  levels: z.array(z.enum(SCHOOL_LEVELS)).optional(),
  // Before the new form (uploads and older pages still send them).
  boardingType: z.enum(BOARDING_TYPES).optional(),
  gender: z.enum(GENDERS).optional(),
  curricula: z.array(z.enum(CURRICULA)).optional(),
  description: listingBase.description.optional(),
  foundedYear: listingBase.foundedYear.optional(),
  studentsCount: listingBase.studentsCount.optional(),
  registrationNo: optText(60).optional(),
  /** Ticked in the list (slugs), and the school's own that are not in it (names). Left out: they stay as saved. */
  facilities: z.array(z.string().max(60)).max(100).optional(),
  otherFacilities: names(20).optional(),
});
type SchoolFieldValues = z.infer<typeof schoolProfileFields>;
/** The type and the category are needed; older requests give the levels and the boarding type instead. */
const schoolNeeds = (s: SchoolFieldValues, ctx: z.RefinementCtx) => {
  const need = (path: string, message: string) =>
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
  if (!s.type && !s.levels?.length) need('type', 'Choose the type');
  if (!s.category && !s.boardingType) need('category', 'Choose the category');
};
export const schoolProfileSchema = schoolProfileFields.superRefine(schoolNeeds);
export type SchoolProfileInput = z.infer<typeof schoolProfileSchema>;

export const institutionProfileSchema = z.object({
  ...listingBase,
  shortName: optText(20),
  type: z.enum(INSTITUTION_TYPES),
  /** The owner's Access form (institute-fields.ts); `type` above follows the institute type. */
  instituteType: pick(INSTITUTE_TYPES),
  category: pick(INSTITUTE_CATEGORIES),
  ownership: pick(SCHOOL_OWNERSHIPS),
  country: z.enum(COUNTRIES).default('UGANDA'),
  academicUnits: names(60),
  awards: names(20),
  /** `phone` is the one for inquiries. These three are for us and the institution only. */
  registrarPhone: schoolPhone,
  vcPhone: schoolPhone,
  deanPhone: schoolPhone,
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
export const adminSchoolSchema = schoolProfileFields
  .extend({
    feeYear: z.coerce.number().int().min(2020).max(2100).optional(),
    fees: z.array(feeRowSchema).max(60).default([]),
  })
  .superRefine(schoolNeeds);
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
  name: z.string().trim().min(3).max(160).transform(niceName),
  code: optText(30),
  facultyName: optText(120),
  facultyField: z.string().max(40).nullable().optional(),
  category: pick(COURSE_CATEGORIES),
  award: pick(COURSE_AWARDS),
  duration: pick(COURSE_DURATIONS),
  keySubjects: optText(200).optional(),
  remarks: optText(500).optional(),
  /** "Class" on the form. */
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

/**
 * Everything a listing can fill in, for the steps on its home page (owner, 2027-01-02: "add all fields here"). `main`
 * are the ones that count for the strength; the others never lower it, and so never the place in the search.
 */
export const FIELD_KEYS = [
  'logo',
  'photos',
  'phone',
  'email',
  'website',
  'map',
  'fees',
  'address',
  'faith',
  'ownership',
  'admissions',
  'about',
  'founded',
  'programmes',
  'facilities',
  'activities',
  'staff',
  'morePhones',
  'bursaries',
  'offers',
  'unebCentre',
  'unebRanking',
  'subjects',
  'results',
  'whatsapp',
  'video',
  'flier',
  'name',
  'type',
  'category',
  'curriculum',
  'district',
  'country',
  'shortName',
  'awards',
  'units',
  'students',
  'accreditation',
  'campuses',
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];
export interface ListingField {
  key: FieldKey;
  done: boolean;
  main: boolean;
}

/** Profile strength 0–100 with tips (shown in dashboards and used as a ranking signal). */
export interface StrengthInput {
  description?: string | null;
  address?: string | null;
  /** Schools: the faith. */
  religion?: string | null;
  ownership?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  lat?: number | null;
  photos: number;
  hasCover: boolean;
  fees?: number; // schools: fee rows
  admissions?: number;
  programmes?: number; // institutions
  logoKey?: string | null;
  foundedYear?: number | null;
  /** How many photos the plan allows. */
  photoLimit?: number;
  /** The rest, only to say what is filled in: the columns of the listing, and counts of what hangs on it. */
  [more: string]: unknown;
}

type Rest = [FieldKey, (x: StrengthInput) => boolean];
/** Something is there: words, a number over 0, or a list that is not empty. */
const any =
  (...keys: string[]) =>
  (x: StrengthInput) =>
    keys.some((k) => (Array.isArray(x[k]) ? (x[k] as unknown[]).length > 0 : Boolean(x[k])));
const SCHOOL_REST: Rest[] = [
  ['facilities', any('facilities', 'otherFacilities')],
  ['activities', any('activities')],
  ['staff', any('personnel')],
  ['morePhones', any('otherPhones', 'bursarPhone', 'directorPhone')],
  ['bursaries', any('bursariesNote')],
  ['offers', any('bursaries')],
  ['unebCentre', any('unebCentreNo')],
  ['unebRanking', any('unebRanking')],
  ['subjects', any('subjectsOLevel', 'combinationsALevel', 'vocationalSubjects')],
  ['results', any('results')],
  ['whatsapp', any('whatsapp')],
  ['video', any('videoUrl', 'videoKey', 'videoRawKey')],
  ['flier', any('profileDocKey')],
  ['name', any('name')],
  ['type', any('type')],
  ['category', any('categoryKnown')],
  ['curriculum', any('curricula')],
  ['district', any('districtId')],
  ['country', any('country')],
];
const INSTITUTION_REST: Rest[] = [
  ['address', any('address')],
  ['campuses', any('campuses')],
  ['offers', any('bursaries')],
  ['whatsapp', any('whatsapp')],
  ['morePhones', any('registrarPhone', 'vcPhone', 'deanPhone')],
  ['students', any('studentsCount', 'hostels')],
  ['awards', any('awards')],
  ['units', any('academicUnits')],
  ['accreditation', any('accreditationNo')],
  ['shortName', any('shortName')],
  ['category', any('category')],
  ['ownership', any('ownership')],
  ['type', any('instituteType')],
  ['name', any('name')],
  ['district', any('districtId')],
  ['country', any('country')],
];
const COVER_TIP = 'Choose a cover photo';
export function profileStrength(
  x: StrengthInput,
  kind: 'school' | 'institution',
): { score: number; tips: string[]; fields: ListingField[] } {
  // Never more than the plan has room for: Basic could not reach 100%.
  const wanted = Math.min(3, x.photoLimit ?? 3);
  const checks: [boolean, number, string, FieldKey?][] = [
    [Boolean(x.logoKey), 10, 'Add your logo', 'logo'],
    [x.photos >= wanted, 15, `Add at least ${wanted} photos`, 'photos'],
    [x.hasCover, 5, COVER_TIP],
    [Boolean(x.phone), 10, 'Add a phone number', 'phone'],
    [Boolean(x.email), 5, 'Add an email address', 'email'],
    [Boolean(x.website), 5, 'Add your website', 'website'],
    [x.lat !== null && x.lat !== undefined, 10, 'Set your location on the map', 'map'],
  ];
  if (kind === 'school') {
    checks.push(
      [(x.fees ?? 0) > 0, 10, 'Add fees for each class', 'fees'],
      [Boolean(x.address), 10, 'Add your address', 'address'],
      [Boolean(x.religion), 5, 'Choose your faith', 'faith'],
      [Boolean(x.ownership), 5, 'Choose your ownership', 'ownership'],
      [(x.admissions ?? 0) > 0, 5, 'Add admissions information', 'admissions'],
    );
  } else {
    checks.push(
      [(x.description?.length ?? 0) >= 150, 15, 'Write a description of at least 150 characters', 'about'],
      [Boolean(x.foundedYear), 5, 'Add the year you were founded', 'founded'],
      [(x.programmes ?? 0) >= 3, 20, 'Add your programmes (at least 3)', 'programmes'],
    );
  }
  const total = checks.reduce((a, [, w]) => a + w, 0);
  const got = checks.reduce((a, [ok, w]) => a + (ok ? w : 0), 0);
  // The first photo is the cover by itself: not a step of its own while there is none.
  const tips = checks.filter(([ok, , t]) => !ok && !(t === COVER_TIP && x.photos === 0)).map(([, , t]) => t);
  const main = checks.flatMap(([done, , , key]): ListingField[] => (key ? [{ key, done, main: true }] : []));
  const rest = (kind === 'school' ? SCHOOL_REST : INSTITUTION_REST).map(([key, done]): ListingField => ({
    key,
    done: done(x),
    main: false,
  }));
  return { score: Math.round((got / total) * 100), tips, fields: [...main, ...rest] };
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

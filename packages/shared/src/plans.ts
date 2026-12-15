/**
 * School plans (owner's subscription model, 2026-12-14): Basic (free), Standard and Premium, per term.
 * In the database the codes stay FREE / STANDARD / FEATURED (Premium includes Featured placement), so existing
 * subscriptions carry over. Institutions share the plan prices but keep their own limits (see the API).
 */
export type ListingPlanCode = 'FREE' | 'STANDARD' | 'FEATURED';

export const PLAN_NAMES: Record<ListingPlanCode, string> = {
  FREE: 'Basic',
  STANDARD: 'Standard',
  FEATURED: 'Premium',
};

export interface SchoolPlanFeatures {
  contact: boolean;
  fees: boolean;
  facilities: boolean;
  /** O-Level subjects, A-Level combinations, vocational subjects */
  subjects: boolean;
  /** UNEB results */
  results: boolean;
  /** "Live chat": the WhatsApp button on the school page */
  chat: boolean;
  /** Parents can apply online from the school page */
  applications: boolean;
  photos: number;
  /** A video link (YouTube / Facebook / Vimeo) shown on the school page */
  video: boolean;
  /** The school flier / prospectus parents can download */
  flier: boolean;
  /** Location map on the school page */
  map: boolean;
}

export const SCHOOL_PLAN_FEATURES: Record<ListingPlanCode, SchoolPlanFeatures> = {
  FREE: {
    contact: true,
    fees: true,
    facilities: true,
    subjects: false,
    results: false,
    chat: false,
    applications: false,
    photos: 2,
    video: false,
    flier: false,
    map: false,
  },
  STANDARD: {
    contact: true,
    fees: true,
    facilities: true,
    subjects: true,
    results: true,
    chat: true,
    applications: true,
    photos: 5,
    video: false,
    flier: false,
    map: false,
  },
  FEATURED: {
    contact: true,
    fees: true,
    facilities: true,
    subjects: true,
    results: true,
    chat: true,
    applications: true,
    photos: 20,
    video: true,
    flier: true,
    map: true,
  },
};

/** Photos a university or college can show. Institutions keep their own limits (docs/OPEN_QUESTIONS.md). */
export const INSTITUTION_PHOTO_LIMIT: Record<ListingPlanCode, number> = {
  FREE: 3,
  STANDARD: 20,
  FEATURED: 40,
};

/** What each plan adds for a university or college: only what the API really switches on. */
export const INSTITUTION_PLAN_ADDS: Record<ListingPlanCode, string[]> = {
  FREE: [
    'Contact info',
    'Programmes and tuition',
    'Campuses',
    `Up to ${INSTITUTION_PHOTO_LIMIT.FREE} photos`,
  ],
  STANDARD: [
    `Up to ${INSTITUTION_PHOTO_LIMIT.STANDARD} photos`,
    'Visitors and leads, day by day',
    'Logins for your team',
  ],
  FEATURED: ['Featured placement in matching searches', `Up to ${INSTITUTION_PHOTO_LIMIT.FEATURED} photos`],
};

/** Rows of the plan comparison table, in the owner's order. */
export const SCHOOL_PLAN_ROWS: { key: keyof SchoolPlanFeatures; label: string }[] = [
  { key: 'contact', label: 'Contact info' },
  { key: 'fees', label: 'Fees structure' },
  { key: 'facilities', label: 'School facilities' },
  { key: 'subjects', label: 'Subjects / combinations' },
  { key: 'results', label: 'UNEB results' },
  { key: 'chat', label: 'Live chat (WhatsApp)' },
  { key: 'applications', label: 'Online application' },
  { key: 'photos', label: 'Photos' },
  { key: 'video', label: 'Video' },
  { key: 'flier', label: 'Flier upload' },
  { key: 'map', label: 'Google Map location' },
];

export function schoolPlan(code: ListingPlanCode): SchoolPlanFeatures {
  return SCHOOL_PLAN_FEATURES[code] ?? SCHOOL_PLAN_FEATURES.FREE;
}

/** The cheapest plan that has a feature (for "Upgrade to …" notes). */
export function planFor(feature: Exclude<keyof SchoolPlanFeatures, 'photos'>): ListingPlanCode {
  return (['FREE', 'STANDARD', 'FEATURED'] as const).find((c) => SCHOOL_PLAN_FEATURES[c][feature])!;
}

/** Feature list stored on the Plan rows (shown on the For schools page). */
export function schoolPlanFeatureList(code: ListingPlanCode): string[] {
  const f = schoolPlan(code);
  return SCHOOL_PLAN_ROWS.filter((r) => (r.key === 'photos' ? true : f[r.key])).map((r) =>
    r.key === 'photos' ? `Up to ${f.photos} photos` : r.label,
  );
}

/** Online applications from parents (Standard and Premium). */
export const APPLICATION_STATUSES = ['NEW', 'IN_REVIEW', 'ACCEPTED', 'REJECTED'] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const ROLES = [
  'LEARNER',
  'SCHOOL_ADMIN',
  'SCHOOL_STAFF',
  'INSTITUTION_ADMIN',
  'INSTITUTION_STAFF',
  'PROVIDER',
  'MODERATOR',
  'SUPER_ADMIN',
] as const;
export type Role = (typeof ROLES)[number];
/** Sellers no longer sign up: only the platform sells e-learning (owner, 2026-12-18). */
export const SELF_REGISTER_ROLES = ['LEARNER', 'SCHOOL_ADMIN', 'INSTITUTION_ADMIN'] as const;
export type SelfRegisterRole = (typeof SELF_REGISTER_ROLES)[number];
export const ADMIN_ROLES: readonly Role[] = ['MODERATOR', 'SUPER_ADMIN'];

export const CATEGORIES = ['schools', 'institutions', 'materials'] as const;
export type Category = (typeof CATEGORIES)[number];

export const SCHOOL_LEVELS = ['KINDERGARTEN', 'PRIMARY', 'O_LEVEL', 'A_LEVEL'] as const;
export type SchoolLevel = (typeof SCHOOL_LEVELS)[number];
export const BOARDING_TYPES = ['DAY', 'BOARDING', 'BOTH'] as const;
export type BoardingType = (typeof BOARDING_TYPES)[number];
export const GENDERS = ['MIXED', 'GIRLS', 'BOYS'] as const;
export const CURRICULA = ['UNEB', 'CAMBRIDGE', 'OXFORD', 'IB', 'OTHER'] as const;
export const RELIGIONS = [
  'CATHOLIC',
  'ANGLICAN',
  'CHRISTIAN',
  'ISLAMIC',
  'SDA',
  'PENTECOSTAL',
  'NON_DENOMINATIONAL',
  'OTHER',
] as const;
export const SCHOOL_OWNERSHIPS = [
  'PRIVATE',
  'GOVERNMENT',
  'GOVERNMENT_AIDED',
  'COMMUNITY',
  'CHURCH_OWNED',
  'CULTURAL_INSTITUTION',
  'PUBLIC',
] as const;
/** UNEB exams by level: PLE ends primary, UCE ends O-Level, UACE ends A-Level. */
export const EXAM_KINDS = ['PLE', 'UCE', 'UACE'] as const;
export type ExamKind = (typeof EXAM_KINDS)[number];
export const ACTIVITY_KINDS = ['ACTIVITY', 'GAME'] as const;
/** Bursaries directory (/bursaries). */
export const BURSARY_LEVELS = ['NURSERY', 'PRIMARY', 'SECONDARY', 'TERTIARY'] as const;
export type BursaryLevel = (typeof BURSARY_LEVELS)[number];
export const BURSARY_COVERS = ['FULL', 'PARTIAL'] as const;
export const INSTITUTION_TYPES = ['UNIVERSITY', 'COLLEGE', 'TECHNICAL'] as const;
export const AWARD_LEVELS = ['CERTIFICATE', 'DIPLOMA', 'DEGREE', 'POSTGRAD'] as const;
export const STUDY_MODES = [
  'DAY',
  'EVENING',
  'WEEKEND',
  'ONLINE',
  'HOLIDAY',
  'PART_TIME',
  'SELF_STUDY',
  'ON_SITE',
] as const;
export const INTAKES = ['JAN', 'MAY', 'AUG'] as const;
export const MATERIAL_TYPES = ['PAST_PAPER', 'NOTES', 'REVISION_GUIDE', 'EBOOK', 'VIDEO', 'COURSE'] as const;
export const MATERIAL_LEVELS = ['PRIMARY', 'O_LEVEL', 'A_LEVEL', 'TERTIARY'] as const;
export const PROVIDER_TYPES = ['TEACHER', 'PUBLISHER', 'SCHOOL', 'INSTITUTION'] as const;
export const ENQUIRY_STATUSES = ['NEW', 'REPLIED', 'VISIT_BOOKED', 'ADMITTED', 'CLOSED'] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const CLASS_LABELS = {
  KINDERGARTEN: ['Baby Class', 'Middle Class', 'Top Class'],
  PRIMARY: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7'],
  O_LEVEL: ['S1', 'S2', 'S3', 'S4'],
  A_LEVEL: ['S5', 'S6'],
  TERTIARY: ['Year 1', 'Year 2', 'Year 3', 'Year 4'],
} as const;

export const FACILITIES = [
  { slug: 'science-labs', name: 'Science labs' },
  { slug: 'computer-lab', name: 'Computer lab' },
  { slug: 'library', name: 'Library' },
  { slug: 'swimming-pool', name: 'Swimming pool' },
  { slug: 'sports-field', name: 'Sports field' },
  { slug: 'sick-bay', name: 'Sick bay' },
  { slug: 'school-bus', name: 'School bus' },
  { slug: 'chapel-mosque', name: 'Chapel / mosque' },
  { slug: 'music-room', name: 'Music room' },
  { slug: 'classrooms', name: 'Classrooms' },
  { slug: 'dormitories', name: 'Dormitories' },
  { slug: 'kitchen', name: 'Kitchen & dining' },
  { slug: 'school-farm', name: 'School farm' },
  // The owner's list (2026-12-30).
  { slug: 'brass-band', name: 'Brass band' },
  { slug: 'jazz-band', name: 'Jazz band' },
  { slug: 'school-vans', name: 'School vans' },
  { slug: 'bakery', name: 'Bakery' },
  { slug: 'football-pitch', name: 'Football pitch' },
  { slug: 'basketball-pitch', name: 'Basketball pitch' },
  { slug: 'volleyball-pitch', name: 'Volleyball pitch' },
  { slug: 'standby-generator', name: 'Standby generator' },
  { slug: 'school-canteen', name: 'School canteen' },
  { slug: 'hostel', name: 'Hostel' },
  { slug: 'perimeter-wall-fence', name: 'Perimeter wall / fence' },
  { slug: 'purified-drinking-water', name: 'Purified drinking water' },
  { slug: 'flushing-toilets', name: 'Flushing toilets' },
] as const;

export const FACULTIES = [
  { slug: 'health', name: 'Health Sciences' },
  { slug: 'business', name: 'Business & Management' },
  { slug: 'education', name: 'Education' },
  { slug: 'engineering', name: 'Engineering & Technology' },
  { slug: 'ict', name: 'Computing & ICT' },
  { slug: 'law', name: 'Law' },
  { slug: 'agriculture', name: 'Agriculture & Environment' },
  { slug: 'arts', name: 'Arts & Social Sciences' },
] as const;

export const SUBJECTS = [
  'Mathematics',
  'English',
  'Science',
  'Social Studies',
  'Physics',
  'Chemistry',
  'Biology',
  'Geography',
  'History',
  'Literature',
  'CRE',
  'IRE',
  'Agriculture',
  'Computer Studies',
  'Entrepreneurship',
  'Economics',
  'Kiswahili',
  'Luganda',
] as const;

export const LABELS: Record<string, string> = {
  KINDERGARTEN: 'Nursery',
  PRIMARY: 'Primary',
  O_LEVEL: 'O-Level',
  A_LEVEL: 'A-Level',
  TERTIARY: 'Tertiary',
  DAY: 'Day',
  BOARDING: 'Boarding',
  BOTH: 'Day & Boarding',
  MIXED: 'Mixed',
  GIRLS: 'Girls',
  BOYS: 'Boys',
  UNEB: 'UNEB',
  CAMBRIDGE: 'Cambridge',
  OXFORD: 'Oxford',
  IB: 'IB',
  OTHER: 'Other',
  CATHOLIC: 'Catholic',
  ANGLICAN: 'Anglican',
  CHRISTIAN: 'Christian',
  ISLAMIC: 'Muslim',
  SDA: 'SDA',
  PENTECOSTAL: 'Pentecostal',
  NON_DENOMINATIONAL: 'Universal',
  PRIVATE: 'Private',
  GOVERNMENT: 'Government',
  GOVERNMENT_AIDED: 'Government-Aided',
  COMMUNITY: 'Community School',
  CHURCH_OWNED: 'Church-Owned',
  CULTURAL_INSTITUTION: 'Cultural Institution',
  PUBLIC: 'Public',
  // School form (school-fields.ts)
  DAYCARE_NURSERY: 'Daycare & Nursery',
  DAYCARE_NURSERY_PRIMARY: 'Daycare, Nursery & Primary',
  INTERNATIONAL_SCHOOL: 'International School',
  JUNIOR_SCHOOL: 'Junior School',
  NURSERY_PRIMARY: 'Nursery & Primary',
  NURSERY_SCHOOL: 'Nursery School',
  NURSERY_PRIMARY_SECONDARY: 'Nursery, Primary & Secondary',
  PRIMARY_SCHOOL: 'Primary School',
  SECONDARY_SCHOOL: 'Secondary School',
  SECONDARY_A_LEVEL: 'Secondary School - A Level',
  SECONDARY_O_A_LEVEL: 'Secondary School - O and A Level',
  SECONDARY_O_LEVEL: 'Secondary School - O Level',
  SPECIAL_NEEDS_SCHOOL: 'Special Needs School',
  VOCATIONAL_SCHOOL: 'Vocational School',
  UGANDA: 'Uganda',
  KENYA: 'Kenya',
  RWANDA: 'Rwanda',
  TANZANIA: 'Tanzania',
  ARTS_SCIENCES: 'Arts and Sciences',
  ARTS_ONLY: 'Arts only',
  SCIENCES_ONLY: 'Sciences only',
  NOT_APPLICABLE: 'Not applicable',
  VOCATIONAL: 'Vocational',
  NON_VOCATIONAL: 'Non-Vocational',
  PLE: 'PLE',
  UCE: 'UCE (O-Level)',
  UACE: 'UACE (A-Level)',
  ACTIVITY: 'Activity',
  GAME: 'Game',
  NURSERY: 'Nursery',
  SECONDARY: 'Secondary',
  FULL: 'Full bursary',
  PARTIAL: 'Partial bursary',
  UNIVERSITY: 'University',
  COLLEGE: 'College',
  TECHNICAL: 'Technical institute',
  CERTIFICATE: 'Certificate',
  DIPLOMA: 'Diploma',
  DEGREE: 'Degree',
  POSTGRAD: 'Postgraduate',
  EVENING: 'Evening',
  WEEKEND: 'Weekend',
  ONLINE: 'Online',
  HOLIDAY: 'Holiday',
  PART_TIME: 'Part-time',
  SELF_STUDY: 'Self-study',
  ON_SITE: 'On-site',
  JAN: 'January',
  MAY: 'May',
  AUG: 'August',
  PAST_PAPER: 'Past paper',
  NOTES: 'Notes',
  REVISION_GUIDE: 'Revision guide',
  EBOOK: 'E-book',
  VIDEO: 'Video lesson',
  COURSE: 'Short course',
  TEACHER: 'Teacher',
  PUBLISHER: 'Publisher',
  SCHOOL: 'School',
  INSTITUTION: 'Institution',
  NEW: 'New',
  REPLIED: 'Replied',
  VISIT_BOOKED: 'Visit booked',
  ADMITTED: 'Admitted',
  CLOSED: 'Closed',
  PENDING: 'Pending',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
  DRAFT: 'Draft',
  IN_REVIEW: 'In review',
  PUBLISHED: 'Published',
  REMOVED: 'Removed',
  REGISTRATION_CERTIFICATE: 'Registration certificate',
  LICENCE: 'Licence',
  ACCREDITATION: 'Accreditation',
  PAID: 'Paid',
};
export const label = (v: string): string => LABELS[v] ?? v;

export const DEFAULT_SETTINGS = {
  commissionRatePct: 20,
  featuredPerPage: 3,
  pesapalFeeBorneBy: 'PROVIDER' as 'PROVIDER' | 'PLATFORM',
  pesapalFeePct: 3.5,
  minPayoutUGX: 50_000,
  compareMax: 3,
  /** Parent / student pass prices (UGX), editable by the super admin. */
  passDayUGX: 2_000,
  passWeekUGX: 5_000,
  passMonthUGX: 10_000,
};

/** Parent / student passes: unlock profiles and Compare for a number of days. */
export const PASS_PLANS = [
  { code: 'DAY', name: 'Day pass', days: 1, priceKey: 'passDayUGX' },
  { code: 'WEEK', name: 'Week pass', days: 7, priceKey: 'passWeekUGX' },
  { code: 'MONTH', name: 'Month pass', days: 30, priceKey: 'passMonthUGX' },
] as const;
export type PassPlanCode = (typeof PASS_PLANS)[number]['code'];

export const PAGE_SIZE = 20;
/** Institutions or programmes a visitor without a pass sees per search (owner, 2026-12-17; schools are free since 2026-12-28). */
export const FREE_RESULTS = 5;
export const TIMEZONE = 'Africa/Kampala';

/** Where each role lands after login (used by the web app and by the API's Google sign-in redirect). */
export function homeFor(role: Role): string {
  switch (role) {
    case 'SCHOOL_ADMIN':
    case 'SCHOOL_STAFF':
      return '/dashboard/school';
    case 'INSTITUTION_ADMIN':
    case 'INSTITUTION_STAFF':
      return '/dashboard/institution';
    case 'MODERATOR':
    case 'SUPER_ADMIN':
      return '/dashboard/admin';
    default:
      // Parents and students have no dashboard: search, and the My pass pop-up.
      return '/';
  }
}

/** A same-site path that is safe to redirect to after login ("/x", never "//host" or a full URL). */
export function safeNextPath(next: string | null | undefined): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : null;
}

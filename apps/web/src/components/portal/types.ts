import type { ListingField } from '@edu/shared';
import { ADMIN_BASE, acting } from '@/lib/acting';
export type Kind = 'school' | 'institution';

export interface Photo {
  id: string;
  url: string;
  thumb: string;
  caption: string | null;
  isCover: boolean;
  sortOrder: number;
  /** Schools: the facility the photo shows. */
  facilitySlug?: string | null;
  /** Shown in the version made clearer by AI. */
  ai?: boolean;
  /** The uploaded photo has few pixels, so it can look unclear on a computer. */
  small?: boolean;
}
export interface Doc {
  id: string;
  kind: string;
  name: string;
  createdAt: string;
  url: string;
}
export interface Staff {
  userId: string;
  name: string;
  phone: string;
  role: 'OWNER' | 'STAFF';
  lastLoginAt: string | null;
}
export interface Change {
  id: string;
  entity: string;
  entityId: string;
  section: string;
  status: string;
  reason: string | null;
  createdAt: string;
  reviewedAt: string | null;
}
export interface FeeRow {
  classLabel: string;
  boardingType: 'DAY' | 'BOARDING';
  tuitionUGX: number | string;
  requirementsUGX: number | string | null;
}
export interface Admission {
  classLabel: string;
  requirements: string | null;
  interviewDate: string | null;
  reportingDate: string | null;
  placesLeft: number | string | null;
  year: number;
}
export interface Person {
  name: string;
  title: string;
  caption: string | null;
  photoKey: string | null;
  photoUrl: string | null;
}
export interface Activity {
  kind: 'ACTIVITY' | 'GAME';
  name: string;
  feeUGX: number | string | null;
}
export interface ExamResult {
  exam: 'PLE' | 'UCE' | 'UACE';
  year: number | string;
  candidates: number | string | null;
  firstGrades: number | string;
}
export interface Programme {
  id: string;
  slug: string;
  status: string;
  hasPendingEdit: boolean;
  name: string;
  code: string | null;
  facultyName: string | null;
  facultyField: string | null;
  category: string | null;
  award: string | null;
  keySubjects: string | null;
  remarks: string | null;
  awardLevel: string;
  durationMonths: number;
  duration?: string | null;
  studyModes: string[];
  intakes: string[];
  tuitionPerSemesterUGX: number;
  entryRequirements: string | null;
  description: string | null;
  careers: string | null;
}
export interface Campus {
  id: string;
  name: string;
  districtSlug: string;
  district: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  isMain: boolean;
}

interface Base {
  id: string;
  slug: string;
  name: string;
  status: string;
  rejectionReason: string | null;
  hasPendingChanges: boolean;
  planCode: 'FREE' | 'STANDARD' | 'FEATURED';
  /** Which plan's fields can be filled in: Premium for the super admin (free), else the listing's own plan. */
  editPlan: 'FREE' | 'STANDARD' | 'FEATURED';
  photoLimit: number;
  logoUrl: string | null;
  /** The logo is the version made clearer by AI. */
  logoAi?: boolean;
  /** The AI step is switched on: clearer versions of new pictures follow by themselves. */
  imageAi?: boolean;
  photos: Photo[];
  documents: Doc[];
  staff: Staff[];
  changes: Change[];
}
export interface SchoolData extends Base {
  kind: 'school';
  /** "School ID" */
  schoolNo: number;
  profile: Record<string, unknown>;
  feesYear: number | null;
  fees: FeeRow[];
  pendingFees: { year: number; fees: FeeRow[] } | null;
  admissions: Admission[];
  profileDoc: { name: string; url: string } | null;
  /** Premium: a YouTube / Facebook / Vimeo link */
  videoUrl: string | null;
  /** ... or a video they uploaded, once it is compressed */
  videoFile: { url: string; poster: string | null } | null;
  videoProcessing: boolean;
  videoError: string | null;
  planFeatures: import('@edu/shared').SchoolPlanFeatures;
  personnel: Person[];
  activities: Activity[];
  results: ExamResult[];
}
export interface InstitutionData extends Base {
  kind: 'institution';
  profile: Record<string, unknown>;
  campuses: Campus[];
  faculties: { id: string; name: string; field: string }[];
  programmes: Programme[];
}
export type ListingData = SchoolData | InstitutionData;

/** "Your week" on the dashboard home (apps/api/src/manage/momentum.ts). */
export interface Week {
  views: number;
  viewsBefore: number;
  leads: number;
  leadsBefore: number;
  bestWeek: boolean;
  goals: Record<'answered' | 'fast' | 'profile', { done: number; total: number }>;
  streak: number;
  milestones: {
    key: 'views' | 'leads' | 'reviews';
    value: number;
    reached: number | null;
    next: number | null;
  }[];
}

export interface Overview {
  week: Week;
  listing: {
    id: string;
    name: string;
    slug: string;
    status: string;
    planCode: string;
    avgRating: number;
    reviewCount: number;
    profileScore: number;
    rejectionReason: string | null;
    hasPendingChanges: boolean;
    responseTimeMins: number | null;
    whatsapp: string | null;
  };
  kpis: {
    newEnquiries: number;
    views30d: number;
    enquiries30d: number;
    shortlisted: number;
    rating: number;
    reviewCount: number;
  };
  fullAnalytics: boolean;
  series: { date: string; views: number; enquiries: number; shortlists: number; clicks: number }[];
  strength: { score: number; fields: ListingField[] };
  recentEnquiries: {
    id: string;
    name: string;
    phone: string;
    message: string;
    about: string | null;
    status: string;
    createdAt: string;
  }[];
  subscription: { plan: string; code: string; endsAt: string } | null;
  /** A plan that is paid and starts the day we verify the listing. */
  waitingPlan: string | null;
  /** All leads by status. */
  pipeline: Record<string, number>;
  topProgrammes: { name: string; enquiries: number }[];
}

/** Who writes to this listing: parents to a school, students to a university or college. */
export const people = (kind: Kind) =>
  kind === 'school'
    ? { one: 'parent', many: 'parents', Many: 'Parents' }
    : { one: 'student', many: 'students', Many: 'Students' };

export const base = (kind: Kind) => {
  const on = acting();
  return on?.kind === kind ? `${ADMIN_BASE[kind]}/${on.id}` : `/dashboard/${kind}`;
};

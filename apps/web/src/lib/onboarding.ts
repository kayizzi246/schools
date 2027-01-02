import type { SelfRegisterRole } from '@edu/shared';
import { api } from '@/lib/api';

/** What sign-up asks, one question per screen (components/auth/onboarding.tsx). */
export interface SignUp {
  role: SelfRegisterRole | '';
  /** School or institution. */
  listingName: string;
  districtSlug: string;
  /** The Location box: the place picked and its map point (owner, 2026-12-26). */
  address: string;
  lat: number | null;
  lng: number | null;
  /** Schools: the lists of the school form (packages/shared/src/school-fields.ts). */
  schoolType: string;
  category: string;
  curriculum: string;
  /** Institutions. */
  type: string;
  /** The person. */
  name: string;
  phone: string;
}
export type StepId = 'listed' | 'find' | 'role' | 'you' | 'mine' | 'place' | 'kind' | 'category' | 'type';

export const EMPTY: SignUp = {
  role: '',
  listingName: '',
  districtSlug: '',
  address: '',
  lat: null,
  lng: null,
  schoolType: '',
  category: '',
  curriculum: 'UNEB_ONLY',
  type: '',
  name: '',
  phone: '',
};

/** A parent or student who wants to save, buy or review something on a public page: no need to ask who they are. */
export const isVisitor = (next: string | null) => Boolean(next && !/^\/(dashboard|admin)\b/.test(next));

/**
 * The screens after "Is your school already here?" and "What do you run?" (owner, 2026-12-28: simple steps). The person first: name, number, password. Then, when their number is
 * already on a school here, that school in one tap ("mine"); only otherwise the few questions about it.
 */
export function stepsFor(role: SignUp['role'], mine = false): StepId[] {
  const own: StepId[] = mine ? ['mine'] : [];
  if (role === 'SCHOOL_ADMIN') return ['you', ...own, 'place', 'kind', 'category'];
  if (role === 'INSTITUTION_ADMIN') return ['you', ...own, 'place', 'type'];
  return ['you'];
}
/** The progress bars: the plans stand between the person and the school (owner, 2027-01-02). */
export const barsFor = (role: SignUp['role'], mine = false): string[] =>
  stepsFor(role, mine).flatMap((s) => (s === 'place' ? ['plan', s] : [s]));
/**
 * After the plans: the questions about their school. `add`: their number is on a school here, and it is not the one
 * they mean.
 */
export const pageSteps = (role: string, add = false) => `/register?type=${role}&page=1${add ? '&add=1' : ''}`;

/** The plan picked on the prices page ("Choose Premium"), or ''. */
export const paidPlan = (v: string | null) => (v === 'STANDARD' || v === 'FEATURED' ? v : '');
/** Right after the SMS code: the plans, and paying (components/auth/plan-step.tsx). */
export const planStep = (kind: 'school' | 'institution', plan = '', add = false) =>
  `/register/plan?kind=${kind}${plan && `&plan=${plan}`}${add ? '&add=1' : ''}`;
/** For a school or institution that is here already: its dashboard, or the payment of the plan it picked. */
export const homeOf = (kind: 'school' | 'institution', plan: string) =>
  `/dashboard/${kind}${plan && `/plans?buy=${plan}`}`;

export interface Listing {
  kind: 'school' | 'institution';
  body: Record<string, unknown>;
}

/**
 * The first draft of the listing, or null for parents and teachers. The person's own phone number is not put on it:
 * the listing is public, so they choose that number themselves in the dashboard.
 */
export function listingOf(f: SignUp): Listing | null {
  const base = {
    name: f.listingName.trim(),
    districtSlug: f.districtSlug,
    ...(f.address.trim() && { address: f.address.trim().slice(0, 200) }),
    ...(f.lat !== null && f.lng !== null && { lat: f.lat, lng: f.lng }),
  };
  if (f.role === 'SCHOOL_ADMIN')
    return {
      kind: 'school',
      body: {
        ...base,
        type: f.schoolType,
        category: f.category,
        curriculum: f.curriculum,
      },
    };
  if (f.role === 'INSTITUTION_ADMIN') return { kind: 'institution', body: { ...base, type: f.type } };
  return null;
}

/** Saves the draft listing of the person who just signed up (needs the login cookies). */
export const createListing = (l: Listing) =>
  api<{ id: string }>(`/manage/${l.kind}`, { method: 'POST', json: l.body });

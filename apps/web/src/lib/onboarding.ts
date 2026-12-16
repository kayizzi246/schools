import { normalizeUgPhone, type SelfRegisterRole } from '@edu/shared';
import { api } from '@/lib/api';

/** What sign-up asks, one question per screen (components/auth/onboarding.tsx). */
export interface SignUp {
  role: SelfRegisterRole | '';
  /** School or institution. */
  listingName: string;
  districtSlug: string;
  levels: string[];
  curricula: string[];
  boardingType: string;
  gender: string;
  type: string;
  /** Parents: what they look for, to open the right search at the end. */
  looking: string;
  /** The person. */
  name: string;
  phone: string;
  email: string;
}
export type StepId = 'role' | 'looking' | 'place' | 'levels' | 'days' | 'type' | 'you' | 'password';

export const EMPTY: SignUp = {
  role: '',
  listingName: '',
  districtSlug: '',
  levels: [],
  curricula: ['UNEB'],
  boardingType: '',
  gender: '',
  type: '',
  looking: '',
  name: '',
  phone: '',
  email: '',
};

/** The screens for each kind of account. `direct`: the person came from a page and goes back to it. */
export function stepsFor(role: SignUp['role'], direct = false): StepId[] {
  if (role === 'SCHOOL_ADMIN') return ['role', 'place', 'levels', 'days', 'you', 'password'];
  if (role === 'INSTITUTION_ADMIN') return ['role', 'place', 'type', 'you', 'password'];
  if (role === 'LEARNER' && !direct) return ['role', 'looking', 'you', 'password'];
  return ['role', 'you', 'password'];
}

export interface Listing {
  kind: 'school' | 'institution';
  body: Record<string, unknown>;
}

/**
 * The first draft of the listing, or null for parents and teachers. The person's own phone number is not put on it:
 * the listing is public, so they choose that number themselves in the dashboard.
 */
export function listingOf(f: SignUp): Listing | null {
  const base = { name: f.listingName.trim(), districtSlug: f.districtSlug };
  if (f.role === 'SCHOOL_ADMIN')
    return {
      kind: 'school',
      body: {
        ...base,
        levels: f.levels,
        curricula: f.curricula,
        boardingType: f.boardingType,
        gender: f.gender,
      },
    };
  if (f.role === 'INSTITUTION_ADMIN') return { kind: 'institution', body: { ...base, type: f.type } };
  return null;
}

/** Saves the draft listing of the person who just signed up (needs the login cookies). */
export const createListing = (l: Listing) =>
  api<{ id: string }>(`/manage/${l.kind}`, { method: 'POST', json: l.body });

const KEY = 'signup-listing';

/** With SMS on, the listing can only be saved after the code: keep it in this tab until then. */
export function keepListing(f: SignUp) {
  const listing = listingOf(f);
  try {
    if (listing) sessionStorage.setItem(KEY, JSON.stringify({ phone: normalizeUgPhone(f.phone), listing }));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* private mode: the dashboard asks for the details again */
  }
}

/** After the code is right. If it fails, the dashboard asks for the details, so nobody is stuck. */
export async function createKeptListing(phone: string) {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as {
      phone: string;
      listing: Listing;
    } | null;
    if (!kept || kept.phone !== normalizeUgPhone(phone)) return;
    await createListing(kept.listing);
    sessionStorage.removeItem(KEY);
  } catch {
    /* see above */
  }
}

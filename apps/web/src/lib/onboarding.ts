import { normalizeUgPhone, type SelfRegisterRole } from '@edu/shared';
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
  levels: string[];
  curricula: string[];
  boardingType: string;
  gender: string;
  type: string;
  /** The person. */
  name: string;
  phone: string;
  email: string;
}
export type StepId = 'role' | 'place' | 'levels' | 'days' | 'type' | 'you' | 'password';

export const EMPTY: SignUp = {
  role: '',
  listingName: '',
  districtSlug: '',
  address: '',
  lat: null,
  lng: null,
  levels: [],
  curricula: ['UNEB'],
  boardingType: '',
  gender: '',
  type: '',
  name: '',
  phone: '',
  email: '',
};

/** A parent or student who wants to save, buy or review something on a public page: no need to ask who they are. */
export const isVisitor = (next: string | null) => Boolean(next && !/^\/(dashboard|admin)\b/.test(next));

/** The screens for each kind of account. */
export function stepsFor(role: SignUp['role']): StepId[] {
  if (role === 'SCHOOL_ADMIN') return ['role', 'place', 'levels', 'days', 'you', 'password'];
  if (role === 'INSTITUTION_ADMIN') return ['role', 'place', 'type', 'you', 'password'];
  if (role === 'LEARNER') return ['you', 'password'];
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

/**
 * After the code is right, or after somebody with an account logged in from the sign-up: saves the page they described
 * (a parent's account becomes a school's or institution's first). If it fails, the dashboard asks for the details, so
 * nobody is stuck. Returns where to go when there was a page to save.
 */
export async function createKeptListing(phone: string, role?: string): Promise<string | null> {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as {
      phone: string;
      listing: Listing;
    } | null;
    if (!kept || kept.phone !== normalizeUgPhone(phone)) return null;
    sessionStorage.removeItem(KEY);
    // An account of another kind (e.g. a university's) keeps to its own dashboard.
    if (role && role !== 'LEARNER' && role !== `${kept.listing.kind.toUpperCase()}_ADMIN`) return null;
    const home = `/dashboard/${kept.listing.kind}`;
    if (role === 'LEARNER')
      await api('/me/owner', {
        method: 'POST',
        json: { role: kept.listing.kind === 'school' ? 'SCHOOL_ADMIN' : 'INSTITUTION_ADMIN' },
      });
    await createListing(kept.listing).catch(() => undefined);
    return home;
  } catch {
    return null;
  }
}

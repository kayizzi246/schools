/**
 * Everything about a listing that is filled in, together on one page for the super admin (owner, 2026-12-29: "everything
 * in the same section"; before: a tab each). Every page of the team's own dashboard is here or below: leave nothing out.
 */
export const INFO_PARTS = {
  school: [
    { key: 'profile', label: 'Details' },
    { key: 'photos', label: 'Photos & video' },
    { key: 'fees', label: 'Fees' },
    { key: 'admissions', label: 'Admissions' },
    { key: 'results', label: 'UNEB' },
    { key: 'activities', label: 'Co-curricular' },
    { key: 'personnel', label: 'Personnel' },
    { key: 'bursaries', label: 'Bursaries' },
  ],
  institution: [
    { key: 'profile', label: 'Details' },
    { key: 'photos', label: 'Photos' },
    { key: 'programmes', label: 'Programmes' },
    { key: 'campuses', label: 'Campuses' },
    { key: 'bursaries', label: 'Bursaries' },
  ],
} as const;

/** The tabs: all the information first, then the daily work. */
const WORK = [
  { key: 'enquiries', label: 'Messages' },
  { key: 'staff', label: 'Team' },
  { key: 'plans', label: 'Plan & payments' },
  { key: 'analytics', label: 'Numbers' },
  { key: '', label: 'Summary' },
] as const;
export const SECTIONS = {
  school: [
    { key: 'profile', label: 'School information' },
    WORK[0],
    { key: 'applications', label: 'Applications' },
    ...WORK.slice(1),
  ],
  institution: [{ key: 'profile', label: 'All information' }, ...WORK],
} as const;

export type ListingKind = keyof typeof INFO_PARTS;
export type InfoKey = (typeof INFO_PARTS)[ListingKind][number]['key'];
export type TabKey = 'profile' | 'applications' | (typeof WORK)[number]['key'];
export type SectionKey = InfoKey | TabKey;

export const isInfo = (kind: ListingKind, k: string): k is InfoKey =>
  INFO_PARTS[kind].some((s) => s.key === k);
export const isSection = (kind: ListingKind, k: string): k is SectionKey =>
  isInfo(kind, k) || SECTIONS[kind].some((s) => s.key === k);

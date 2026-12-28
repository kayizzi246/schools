/** Every page of a school's own dashboard, for the super admin too: leave nothing out (owner, 2026-12-28). */
export const SCHOOL_SECTIONS = [
  { key: 'profile', label: 'Details' },
  { key: 'photos', label: 'Photos & documents' },
  { key: 'fees', label: 'School fees' },
  { key: 'admissions', label: 'Admissions' },
  { key: 'results', label: 'UNEB performance' },
  { key: 'activities', label: 'Co-curricular' },
  { key: 'personnel', label: 'Personnel' },
  { key: 'bursaries', label: 'Bursaries' },
  { key: 'enquiries', label: 'Messages' },
  { key: 'applications', label: 'Applications' },
  { key: 'staff', label: 'Team' },
  { key: 'plans', label: 'Plan & payments' },
  { key: 'analytics', label: 'Numbers' },
  { key: '', label: 'Summary' },
] as const;
export type SchoolSectionKey = (typeof SCHOOL_SECTIONS)[number]['key'];

export const isSchoolSection = (k: string): k is SchoolSectionKey => SCHOOL_SECTIONS.some((s) => s.key === k);

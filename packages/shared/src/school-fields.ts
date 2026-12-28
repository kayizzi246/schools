import type { BoardingType, SchoolLevel } from './constants';

/**
 * The school form (owner, 2026-12-28): the fields and drop-downs of the owner's Access form "FrmSchools", in its order,
 * with the spelling put right. One answer there can stand for several of ours: "Boys Boarding" is a gender and a
 * boarding type, "UNEB & Cambridge" is two curricula. Search keeps working on ours; the functions here translate.
 */

type Option<T extends string> = { value: T; label: string };

// ───────────────────────── Type (TblSchool_Type) ─────────────────────────

export const SCHOOL_TYPES = [
  'DAYCARE_NURSERY',
  'DAYCARE_NURSERY_PRIMARY',
  'INTERNATIONAL_SCHOOL',
  'JUNIOR_SCHOOL',
  'NURSERY_PRIMARY',
  'NURSERY_SCHOOL',
  'NURSERY_PRIMARY_SECONDARY',
  'PRIMARY_SCHOOL',
  'SECONDARY_SCHOOL',
  'SECONDARY_A_LEVEL',
  'SECONDARY_O_A_LEVEL',
  'SECONDARY_O_LEVEL',
  'SPECIAL_NEEDS_SCHOOL',
  'VOCATIONAL_SCHOOL',
] as const;
export type SchoolType = (typeof SCHOOL_TYPES)[number];

/** The levels a type stands for. `null`: the name does not say, so the form asks. */
const TYPE_LEVELS: Record<SchoolType, SchoolLevel[] | null> = {
  DAYCARE_NURSERY: ['KINDERGARTEN'],
  DAYCARE_NURSERY_PRIMARY: ['KINDERGARTEN', 'PRIMARY'],
  INTERNATIONAL_SCHOOL: null,
  JUNIOR_SCHOOL: ['KINDERGARTEN', 'PRIMARY'],
  NURSERY_PRIMARY: ['KINDERGARTEN', 'PRIMARY'],
  NURSERY_SCHOOL: ['KINDERGARTEN'],
  NURSERY_PRIMARY_SECONDARY: ['KINDERGARTEN', 'PRIMARY', 'O_LEVEL'],
  PRIMARY_SCHOOL: ['PRIMARY'],
  SECONDARY_SCHOOL: ['O_LEVEL'],
  SECONDARY_A_LEVEL: ['A_LEVEL'],
  SECONDARY_O_A_LEVEL: ['O_LEVEL', 'A_LEVEL'],
  SECONDARY_O_LEVEL: ['O_LEVEL'],
  SPECIAL_NEEDS_SCHOOL: null,
  VOCATIONAL_SCHOOL: null,
};
export const typeAsksLevels = (type: string | null | undefined) =>
  Boolean(type) && TYPE_LEVELS[type as SchoolType] === null;

/** These say "Secondary" only: A-Level counts when the school has combinations, or had it before. */
const A_LEVEL_OPEN: readonly SchoolType[] = ['SECONDARY_SCHOOL', 'NURSERY_PRIMARY_SECONDARY'];

export function levelsOfType(
  type: SchoolType,
  more: { levels?: readonly SchoolLevel[]; combinations?: readonly string[]; combType?: string | null } = {},
): SchoolLevel[] {
  const own = TYPE_LEVELS[type];
  if (!own) return [...(more.levels ?? [])];
  const aLevel =
    A_LEVEL_OPEN.includes(type) &&
    (more.levels?.includes('A_LEVEL') ||
      Boolean(more.combinations?.length) ||
      Boolean(more.combType && more.combType !== 'NOT_APPLICABLE'));
  return aLevel ? [...own, 'A_LEVEL'] : [...own];
}

/** For schools saved with levels only (uploads, older sign-ups). Null when no type fits, e.g. primary with O-Level. */
export function typeOfLevels(levels: readonly string[]): SchoolType | null {
  const has = (l: SchoolLevel) => levels.includes(l);
  const [k, p, o, a] = [has('KINDERGARTEN'), has('PRIMARY'), has('O_LEVEL'), has('A_LEVEL')];
  if (k && p && (o || a)) return o ? 'NURSERY_PRIMARY_SECONDARY' : null;
  if ((k || p) && (o || a)) return null;
  if (k && p) return 'NURSERY_PRIMARY';
  if (k) return 'NURSERY_SCHOOL';
  if (p) return 'PRIMARY_SCHOOL';
  if (o && a) return 'SECONDARY_O_A_LEVEL';
  if (o) return 'SECONDARY_O_LEVEL';
  return a ? 'SECONDARY_A_LEVEL' : null;
}

// ───────────────────────── Category (TblSchool_Category) ─────────────────────────

type Gender = 'MIXED' | 'GIRLS' | 'BOYS';
export const SCHOOL_CATEGORIES = [
  'BOYS_BOARDING',
  'BOYS_DAY_BOARDING',
  'GIRLS_BOARDING',
  'GIRLS_DAY_BOARDING',
  'MIXED_DAY_BOARDING',
  'MIXED_DAY',
] as const;
export type SchoolCategory = (typeof SCHOOL_CATEGORIES)[number];

const CATEGORY_PARTS: Record<SchoolCategory, { gender: Gender; boardingType: BoardingType }> = {
  BOYS_BOARDING: { gender: 'BOYS', boardingType: 'BOARDING' },
  BOYS_DAY_BOARDING: { gender: 'BOYS', boardingType: 'BOTH' },
  GIRLS_BOARDING: { gender: 'GIRLS', boardingType: 'BOARDING' },
  GIRLS_DAY_BOARDING: { gender: 'GIRLS', boardingType: 'BOTH' },
  MIXED_DAY_BOARDING: { gender: 'MIXED', boardingType: 'BOTH' },
  MIXED_DAY: { gender: 'MIXED', boardingType: 'DAY' },
};
export const categoryParts = (c: SchoolCategory) => CATEGORY_PARTS[c];

/** Null for the three that are not on the owner's list (mixed boarding, boys day, girls day). */
export const categoryOf = (gender: string, boardingType: string): SchoolCategory | null =>
  SCHOOL_CATEGORIES.find(
    (c) => CATEGORY_PARTS[c].gender === gender && CATEGORY_PARTS[c].boardingType === boardingType,
  ) ?? null;

/** "Mixed Day and Boarding"; also words the three that are not on the list. */
export function categoryLabel(gender: string, boardingType: string): string {
  const g = { MIXED: 'Mixed', BOYS: 'Boys', GIRLS: 'Girls' }[gender] ?? '';
  const b = { DAY: 'Day', BOARDING: 'Boarding', BOTH: 'Day and Boarding' }[boardingType] ?? '';
  return `${g} ${b}`.trim();
}
export const CATEGORY_OPTIONS: Option<SchoolCategory>[] = SCHOOL_CATEGORIES.map((c) => ({
  value: c,
  label: categoryLabel(CATEGORY_PARTS[c].gender, CATEGORY_PARTS[c].boardingType),
}));

// ───────────────────────── Curriculum (TblSchool_Curriculum) ─────────────────────────

export const CURRICULUM_CHOICES = [
  'INTL_CAMBRIDGE',
  'INTL_OXFORD',
  'UNEB_ONLY',
  'UNEB_CAMBRIDGE',
  'UNEB_OXFORD',
] as const;
export type CurriculumChoice = (typeof CURRICULUM_CHOICES)[number];
type CurriculumCode = 'UNEB' | 'CAMBRIDGE' | 'OXFORD' | 'IB' | 'OTHER';
const CURRICULUM_PARTS: Record<CurriculumChoice, CurriculumCode[]> = {
  INTL_CAMBRIDGE: ['CAMBRIDGE'],
  INTL_OXFORD: ['OXFORD'],
  UNEB_ONLY: ['UNEB'],
  UNEB_CAMBRIDGE: ['UNEB', 'CAMBRIDGE'],
  UNEB_OXFORD: ['UNEB', 'OXFORD'],
};
const CURRICULUM_LABELS: Record<CurriculumChoice, string> = {
  INTL_CAMBRIDGE: 'International (Cambridge)',
  INTL_OXFORD: 'International (Oxford)',
  UNEB_ONLY: 'UNEB',
  UNEB_CAMBRIDGE: 'UNEB & Cambridge',
  UNEB_OXFORD: 'UNEB & Oxford',
};
export const CURRICULUM_OPTIONS: Option<CurriculumChoice>[] = CURRICULUM_CHOICES.map((c) => ({
  value: c,
  label: CURRICULUM_LABELS[c],
}));
export const curriculaOf = (c: CurriculumChoice): CurriculumCode[] => [...CURRICULUM_PARTS[c]];
export const curriculumChoice = (curricula: readonly string[]): CurriculumChoice | null =>
  CURRICULUM_CHOICES.find(
    (c) =>
      CURRICULUM_PARTS[c].length === curricula.length &&
      CURRICULUM_PARTS[c].every((x) => curricula.includes(x)),
  ) ?? null;

// ───────────────────────── The other drop-downs ─────────────────────────

/** TblSchool_Faith. The codes are the older "religion" ones, so nothing saved is lost. */
export const FAITH_OPTIONS = [
  { value: 'ANGLICAN', label: 'Anglican' },
  { value: 'CATHOLIC', label: 'Catholic' },
  { value: 'CHRISTIAN', label: 'Christian' },
  { value: 'ISLAMIC', label: 'Muslim' },
  { value: 'OTHER', label: 'Others' },
  { value: 'PENTECOSTAL', label: 'Pentecostal' },
  { value: 'SDA', label: 'SDA' },
  { value: 'NON_DENOMINATIONAL', label: 'Universal' },
] as const;
export const faithLabel = (v: string) => FAITH_OPTIONS.find((o) => o.value === v)?.label ?? v;

/** TblSchool_Ownership. */
export const OWNERSHIP_OPTIONS = [
  { value: 'CHURCH_OWNED', label: 'Church-Owned' },
  { value: 'COMMUNITY', label: 'Community School' },
  { value: 'CULTURAL_INSTITUTION', label: 'Cultural Institution' },
  { value: 'GOVERNMENT', label: 'Government' },
  { value: 'GOVERNMENT_AIDED', label: 'Government-Aided' },
  { value: 'PRIVATE', label: 'Private' },
  { value: 'PUBLIC', label: 'Public' },
] as const;

/** TblCountries. */
export const COUNTRIES = ['UGANDA', 'KENYA', 'RWANDA', 'TANZANIA'] as const;
/** TblComb_Type. */
export const COMB_TYPES = ['ARTS_SCIENCES', 'ARTS_ONLY', 'NOT_APPLICABLE', 'SCIENCES_ONLY'] as const;
/** TblSchool_Vocational. */
export const VOCATIONAL_STATUSES = ['NON_VOCATIONAL', 'NOT_APPLICABLE', 'VOCATIONAL'] as const;

/** TblSchool_Subjects. */
export const SUBJECT_SUGGESTIONS = [
  'English',
  'Mathematics',
  'Geography',
  'Chemistry',
  'Physics',
  'CRE',
  'Physical Education',
  'Agriculture',
  'Swahili',
  'German',
  'French',
] as const;

/** TblSchool_Combinations: the letters and the subjects behind them. */
export const COMBINATIONS: Record<string, string> = {
  DAG: 'Divinity, Agriculture, Geography',
  HED: 'History, Economics, Divinity',
  LEG: 'Luganda, Economics, Geography',
  MEG: 'Maths, Economics, Geography',
  PCB: 'Physics, Chemistry, Biology',
  PCM: 'Physics, Chemistry, Maths',
  PEM: 'Physics, Economics, Maths',
};

// ───────────────────────── Fees: class and term fees ─────────────────────────

type FeeType = 'DAY' | 'BOARDING';
const FEE_END = /[\s–—-]*\(?\b(day|boarding)\b\)?\s*$/i;

/**
 * The fees table has two columns, Class and Term fees. A school with day and boarding pupils writes "P1 Boarding";
 * we keep the class and the kind apart, so parents still see the two side by side and can filter by them.
 */
export function readFeeClass(
  text: string,
  boardingType: string,
): { classLabel: string; boardingType: FeeType } {
  const said = FEE_END.exec(text);
  const classLabel = text.replace(FEE_END, '').trim();
  if (said && classLabel)
    return { classLabel, boardingType: said[1]!.toLowerCase() === 'day' ? 'DAY' : 'BOARDING' };
  return { classLabel: text.trim(), boardingType: boardingType === 'BOARDING' ? 'BOARDING' : 'DAY' };
}
export const feeClassText = (fee: { classLabel: string; boardingType: string }, boardingType: string) =>
  boardingType === 'BOTH' || (boardingType === 'BOARDING' ? 'BOARDING' : 'DAY') !== fee.boardingType // an older row of the other kind
    ? `${fee.classLabel} ${fee.boardingType === 'BOARDING' ? 'Boarding' : 'Day'}`
    : fee.classLabel;

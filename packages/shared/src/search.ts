import { z } from 'zod';
import {
  AWARD_LEVELS,
  BOARDING_TYPES,
  CATEGORIES,
  CURRICULA,
  GENDERS,
  INSTITUTION_TYPES,
  INTAKES,
  MATERIAL_LEVELS,
  MATERIAL_TYPES,
  PROVIDER_TYPES,
  RELIGIONS,
  SCHOOL_OWNERSHIPS,
  SCHOOL_LEVELS,
  STUDY_MODES,
  type Category,
} from './constants';
import { COURSE_CATEGORIES, INSTITUTE_CATEGORIES, INSTITUTE_TYPES } from './institute-fields';
import { SCHOOL_TYPES } from './school-fields';

export const SORTS = [
  'relevance',
  'price_asc',
  'price_desc',
  'rating',
  'distance',
  'newest',
  'popular',
] as const;
export type Sort = (typeof SORTS)[number];
export const SORT_LABELS: Record<Sort, string> = {
  relevance: 'Best match',
  price_asc: 'Lowest price',
  price_desc: 'Highest price',
  rating: 'Top rated',
  distance: 'Nearest',
  newest: 'Newest',
  popular: 'Most popular',
};

/** Turn `a,b` or ['a','b'] or ['a,b','c'] into a cleaned list; drop values not in the allowed list. */
const list = <T extends readonly string[]>(allowed?: T) =>
  z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      const items = (Array.isArray(v) ? v : [v])
        .flatMap((s) => s.split(','))
        .map((s) => s.trim())
        .filter(Boolean);
      const ok = allowed ? items.filter((s) => (allowed as readonly string[]).includes(s)) : items;
      return ok.length ? Array.from(new Set(ok)) : undefined;
    });

/** A number that silently becomes undefined when invalid ("never a 500"). */
const num = (min = -Infinity, max = Infinity) =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      const n = Number(v);
      return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
    });

const one = <T extends readonly [string, ...string[]]>(allowed: T) =>
  z
    .string()
    .optional()
    .transform((v) => ((allowed as readonly string[]).includes(v ?? '') ? (v as T[number]) : undefined));

const bool = z
  .union([z.string(), z.boolean()])
  .optional()
  .transform((v) => (v === true || v === 'true' || v === '1' ? true : undefined));

export const searchParamsSchema = z.object({
  category: one(CATEGORIES).transform((v) => v ?? 'schools'),
  q: z
    .string()
    .optional()
    .transform((v) => v?.trim().slice(0, 100) || undefined),
  where: z
    .string()
    .optional()
    .transform((v) => v?.trim().toLowerCase().slice(0, 60) || undefined),
  sort: one(SORTS).transform((v) => v ?? 'relevance'),
  page: num(1, 500).transform((v) => Math.floor(v ?? 1)),
  view: one(['programmes', 'institutions'] as const),
  lat: num(-90, 90),
  lng: num(-180, 180),
  radiusKm: num(1, 200),
  district: list(),
  ratingMin: num(0, 5),
  // schools
  level: list([...SCHOOL_LEVELS, ...MATERIAL_LEVELS] as const),
  feesMin: num(0),
  feesMax: num(0),
  boarding: one(BOARDING_TYPES),
  gender: one(GENDERS),
  curriculum: list(CURRICULA),
  religion: list(RELIGIONS),
  schoolType: list(SCHOOL_TYPES),
  ownership: list(SCHOOL_OWNERSHIPS),
  facilities: list(),
  // institutions (and `ownership` above)
  instituteType: list(INSTITUTE_TYPES),
  awarding: list(INSTITUTE_CATEGORIES),
  courseCategory: list(COURSE_CATEGORIES),
  type: list([...INSTITUTION_TYPES, ...MATERIAL_TYPES] as const),
  award: list(AWARD_LEVELS),
  faculty: list(),
  mode: list(STUDY_MODES),
  intake: list(INTAKES),
  tuitionMin: num(0),
  tuitionMax: num(0),
  durationMax: num(1, 120),
  accredited: bool,
  hostels: bool,
  // schools that have not said their fees / day or boarding / gender are shown too, after the ones that match
  unsure: bool,
  // materials
  class: list(),
  subject: list(),
  price: one(['FREE', 'PAID'] as const),
  priceMin: num(0),
  priceMax: num(0),
  providerType: list(PROVIDER_TYPES),
  yearMin: num(1990, 2100),
  yearMax: num(1990, 2100),
  // preview=1: count-only request from the filter sheet; not logged, no suggestions
  preview: bool,
});

export type SearchParams = z.output<typeof searchParamsSchema>;
export type SearchParamsInput = z.input<typeof searchParamsSchema>;

/** Keys that are filters (shown as chips, removed by "Clear all"). */
export const FILTER_KEYS = [
  'district',
  'ratingMin',
  'level',
  'feesMin',
  'feesMax',
  'boarding',
  'gender',
  'curriculum',
  'religion',
  'schoolType',
  'ownership',
  'facilities',
  'type',
  'instituteType',
  'awarding',
  'courseCategory',
  'award',
  'faculty',
  'mode',
  'intake',
  'tuitionMin',
  'tuitionMax',
  'durationMax',
  'accredited',
  'hostels',
  'class',
  'subject',
  'price',
  'priceMin',
  'priceMax',
  'providerType',
  'yearMin',
  'yearMax',
  'radiusKm',
  'where',
] as const;

export interface SearchResultBase {
  id: string;
  slug: string;
  name: string;
  featured: boolean;
  rating: number;
  reviewCount: number;
  distanceKm: number | null;
  /** The listing has no map pin: the distance is to its village or sub-county. */
  distanceAbout?: boolean;
  imageUrl: string | null;
  /** School / institution logo (cards show it instead of the photo when there is one). */
  logoUrl?: string | null;
  lat: number | null;
  lng: number | null;
}
export interface SchoolResult extends SearchResultBase {
  kind: 'school';
  district: string;
  /** Full street address when the school has one (e.g. "Nateete Business Centre, Wakaliga Road, Kampala"). */
  address: string | null;
  /** SCHOOL_TYPES; null for a school saved with levels no type fits. */
  type: string | null;
  levels: string[];
  boardingType: string;
  gender: string;
  curricula: string[];
  feesFrom: number | null;
  verified: boolean;
  /** Rank in Uganda in a national exam: { rank: 22, name: "UACE 2025" }. */
  exam: { rank: number; name: string } | null;
}
export interface ProgrammeResult extends SearchResultBase {
  kind: 'programme';
  institutionName: string;
  institutionSlug: string;
  awardLevel: string;
  durationMonths: number;
  /** Set for a length from the list; needed for courses of a few weeks. */
  duration: string | null;
  studyModes: string[];
  intakes: string[];
  tuitionPerSemester: number;
  district: string;
}
export interface InstitutionResult extends SearchResultBase {
  kind: 'institution';
  type: string;
  district: string;
  /** Full street address when the institution has one. */
  address: string | null;
  programmeCount: number;
  hostels: boolean;
  accredited: boolean;
  tuitionFrom: number | null;
}
export interface MaterialResult extends SearchResultBase {
  kind: 'material';
  type: string;
  level: string;
  classLabel: string | null;
  subject: string;
  priceUGX: number;
  providerName: string;
  pages: number | null;
  videoDurationSec: number | null;
}
export type SearchResult = SchoolResult | ProgrammeResult | InstitutionResult | MaterialResult;

/** What many schools have not told us yet; a search on it must not say that they do not have it. */
export type NotSaid = 'fees' | 'boarding' | 'gender';

export interface SearchResponse {
  category: string;
  total: number;
  page: number;
  pageSize: number;
  counts: Record<string, number>;
  results: SearchResult[];
  /** Results this visitor does not get without a pass (only set when there are some). */
  locked?: number;
  /** What the words of the search were read as: ["Secondary", "Boarding", "in Gulu"]. */
  readAs?: string[];
  /** Schools that fit the rest of the search but have not said their fees, day or boarding, or gender. */
  notSaid?: { count: number; about: NotSaid[]; shown: boolean };
  /** Nothing was as close as asked: these are the nearest, within this many km. */
  widerKm?: number;
  suggestions?: {
    didYouMean?: string;
    relaxFilter?: { key: string; count: number };
    /** Nothing in the place that was typed: the same search without it. */
    elsewhere?: { place: string; q: string; count: number };
  };
  searchId?: string;
}

/** GET /search/matches: how many of each kind match, for the header search. */
export interface SearchMatches {
  counts: Record<Category, number>;
  best: Category;
}

export interface Suggestion {
  type: 'school' | 'institution' | 'programme' | 'subject' | 'district' | 'material';
  label: string;
  value: string;
  href?: string;
  /** Where it is, to tell two schools with one name apart. */
  hint?: string;
}

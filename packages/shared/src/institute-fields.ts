import type { AWARD_LEVELS, INSTITUTION_TYPES, STUDY_MODES } from './constants';

/**
 * Universities, institutes and their courses: the drop-downs of the owner's Access forms "FrmInstitutes" and
 * "FrmPrograms" (owner, 2026-12-28), spelling put right. As with schools (school-fields.ts), search keeps working on
 * our shorter lists; each answer here says which of ours it stands for.
 */

type InstitutionGroup = (typeof INSTITUTION_TYPES)[number];
type AwardGroup = (typeof AWARD_LEVELS)[number];
type Mode = (typeof STUDY_MODES)[number];

/** TblInstitutes_Type. `null`: the name does not say which group, so the one saved before stays. */
const TYPES = {
  AGRICULTURAL_SCHOOL: ['Agricultural School', 'COLLEGE'],
  AGRICULTURE_FISHERIES_FORESTRY: ['Agriculture, Fisheries and Forestry', 'COLLEGE'],
  ALLIED_HEALTH: ['Allied Health Institution', 'COLLEGE'],
  ART: ['Art Institution', 'COLLEGE'],
  AVIATION_INSTITUTE: ['Aviation Institute', 'COLLEGE'],
  AVIATION_INSTITUTION: ['Aviation Institution', 'COLLEGE'],
  BUSINESS: ['Business Institution', 'COLLEGE'],
  CHARTERED_UNIVERSITY: ['Chartered University', 'UNIVERSITY'],
  COOPERATIVE_COLLEGE: ['Cooperative College', 'COLLEGE'],
  FISHERIES: ['Fisheries Institute', 'COLLEGE'],
  HEALTH: ['Health Institution', 'COLLEGE'],
  LAW: ['Law Institute', 'COLLEGE'],
  MANAGEMENT: ['Management Institution', 'COLLEGE'],
  MEDIA: ['Media Institute', 'COLLEGE'],
  METEOROLOGICAL: ['Meteorological Institution', 'COLLEGE'],
  NATIONAL_TEACHERS_COLLEGE: ['National Teachers College', 'COLLEGE'],
  NURSING_MIDWIFERY: ['Nursing & Midwifery Institution', 'COLLEGE'],
  OTHERS: ['Others', null],
  POLYTECHNIC_SCHOOL: ['Polytechnic School', 'TECHNICAL'],
  POLYTECHNIC_COLLEGE: ['Polytechnic College', 'TECHNICAL'],
  PROVISIONALLY_LICENSED: ['Provisionally Licensed University', 'UNIVERSITY'],
  PUBLIC_UNIVERSITY: ['Public University', 'UNIVERSITY'],
  SURVEY: ['Survey Institution', 'COLLEGE'],
  TEACHERS_COLLEGE: ["Teacher's College", 'COLLEGE'],
  TECHNICAL_COLLEGE: ['Technical College', 'TECHNICAL'],
  THEOLOGY: ['Theology', 'COLLEGE'],
  TOURISM: ['Tourism Institution', 'COLLEGE'],
  VOCATIONAL_TECHNICAL: ['Vocational / Technical Institute', 'TECHNICAL'],
} as const satisfies Record<string, readonly [string, InstitutionGroup | null]>;
export type InstituteType = keyof typeof TYPES;
const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
export const INSTITUTE_TYPES = keys(TYPES);
export const institutionGroup = (t: InstituteType): InstitutionGroup | null => TYPES[t][1];

/** TblInstitutes_Category. */
const CATEGORIES = {
  CERTIFICATE_AWARDING: 'Certificate Awarding Institution',
  DEGREE_AWARDING: 'Degree Awarding Institution',
  DIPLOMA_AWARDING: 'Diploma Awarding Institution',
} as const;
export const INSTITUTE_CATEGORIES = keys(CATEGORIES);

/** "Awards" is free text in Access; these are the words used there. */
export const AWARD_SUGGESTIONS = ['Ph.D', 'Masters', 'Bachelors', 'Diplomas', 'Certificates'] as const;

/** TblPrograms_Category, with our field of study (FACULTIES) for the search and the course pages. */
const COURSE_CATEGORIES_ = {
  AGRICULTURE: ['Agriculture', 'agriculture'],
  AVIATION: ['Aviation and Airport Operations', 'engineering'],
  BEAUTY: ['Beauty', 'arts'],
  BUSINESS_MANAGEMENT_SCIENCES: ['Business and Management Sciences', 'business'],
  BUSINESS_MANAGEMENT: ['Business Management', 'business'],
  COMPUTING: ['Computing and Information Sciences', 'ict'],
  ENGINEERING: ['Engineering', 'engineering'],
  FISH_TECHNOLOGY: ['Fish Technology', 'agriculture'],
  FISHERIES_AQUACULTURE: ['Fisheries and Aquaculture', 'agriculture'],
  HEALTH_SCIENCES: ['Health Sciences', 'health'],
  HOSPITALITY: ['Hospitality', 'business'],
  HUMANITIES: ['Humanities', 'arts'],
  MARINE: ['Marine Vessel Construction & Engineering', 'engineering'],
  MEDICAL: ['Medical', 'health'],
  NATURAL_SCIENCES: ['Natural Sciences', 'engineering'],
  SCIENCE_TECHNOLOGY: ['Science and Technology', 'engineering'],
} as const;
export type CourseCategory = keyof typeof COURSE_CATEGORIES_;
export const COURSE_CATEGORIES = keys(COURSE_CATEGORIES_);
export const fieldOfCategory = (c: CourseCategory): string => COURSE_CATEGORIES_[c][1];

/** TblPrograms_Award, with the class (TblPrograms_Class) each belongs to. */
const AWARDS = {
  BACHELORS: ["Bachelor's Degree", 'DEGREE'],
  CERTIFICATE_AWARD: ['Certificate', 'CERTIFICATE'],
  DIPLOMA_AWARD: ['Diploma', 'DIPLOMA'],
  DOCTORATE: ['Doctorate Degree', 'POSTGRAD'],
  HIGHER_DIPLOMA: ['Higher Diploma', 'DIPLOMA'],
  MASTERS: ['Masters Degree', 'POSTGRAD'],
} as const satisfies Record<string, readonly [string, AwardGroup]>;
export type CourseAward = keyof typeof AWARDS;
export const COURSE_AWARDS = keys(AWARDS);
export const classOfAward = (a: CourseAward): AwardGroup => AWARDS[a][1];

/** TblPrograms_Class: the same four groups as our award levels, in the words of the Access list. */
export const COURSE_CLASS_OPTIONS: { value: AwardGroup; label: string }[] = [
  { value: 'CERTIFICATE', label: 'Certificate' },
  { value: 'DIPLOMA', label: 'Diploma' },
  { value: 'POSTGRAD', label: 'Postgraduate' },
  { value: 'DEGREE', label: 'Undergraduate' },
];

/** TblPrograms_Duration, shortest first. Search and sorting use whole months; a course of weeks counts as one. */
const DURATIONS = {
  WEEKS_2: ['2 weeks', 1],
  WEEKS_3: ['3 weeks', 1],
  MONTHS_2: ['2 months', 2],
  MONTHS_3: ['3 months', 3],
  MONTHS_6: ['6 months', 6],
  MONTHS_8: ['8 months', 8],
  MONTHS_10: ['10 months', 10],
  YEARS_1: ['1 year', 12],
  YEARS_2: ['2 years', 24],
  YEARS_3: ['3 years', 36],
  YEARS_4: ['4 years', 48],
  YEARS_5: ['5 years', 60],
  YEARS_6: ['6 years', 72],
} as const;
export type CourseDuration = keyof typeof DURATIONS;
export const COURSE_DURATIONS = keys(DURATIONS);
export const monthsOf = (d: CourseDuration): number => DURATIONS[d][1];
/** For courses saved in months. Null when the list has no such length (e.g. 18 months). */
export const durationOf = (months: number): CourseDuration | null =>
  COURSE_DURATIONS.find((d) => !d.startsWith('WEEKS') && DURATIONS[d][1] === months) ?? null;

/** "TblInstitutes_Study Programs". */
export const STUDY_PROGRAMMES: { value: Mode; label: string }[] = [
  { value: 'DAY', label: 'Full Day Program' },
  { value: 'EVENING', label: 'Evening Program' },
  { value: 'HOLIDAY', label: 'Holiday Program' },
  { value: 'PART_TIME', label: 'Part-Time Program' },
  { value: 'SELF_STUDY', label: 'Self-Study Program' },
  { value: 'WEEKEND', label: 'Weekend Program' },
];
/** "TblPrograms_Study Format"; its third one, self-study, is in the list above. */
export const STUDY_FORMATS: { value: Mode; label: string }[] = [
  { value: 'ONLINE', label: 'Online' },
  { value: 'ON_SITE', label: 'On-Site' },
  { value: 'SELF_STUDY', label: 'Self-Study' },
];

const first = (o: Record<string, readonly [string, unknown]>) =>
  Object.fromEntries(Object.entries(o).map(([k, [text]]) => [k, text]));
const INSTITUTE_LABELS: Record<string, Record<string, string>> = {
  type: first(TYPES),
  category: CATEGORIES,
  course: first(COURSE_CATEGORIES_),
  award: first(AWARDS),
  duration: first(DURATIONS),
};
/** The words of one list: the lists share codes with others on the site, so each is looked up on its own. */
export const instituteLabel = (list: 'type' | 'category' | 'course' | 'award' | 'duration', v: string) =>
  INSTITUTE_LABELS[list]?.[v] ?? v;
export const instituteOptions = (list: 'type' | 'category' | 'course' | 'award' | 'duration') =>
  Object.entries(INSTITUTE_LABELS[list] ?? {}).map(([value, label]) => ({ value, label }));

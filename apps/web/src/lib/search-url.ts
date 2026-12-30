import type { Category } from '@edu/shared';

/** Each category has its own search page; the category is the path, not a query parameter. */
export const CATEGORY_PATH: Record<Category, string> = {
  schools: '/schools',
  institutions: '/institutions',
  materials: '/materials',
};

/**
 * Section pages: one category with one filter fixed (e.g. /schools/primary = schools with level=PRIMARY).
 * Each has its own search bar, advanced search and results; searching there stays there.
 */
export type Section = {
  path: string;
  category: Category;
  key: string;
  value: string;
  /** Short name for the section links. */
  label: string;
  title: string;
  sub: string;
};

export const SECTIONS: Section[] = [
  // Before the levels: picking "Primary" on this page stays here (searchHref takes the first section that fits).
  {
    path: '/schools/international',
    category: 'schools',
    key: 'schoolType',
    value: 'INTERNATIONAL_SCHOOL',
    label: 'International',
    title: 'International schools',
    sub: 'International schools across Uganda, with Cambridge, IB or UNEB classes',
  },
  {
    path: '/schools/nursery',
    category: 'schools',
    key: 'level',
    value: 'KINDERGARTEN',
    label: 'Nursery',
    title: 'Nursery & kindergarten schools',
    sub: 'Baby, middle and top class across Uganda',
  },
  {
    path: '/schools/primary',
    category: 'schools',
    key: 'level',
    value: 'PRIMARY',
    label: 'Primary',
    title: 'Primary schools',
    sub: 'P1 to P7, day and boarding',
  },
  {
    path: '/schools/secondary',
    category: 'schools',
    key: 'level',
    value: 'O_LEVEL,A_LEVEL',
    label: 'Secondary',
    title: 'Secondary schools',
    sub: 'O-Level (S1–S4) and A-Level (S5–S6)',
  },
  // After the levels: "primary, boarding" stays on the primary page.
  {
    path: '/schools/boarding',
    category: 'schools',
    key: 'boarding',
    value: 'BOARDING',
    label: 'Boarding',
    title: 'Boarding schools',
    sub: 'Boys, girls and mixed boarding schools',
  },
  {
    path: '/universities',
    category: 'institutions',
    key: 'type',
    value: 'UNIVERSITY',
    label: 'Universities',
    title: 'Universities',
    sub: 'Degree, diploma and postgraduate programmes',
  },
  {
    path: '/colleges',
    category: 'institutions',
    key: 'type',
    value: 'COLLEGE',
    label: 'Colleges',
    title: 'Colleges',
    sub: 'Certificate and diploma courses at colleges',
  },
  {
    path: '/vocational',
    category: 'institutions',
    key: 'type',
    value: 'TECHNICAL',
    label: 'Vocational',
    title: 'Technical & vocational institutes',
    sub: 'Hands-on skills, certificates and diplomas',
  },
  {
    path: '/materials/past-papers',
    category: 'materials',
    key: 'type',
    value: 'PAST_PAPER',
    label: 'Past papers',
    title: 'Past papers',
    sub: 'UNEB and school past papers, many with answers',
  },
  {
    path: '/materials/notes',
    category: 'materials',
    key: 'type',
    value: 'NOTES',
    label: 'Notes',
    title: 'Notes',
    sub: 'Class notes by subject and level',
  },
  {
    path: '/materials/revision-guides',
    category: 'materials',
    key: 'type',
    value: 'REVISION_GUIDE',
    label: 'Revision guides',
    title: 'Revision guides',
    sub: 'Get ready for exams, topic by topic',
  },
  {
    path: '/materials/e-books',
    category: 'materials',
    key: 'type',
    value: 'EBOOK',
    label: 'E-books',
    title: 'E-books',
    sub: 'Textbooks and readers to download',
  },
  {
    path: '/materials/videos',
    category: 'materials',
    key: 'type',
    value: 'VIDEO',
    label: 'Videos',
    title: 'Video lessons',
    sub: 'Watch lessons from verified teachers',
  },
  {
    path: '/materials/short-courses',
    category: 'materials',
    key: 'type',
    value: 'COURSE',
    label: 'Short courses',
    title: 'Short courses',
    sub: 'Online courses you can finish at your own pace',
  },
];

const CATEGORIES = Object.keys(CATEGORY_PATH) as Category[];

export function toCategory(v: string | null | undefined): Category {
  return CATEGORIES.includes(v as Category) ? (v as Category) : 'schools';
}

export function sectionOfPath(path: string): Section | null {
  return SECTIONS.find((s) => s.path === path) ?? null;
}

/** The category whose search page (or section page) this path is, or null when it is not a search page. */
export function categoryOfPath(path: string): Category | null {
  return CATEGORIES.find((c) => CATEGORY_PATH[c] === path) ?? sectionOfPath(path)?.category ?? null;
}

export function sectionsOf(category: Category): Section[] {
  return SECTIONS.filter((s) => s.category === category);
}

/**
 * Link to a search page. `category` in the params picks the category (default schools) and is left out
 * of the query string; when the params hold exactly a section's fixed filter (e.g. level=PRIMARY) the link
 * goes to that section's page instead and that filter is left out too. Empty values are dropped.
 */
export function searchHref(
  params: URLSearchParams | Record<string, string | undefined>,
  category?: Category,
): string {
  const p = new URLSearchParams();
  if (params instanceof URLSearchParams) params.forEach((v, k) => v && p.append(k, v));
  else for (const [k, v] of Object.entries(params)) if (v) p.set(k, v);
  const cat = category ?? toCategory(p.get('category'));
  p.delete('category');
  let path = CATEGORY_PATH[cat];
  const section = sectionsOf(cat).find((s) => p.getAll(s.key).join(',') === s.value);
  if (section) {
    p.delete(section.key);
    path = section.path;
  }
  const qs = p.toString();
  return qs ? `${path}?${qs}` : path;
}

/** The search without its place, for the numbers beside the areas (GET /search/areas). */
export function areaQuery(params: Record<string, string | undefined>): string {
  const skip = ['district', 'where', 'lat', 'lng', 'radiusKm', 'sort', 'page', 'view', 'display', 'preview'];
  const p = new URLSearchParams({ category: 'schools' });
  for (const [k, v] of Object.entries(params)) if (v && !skip.includes(k)) p.set(k, v);
  return p.toString();
}

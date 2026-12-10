/** District and subject lists for the search page's dropdowns and filter chips. */
export interface Lists {
  districts: { slug: string; name: string }[];
  subjects: { slug: string; name: string }[];
}

/** A section link ("All", "Primary 120", …) with its result count. */
export type Chip = { label: string; href: string; count: number | null; active: boolean; all?: boolean };

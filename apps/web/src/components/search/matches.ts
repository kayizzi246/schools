import type { Category } from '@edu/shared';
import { searchHref } from '@/lib/search-url';

/** "8 courses": what a number from another directory counts (institutions are counted by their courses). */
export const MATCH_NOUN: Record<Category, [string, string]> = {
  schools: ['school', 'schools'],
  institutions: ['course', 'courses'],
  materials: ['study material', 'study materials'],
};

/** The same words in another directory; courses open the list of courses, so the number agrees. */
export const matchHref = (category: Category, q: string) =>
  searchHref({ q, ...(category === 'institutions' ? { view: 'programmes' } : {}) }, category);

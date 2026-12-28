/**
 * The super admin edits any school with the school's own pages (owner, 2026-12-28), under
 * /dashboard/admin/schools/<id>. These pages call the same addresses as the school; `forSchool` adds the id.
 */
export const ADMIN_SCHOOLS = '/dashboard/admin/schools';
const OWN_PAGES = ['new', 'upload'];
const SCHOOL_API =
  /^\/(manage\/school|applications\/school|enquiries\/inbox\/school|subscriptions)(?=[/?]|$)/;

/** The school the super admin is editing on this page, or null. */
export function actingSchool(
  pathname = typeof window === 'undefined' ? '' : window.location.pathname,
): string | null {
  if (!pathname.startsWith(`${ADMIN_SCHOOLS}/`)) return null;
  const id = pathname.slice(ADMIN_SCHOOLS.length + 1).split('/')[0];
  return id && !OWN_PAGES.includes(id) ? id : null;
}

/** The API address for the school on this page. Everything else stays as it is. */
export function forSchool(path: string, id = actingSchool()): string {
  if (!id || !SCHOOL_API.test(path) || /[?&]id=/.test(path)) return path;
  return `${path}${path.includes('?') ? '&' : '?'}id=${encodeURIComponent(id)}`;
}

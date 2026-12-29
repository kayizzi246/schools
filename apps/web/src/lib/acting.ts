/**
 * The super admin edits any school (owner, 2026-12-28) or institution (2026-12-29) with its own pages, under
 * /dashboard/admin/schools/<id> and /dashboard/admin/institutions/<id>. These pages call the same addresses as its
 * team; `forListing` adds the id.
 */
export const ADMIN_SCHOOLS = '/dashboard/admin/schools';
export const ADMIN_INSTITUTIONS = '/dashboard/admin/institutions';
export const ADMIN_BASE = { school: ADMIN_SCHOOLS, institution: ADMIN_INSTITUTIONS } as const;
const OWN_PAGES = ['new', 'upload'];
const LISTING_API =
  /^\/(manage\/(school|institution)|applications\/school|enquiries\/inbox\/(school|institution)|subscriptions)(?=[/?]|$)/;

/** The school or institution the super admin is editing on this page, or null. */
export function acting(
  pathname = typeof window === 'undefined' ? '' : window.location.pathname,
): { kind: 'school' | 'institution'; id: string } | null {
  for (const kind of ['school', 'institution'] as const) {
    const root = `${ADMIN_BASE[kind]}/`;
    if (!pathname.startsWith(root)) continue;
    const id = pathname.slice(root.length).split('/')[0];
    return id && !OWN_PAGES.includes(id) ? { kind, id } : null;
  }
  return null;
}
export const actingId = (pathname?: string) => acting(pathname)?.id ?? null;

/** The API address for the listing on this page. Everything else stays as it is. */
export function forListing(path: string, id = actingId()): string {
  if (!id || !LISTING_API.test(path) || /[?&]id=/.test(path)) return path;
  return `${path}${path.includes('?') ? '&' : '?'}id=${encodeURIComponent(id)}`;
}

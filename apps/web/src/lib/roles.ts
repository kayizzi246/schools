import type { Role } from '@edu/shared';

/** Where each role lands after login, and which dashboard sections it may open. */
export function homeFor(role: Role): string {
  switch (role) {
    case 'SCHOOL_ADMIN':
    case 'SCHOOL_STAFF':
      return '/dashboard/school';
    case 'INSTITUTION_ADMIN':
    case 'INSTITUTION_STAFF':
      return '/dashboard/institution';
    case 'PROVIDER':
      return '/dashboard/provider';
    case 'MODERATOR':
    case 'SUPER_ADMIN':
      return '/dashboard/admin';
    default:
      return '/dashboard';
  }
}

const SECTION_ROLES: Record<string, Role[]> = {
  '/dashboard/school': ['SCHOOL_ADMIN', 'SCHOOL_STAFF', 'SUPER_ADMIN'],
  '/dashboard/institution': ['INSTITUTION_ADMIN', 'INSTITUTION_STAFF', 'SUPER_ADMIN'],
  '/dashboard/provider': ['PROVIDER', 'SCHOOL_ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN'],
  '/dashboard/admin': ['MODERATOR', 'SUPER_ADMIN'],
};

export function canOpen(role: Role, pathname: string): boolean {
  const section = Object.keys(SECTION_ROLES).find((p) => pathname === p || pathname.startsWith(`${p}/`));
  return section ? SECTION_ROLES[section]!.includes(role) : true;
}

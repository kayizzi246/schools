import { homeFor, type Role } from '@edu/shared';

export { homeFor };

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

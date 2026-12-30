/**
 * The green "Verified" badge. A school taken over from the owner's old site has none until it has a team of its own,
 * so it comes by itself when the school claims its page (owner, 2026-12-30).
 */
export const hasBadge = (s: { needsClaim: boolean; _count: { memberships: number } }) =>
  !s.needsClaim || s._count.memberships > 0;

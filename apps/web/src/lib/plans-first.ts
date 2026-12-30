/**
 * The plans are the first thing a school or an institution sees after signing up or logging in (owner, 2026-12-30).
 * They choose one or go on without. Not again until the next login, or after a week for those who stay logged in.
 */
const KEY = 'plans-seen';
const WEEK = 7 * 864e5;

export function plansDue(listingId: string, now = Date.now()): boolean {
  try {
    const [id, at] = (localStorage.getItem(KEY) ?? '').split('|');
    return id !== listingId || !(now - Number(at) < WEEK);
  } catch {
    return false; // no storage: it would come back on every visit
  }
}
export function plansSeen(listingId: string, now = Date.now()) {
  try {
    localStorage.setItem(KEY, `${listingId}|${now}`);
  } catch {
    /* not kept */
  }
}
/** At login and logout: the next dashboard starts with the plans. */
export function plansAgain() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
}

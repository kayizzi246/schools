import type { Prisma } from '@edu/db';

const DAY = 864e5;
type Tx = Prisma.TransactionClient;
export type ListingRef = { schoolId: string } | { institutionId: string };

/**
 * A plan that is paid for before the listing is verified waits: ACTIVE with no dates (owner, 2026-12-28: "pay now,
 * start later"), so no paid days are lost. Reminders and expiry only look at terms with an end date.
 */
export const waiting = { status: 'ACTIVE', startsAt: null } as const;

/** Bought at sign-up, right after the SMS code, before there is a school (owner, 2027-01-02): it waits on the person. */
export const noListing = { schoolId: null, institutionId: null } as const;

/**
 * The person has a listing now: what they bought before goes to it, also a payment that is still open. Call it in the
 * transaction that makes the membership. The update locks the rows, and so does the payment when it comes in
 * (fulfilSubscription), so one of the two always sees the other.
 */
export async function attachPlans(tx: Tx, userId: string, listing: ListingRef): Promise<void> {
  const { count } = await tx.subscription.updateMany({
    where: { createdById: userId, ...noListing },
    data: listing,
  });
  if (!count) return;
  const paid = await tx.subscription.findFirst({
    where: { ...listing, ...waiting },
    orderBy: { createdAt: 'asc' },
    include: { plan: true },
  });
  if (!paid) return;
  const select = { status: true, planCode: true } as const;
  const row =
    'schoolId' in listing
      ? await tx.school.findUniqueOrThrow({ where: { id: listing.schoolId }, select })
      : await tx.institution.findUniqueOrThrow({ where: { id: listing.institutionId }, select });
  if (row.status === 'VERIFIED') return void (await startWaitingTerms(tx, listing));
  if (row.planCode !== 'FREE') return;
  // Not verified yet: the plan's features open now, the days start when we verify it.
  const data = { planCode: paid.plan.code };
  if ('schoolId' in listing) await tx.school.update({ where: { id: listing.schoolId }, data });
  else await tx.institution.update({ where: { id: listing.institutionId }, data });
}

/**
 * Starts the waiting terms of a listing that is verified now, one after the other (after a term that still runs).
 * Call it after the listing's status was written in the same transaction. Safe to call again: started terms have dates.
 */
export async function startWaitingTerms(tx: Tx, listing: ListingRef, now = new Date()): Promise<number> {
  const subs = await tx.subscription.findMany({
    where: { ...listing, ...waiting },
    orderBy: { createdAt: 'asc' },
    include: { plan: true },
  });
  if (!subs.length) return 0;
  const running = await tx.subscription.findFirst({
    where: { ...listing, status: 'ACTIVE', endsAt: { gt: now } },
    orderBy: { endsAt: 'desc' },
  });
  let from = running?.endsAt ?? now;
  for (const [i, s] of subs.entries()) {
    const endsAt = new Date(from.getTime() + s.plan.periodDays * DAY);
    await tx.subscription.update({ where: { id: s.id }, data: { startsAt: from, endsAt } });
    if (i === 0 && !running) {
      const data = {
        planCode: s.plan.code,
        ...(s.plan.code === 'FEATURED' ? { isFeatured: true, featuredUntil: endsAt } : {}),
      };
      if ('schoolId' in listing) await tx.school.update({ where: { id: listing.schoolId }, data });
      else await tx.institution.update({ where: { id: listing.institutionId }, data });
    }
    from = endsAt;
  }
  return subs.length;
}

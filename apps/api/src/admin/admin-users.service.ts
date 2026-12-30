import { randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { RequestUser } from '../common/request-user';
import { RatingsService } from '../engagement/ratings.service';
import { PrismaService } from '../prisma/prisma.service';

const slug = { select: { slug: true } };

/** Deleting people (owner, 2026-12-30). Blocking and roles are in AdminService. */
@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly ratings: RatingsService,
  ) {}

  /**
   * Delete a person for good: login, passes, messages, applications and reviews. A school or institution they ran
   * stays online without them. When payments, materials or answers to other people hang on the account, the row stays
   * for those, but empty: no name, phone, email or login. The number is free to sign up again.
   */
  async remove(admin: RequestUser, id: string) {
    if (id === admin.id) throw new BadRequestException('You cannot delete your own account');
    const { tags, rated } = await this.prisma.$transaction(async (tx) => {
      const u = await tx.user.findFirst({
        where: { id, deletedAt: null },
        select: {
          name: true,
          phone: true,
          role: true,
          status: true,
          memberships: { select: { school: slug, institution: slug } },
          reviews: {
            select: { targetType: true, targetId: true, school: slug, institution: slug, material: slug },
          },
          providerProfile: {
            select: { _count: { select: { materials: true, earnings: true, payouts: true } } },
          },
          _count: { select: { orders: true, enquiries: true, applications: true } },
        },
      });
      if (!u) throw new NotFoundException('User not found');
      // The money could still arrive, and what it pays for goes to this account. Unpaid orders close after 48 h.
      if (await tx.order.count({ where: { userId: id, status: 'PENDING' } }))
        throw new ConflictException('A payment of this person is still open. Try again in two days.');

      const answers = await tx.enquiryMessage.count({
        where: { authorId: id, enquiry: { senderId: { not: id } } },
      });
      const shop = Object.values(u.providerProfile?._count ?? {}).some((n) => n > 0);
      const keepRow = u._count.orders > 0 || answers > 0 || shop;

      const mine = { where: { userId: id } };
      await tx.enquiry.deleteMany({ where: { senderId: id } });
      await tx.otpCode.deleteMany({ where: { phone: u.phone } });
      await tx.searchLog.updateMany({ ...mine, data: { userId: null } });
      if (keepRow) {
        await tx.schoolApplication.deleteMany({ where: { parentId: id } });
        await tx.membership.deleteMany(mine);
        await tx.refreshToken.deleteMany(mine);
        await tx.knownDevice.deleteMany(mine);
        await tx.shortlistItem.deleteMany(mine);
        await tx.compareSet.deleteMany(mine);
        await tx.review.deleteMany(mine);
        await tx.libraryItem.deleteMany(mine);
        await tx.notification.deleteMany(mine);
        await tx.savedSearch.deleteMany(mine);
        await tx.accessPass.deleteMany(mine);
        // The role stays: the shop of the platform is found through it (OwnershipService.platformProvider).
        await tx.user.update({
          where: { id },
          data: {
            name: 'Deleted user',
            phone: `deleted-${id}`,
            email: null,
            googleId: null,
            passwordHash: randomBytes(32).toString('hex'),
            districtId: null,
            isPhoneVerified: false,
            isEmailVerified: false,
            status: 'SUSPENDED',
            deletedAt: new Date(),
          },
        });
      } else {
        await tx.user.delete({ where: { id } });
      }
      await this.audit.log(
        {
          actorId: admin.id,
          entity: 'User',
          entityId: id,
          action: 'delete',
          before: {
            name: u.name,
            phone: `…${u.phone.slice(-3)}`,
            role: u.role,
            status: u.status,
            ...u._count,
          },
        },
        tx,
      );
      return {
        tags: [...u.memberships.map((m) => ({ ...m, material: null })), ...u.reviews].flatMap((x) => [
          x.school && `school:${x.school.slug}`,
          x.institution && `institution:${x.institution.slug}`,
          x.material && `material:${x.material.slug}`,
        ]),
        rated: u.reviews,
      };
    });
    for (const r of rated) await this.ratings.recompute(r.targetType, r.targetId);
    const changed = [...new Set(tags.filter((t): t is string => !!t))];
    if (changed.length) this.audit.revalidate([...changed, 'listings']);
    return { ok: true };
  }
}

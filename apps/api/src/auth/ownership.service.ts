import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { RequestUser } from '../common/request-user';
import { PrismaService } from '../prisma/prisma.service';

const ADMIN = new Set(['SUPER_ADMIN', 'MODERATOR']);
/** The seller name buyers see on every material. */
export const PLATFORM_SELLER = 'SchoolsPortal UG';

/** Ownership checks: a user may only manage schools/institutions they are a member of, and only their own provider data. */
@Injectable()
export class OwnershipService {
  constructor(private readonly prisma: PrismaService) {}

  async assertSchool(user: RequestUser, schoolId: string, opts: { ownerOnly?: boolean } = {}) {
    if (ADMIN.has(user.role)) return;
    const m = await this.prisma.membership.findUnique({
      where: { userId_schoolId: { userId: user.id, schoolId } },
    });
    if (!m || (opts.ownerOnly && m.role !== 'OWNER'))
      throw new ForbiddenException('You do not manage this school');
  }

  async assertInstitution(user: RequestUser, institutionId: string, opts: { ownerOnly?: boolean } = {}) {
    if (ADMIN.has(user.role)) return;
    const m = await this.prisma.membership.findUnique({
      where: { userId_institutionId: { userId: user.id, institutionId } },
    });
    if (!m || (opts.ownerOnly && m.role !== 'OWNER'))
      throw new ForbiddenException('You do not manage this institution');
  }

  /** The first school/institution the user manages (dashboards are for one listing). */
  async mySchoolId(user: RequestUser) {
    const m = await this.prisma.membership.findFirst({
      where: { userId: user.id, schoolId: { not: null } },
      orderBy: { createdAt: 'asc' },
    });
    if (!m?.schoolId) throw new NotFoundException('No school linked to your account yet');
    return m.schoolId;
  }

  async myInstitutionId(user: RequestUser) {
    const m = await this.prisma.membership.findFirst({
      where: { userId: user.id, institutionId: { not: null } },
      orderBy: { createdAt: 'asc' },
    });
    if (!m?.institutionId) throw new NotFoundException('No institution linked to your account yet');
    return m.institutionId;
  }

  async myProvider(user: RequestUser) {
    if (user.role === 'SUPER_ADMIN') return this.platformProvider(user);
    const p = await this.prisma.providerProfile.findUnique({ where: { userId: user.id } });
    if (!p) throw new ForbiddenException('No provider profile on this account');
    return p;
  }

  /**
   * Only the platform sells e-learning (owner, 2026-12-18). Every super admin works on one shared seller profile,
   * "SchoolsPortal UG": the oldest super admin's, made on first use.
   */
  async platformProvider(user: RequestUser) {
    const found = await this.prisma.providerProfile.findFirst({
      where: { user: { role: 'SUPER_ADMIN' } },
      orderBy: { createdAt: 'asc' },
    });
    if (found) return found;
    return this.prisma.providerProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, type: 'PUBLISHER', displayName: PLATFORM_SELLER },
    });
  }

  async assertMaterial(user: RequestUser, materialId: string) {
    const m = await this.prisma.material.findUnique({
      where: { id: materialId },
      include: { provider: true },
    });
    if (!m) throw new NotFoundException('Material not found');
    if (!ADMIN.has(user.role) && m.provider.userId !== user.id)
      throw new ForbiddenException('Not your material');
    return m;
  }
}

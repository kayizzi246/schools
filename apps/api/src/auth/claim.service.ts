import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { User } from '@edu/db';
import { maskPhone } from '@edu/shared';
import { AuditService } from '../audit/audit.service';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { OtpService } from './otp.service';

type Kind = 'school' | 'institution';
export interface Manageable {
  kind: Kind;
  id: string;
  name: string;
  slug: string;
  district: string;
}

/** The roles that can take on a listing of each kind. Admins and sellers keep their own dashboards. */
const MAY: Record<Kind, readonly string[]> = {
  school: ['LEARNER', 'SCHOOL_ADMIN', 'SCHOOL_STAFF'],
  institution: ['LEARNER', 'INSTITUTION_ADMIN', 'INSTITUTION_STAFF'],
};

/**
 * "Manage my school" (owner, 2026-12-28): when the number of the person who is logged in is one the admin put on a
 * school (head teacher, bursar, director) or institution (inquiries, registrar, vice chancellor, dean), they may
 * manage it. The head teacher's number is public, so typing it proves nothing: an SMS code to that number does, one
 * typed in minutes ago (sign-up, login) or a new one.
 * Which of the numbers matched is never told.
 */
@Injectable()
export class ClaimService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly otp: OtpService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  /** The listings with this person's number on them. One account manages one listing of a kind, so none after that. */
  async listFor(userId: string): Promise<Manageable[]> {
    if (!env.SMS_ENABLED) return []; // no code, no proof
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        phone: true,
        role: true,
        isPhoneVerified: true,
        memberships: { select: { schoolId: true, institutionId: true } },
      },
    });
    if (!user?.isPhoneVerified || user.memberships.length) return [];
    const phone = user.phone;
    const show = {
      where: { status: { not: 'SUSPENDED' as const } },
      select: { id: true, name: true, slug: true, district: { select: { name: true } } },
      orderBy: { name: 'asc' as const },
      take: 10,
    };
    const [schools, institutions] = await Promise.all([
      MAY.school.includes(user.role)
        ? this.prisma.school.findMany({
            ...show,
            where: { ...show.where, OR: [{ phone }, { bursarPhone: phone }, { directorPhone: phone }] },
          })
        : [],
      MAY.institution.includes(user.role)
        ? this.prisma.institution.findMany({
            ...show,
            where: {
              ...show.where,
              OR: [{ phone }, { registrarPhone: phone }, { vcPhone: phone }, { deanPhone: phone }],
            },
          })
        : [],
    ]);
    const view = (kind: Kind) => (l: (typeof schools)[number]) => ({
      kind,
      id: l.id,
      name: l.name,
      slug: l.slug,
      district: l.district.name,
    });
    return [...schools.map(view('school')), ...institutions.map(view('institution'))];
  }

  async sendCode(userId: string) {
    if (!(await this.listFor(userId)).length)
      throw new NotFoundException('Your number is not on a school or institution here.');
    const { phone } = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    await this.auth.sendOtp(phone, 'VERIFY_PHONE');
    return { masked: maskPhone(phone) };
  }

  /** The first person of a listing nobody manages becomes its owner; otherwise they join its team. */
  async claim(userId: string, kind: Kind, id: string, code?: string): Promise<User> {
    const pick = (await this.listFor(userId)).find((l) => l.kind === kind && l.id === id);
    if (!pick) throw new BadRequestException('Your number is not on this page.');
    const { phone } = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (code) await this.otp.verify(phone, 'VERIFY_PHONE', code);
    else if (!(await this.otp.provenLately(phone)))
      throw new ForbiddenException('Type the code we send you.');
    const where = kind === 'school' ? { schoolId: id } : { institutionId: id };
    const user = await this.prisma.$transaction(async (tx) => {
      // One at a time per listing, so two people cannot both become the owner.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`claim:${id}`}))`;
      if (await tx.membership.count({ where: { userId } }))
        throw new ConflictException('You already manage a page.');
      const owned = await tx.membership.count({ where: { ...where, role: 'OWNER' } });
      await tx.membership.create({ data: { userId, role: owned ? 'STAFF' : 'OWNER', ...where } });
      const base = kind === 'school' ? 'SCHOOL' : 'INSTITUTION';
      const u = await tx.user.update({
        where: { id: userId },
        data: { role: `${base}_${owned ? 'STAFF' : 'ADMIN'}` as const },
      });
      await this.audit.log(
        {
          actorId: userId,
          entity: kind === 'school' ? 'School' : 'Institution',
          entityId: id,
          action: 'claim_by_phone',
          after: { role: owned ? 'STAFF' : 'OWNER' },
        },
        tx,
      );
      return u;
    });
    return user;
  }
}

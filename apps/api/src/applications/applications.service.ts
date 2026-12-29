import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { ApplicationStatus, Prisma } from '@edu/db';
import {
  PLAN_NAMES,
  freeFeaturesAfter,
  schoolPlan,
  shownSchoolPlan,
  type ApplicationUpdateInput,
  type SchoolApplicationInput,
} from '@edu/shared';
import { AuditService } from '../audit/audit.service';
import type { RequestUser } from '../common/request-user';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';

const OPEN: ApplicationStatus[] = ['NEW', 'IN_REVIEW'];

const view = (
  a: Prisma.SchoolApplicationGetPayload<{ include: { school: { select: { name: true; slug: true } } } }>,
) => ({
  id: a.id,
  status: a.status,
  childName: a.childName,
  childDob: a.childDob?.toISOString().slice(0, 10) ?? null,
  childGender: a.childGender,
  classLabel: a.classLabel,
  boarding: a.boarding,
  previousSchool: a.previousSchool,
  parentName: a.parentName,
  parentPhone: a.parentPhone,
  note: a.note,
  schoolNote: a.schoolNote,
  decidedAt: a.decidedAt,
  createdAt: a.createdAt,
  school: a.school,
});

/**
 * Online applications (owner's subscription model, 2026-12-14): parents apply to a school on the Standard or
 * Premium plan; the school team reviews them under Admissions → Applications and accepts or declines.
 */
@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotificationService,
    private readonly audit: AuditService,
  ) {}

  async create(user: RequestUser, input: SchoolApplicationInput) {
    const parent = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!parent.isPhoneVerified) throw new ForbiddenException('Please confirm your phone number first');
    const school = await this.prisma.school.findUnique({
      where: { id: input.schoolId },
      select: {
        id: true,
        name: true,
        status: true,
        planCode: true,
        freeFeatures: true,
        memberships: { select: { userId: true, role: true } },
      },
    });
    if (!school || school.status !== 'VERIFIED') throw new NotFoundException('School not found');
    if (!shownSchoolPlan(school.planCode, school.freeFeatures).applications)
      throw new ForbiddenException(
        'This school does not take online applications. Send it a message instead.',
      );
    const duplicate = await this.prisma.schoolApplication.findFirst({
      where: {
        schoolId: school.id,
        parentId: user.id,
        childName: { equals: input.childName, mode: 'insensitive' },
        status: { in: OPEN },
      },
      select: { id: true },
    });
    if (duplicate)
      throw new ConflictException('You already applied for this child. The school will get back to you.');

    const a = await this.prisma.schoolApplication.create({
      data: {
        schoolId: school.id,
        parentId: user.id,
        parentName: input.parentName,
        parentPhone: parent.phone,
        childName: input.childName,
        childDob: input.childDob ? new Date(`${input.childDob}T00:00:00Z`) : null,
        childGender: input.childGender ?? null,
        classLabel: input.classLabel,
        boarding: input.boarding ?? null,
        previousSchool: input.previousSchool || null,
        note: input.note || null,
      },
    });
    const data = {
      name: school.name,
      childName: a.childName,
      classLabel: a.classLabel,
      parentName: a.parentName,
      parentPhone: a.parentPhone,
      link: `/dashboard/school/applications?open=${a.id}`,
    };
    // Teams get email + in-app; with WhatsApp set up on the server the router sends WhatsApp instead of email.
    for (const m of school.memberships)
      await this.notify.send({
        userId: m.userId,
        template: 'application_received',
        data,
        channels: m.role === 'OWNER' ? ['sms', 'email', 'inApp'] : ['email', 'inApp'],
      });
    if (!school.memberships.length)
      await this.notify.tellAdmins('application_received', {
        ...data,
        link: `/dashboard/admin/schools/${school.id}/applications`,
      });
    return { id: a.id, schoolName: school.name };
  }

  async mine(user: RequestUser) {
    const rows = await this.prisma.schoolApplication.findMany({
      where: { parentId: user.id },
      orderBy: { createdAt: 'desc' },
      include: { school: { select: { name: true, slug: true } } },
      take: 100,
    });
    return rows.map(view);
  }

  async list(schoolId: string, status?: ApplicationStatus) {
    const [rows, counts, school] = await Promise.all([
      this.prisma.schoolApplication.findMany({
        where: { schoolId, ...(status ? { status } : {}) },
        orderBy: { createdAt: 'desc' },
        include: { school: { select: { name: true, slug: true } } },
        take: 300,
      }),
      this.prisma.schoolApplication.groupBy({ by: ['status'], where: { schoolId }, _count: true }),
      this.prisma.school.findUniqueOrThrow({
        where: { id: schoolId },
        select: { planCode: true, freeFeatures: true },
      }),
    ]);
    const on = shownSchoolPlan(school.planCode, school.freeFeatures).applications;
    return {
      items: rows.map(view),
      counts: Object.fromEntries(counts.map((c) => [c.status, c._count])),
      /** Whether parents can apply right now (paid plan); old applications stay readable after a downgrade. */
      accepting: on,
      /** False: only because the super admin opened them for free. */
      byPlan: schoolPlan(school.planCode).applications,
      planName: PLAN_NAMES[school.planCode],
    };
  }

  /** The super admin lets parents apply to a school without a paid plan (owner, 2026-12-29). */
  async setOpen(user: RequestUser, schoolId: string, on: boolean) {
    const s = await this.prisma.school.findUnique({
      where: { id: schoolId },
      select: { slug: true, planCode: true, freeFeatures: true },
    });
    if (!s) throw new NotFoundException('School not found');
    await this.prisma.school.update({
      where: { id: schoolId },
      data: { freeFeatures: freeFeaturesAfter(s.planCode, s.freeFeatures, { applications: on }) },
    });
    await this.audit.log({
      actorId: user.id,
      entity: 'School',
      entityId: schoolId,
      action: on ? 'open_applications' : 'close_applications',
    });
    this.audit.revalidate([`school:${s.slug}`]);
    return { ok: true };
  }

  async update(user: RequestUser, schoolId: string, id: string, input: ApplicationUpdateInput) {
    const a = await this.prisma.schoolApplication.findUnique({
      where: { id },
      include: { school: { select: { name: true, slug: true } } },
    });
    if (!a || a.schoolId !== schoolId) throw new NotFoundException('Application not found');
    const decided = input.status === 'ACCEPTED' || input.status === 'REJECTED';
    const updated = await this.prisma.schoolApplication.update({
      where: { id },
      data: {
        status: input.status,
        schoolNote: input.schoolNote === undefined ? a.schoolNote : input.schoolNote || null,
        decidedAt: decided ? (a.status === input.status ? a.decidedAt : new Date()) : null,
      },
      include: { school: { select: { name: true, slug: true } } },
    });
    await this.audit.log({
      actorId: user.id,
      entity: 'SchoolApplication',
      entityId: id,
      action: 'update_application',
      before: { status: a.status, schoolNote: a.schoolNote },
      after: { status: updated.status, schoolNote: updated.schoolNote },
    });
    if (decided && a.status !== input.status)
      await this.notify.send({
        userId: a.parentId,
        template: 'application_decided',
        data: {
          name: a.school.name,
          result: input.status === 'ACCEPTED' ? 'accepted' : 'declined',
          childName: a.childName,
          classLabel: a.classLabel,
          note: updated.schoolNote,
          link: `/schools/${a.school.slug}`,
        },
        channels: ['email', 'inApp'],
      });
    return view(updated);
  }
}

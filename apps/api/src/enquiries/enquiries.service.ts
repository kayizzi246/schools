import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { EnquiryStatus, Prisma } from '@edu/db';
import type { EnquiryInput } from '@edu/shared';
import { PLATFORM_SELLER } from '../auth/ownership.service';
import type { RequestUser } from '../common/request-user';
import { NotificationService } from '../notifications/notification.service';
import { whatsappReady } from '../notifications/providers';
import { PrismaService } from '../prisma/prisma.service';
import { StatsService } from '../stats/stats.service';

const ADMIN = new Set(['MODERATOR', 'SUPER_ADMIN']);
const NEXT_ALLOWED: Record<EnquiryStatus, EnquiryStatus[]> = {
  NEW: ['REPLIED', 'VISIT_BOOKED', 'ADMITTED', 'CLOSED'],
  REPLIED: ['VISIT_BOOKED', 'ADMITTED', 'CLOSED'],
  VISIT_BOOKED: ['ADMITTED', 'CLOSED', 'REPLIED'],
  ADMITTED: ['CLOSED'],
  CLOSED: ['REPLIED'],
};

const targetSelect = {
  school: { select: { id: true, name: true, slug: true } },
  institution: { select: { id: true, name: true, slug: true } },
  programme: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.EnquiryInclude;

@Injectable()
export class EnquiriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotificationService,
    private readonly stats: StatsService,
  ) {}

  async create(user: RequestUser, input: EnquiryInput) {
    const sender = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!sender.isPhoneVerified) throw new ForbiddenException('Please confirm your phone number first');
    let targetName: string;
    let whatsapp: string | null;
    let members: { userId: string; role: string }[];
    if (input.schoolId) {
      const s = await this.prisma.school.findUnique({
        where: { id: input.schoolId },
        include: { memberships: true },
      });
      if (!s || s.status !== 'VERIFIED') throw new NotFoundException('School not found');
      targetName = s.name;
      whatsapp = s.whatsapp;
      members = s.memberships;
    } else {
      const i = await this.prisma.institution.findUnique({
        where: { id: input.institutionId! },
        include: { memberships: true },
      });
      if (!i || i.status !== 'VERIFIED') throw new NotFoundException('Institution not found');
      if (input.programmeId) {
        const p = await this.prisma.programme.findFirst({
          where: { id: input.programmeId, institutionId: i.id },
        });
        if (!p) throw new BadRequestException('That programme does not belong to this institution');
      }
      targetName = i.name;
      whatsapp = i.whatsapp;
      members = i.memberships;
    }
    const enquiry = await this.prisma.enquiry.create({
      data: {
        senderId: user.id,
        schoolId: input.schoolId ?? null,
        institutionId: input.institutionId ?? null,
        programmeId: input.programmeId ?? null,
        classLabel: input.classLabel ?? null,
        contactName: input.name ?? sender.name,
        contactPhone: sender.phone,
        message: input.message,
        messages: { create: { authorId: user.id, fromTarget: false, body: input.message } },
      },
    });
    const link = input.schoolId
      ? `/dashboard/school/enquiries/${enquiry.id}`
      : `/dashboard/institution/enquiries/${enquiry.id}`;
    await this.alertTeam(members, whatsapp, {
      parentName: enquiry.contactName,
      parentPhone: enquiry.contactPhone,
      classLabel: enquiry.classLabel,
      message: input.message.slice(0, 300),
      link,
    });
    if (!members.length)
      await this.notify.tellAdmins('enquiry_received', {
        parentName: enquiry.contactName,
        classLabel: targetName,
        message: input.message.slice(0, 300),
        link: input.schoolId
          ? `/dashboard/admin/schools/${input.schoolId}/enquiries`
          : `/dashboard/admin/institutions/${input.institutionId}/enquiries`,
      });
    await this.stats.bump(
      input.schoolId ? 'SCHOOL' : 'INSTITUTION',
      (input.schoolId ?? input.institutionId)!,
      'enquiries',
    );
    if (input.programmeId) await this.stats.bump('PROGRAMME', input.programmeId, 'enquiries');
    return { id: enquiry.id, targetName };
  }

  /**
   * Tell the school / institution team about a parent's message (owner, 2026-12-11: leads by WhatsApp, not email).
   * With the listing's WhatsApp number set, one WhatsApp alert goes to that number and the team gets the in-app
   * notice; without it every team member gets a WhatsApp alert on their own phone. If WhatsApp is not set up on
   * the server the old way stays: SMS (owners, first message only) + email + in-app.
   */
  private async alertTeam(
    members: { userId: string; role: string }[],
    listingWhatsApp: string | null,
    data: {
      parentName: string;
      parentPhone: string;
      classLabel: string | null;
      message: string;
      link: string;
    },
    first = true,
  ) {
    const toListing = Boolean(listingWhatsApp) && whatsappReady();
    for (const m of members) {
      await this.notify.send({
        userId: m.userId,
        template: 'enquiry_received',
        data,
        channels: toListing
          ? ['inApp']
          : first && m.role === 'OWNER'
            ? ['sms', 'email', 'inApp']
            : ['email', 'inApp'],
      });
    }
    if (toListing)
      await this.notify.send({
        phone: listingWhatsApp!,
        template: 'enquiry_received',
        data,
        channels: ['whatsapp'],
      });
  }

  /** The user's role in this enquiry: sender, target staff, or admin. */
  private async access(user: RequestUser, id: string) {
    const e = await this.prisma.enquiry.findUnique({ where: { id }, include: targetSelect });
    if (!e) throw new NotFoundException('Enquiry not found');
    if (e.senderId === user.id) return { e, side: 'sender' as const };
    const m = await this.prisma.membership.findFirst({
      where: {
        userId: user.id,
        OR: [{ schoolId: e.schoolId ?? '__' }, { institutionId: e.institutionId ?? '__' }],
      },
    });
    if (m) return { e, side: 'target' as const };
    if (ADMIN.has(user.role)) return { e, side: 'admin' as const };
    throw new ForbiddenException('Not your enquiry');
  }

  async mine(user: RequestUser) {
    const rows = await this.prisma.enquiry.findMany({
      where: { senderId: user.id },
      orderBy: { lastMessageAt: 'desc' },
      include: targetSelect,
    });
    return rows.map((e) => this.summary(e));
  }

  async inbox(
    user: RequestUser,
    target: { schoolId?: string; institutionId?: string },
    status?: EnquiryStatus,
    q?: string,
  ) {
    const rows = await this.prisma.enquiry.findMany({
      where: {
        ...target,
        ...(status ? { status } : {}),
        ...(q
          ? {
              OR: [
                { contactName: { contains: q, mode: 'insensitive' } },
                { message: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { lastMessageAt: 'desc' },
      include: targetSelect,
      take: 200,
    });
    const counts = await this.prisma.enquiry.groupBy({ by: ['status'], where: target, _count: true });
    return {
      items: rows.map((e) => this.summary(e)),
      counts: Object.fromEntries(counts.map((c) => [c.status, c._count])),
    };
  }

  private summary(e: Prisma.EnquiryGetPayload<{ include: typeof targetSelect }>) {
    return {
      id: e.id,
      status: e.status,
      classLabel: e.classLabel,
      contactName: e.contactName,
      contactPhone: e.contactPhone,
      message: e.message,
      createdAt: e.createdAt,
      lastMessageAt: e.lastMessageAt,
      unreadForTarget: e.unreadForTarget,
      unreadForSender: e.unreadForSender,
      target: e.school
        ? { kind: 'school', ...e.school }
        : e.institution
          ? { kind: 'institution', ...e.institution }
          : null,
      programme: e.programme,
    };
  }

  async thread(user: RequestUser, id: string) {
    const { e, side } = await this.access(user, id);
    const messages = await this.prisma.enquiryMessage.findMany({
      where: { enquiryId: id },
      orderBy: { createdAt: 'asc' },
      include: { author: { select: { name: true, role: true } } },
    });
    if (side === 'sender' && e.unreadForSender)
      await this.prisma.enquiry.update({ where: { id }, data: { unreadForSender: false } });
    if (side === 'target' && e.unreadForTarget)
      await this.prisma.enquiry.update({ where: { id }, data: { unreadForTarget: false } });
    return {
      ...this.summary(e),
      side,
      messages: messages.map((m) => ({
        id: m.id,
        body: m.body,
        fromTarget: m.fromTarget,
        // Our team answering for a school (owner, 2026-12-29) is named as us, not as somebody at the school.
        author: m.fromTarget && m.author.role === 'SUPER_ADMIN' ? PLATFORM_SELLER : m.author.name,
        createdAt: m.createdAt,
      })),
    };
  }

  async reply(user: RequestUser, id: string, body: string) {
    const { e, side } = await this.access(user, id);
    if (side === 'admin' && user.role !== 'SUPER_ADMIN')
      throw new ForbiddenException('Only the super admin can reply for a school or institution');
    const fromTarget = side !== 'sender';
    const now = new Date();
    await this.prisma.enquiryMessage.create({ data: { enquiryId: id, authorId: user.id, fromTarget, body } });
    await this.prisma.enquiry.update({
      where: { id },
      data: {
        lastMessageAt: now,
        unreadForSender: fromTarget ? true : e.unreadForSender,
        unreadForTarget: fromTarget ? e.unreadForTarget : true,
        status: fromTarget && (e.status === 'NEW' || e.status === 'CLOSED') ? 'REPLIED' : undefined,
        firstResponseAt: fromTarget && !e.firstResponseAt ? now : undefined,
      },
    });
    if (fromTarget && !e.firstResponseAt) await this.updateResponseTime(e.schoolId, e.institutionId);
    const listingName = e.school?.name ?? e.institution?.name ?? 'The school';
    if (fromTarget) {
      await this.notify.send({
        userId: e.senderId,
        template: 'enquiry_reply',
        data: { listingName, message: body.slice(0, 300), link: `/dashboard/enquiries/${id}` },
      });
    } else {
      const members = await this.prisma.membership.findMany({
        where: { OR: [{ schoolId: e.schoolId ?? '__' }, { institutionId: e.institutionId ?? '__' }] },
      });
      const link = e.schoolId
        ? `/dashboard/school/enquiries/${id}`
        : `/dashboard/institution/enquiries/${id}`;
      const listing = e.schoolId
        ? await this.prisma.school.findUnique({ where: { id: e.schoolId }, select: { whatsapp: true } })
        : await this.prisma.institution.findUnique({
            where: { id: e.institutionId! },
            select: { whatsapp: true },
          });
      await this.alertTeam(
        members,
        listing?.whatsapp ?? null,
        {
          parentName: e.contactName,
          parentPhone: e.contactPhone,
          classLabel: e.classLabel,
          message: body.slice(0, 300),
          link,
        },
        false,
      );
    }
    return this.thread(user, id);
  }

  async setStatus(user: RequestUser, id: string, status: EnquiryStatus) {
    const { e, side } = await this.access(user, id);
    // The super admin helps a school with its inbox (owner, 2026-12-28).
    if (side !== 'target' && !(side === 'admin' && user.role === 'SUPER_ADMIN'))
      throw new ForbiddenException('Only the school or institution can change the status');
    if (!NEXT_ALLOWED[e.status].includes(status))
      throw new BadRequestException(`Cannot move from ${e.status} to ${status}`);
    // "Replied" set by hand (the school answered on WhatsApp or by phone) counts as the first reply for reply time.
    const firstReply = status === 'REPLIED' && !e.firstResponseAt;
    await this.prisma.enquiry.update({
      where: { id },
      data: {
        status,
        unreadForSender: true,
        ...(firstReply ? { firstResponseAt: new Date(), unreadForTarget: false } : {}),
      },
    });
    if (firstReply) await this.updateResponseTime(e.schoolId, e.institutionId);
    return this.thread(user, id);
  }

  /** Median minutes to first reply over the last 90 days → listing.responseTimeMins. */
  private async updateResponseTime(schoolId: string | null, institutionId: string | null) {
    const col = schoolId ? 'schoolId' : 'institutionId';
    const id = schoolId ?? institutionId;
    const r = await this.prisma.$queryRawUnsafe<{ m: number | null }[]>(
      `SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM ("firstResponseAt" - "createdAt")) / 60)::int AS m
         FROM "Enquiry" WHERE "${col}" = $1 AND "firstResponseAt" IS NOT NULL AND "createdAt" > now() - interval '90 days'`,
      id,
    );
    const mins = r[0]?.m ?? null;
    if (schoolId)
      await this.prisma.school.update({ where: { id: schoolId }, data: { responseTimeMins: mins } });
    else if (institutionId)
      await this.prisma.institution.update({
        where: { id: institutionId },
        data: { responseTimeMins: mins },
      });
  }
}

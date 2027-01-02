import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type User } from '@edu/db';
import { maskPhone, phoneHints } from '@edu/shared';
import { AuditService } from '../audit/audit.service';
import { attachPlans } from '../payments/waiting-terms';
import { hmac, safeEqual } from '../common/crypto';
import { env } from '../config/env';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { OtpService } from './otp.service';

export type Kind = 'school' | 'institution';
export interface Manageable {
  kind: Kind;
  id: string;
  name: string;
  slug: string;
  district: string;
}

/** Words that nearly every name has: "Hope Primary School" is looked for as "hope". */
const COMMON =
  /^(the|of|and|for|school|schools|ss|sss|primary|nursery|kindergarten|day|boarding|secondary|senior|high|junior|college|university|institute|institution)$/i;

const CALL_SMS_A_DAY = 20;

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
    private readonly notify: NotificationService,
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
            where: {
              ...show.where,
              OR: [
                { phone },
                { otherPhones: { has: phone } },
                { bursarPhone: phone },
                { directorPhone: phone },
              ],
            },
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

  /** Sign-up, "Is your school here?": public pages only, spelling mistakes allowed. Nothing found = they add it. */
  async find(q: string): Promise<Manageable[]> {
    const words = q
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean);
    const own = words.filter((w) => !COMMON.test(w));
    const name = (own.length ? own : words).join(' ').slice(0, 80);
    if (name.length < 2) return [];
    const all = Prisma.join(
      name.split(' ').map((w) => Prisma.sql`l.name ILIKE ${`%${w}%`}`),
      ' AND ',
    );
    const from = (kind: Kind, table: Prisma.Sql) => Prisma.sql`
      (SELECT ${kind} AS kind, l.id, l.name, l.slug, d.name AS district, (${all}) AS exact,
              word_similarity(${name}, l.name) + similarity(${q.slice(0, 120)}, l.name) AS sim
         FROM ${table} l JOIN "District" d ON d.id = l."districtId"
        WHERE l.status = 'VERIFIED' AND ((${all}) OR word_similarity(${name}, l.name) > 0.6)
        ORDER BY exact DESC, sim DESC LIMIT 8)`;
    const rows = await this.prisma.$queryRaw<(Manageable & { exact: boolean; sim: number })[]>(
      Prisma.sql`SELECT * FROM (${from('school', Prisma.sql`"School"`)} UNION ALL ${from('institution', Prisma.sql`"Institution"`)}) x
        ORDER BY exact DESC, sim DESC, name LIMIT 8`,
    );
    return rows.map(({ kind, id, name, slug, district }) => ({ kind, id, name, slug, district }));
  }

  /** One listing by its id, in the same shape as `find`. */
  async one(id: string): Promise<Manageable[]> {
    const q = {
      where: { id, status: 'VERIFIED' as const },
      select: { id: true, name: true, slug: true, district: { select: { name: true } } },
    };
    const school = await this.prisma.school.findFirst(q);
    const l = school ?? (await this.prisma.institution.findFirst(q));
    if (!l) return [];
    return [
      { kind: school ? 'school' : 'institution', id, name: l.name, slug: l.slug, district: l.district.name },
    ];
  }

  /**
   * The mobile numbers of a listing: those the admin put on it and those of its team. Some are private (bursar,
   * director, registrar...), so they never leave the API: see `numbers`.
   */
  private async phonesOf(kind: Kind, id: string): Promise<string[]> {
    const where = { id, status: 'VERIFIED' as const };
    const team = { memberships: { select: { user: { select: { phone: true } } }, take: 10 } };
    let own: (string | null)[];
    let members: { user: { phone: string } }[];
    if (kind === 'school') {
      const s = await this.prisma.school.findFirst({
        where,
        select: { phone: true, otherPhones: true, bursarPhone: true, directorPhone: true, ...team },
      });
      if (!s) throw new NotFoundException('School not found.');
      own = [s.phone, ...s.otherPhones, s.directorPhone, s.bursarPhone];
      members = s.memberships;
    } else {
      const i = await this.prisma.institution.findFirst({
        where,
        select: { phone: true, registrarPhone: true, vcPhone: true, deanPhone: true, ...team },
      });
      if (!i) throw new NotFoundException('Institution not found.');
      own = [i.phone, i.registrarPhone, i.vcPhone, i.deanPhone];
      members = i.memberships;
    }
    const phones = [...own, ...members.map((m) => m.user.phone)].filter(
      // A landline gets no SMS.
      (p): p is string => /^\+2567\d{8}$/.test(p ?? ''),
    );
    return [...new Set(phones)];
  }

  /** Stands for a number of a listing without telling it. */
  private ref(id: string, phone: string) {
    return hmac(env.JWT_REFRESH_SECRET, `claim|${id}|${phone}`).slice(0, 32);
  }

  /** Sign-up: the numbers of the school that was picked, only their last three digits, and not whose they are. */
  async numbers(kind: Kind, id: string) {
    const phones = await this.phonesOf(kind, id);
    const hints = phoneHints(phones);
    return {
      sms: env.SMS_ENABLED,
      numbers: env.SMS_ENABLED ? phones.map((p, i) => ({ ref: this.ref(id, p), hint: hints[i]! })) : [],
    };
  }

  /**
   * "We call you": no number on the page is theirs, or we cannot send a code. The super admin gets their name and
   * number, once a day for the same person and page; it proves nothing, so nothing is opened.
   */
  async askCall(kind: Kind, id: string, name: string, phone: string) {
    const [l] = await this.one(id);
    if (!l || l.kind !== kind) throw new NotFoundException('Not found');
    const day = { createdAt: { gt: new Date(Date.now() - 86_400_000) }, action: 'claim_call' };
    const entity = kind === 'school' ? 'School' : 'Institution';
    const [same, all] = await Promise.all([
      this.prisma.auditLog.count({
        where: { ...day, entityId: id, after: { path: ['phone'], equals: phone } },
      }),
      this.prisma.auditLog.count({ where: day }),
    ]);
    if (same) return;
    await this.audit.log({
      actorId: null,
      entity,
      entityId: id,
      action: 'claim_call',
      after: { name, phone },
    });
    await this.notify.tellAdmins(
      'claim_call',
      {
        person: name,
        phone,
        name: l.name,
        district: l.district,
        link: `/dashboard/admin/${kind === 'school' ? 'schools' : 'institutions'}/${id}`,
      },
      // The SMS costs money and the form is open to all: so many a day, the rest in the dashboard only.
      all < CALL_SMS_A_DAY ? ['inApp', 'sms'] : ['inApp'],
    );
  }

  private async phoneOf(kind: Kind, id: string, ref: string) {
    const phone = (await this.phonesOf(kind, id)).find((p) => safeEqual(this.ref(id, p), ref));
    if (!phone) throw new BadRequestException('This number is not on the page any more. Start again.');
    return phone;
  }

  async codeFor(kind: Kind, id: string, ref: string) {
    await this.auth.startPhoneSignIn(await this.phoneOf(kind, id, ref));
  }

  /**
   * Sign-up: the code proves that the number is theirs. They are logged in (a new number gets an account), and the
   * listing is theirs: owner when nobody manages it yet, otherwise its team.
   */
  async enter(kind: Kind, id: string, ref: string, code: string, name: string, deviceId: string) {
    const phone = await this.phoneOf(kind, id, ref);
    let user = await this.auth.finishPhoneSignIn(phone, code, deviceId);
    const mine = await this.prisma.membership.findMany({
      where: { userId: user.id },
      select: {
        schoolId: true,
        institutionId: true,
        school: { select: { name: true } },
        institution: { select: { name: true } },
      },
    });
    if (mine.some((m) => (m.schoolId ?? m.institutionId) === id)) return user;
    if (mine[0])
      throw new ConflictException(
        `This number already manages ${(mine[0].school ?? mine[0].institution)!.name}. Log in to open it.`,
      );
    if (!MAY[kind].includes(user.role))
      throw new ConflictException('This number has another kind of account here. Use a different number.');
    user = await this.claim(user.id, kind, id);
    // "Parent" is the name of an account made with a number only.
    return user.name === 'Parent'
      ? this.prisma.user.update({ where: { id: user.id }, data: { name } })
      : user;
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
      await attachPlans(tx, userId, where);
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
    // The page now has its "Verified" badge, also when it came from the old site.
    if (kind === 'school') {
      const { slug } = await this.prisma.school.findUniqueOrThrow({ where: { id }, select: { slug: true } });
      this.audit.revalidate([`school:${slug}`, 'listings']);
    }
    return user;
  }
}

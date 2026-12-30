import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type SmsCampaign } from '@edu/db';
import {
  SMS_HOURS,
  SMS_MAX_PARTS,
  SMS_PRICE_UGX,
  fillSms,
  phoneHint,
  smsParts,
  smsTemplates,
  type SMS_AGREED_HOW,
  type SmsAudience,
} from '@edu/shared';
import { AuditService } from '../audit/audit.service';
import { randomToken } from '../common/crypto';
import type { RequestUser } from '../common/request-user';
import { env } from '../config/env';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';

interface Person {
  phone: string;
  school: string;
  district: string;
}
/** How many go out in one round (a round a minute), and how many at the same moment. */
const ROUND = 240;
const AT_ONCE = 6;
/** So many refused one after the other: no credit left or a blocked sender. Stop and say so. */
const STOP_AFTER = 10;
const MOBILE = /^\+2567\d{8}$/;

/**
 * News by SMS to schools and institutions (owner, 2026-12-29). Uganda's rules for text messages (UCC, Text and
 * Multimedia Messaging Regulations 2019) are built in: only numbers that agreed (5, 11, 20), a way to stop in every
 * message that is kept for good (12), and nothing at night (19).
 */
@Injectable()
export class MarketingService {
  private readonly logger = new Logger(MarketingService.name);
  private busy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotificationService,
    private readonly audit: AuditService,
  ) {}

  /** "schoolsportalug.com": short, because every sign counts. */
  private site() {
    return env.WEB_ORIGIN.split(',')[0]!
      .replace(/^https?:\/\/(www\.)?/, '')
      .replace(/\/$/, '');
  }
  private withStop(text: string, token: string) {
    return `${text}\nStop: ${this.site()}/s/${token}`;
  }

  // ───────────── who ─────────────

  /** Every mobile number of the audience once, with the first listing it stands on. */
  private async people(a: SmsAudience): Promise<Person[]> {
    const member = a.account === 'ANY' ? undefined : a.account === 'NONE' ? { none: {} } : { some: {} };
    const common = {
      status: 'VERIFIED' as const,
      ...(a.districts.length && { district: { slug: { in: a.districts } } }),
      ...(member && { memberships: member }),
      ...(a.plan !== 'ANY' && { planCode: a.plan === 'FREE' ? ('FREE' as const) : { not: 'FREE' as const } }),
    };
    const [schools, institutions] = await Promise.all([
      a.kind === 'INSTITUTION'
        ? []
        : this.prisma.school.findMany({
            where: { ...common, ...(a.levels.length && { levels: { hasSome: a.levels } }) },
            select: {
              name: true,
              phone: true,
              directorPhone: true,
              bursarPhone: true,
              district: { select: { name: true } },
            },
            orderBy: { schoolNo: 'asc' },
          }),
      a.kind === 'SCHOOL'
        ? []
        : this.prisma.institution.findMany({
            where: common,
            select: { name: true, phone: true, district: { select: { name: true } } },
            orderBy: { name: 'asc' },
          }),
    ]);
    const out = new Map<string, Person>();
    const add = (phone: string | null, x: { name: string; district: { name: string } }) => {
      if (phone && MOBILE.test(phone) && !out.has(phone))
        out.set(phone, { phone, school: x.name, district: x.district.name });
    };
    for (const s of schools) {
      if (a.numbers.includes('MAIN')) add(s.phone, s);
      if (a.numbers.includes('DIRECTOR')) add(s.directorPhone, s);
      if (a.numbers.includes('BURSAR')) add(s.bursarPhone, s);
    }
    for (const i of institutions) add(i.phone, i);
    return [...out.values()];
  }

  /** Of these people: who agreed and did not stop (with the end of their stop link). */
  private async split(people: Person[]) {
    const rows = new Map(
      (await this.prisma.smsContact.findMany({ where: { phone: { in: people.map((p) => p.phone) } } })).map(
        (c) => [c.phone, c] as const,
      ),
    );
    const agreed: (Person & { token: string })[] = [];
    let stopped = 0;
    for (const p of people) {
      const c = rows.get(p.phone);
      if (c?.stoppedAt) stopped++;
      else if (c?.agreedAt) agreed.push({ ...p, token: c.token });
    }
    return { agreed, stopped };
  }

  /** What one part really cost lately; until the first ones are sent, the price EgoSMS publishes. */
  private async price() {
    const real = await this.prisma.smsRecipient.findMany({
      where: { status: 'SENT', costUGX: { gt: 0 } },
      orderBy: { sentAt: 'desc' },
      take: 50,
      select: { costUGX: true, parts: true },
    });
    const parts = real.reduce((n, r) => n + r.parts, 0);
    return parts
      ? { ugx: Math.round(real.reduce((n, r) => n + r.costUGX!, 0) / parts), real: true }
      : { ugx: SMS_PRICE_UGX, real: false };
  }

  // ───────────── what the page shows ─────────────

  async overview() {
    const [plans, campaigns, price, agreed, stopped] = await Promise.all([
      this.prisma.plan.findMany({ where: { code: { in: ['STANDARD', 'FEATURED'] } } }),
      this.prisma.smsCampaign.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
      this.price(),
      this.prisma.smsContact.count({ where: { agreedAt: { not: null }, stoppedAt: null } }),
      this.prisma.smsContact.count({ where: { stoppedAt: { not: null } } }),
    ]);
    const numbers = await this.prisma.smsRecipient.groupBy({
      by: ['campaignId', 'status'],
      where: { campaignId: { in: campaigns.map((c) => c.id) } },
      _count: { _all: true },
      _sum: { costUGX: true },
    });
    const ugx = (code: string) => (plans.find((p) => p.code === code)?.priceUGX ?? 0).toLocaleString('en-US');
    return {
      smsOn: env.SMS_ENABLED,
      hours: SMS_HOURS,
      price,
      agreed,
      stopped,
      stopLine: this.withStop('', 'XXXXXXX').trimStart(),
      templates: smsTemplates(`${this.site()}/join`, { standard: ugx('STANDARD'), premium: ugx('FEATURED') }),
      campaigns: campaigns.map((c) => {
        const of = (...s: string[]) =>
          numbers
            .filter((n) => n.campaignId === c.id && s.includes(n.status))
            .reduce((n, x) => n + x._count._all, 0);
        return {
          id: c.id,
          body: c.body,
          status: c.status,
          note: c.note,
          createdAt: c.createdAt,
          waiting: of('QUEUED', 'SENDING'),
          sent: of('SENT'),
          failed: of('FAILED'),
          stopped: of('STOPPED'),
          costUGX: numbers
            .filter((n) => n.campaignId === c.id)
            .reduce((n, x) => n + (x._sum.costUGX ?? 0), 0),
        };
      }),
    };
  }

  /** How many would get it, and what it costs: for those who agreed, and for everybody in the audience. */
  async count(audience: SmsAudience, body: string) {
    const people = await this.people(audience);
    const { agreed, stopped } = await this.split(people);
    const parts = (list: Person[]) =>
      list.reduce((n, p) => n + smsParts(this.withStop(fillSms(body, p), 'XXXXXXX')).parts, 0);
    const { ugx } = await this.price();
    const [now, all] = body ? [parts(agreed), parts(people)] : [agreed.length, people.length];
    const first = agreed[0] ?? people[0];
    return {
      people: people.length,
      agreed: agreed.length,
      stopped,
      sms: now,
      costUGX: now * ugx,
      allSms: all,
      allCostUGX: all * ugx,
      sample: body && first ? this.withStop(fillSms(body, first), 'XXXXXXX') : null,
    };
  }

  // ───────────── who agreed, who stopped ─────────────

  /** The super admin states that these people agreed, and how. Who said stop before stays out. */
  async agree(admin: RequestUser, audience: SmsAudience, how: (typeof SMS_AGREED_HOW)[number]) {
    const people = await this.people(audience);
    if (!people.length) throw new BadRequestException('Nobody in this group has a mobile number.');
    const now = new Date();
    let added = 0;
    for (let i = 0; i < people.length; i += 1000) {
      const phones = people.slice(i, i + 1000).map((p) => p.phone);
      const made = await this.prisma.smsContact.createMany({
        data: phones.map((phone) => ({ phone, token: randomToken(5) })),
        skipDuplicates: true,
      });
      void made;
      const r = await this.prisma.smsContact.updateMany({
        where: { phone: { in: phones }, agreedAt: null, stoppedAt: null },
        data: { agreedAt: now, agreedHow: how, agreedById: admin.id },
      });
      added += r.count;
    }
    await this.audit.log({
      actorId: admin.id,
      entity: 'SmsContact',
      entityId: 'group',
      action: 'sms_agreed',
      after: { audience, how, added },
    });
    return { added };
  }

  /** Somebody asked on the phone or on WhatsApp to get no more. */
  async stopNumber(admin: RequestUser, phone: string) {
    await this.stop(phone);
    await this.audit.log({ actorId: admin.id, entity: 'SmsContact', entityId: phone, action: 'sms_stopped' });
    return { ok: true };
  }

  private async stop(phone: string) {
    await this.prisma.smsContact.upsert({
      where: { phone },
      update: { stoppedAt: new Date() },
      create: { phone, stoppedAt: new Date(), token: randomToken(5) },
    });
    await this.prisma.smsRecipient.updateMany({
      where: { phone, status: 'QUEUED' },
      data: { status: 'STOPPED' },
    });
  }

  /** The page behind the link in the SMS. Only the last digits: whoever finds the link learns nothing. */
  async stopPage(token: string) {
    const c = await this.prisma.smsContact.findUnique({ where: { token } });
    if (!c) throw new NotFoundException('This link is not right.');
    return { hint: phoneHint(c.phone), stopped: Boolean(c.stoppedAt) };
  }

  async stopByLink(token: string) {
    const c = await this.prisma.smsContact.findUnique({ where: { token } });
    if (!c) throw new NotFoundException('This link is not right.');
    if (c.stoppedAt) return { ok: true };
    await this.stop(c.phone);
    // The rules ask for one last message that says so (regulation 12).
    if (env.SMS_ENABLED)
      await this.notify.sms
        .send(c.phone, 'You will get no more news by SMS from SchoolsPortal UG.')
        .catch((e: Error) => this.logger.warn(`Stop message not sent: ${e.message}`));
    return { ok: true };
  }

  // ───────────── sending ─────────────

  private needSms() {
    if (!env.SMS_ENABLED) throw new BadRequestException('SMS is switched off on this server.');
  }
  private notTooLong(text: string) {
    if (smsParts(text).parts > SMS_MAX_PARTS)
      throw new BadRequestException(
        `Too long: at most ${SMS_MAX_PARTS} SMS for each school. Use fewer words.`,
      );
  }

  /** To the super admin's own phone, to see it before the schools do. */
  async test(admin: RequestUser, body: string) {
    this.needSms();
    const { phone } = await this.prisma.user.findUniqueOrThrow({
      where: { id: admin.id },
      select: { phone: true },
    });
    const text = this.withStop(
      fillSms(body, { school: 'Hilltop Primary School', district: 'Wakiso' }),
      'XXXXXXX',
    );
    this.notTooLong(text);
    const r = await this.notify.sms.send(phone, text);
    if (!r.ok) throw new BadRequestException(`The SMS company said: ${r.error ?? 'not sent'}`);
    return { ok: true, costUGX: r.costUGX ?? null };
  }

  async start(admin: RequestUser, audience: SmsAudience, body: string) {
    this.needSms();
    if (await this.prisma.smsCampaign.count({ where: { status: { in: ['SENDING', 'PAUSED'] } } }))
      throw new ConflictException('Another SMS is still being sent. Wait until it is done, or stop it.');
    const { agreed } = await this.split(await this.people(audience));
    if (!agreed.length)
      throw new BadRequestException('Nobody in this group agreed to get our SMS yet. Add who agreed first.');
    const list = agreed.map((p) => {
      const text = this.withStop(fillSms(body, p), p.token);
      return { phone: p.phone, name: p.school.slice(0, 160), text, parts: smsParts(text).parts };
    });
    for (const x of list) this.notTooLong(x.text);
    const c = await this.prisma.$transaction(
      async (tx) => {
        const made = await tx.smsCampaign.create({
          data: { body, audience: audience as Prisma.InputJsonObject, createdById: admin.id },
        });
        for (let i = 0; i < list.length; i += 1000)
          await tx.smsRecipient.createMany({
            data: list.slice(i, i + 1000).map((x) => ({ ...x, campaignId: made.id })),
          });
        return made;
      },
      { timeout: 60_000 },
    );
    await this.audit.log({
      actorId: admin.id,
      entity: 'SmsCampaign',
      entityId: c.id,
      action: 'sms_send',
      after: { body, audience, people: list.length },
    });
    return { id: c.id, people: list.length };
  }

  async change(admin: RequestUser, id: string, to: 'pause' | 'resume' | 'cancel') {
    const from =
      to === 'pause'
        ? ['SENDING' as const]
        : to === 'resume'
          ? ['PAUSED' as const]
          : ['SENDING' as const, 'PAUSED' as const];
    const status = to === 'pause' ? 'PAUSED' : to === 'resume' ? 'SENDING' : 'CANCELLED';
    const r = await this.prisma.smsCampaign.updateMany({
      where: { id, status: { in: from } },
      data: { status, note: null, ...(to === 'cancel' && { finishedAt: new Date() }) },
    });
    if (!r.count) throw new ConflictException('This SMS has already changed. Reload the page.');
    await this.audit.log({ actorId: admin.id, entity: 'SmsCampaign', entityId: id, action: `sms_${to}` });
    return { ok: true };
  }

  /** Take a finished SMS off the list. Who agreed and who said stop (SmsContact) always stays. */
  async remove(admin: RequestUser, id: string) {
    const c = await this.prisma.smsCampaign.findUnique({
      where: { id },
      select: { body: true, status: true, createdAt: true },
    });
    if (!c) throw new NotFoundException('SMS not found');
    const r = await this.prisma.smsCampaign.deleteMany({
      where: { id, status: { in: ['DONE', 'CANCELLED'] } },
    });
    if (!r.count) throw new ConflictException('This SMS is still going out. Stop it first.');
    await this.audit.log({
      actorId: admin.id,
      entity: 'SmsCampaign',
      entityId: id,
      action: 'delete',
      before: c,
    });
    return { ok: true };
  }

  /** May news go out now? 7:00 to 18:00 in Kampala (UTC+3, no summer time). */
  static open(now = new Date()) {
    const hour = (now.getUTCHours() + 3) % 24;
    return hour >= SMS_HOURS.from && hour < SMS_HOURS.to;
  }

  /** One round, every minute from the worker. Never two at the same time; each number is taken once. */
  async round(now = new Date()): Promise<{ sent: number }> {
    if (this.busy || !env.SMS_ENABLED || !MarketingService.open(now)) return { sent: 0 };
    const c = await this.prisma.smsCampaign.findFirst({
      where: { status: 'SENDING' },
      orderBy: { createdAt: 'asc' },
    });
    if (!c) return { sent: 0 };
    this.busy = true;
    try {
      return await this.sendSome(c);
    } finally {
      this.busy = false;
    }
  }

  private async sendSome(c: SmsCampaign) {
    const batch = await this.prisma.smsRecipient.findMany({
      where: { campaignId: c.id, status: 'QUEUED' },
      take: ROUND,
      orderBy: { id: 'asc' },
    });
    let sent = 0;
    let refused = 0;
    for (let i = 0; i < batch.length; i += AT_ONCE) {
      // Paused or stopped by the super admin meanwhile.
      const still = await this.prisma.smsCampaign.count({ where: { id: c.id, status: 'SENDING' } });
      if (!still) return { sent };
      const results = await Promise.all(
        batch.slice(i, i + AT_ONCE).map(async (r) => {
          // Taken before it is sent: after a crash a number is left out rather than written to twice.
          const mine = await this.prisma.smsRecipient.updateMany({
            where: { id: r.id, status: 'QUEUED' },
            data: { status: 'SENDING' },
          });
          if (!mine.count) return null;
          const out = await this.notify.sms
            .send(r.phone, r.text)
            .catch((e: Error) => ({ ok: false, error: e.message, costUGX: undefined }));
          await this.prisma.smsRecipient.update({
            where: { id: r.id },
            data: out.ok
              ? { status: 'SENT', sentAt: new Date(), costUGX: out.costUGX }
              : { status: 'FAILED', error: (out.error ?? 'Not sent').slice(0, 300) },
          });
          return out;
        }),
      );
      for (const r of results) {
        if (!r) continue;
        if (r.ok) {
          sent++;
          refused = 0;
        } else if (++refused >= STOP_AFTER) {
          await this.prisma.smsCampaign.updateMany({
            where: { id: c.id, status: 'SENDING' },
            data: {
              status: 'PAUSED',
              note: `The SMS company refused ${refused} in a row: ${r.error ?? 'no reason'}`,
            },
          });
          return { sent };
        }
      }
    }
    const left = await this.prisma.smsRecipient.count({ where: { campaignId: c.id, status: 'QUEUED' } });
    if (!left)
      await this.prisma.smsCampaign.updateMany({
        where: { id: c.id, status: 'SENDING' },
        data: { status: 'DONE', finishedAt: new Date() },
      });
    return { sent };
  }
}

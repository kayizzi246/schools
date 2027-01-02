import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { freeFeaturesAfter, type AdminSchoolInput, type InstitutionProfileInput } from '@edu/shared';
import type { Prisma } from '@edu/db';
import type { Response } from 'express';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service';
import type { RequestUser } from '../common/request-user';
import { ManageService } from '../manage/manage.service';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { publicUrl } from '../storage/storage.util';
import {
  fileKind,
  headingKey,
  linesFromExcel,
  linesFromPdf,
  readRow,
  toTable,
  type Key,
  type ParsedRow,
  type Table,
} from './school-import';
import { answers } from './access-file';
import { schoolTemplate } from './school-template';
import {
  EXPORT_COLUMNS,
  NUMBER_COLUMNS,
  exportSelect,
  writeSchools,
  type ExportSchool,
} from './school-export';
import type { AccessPreview } from './access-import.service';

/** The year fees are for: this year in Kampala. */
const thisYear = () => new Date(Date.now() + 3 * 3600_000).getUTCFullYear();

const LIST_SIZE = 25;
/** What a school page can lack: the filters of the super admin's list. */
const MISSING_KEYS = ['fees', 'photos', 'phone', 'team'] as const;
const MISSING: Record<(typeof MISSING_KEYS)[number], Prisma.SchoolWhereInput> = {
  fees: { fees: { none: {} } },
  photos: { photos: { none: {} } },
  phone: { phone: null },
  team: { memberships: { none: {} } },
};
const ORDER = {
  name: [{ name: 'asc' }, { id: 'asc' }],
  updated: [{ updatedAt: 'desc' }, { id: 'asc' }],
  incomplete: [{ profileScore: 'asc' }, { name: 'asc' }, { id: 'asc' }],
} satisfies Record<string, Prisma.SchoolOrderByWithRelationInput[]>;
/** 0772 123 456 and +256772123456 find the same number. */
const phoneTail = (q: string) => {
  const d = q.replace(/\D/g, '').replace(/^(256|0)/, '');
  return d.length >= 6 ? d : null;
};
const clean = (v: unknown) => (v === '' ? undefined : v);
export const adminSchoolList = z.object({
  q: z.preprocess(clean, z.string().trim().max(80).optional()).catch(undefined),
  district: z.preprocess(clean, z.string().max(60).optional()).catch(undefined),
  status: z.enum(['DRAFT', 'PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED']).optional().catch(undefined),
  missing: z.enum(MISSING_KEYS).optional().catch(undefined),
  sort: z.enum(['name', 'updated', 'incomplete']).catch('updated'),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type AdminSchoolList = z.infer<typeof adminSchoolList>;

export interface PreviewRow extends Omit<ParsedRow, 'input'> {
  /** Ready to add (no errors, not already listed). */
  ready: boolean;
  duplicate: boolean;
  levels: string[];
  feeUGX: number | null;
}

/**
 * Schools the super admin adds: one by one (form) or many from a PDF / Excel table (owner, 2026-12-18).
 * They go live at once (VERIFIED, no owner); a school can claim its listing later (Admin → assign owner).
 * The same name in the same district is never added twice.
 */
@Injectable()
export class AdminSchoolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly manage: ManageService,
    private readonly storage: StorageService,
  ) {}

  async create(admin: RequestUser, input: AdminSchoolInput) {
    const d = await this.prisma.district.findUnique({
      where: { slug: input.districtSlug },
      select: { id: true, name: true },
    });
    if (!d)
      throw new BadRequestException({
        message: 'Validation failed',
        errors: [{ path: 'districtSlug', message: 'Choose a district from the list' }],
      });
    if (await this.exists(input.name, d.id))
      throw new ConflictException(`${input.name} in ${d.name} is already listed`);
    const r = await this.insert(admin, input, d, 'form');
    this.audit.revalidate(['listings']);
    return r;
  }

  /** A university or institute from the same form its own team has; live at once, like a school. */
  async createInstitution(admin: RequestUser, input: InstitutionProfileInput) {
    const d = await this.prisma.district.findUnique({
      where: { slug: input.districtSlug },
      select: { id: true, name: true },
    });
    if (!d)
      throw new BadRequestException({
        message: 'Validation failed',
        errors: [{ path: 'districtSlug', message: 'Choose a district from the list' }],
      });
    const twin = await this.prisma.institution.findFirst({
      where: { name: { equals: input.name, mode: 'insensitive' }, districtId: d.id },
      select: { id: true },
    });
    if (twin) throw new ConflictException(`${input.name} in ${d.name} is already listed`);
    const slug = await this.manage.uniqueSlug('institution', input.name);
    const { id } = await this.prisma.institution.create({
      data: { ...this.manage.institutionData(input, d.id), slug, status: 'VERIFIED', verifiedAt: new Date() },
      select: { id: true },
    });
    await this.audit.log({
      actorId: admin.id,
      entity: 'Institution',
      entityId: id,
      action: 'create',
      after: { name: input.name, district: d.name, status: 'VERIFIED', source: 'form' },
    });
    await this.manage.refreshScore('institution', id);
    this.audit.revalidate(['listings']);
    return { id, slug };
  }

  /** The filters of the list. */
  private static whereOf(p: AdminSchoolList): Prisma.SchoolWhereInput {
    const digits = /^\d{1,9}$/.test(p.q ?? '') ? Number(p.q) : null;
    const base: Prisma.SchoolWhereInput = {
      ...(p.district && { district: { slug: p.district } }),
      ...(p.status && { status: p.status }),
      ...(p.q && {
        OR: [
          { name: { contains: p.q, mode: 'insensitive' } },
          ...(digits !== null ? [{ schoolNo: digits }] : []),
          ...(phoneTail(p.q) ? [{ phone: { contains: phoneTail(p.q)! } }] : []),
        ],
      }),
    };
    return p.missing ? { AND: [base, MISSING[p.missing]] } : base;
  }

  /** Every school for the page "Schools": what is on file and what is missing, 25 a page. */
  async list(p: AdminSchoolList) {
    const where = AdminSchoolsService.whereOf(p);
    const count = (w: Prisma.SchoolWhereInput) => this.prisma.school.count({ where: w });
    const [total, rows, all, live, ...gaps] = await Promise.all([
      count(where),
      this.prisma.school.findMany({
        where,
        orderBy: ORDER[p.sort],
        skip: (p.page - 1) * LIST_SIZE,
        take: LIST_SIZE,
        select: {
          id: true,
          schoolNo: true,
          name: true,
          slug: true,
          type: true,
          status: true,
          planCode: true,
          phone: true,
          logoKey: true,
          minFeeUGX: true,
          profileScore: true,
          hasPendingChanges: true,
          updatedAt: true,
          district: { select: { name: true } },
          photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 1, select: { key: true } },
          _count: { select: { photos: true, memberships: true } },
        },
      }),
      count({}),
      count({ status: 'VERIFIED' }),
      ...MISSING_KEYS.map((k) => count(MISSING[k])),
    ]);
    return {
      total,
      page: p.page,
      pageSize: LIST_SIZE,
      counts: { all, live, missing: Object.fromEntries(MISSING_KEYS.map((k, i) => [k, gaps[i] ?? 0])) },
      items: rows.map(({ logoKey, photos, district, _count, ...s }) => {
        const key = logoKey ?? photos[0]?.key;
        return {
          ...s,
          district: district.name,
          imageUrl: key ? publicUrl(key) : null,
          photos: _count.photos,
          team: _count.memberships,
        };
      }),
    };
  }

  /** Every university and institute for the page "Institutions", 25 a page (owner, 2026-12-29). */
  async listInstitutions(p: AdminSchoolList) {
    const text = p.q && { contains: p.q, mode: 'insensitive' as const };
    const where: Prisma.InstitutionWhereInput = {
      ...(p.district && { district: { slug: p.district } }),
      ...(p.status && { status: p.status }),
      ...(text && {
        OR: [
          { name: text },
          { shortName: text },
          ...(phoneTail(p.q!) ? [{ phone: { contains: phoneTail(p.q!)! } }] : []),
        ],
      }),
    };
    const [total, rows] = await Promise.all([
      this.prisma.institution.count({ where }),
      this.prisma.institution.findMany({
        where,
        orderBy: ORDER[p.sort],
        skip: (p.page - 1) * LIST_SIZE,
        take: LIST_SIZE,
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          planCode: true,
          logoKey: true,
          profileScore: true,
          hasPendingChanges: true,
          district: { select: { name: true } },
          photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 1, select: { key: true } },
          _count: { select: { programmes: { where: { status: 'PUBLISHED' } }, memberships: true } },
        },
      }),
    ]);
    return {
      total,
      page: p.page,
      pageSize: LIST_SIZE,
      items: rows.map(({ logoKey, photos, district, _count, ...i }) => {
        const key = logoKey ?? photos[0]?.key;
        return {
          ...i,
          district: district.name,
          imageUrl: key ? publicUrl(key) : null,
          programmes: _count.programmes,
          team: _count.memberships,
        };
      }),
    };
  }

  /**
   * Pause: the page goes offline and keeps everything; Resume puts it back as it was (owner, 2026-12-30). A paid term
   * runs on meanwhile.
   */
  async pause(admin: RequestUser, kind: 'school' | 'institution', id: string, on: boolean) {
    const slug = await this.prisma.$transaction(async (tx) => {
      const select = { slug: true, status: true, pausedFrom: true } as const;
      const now =
        kind === 'school'
          ? await tx.school.findUnique({ where: { id }, select })
          : await tx.institution.findUnique({ where: { id }, select });
      if (!now) throw new NotFoundException(kind === 'school' ? 'School not found' : 'Institution not found');
      if ((now.status === 'SUSPENDED') === on) return now.slug; // two taps, or somebody else was first
      const data = on
        ? { status: 'SUSPENDED' as const, pausedFrom: now.status }
        : { status: now.pausedFrom ?? ('VERIFIED' as const), pausedFrom: null };
      const where = { id, status: now.status };
      const { count } =
        kind === 'school'
          ? await tx.school.updateMany({ where, data })
          : await tx.institution.updateMany({ where, data });
      if (!count) throw new ConflictException('It was just changed. Try again.');
      await this.audit.log(
        {
          actorId: admin.id,
          entity: kind === 'school' ? 'School' : 'Institution',
          entityId: id,
          action: on ? 'pause' : 'resume',
          before: { status: now.status },
          after: { status: data.status },
        },
        tx,
      );
      return now.slug;
    });
    const courses =
      kind === 'institution'
        ? await this.prisma.programme.findMany({ where: { institutionId: id }, select: { slug: true } })
        : [];
    this.audit.revalidate([
      `${kind}:${slug}`,
      ...courses.map((p) => `programme:${p.slug}`),
      'listings',
      'home',
    ]);
    return { ok: true };
  }

  /**
   * Delete a school for good, with everything on its page (owner, 2026-12-29). Orders and payments stay as the
   * record of the money; the logins of its team stay too, without the school.
   */
  async remove(admin: RequestUser, id: string) {
    const { slug, open, closed } = await this.prisma.$transaction(async (tx) => {
      const s = await tx.school.findUnique({
        where: { id },
        select: {
          name: true,
          slug: true,
          schoolNo: true,
          status: true,
          planCode: true,
          logoKey: true,
          profileDocKey: true,
          videoKey: true,
          videoPosterKey: true,
          videoRawKey: true,
          district: { select: { name: true } },
          photos: { select: { key: true, variants: true } },
          personnel: { select: { photoKey: true } },
          documents: { select: { key: true } },
          _count: { select: { memberships: true, enquiries: true, applications: true, reviews: true } },
        },
      });
      if (!s) throw new NotFoundException('School not found');
      // Settling a payment needs its subscription, which goes with the school. Unpaid orders close after 48 h.
      if (await tx.order.count({ where: { status: 'PENDING', subscription: { schoolId: id } } }))
        throw new ConflictException('A plan payment for this school is still open. Try again in two days.');
      await tx.changeRequest.deleteMany({ where: { entity: 'School', entityId: id } });
      await tx.dailyStat.deleteMany({ where: { targetType: 'SCHOOL', targetId: id } });
      await tx.school.delete({ where: { id } });
      await this.audit.log(
        {
          actorId: admin.id,
          entity: 'School',
          entityId: id,
          action: 'delete',
          before: {
            name: s.name,
            slug: s.slug,
            schoolNo: s.schoolNo,
            district: s.district.name,
            status: s.status,
            planCode: s.planCode,
            ...s._count,
          },
        },
        tx,
      );
      const pictures = s.photos.flatMap((p) => [
        p.key,
        ...Object.values((p.variants ?? {}) as Record<string, string | null>),
      ]);
      return {
        slug: s.slug,
        open: [
          s.logoKey,
          s.profileDocKey,
          s.videoKey,
          s.videoPosterKey,
          ...pictures,
          ...s.personnel.map((p) => p.photoKey),
        ],
        closed: [s.videoRawKey, ...s.documents.map((d) => d.key)],
      };
    });
    await this.removeFiles(open, closed);
    this.audit.revalidate([`school:${slug}`, 'listings', 'home']);
    return { ok: true };
  }

  /** The same for a university or college, with its courses and campuses (owner, 2026-12-29). */
  async removeInstitution(admin: RequestUser, id: string) {
    const { slug, courses, open, closed } = await this.prisma.$transaction(async (tx) => {
      const i = await tx.institution.findUnique({
        where: { id },
        select: {
          name: true,
          slug: true,
          instituteNo: true,
          status: true,
          planCode: true,
          logoKey: true,
          district: { select: { name: true } },
          photos: { select: { key: true, variants: true } },
          documents: { select: { key: true } },
          programmes: { select: { id: true, slug: true } },
          _count: { select: { programmes: true, memberships: true, enquiries: true, reviews: true } },
        },
      });
      if (!i) throw new NotFoundException('Institution not found');
      if (await tx.order.count({ where: { status: 'PENDING', subscription: { institutionId: id } } }))
        throw new ConflictException(
          'A plan payment for this institution is still open. Try again in two days.',
        );
      const courseIds = { in: i.programmes.map((p) => p.id) };
      await tx.changeRequest.deleteMany({
        where: {
          OR: [
            { entity: 'Institution', entityId: id },
            { entity: 'Programme', entityId: courseIds },
          ],
        },
      });
      await tx.dailyStat.deleteMany({
        where: {
          OR: [
            { targetType: 'INSTITUTION', targetId: id },
            { targetType: 'PROGRAMME', targetId: courseIds },
          ],
        },
      });
      await tx.institution.delete({ where: { id } });
      await this.audit.log(
        {
          actorId: admin.id,
          entity: 'Institution',
          entityId: id,
          action: 'delete',
          before: {
            name: i.name,
            slug: i.slug,
            instituteNo: i.instituteNo,
            district: i.district.name,
            status: i.status,
            planCode: i.planCode,
            ...i._count,
          },
        },
        tx,
      );
      return {
        slug: i.slug,
        courses: i.programmes.map((p) => `programme:${p.slug}`),
        open: [
          i.logoKey,
          ...i.photos.flatMap((p) => [
            p.key,
            ...Object.values((p.variants ?? {}) as Record<string, string | null>),
          ]),
        ],
        closed: i.documents.map((d) => d.key),
      };
    });
    await this.removeFiles(open, closed);
    this.audit.revalidate([`institution:${slug}`, ...courses, 'listings', 'home']);
    return { ok: true };
  }

  /** Files last: when the database says no, nothing is lost. The demo pictures are shared between listings. */
  private async removeFiles(open: (string | null | undefined)[], closed: (string | null | undefined)[]) {
    const own = (keys: (string | null | undefined)[]) =>
      [...new Set(keys)].filter((k): k is string => !!k && !k.startsWith('demo/'));
    await Promise.all([
      ...own(open).map((k) => this.storage.remove('public', k)),
      ...own(closed).map((k) => this.storage.remove('private', k)),
    ]);
  }

  /** The Excel file to fill in, with today's districts in its list. */
  async template() {
    return schoolTemplate(await this.prisma.district.findMany({ select: { name: true } }));
  }

  /** Every school that fits the filters, with all its details, written to `res` row by row. */
  async exportTo(admin: RequestUser, p: AdminSchoolList, res: Response, numbers = false) {
    const where = AdminSchoolsService.whereOf(p);
    const [total, districts] = await Promise.all([
      this.prisma.school.count({ where }),
      this.prisma.district.findMany({ select: { name: true } }),
    ]);
    await this.audit.log({
      actorId: admin.id,
      entity: 'School',
      entityId: 'export',
      action: 'export_schools',
      after: { schools: total, ...(numbers && { numbers }) },
    });
    const prisma = this.prisma;
    async function* pages() {
      let last: string | undefined;
      for (;;) {
        const page: ExportSchool[] = await prisma.school.findMany({
          where,
          select: exportSelect,
          orderBy: { id: 'asc' },
          take: 500,
          ...(last && { cursor: { id: last }, skip: 1 }),
        });
        if (page.length) yield page;
        if (page.length < 500) return;
        last = page.at(-1)!.id;
      }
    }
    const names = districts.map((d) => d.name).sort((a, b) => a.localeCompare(b));
    try {
      const site = env.WEB_ORIGIN.split(',')[0]!.replace(/\/$/, '');
      await writeSchools(res, pages(), total, names, site, numbers ? NUMBER_COLUMNS : EXPORT_COLUMNS);
    } catch (e) {
      // Half a file must not look like a whole one.
      if (!res.headersSent) throw e;
      res.destroy(e as Error);
    }
  }

  /**
   * Our own download, filled in and uploaded again. A row is compared with what the download would say now: only the
   * cells that were changed count, and an empty one never removes anything. Schools with a team stay as they are.
   */
  private async fillPlan(table: Table) {
    const districts = await this.prisma.district.findMany({ select: { id: true, slug: true, name: true } });
    const byName = new Map(districts.map((d) => [d.name, d]));
    const at = (cells: string[], k: Key) => cells[table.columns.indexOf(k)] ?? '';
    const flat = (v: unknown) =>
      String(v ?? '')
        .replace(/\s+/g, ' ')
        .trim();
    const columns = EXPORT_COLUMNS.flatMap((c) => {
      const key = c.fixed ? null : headingKey(c.heading);
      return key && table.columns.includes(key) ? [{ key, value: c.value }] : [];
    });
    const changes: {
      school: ExportSchool;
      data: Prisma.SchoolUpdateInput;
      fees: AdminSchoolInput['fees'];
      facilities: string[];
    }[] = [];
    const leftOut: { name: string; reason: string }[] = [];
    const count = { same: 0, managed: 0 };
    const seen = new Set<number>();
    const old = table.rows.filter((r) => at(r.cells, 'schoolNo'));
    for (let i = 0; i < old.length; i += 500) {
      const part = old.slice(i, i + 500).map((r) => ({ ...r, no: Number(at(r.cells, 'schoolNo')) }));
      const here = new Map(
        (
          await this.prisma.school.findMany({
            where: {
              schoolNo: {
                in: part.map((r) => r.no).filter((n) => Number.isInteger(n) && n > 0 && n < 2 ** 31),
              },
            },
            select: exportSelect,
          })
        ).map((s) => [s.schoolNo, s]),
      );
      for (const { cells, line, no } of part) {
        const s = here.get(no);
        const name = at(cells, 'name') || s?.name || `Row ${line}`;
        if (!s) {
          leftOut.push({ name, reason: `No school has the ID ${flat(at(cells, 'schoolNo'))}` });
          continue;
        }
        if (seen.has(no)) {
          leftOut.push({ name, reason: 'Twice in this file: only the first row counts' });
          continue;
        }
        seen.add(no);
        const changed = new Set(
          columns
            .filter((c) => flat(at(cells, c.key)) && flat(at(cells, c.key)) !== flat(c.value(s, '')))
            .map((c) => c.key),
        );
        if (!changed.size) {
          count.same++;
          continue;
        }
        if (s._count.memberships) {
          count.managed++;
          continue;
        }
        if ((changed.has('fees') || changed.has('feesHigh')) && s.fees.length) {
          changed.delete('fees');
          changed.delete('feesHigh');
          leftOut.push({
            name,
            reason: 'Fees not changed: this school has them already. Change them on its page.',
          });
        }
        // Only the changed cells are read; the rest is filled in so the row is whole, and then not used.
        const row = readRow(
          line,
          [...table.columns, 'name', 'district', 'type'],
          [
            ...table.columns.map((k, n) => (k && changed.has(k) ? (cells[n] ?? '') : '')),
            s.name,
            s.district.name,
            'Primary School',
          ],
          districts,
          thisYear(),
        );
        const { data, unread } = row.input
          ? this.changedData(row.input, changed, s, cells, table)
          : { data: {}, unread: [] };
        const problems = [
          ...row.errors,
          ...row.warnings.filter((w) => !w.startsWith('Day or boarding')),
          ...unread.map((h) => `${h}: not in the list`),
        ];
        if (problems.length) leftOut.push({ name, reason: problems.join('; ') });
        if (changed.has('district') && row.input) {
          const d = districts.find((x) => x.slug === row.input!.districtSlug) ?? byName.get(s.district.name)!;
          data.district = { connect: { id: d.id } };
        }
        const fees = changed.has('fees') || changed.has('feesHigh') ? (row.input?.fees ?? []) : [];
        const facilities = changed.has('facilities') ? answers.list(at(cells, 'facilities'), 100) : [];
        if (Object.keys(data).length || fees.length || facilities.length)
          changes.push({ school: s, data, fees, facilities });
        else count.same++;
      }
    }
    return { changes, leftOut, count, total: old.length };
  }

  /** The columns behind the cells that were changed; `unread`: headings whose answer is not in its list. */
  private changedData(
    input: AdminSchoolInput,
    changed: Set<Key>,
    s: ExportSchool,
    cells: string[],
    table: Table,
  ) {
    const all = this.manage.schoolData(input, s.districtId);
    const data: Prisma.SchoolUpdateInput = {};
    const unread: string[] = [];
    const heading = (k: Key) => table.headings[table.columns.indexOf(k)] ?? k;
    const plain = {
      name: 'name',
      ownership: 'ownership',
      religion: 'religion',
      address: 'address',
      phone: 'phone',
      bursarPhone: 'bursarPhone',
      directorPhone: 'directorPhone',
      whatsapp: 'whatsapp',
      email: 'email',
      website: 'website',
      bursariesNote: 'bursariesNote',
      unebCentre: 'unebCentre',
      unebCentreNo: 'unebCentreNo',
      unebRanking: 'unebRanking',
      combType: 'combType',
      vocationalStatus: 'vocationalStatus',
      foundedYear: 'foundedYear',
    } as const;
    for (const k of Object.keys(plain) as (keyof typeof plain)[]) {
      if (!changed.has(k)) continue;
      const v = all[plain[k]];
      if (v != null) Object.assign(data, { [plain[k]]: v });
      // Phones, email and website have their own warning.
      else if (['ownership', 'combType', 'vocationalStatus', 'foundedYear'].includes(k))
        unread.push(heading(k));
    }
    if (changed.has('type')) {
      if (input.type) Object.assign(data, { type: all.type, levels: all.levels });
      else unread.push(heading('type'));
    }
    if (changed.has('category')) {
      if (input.category)
        Object.assign(data, { boardingType: all.boardingType, gender: all.gender, categoryKnown: true });
      else unread.push(heading('category'));
    }
    if (changed.has('curricula')) data.curricula = all.curricula;
    if (changed.has('subjectsOLevel')) data.subjectsOLevel = all.subjectsOLevel;
    if (changed.has('vocationalSubjects')) data.vocationalSubjects = all.vocationalSubjects;
    if (changed.has('combinationsALevel')) {
      data.combinationsALevel = all.combinationsALevel;
      data.combinationsArts = all.combinationsArts;
    }
    // With its line breaks.
    if (changed.has('description'))
      data.description = cells[table.columns.indexOf('description')]!.trim().slice(0, 4000);
    if (changed.has('otherPhones') || (changed.has('phone') && input.otherPhones?.length)) {
      const first = input.phone ?? s.phone;
      const kept = changed.has('otherPhones') ? [] : s.otherPhones;
      const more = [...new Set([...(input.otherPhones ?? []), ...kept])]
        .filter((p) => p !== first)
        .slice(0, 5);
      if (more.length) data.otherPhones = more;
    }
    if (Object.keys(data).length)
      data.freeFeatures = freeFeaturesAfter(
        s.planCode,
        s.freeFeatures,
        Object.fromEntries(Object.entries(ManageService.profileFeatures(input)).filter(([, there]) => there)),
      );
    return { data, unread };
  }

  /** The answer the page shows for a filled-in download: numbers, like the Access file. */
  private static fillNumbers(
    p: Awaited<ReturnType<AdminSchoolsService['fillPlan']>>,
    fresh: { ready: number; left: { name: string; reason: string }[] },
  ): AccessPreview {
    const none = { total: 0, new: 0, changed: 0, same: 0, managed: 0 };
    return {
      kind: 'access',
      schools: {
        total: p.total + fresh.ready + fresh.left.length,
        new: fresh.ready,
        changed: p.changes.length,
        same: p.count.same,
        managed: p.count.managed,
      },
      institutions: none,
      courses: { new: 0 },
      leftOut: [...p.leftOut, ...fresh.left],
    };
  }

  /** Null: not our own download. */
  private async fill(file: Buffer) {
    if (fileKind(file) !== 'excel') return null;
    const table = await this.table(file);
    if (!table.columns.includes('schoolNo')) return null;
    const no = table.columns.indexOf('schoolNo');
    const fresh = await this.check({ ...table, rows: table.rows.filter((r) => !r.cells[no]) });
    return {
      plan: await this.fillPlan(table),
      ready: fresh.filter((r) => r.ready),
      left: fresh
        .filter((r) => !r.ready)
        .map((r) => ({
          name: r.name || `Row ${r.line}`,
          reason: r.duplicate ? 'Already listed' : r.errors.join('; '),
        })),
    };
  }

  private async fillFile(
    admin: RequestUser,
    f: NonNullable<Awaited<ReturnType<AdminSchoolsService['fill']>>>,
  ) {
    const { plan } = f;
    const year = thisYear();
    let next = 0;
    const work = async () => {
      while (next < plan.changes.length) {
        const { school: s, data, fees, facilities } = plan.changes[next++]!;
        if (facilities.length) {
          const own = await this.manage.facilitiesOf({ otherFacilities: facilities });
          Object.assign(data, { facilities: { set: own.listed }, otherFacilities: own.others.slice(0, 20) });
        }
        await this.prisma.$transaction(async (tx) => {
          await tx.school.update({ where: { id: s.id }, data });
          if (fees.length) await ManageService.applyFees(tx, s.id, { year, fees });
        });
        await this.manage.refreshScore('school', s.id);
      }
    };
    await Promise.all(Array.from({ length: 5 }, work));
    const districts = new Map(
      (await this.prisma.district.findMany({ select: { id: true, name: true, slug: true } })).map((d) => [
        d.slug,
        d,
      ]),
    );
    for (const r of f.ready)
      await this.insert(admin, r.input!, districts.get(r.input!.districtSlug)!, 'upload');
    await this.audit.log({
      actorId: admin.id,
      entity: 'School',
      entityId: 'export',
      action: 'fill_schools',
      after: {
        changed: plan.changes.length,
        added: f.ready.length,
        // What was there before, to put it back if a file was wrong.
        before: plan.changes.slice(0, 2000).map(({ school, data }) => ({
          id: school.id,
          ...Object.fromEntries(
            Object.keys(data)
              .filter((k) => k !== 'district' && k in school)
              .map((k) => [k, school[k as keyof ExportSchool]]),
          ),
        })) as unknown as Prisma.InputJsonValue,
      },
    });
    for (let i = 0; i < plan.changes.length; i += 100)
      this.audit.revalidate(plan.changes.slice(i, i + 100).map((c) => `school:${c.school.slug}`));
    this.audit.revalidate(['listings', 'home']);
  }

  /** Reads the file and says, row by row, what would be added. Writes nothing. */
  async preview(file: Buffer) {
    const f = await this.fill(file);
    if (f) return AdminSchoolsService.fillNumbers(f.plan, { ready: f.ready.length, left: f.left });
    const { rows, headings } = await this.read(file);
    const ready = rows.filter((r) => r.ready).length;
    return { headings, rows: rows.map(({ input: _input, ...r }) => r), total: rows.length, ready };
  }

  /** Adds every ready row of the file (or only the lines asked for). The file is read again: no row from the client is trusted. */
  async importFile(admin: RequestUser, file: Buffer, lines?: number[]) {
    const f = await this.fill(file);
    if (f) {
      await this.fillFile(admin, f);
      return AdminSchoolsService.fillNumbers(f.plan, { ready: f.ready.length, left: f.left });
    }
    const { rows } = await this.read(file);
    const pick = lines?.length ? new Set(lines) : null;
    const added: { name: string; slug: string }[] = [];
    const skipped: { line: number; name: string; reason: string }[] = [];
    const districts = new Map(
      (await this.prisma.district.findMany({ select: { id: true, name: true, slug: true } })).map((d) => [
        d.slug,
        d,
      ]),
    );
    for (const r of rows) {
      if (pick && !pick.has(r.line)) continue;
      if (!r.ready || !r.input) {
        skipped.push({
          line: r.line,
          name: r.name,
          reason: r.duplicate ? 'Already listed' : r.errors.join('; '),
        });
        continue;
      }
      const d = districts.get(r.input.districtSlug)!;
      // Checked again: another upload may have added it since the preview.
      if (await this.exists(r.input.name, d.id)) {
        skipped.push({ line: r.line, name: r.name, reason: 'Already listed' });
        continue;
      }
      const s = await this.insert(admin, r.input, d, 'upload');
      added.push({ name: r.input.name, slug: s.slug });
    }
    if (added.length) this.audit.revalidate(['listings']);
    return { added: added.length, schools: added, skipped };
  }

  private async table(file: Buffer): Promise<Table> {
    const kind = fileKind(file);
    if (!kind) throw new BadRequestException('Upload a PDF or an Excel file (.xlsx)');
    let lines: string[][];
    try {
      lines = kind === 'pdf' ? await linesFromPdf(file) : await linesFromExcel(file);
    } catch {
      throw new BadRequestException(
        kind === 'pdf'
          ? 'This PDF could not be read. If it is a scan (a photo of paper), type the table in Excel instead.'
          : 'This Excel file could not be read.',
      );
    }
    const table = toTable(lines);
    if (!table)
      throw new BadRequestException(
        lines.length
          ? 'No table found. The first row of the table needs headings, at least “Name” and “District”.'
          : 'No text found in the file. A scanned PDF has no text: type the table in Excel instead.',
      );
    if (!table.rows.length)
      throw new BadRequestException(
        'There are no schools in this file yet. In our template, fill in the sheet “Schools”.',
      );
    return table;
  }

  private async read(file: Buffer) {
    const table = await this.table(file);
    const rows = await this.check(table);
    const headings = table.headings.map((h, i) => ({ text: h, use: table.columns[i] }));
    return { rows, headings };
  }

  /** New schools: what each row says, and whether it is here already. */
  private async check(table: Table) {
    if (table.rows.length > 1000) throw new BadRequestException('At most 1,000 new schools per file');
    const districts = await this.prisma.district.findMany({ select: { id: true, slug: true, name: true } });
    const year = thisYear();
    const parsed = table.rows.map((r) => readRow(r.line, table.columns, r.cells, districts, year));

    // Already listed (same name + district), or twice in this file.
    const byDistrict = new Map(districts.map((d) => [d.slug, d.id]));
    const names = [...new Set(parsed.flatMap((r) => (r.input ? [r.input.name] : [])))];
    const existing = names.length
      ? await this.prisma.school.findMany({
          where: { OR: names.map((n) => ({ name: { equals: n, mode: 'insensitive' as const } })) },
          select: { name: true, districtId: true },
        })
      : [];
    const taken = new Set(existing.map((s) => `${s.name.toLowerCase()}|${s.districtId}`));
    return parsed.map((r) => {
      let duplicate = false;
      if (r.input) {
        const key = `${r.input.name.toLowerCase()}|${byDistrict.get(r.input.districtSlug)}`;
        duplicate = taken.has(key);
        if (!duplicate) taken.add(key);
        else if (!existing.some((s) => `${s.name.toLowerCase()}|${s.districtId}` === key))
          r.warnings.push('Twice in this file: only the first is added');
      }
      return {
        ...r,
        duplicate,
        ready: Boolean(r.input) && !duplicate,
        levels: r.input?.levels ?? [],
        feeUGX: r.input?.fees[0]?.tuitionUGX ?? null,
      };
    });
  }

  private async exists(name: string, districtId: string) {
    return Boolean(
      await this.prisma.school.findFirst({
        where: { name: { equals: name, mode: 'insensitive' }, districtId },
        select: { id: true },
      }),
    );
  }

  private async insert(
    admin: RequestUser,
    input: AdminSchoolInput,
    d: { id: string; name: string },
    source: 'form' | 'upload',
  ) {
    const slug = await this.manage.uniqueSlug('school', `${input.name} ${d.name}`);
    const own = await this.manage.facilitiesOf(input);
    const id = await this.prisma.$transaction(async (tx) => {
      const s = await tx.school.create({
        data: {
          ...this.manage.schoolData(input, d.id),
          slug,
          status: 'VERIFIED',
          verifiedAt: new Date(),
          // What the super admin puts in shows without a paid plan (owner, 2026-12-29).
          freeFeatures: freeFeaturesAfter('FREE', [], ManageService.profileFeatures(input)),
          facilities: { connect: own.listed },
          otherFacilities: own.others,
        },
        select: { id: true },
      });
      if (input.fees.length)
        await ManageService.applyFees(tx, s.id, { year: input.feeYear ?? thisYear(), fees: input.fees });
      await this.audit.log(
        {
          actorId: admin.id,
          entity: 'School',
          entityId: s.id,
          action: 'create',
          after: { name: input.name, district: d.name, status: 'VERIFIED', source },
        },
        tx,
      );
      return s.id;
    });
    await this.manage.refreshScore('school', id);
    return { id, slug };
  }
}

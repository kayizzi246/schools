import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@edu/db';
import {
  classOfAward,
  fieldOfCategory,
  instituteLabel,
  monthsOf,
  profileStrength,
  slugify,
  type CourseCategory,
  PLACE_SLUGS,
} from '@edu/shared';
import { AuditService } from '../audit/audit.service';
import type { RequestUser } from '../common/request-user';
import { PrismaService } from '../prisma/prisma.service';
import {
  nameKey,
  readTables,
  sameName,
  tablesOf,
  type AccessFile,
  type FileInstitute,
  type FileSchool,
} from './access-file';

interface Counts {
  /** Rows that can be on the site. */
  total: number;
  new: number;
  changed: number;
  /** Already on the site and the same. */
  same: number;
  /** Looked after by their own team: the file never changes these. */
  managed: number;
}
export interface AccessPreview {
  kind: 'access';
  schools: Counts;
  institutions: Counts;
  courses: { new: number };
  leftOut: { name: string; reason: string }[];
}

const CHUNK = 500;
const chunks = <T>(xs: T[]) =>
  Array.from({ length: Math.ceil(xs.length / CHUNK) }, (_, i) => xs.slice(i * CHUNK, (i + 1) * CHUNK));
const isEmpty = (v: unknown) => v === null || v === undefined || (Array.isArray(v) && v.length === 0);
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** The answers of the file that are filled in and differ from what is saved. An empty cell never removes anything. */
export function changesOf(data: Record<string, unknown>, now: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) if (!isEmpty(v) && !same(v, now[k])) out[k] = v;
  // Without an answer in the file, "day" and "mixed" are only stand-ins.
  if (data.categoryKnown === false)
    for (const k of ['categoryKnown', 'boardingType', 'gender']) delete out[k];
  return out;
}

/**
 * A page that is here under the same name but did not come from this file (added by hand, or from the old site): only what
 * is empty there is filled in (owner, 2026-12-30). What it says already stays.
 */
export function missingOf(data: Record<string, unknown>, now: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) if (!isEmpty(v) && isEmpty(now[k])) out[k] = v;
  // Which are Arts goes with the list itself.
  if (!('combinationsALevel' in out)) delete out.combinationsArts;
  // "Day" and "mixed" are only stand-ins until somebody says so.
  if (data.categoryKnown === true && now.categoryKnown === false)
    for (const k of ['categoryKnown', 'boardingType', 'gender']) out[k] = data[k];
  return out;
}

/** Gives every new page an address nobody has, without asking the database for each one. */
export function slugMaker(taken: Iterable<string>, max: number) {
  const used = new Set(taken);
  return (text: string) => {
    const root = slugify(text).slice(0, max).replace(/-+$/, '') || 'page';
    let slug = root;
    for (let i = 2; used.has(slug); i++) slug = `${root}-${i}`;
    used.add(slug);
    return slug;
  };
}

/**
 * Puts the owner's Access file on the site (owner, 2026-12-28). It can be uploaded again and again: rows are known by
 * their number in the file, so a second upload adds what is new and changes what was corrected. Pages with a team of
 * their own are left alone. Everything is live at once, like the other schools the super admin adds.
 */
@Injectable()
export class AccessImportService {
  private readonly log = new Logger(AccessImportService.name);
  private busy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private read(file: Buffer): AccessFile {
    try {
      const f = readTables(tablesOf(file));
      if (f.schools.length || f.institutes.length || f.leftOut.length) return f;
    } catch (e) {
      this.log.warn(`Access file not readable: ${e instanceof Error ? e.message : String(e)}`);
      throw new BadRequestException('This Access file could not be read. Close it in Access and try again.');
    }
    throw new BadRequestException(
      'No schools found. The file needs the table “TblSchools” or “TblInstitutes”.',
    );
  }

  private async plan(file: Buffer) {
    const f = this.read(file);
    const districts = new Map(
      (await this.prisma.district.findMany({ select: { id: true, slug: true, name: true } })).map((d) => [
        d.slug,
        d,
      ]),
    );
    const team = { _count: { select: { memberships: true } } } as const;
    const [schoolsNow, instNow] = await Promise.all([
      this.prisma.school.findMany({
        include: { ...team, fees: { select: { classLabel: true, tuitionUGX: true, year: true } } },
      }),
      this.prisma.institution.findMany({
        include: { ...team, programmes: { select: { name: true } } },
      }),
    ]);

    const sort = <
      R extends FileSchool | FileInstitute,
      N extends (typeof schoolsNow)[number] | (typeof instNow)[number],
    >(
      rows: R[],
      now: N[],
      noOf: (n: N) => number | null,
      rowNo: (r: R) => number,
      extra: (r: R, n: N, fill: boolean) => boolean,
    ) => {
      const byNo = new Map(now.map((n) => [noOf(n), n]));
      // Pages with the name of a row that did not come from this file. One page is never taken for two rows.
      const numbers = new Set<number | null>(rows.map(rowNo));
      const byName = new Map<string, N[]>();
      for (const n of now) {
        if (numbers.has(noOf(n))) continue;
        const key = `${nameKey(n.name)}|${n.districtId}`;
        byName.set(key, [...(byName.get(key) ?? []), n]);
      }
      const taken = new Map<N, R>();
      const named = (r: R) =>
        byName.get(`${nameKey(r.data.name)}|${districts.get(r.district ?? '')?.id}`) ?? [];
      // The same phone number settles which one it is, so those choose first.
      for (const r of rows) {
        if (byNo.has(rowNo(r)) || !r.data.phone) continue;
        const n = named(r).find((x) => x.phone === r.data.phone && !taken.has(x));
        if (n) taken.set(n, r);
      }
      const chosen = new Map([...taken].map(([n, r]) => [r, n]));
      const add: (R & { districtId: string; districtName: string })[] = [];
      const change: { row: R; now: N; data: Record<string, unknown>; fill: boolean }[] = [];
      const c: Counts = { total: 0, new: 0, changed: 0, same: 0, managed: 0 };
      for (const r of rows) {
        const d = districts.get(r.district ?? '');
        if (!d) {
          f.leftOut.push({ name: r.data.name, reason: 'No district' });
          continue;
        }
        c.total++;
        const mine = byNo.get(rowNo(r));
        const free = mine || chosen.has(r) ? [] : named(r).filter((n) => !taken.has(n));
        if (free.length > 1) {
          f.leftOut.push({ name: r.data.name, reason: 'More than one page here has this name' });
          continue;
        }
        const twin = mine ?? chosen.get(r) ?? free[0];
        if (twin && !mine) taken.set(twin, r);
        if (!twin) {
          c.new++;
          add.push({ ...r, districtId: d.id, districtName: d.name });
        } else if (twin._count.memberships) c.managed++;
        else {
          const fill = !mine;
          const saved = twin as unknown as Record<string, unknown>;
          const data = fill
            ? missingOf(r.data as Record<string, unknown>, saved)
            : changesOf({ ...(r.data as Record<string, unknown>), districtId: d.id }, saved);
          // Arts or Sciences may have been sorted by hand: only new combinations are sorted again.
          if (!('combinationsALevel' in data)) delete data.combinationsArts;
          if (Object.keys(data).length || extra(r, twin, fill)) {
            c.changed++;
            change.push({ row: r, now: twin, data, fill });
          } else c.same++;
        }
      }
      return { add, change, counts: c };
    };

    const schools = sort(
      f.schools,
      schoolsNow,
      (n) => n.schoolNo,
      (r) => r.schoolNo,
      (r, n, fill) => newFees(r, n.fees, fill),
    );
    const institutions = sort(
      f.institutes,
      instNow,
      (n) => n.instituteNo,
      (r) => r.instituteNo,
      (r, n) => newCourses(r, n.programmes).length > 0,
    );
    const courses =
      institutions.add.reduce((a, i) => a + i.courses.length, 0) +
      institutions.change.reduce((a, i) => a + newCourses(i.row, i.now.programmes).length, 0);
    return { schools, institutions, courses, leftOut: f.leftOut, schoolsNow, instNow };
  }

  /** What the file would do. Writes nothing. */
  async preview(file: Buffer): Promise<AccessPreview> {
    const p = await this.plan(file);
    return {
      kind: 'access',
      schools: p.schools.counts,
      institutions: p.institutions.counts,
      courses: { new: p.courses },
      leftOut: p.leftOut,
    };
  }

  /** The file is read again: nothing from the browser is trusted. If it stops half way, the next upload finishes it. */
  async import(admin: RequestUser, file: Buffer): Promise<AccessPreview> {
    if (this.busy) throw new ConflictException('An upload is already running. Wait a moment.');
    this.busy = true;
    try {
      const p = await this.plan(file);
      await this.saveSchools(p);
      await this.saveInstitutions(p);
      const result: AccessPreview = {
        kind: 'access',
        schools: p.schools.counts,
        institutions: p.institutions.counts,
        courses: { new: p.courses },
        leftOut: p.leftOut,
      };
      await this.audit.log({
        actorId: admin.id,
        entity: 'School',
        entityId: 'access-file',
        action: 'import_access',
        after: { ...result, leftOut: p.leftOut.length },
      });
      this.audit.revalidate(['listings']);
      return result;
    } finally {
      this.busy = false;
    }
  }

  private async saveSchools({ schools, schoolsNow }: Awaited<ReturnType<AccessImportService['plan']>>) {
    const year = new Date(Date.now() + 3 * 3600_000).getUTCFullYear();
    const slug = slugMaker([...schoolsNow.map((s) => s.slug), ...PLACE_SLUGS], 70);
    const feeRows = (id: string, r: FileSchool) =>
      r.fees.map((x, i) => ({
        ...x,
        schoolId: id,
        year,
        sortOrder: i,
        boardingType: r.data.boardingType === 'BOARDING' ? ('BOARDING' as const) : ('DAY' as const),
      }));
    for (const part of chunks(schools.add)) {
      await this.prisma.$transaction(async (tx) => {
        const made = await tx.school.createManyAndReturn({
          data: part.map((r) => ({
            ...r.data,
            schoolNo: r.schoolNo,
            slug: slug(`${r.data.name} ${r.districtName}`),
            districtId: r.districtId,
            status: 'VERIFIED' as const,
            verifiedAt: new Date(),
            minFeeUGX: r.fees[0]?.tuitionUGX ?? null,
            profileScore: score(r.data, 'school', { fees: r.fees.length }),
          })),
          select: { id: true, schoolNo: true },
        });
        const ids = new Map(made.map((m) => [m.schoolNo, m.id]));
        await tx.schoolFee.createMany({ data: part.flatMap((r) => feeRows(ids.get(r.schoolNo)!, r)) });
      }, BIG);
    }
    for (const part of chunks(schools.change)) {
      await this.prisma.$transaction(async (tx) => {
        for (const { row, now, data, fill } of part) {
          const fees = newFees(row, now.fees, fill);
          if (fees) {
            await tx.schoolFee.deleteMany({ where: { schoolId: now.id, year } });
            await tx.schoolFee.createMany({ data: feeRows(now.id, row) });
          }
          await tx.school.update({
            where: { id: now.id },
            data: {
              ...(data as Prisma.SchoolUncheckedUpdateInput),
              ...(fees ? { minFeeUGX: row.fees[0]!.tuitionUGX } : {}),
            },
          });
        }
      }, BIG);
    }
  }

  private async saveInstitutions({
    institutions,
    instNow,
  }: Awaited<ReturnType<AccessImportService['plan']>>) {
    const slug = slugMaker(
      instNow.map((s) => s.slug),
      70,
    );
    const courseSlug = slugMaker(
      (await this.prisma.programme.findMany({ select: { slug: true } })).map((p) => p.slug),
      90,
    );
    const courses = async (
      tx: Prisma.TransactionClient,
      id: string,
      name: string,
      list: FileInstitute['courses'],
    ) => {
      if (!list.length) return;
      // The field of study in the search comes from the department, so each category gets one.
      const categories = [
        ...new Set(list.map((c) => c.category).filter((c) => c !== null)),
      ] as CourseCategory[];
      await tx.faculty.createMany({
        data: categories.map((c) => ({
          institutionId: id,
          name: instituteLabel('course', c),
          field: fieldOfCategory(c),
        })),
        skipDuplicates: true,
      });
      const faculties = new Map(
        (await tx.faculty.findMany({ where: { institutionId: id } })).map((x) => [x.name, x.id]),
      );
      await tx.programme.createMany({
        data: list.map((c) => ({
          institutionId: id,
          facultyId: c.category ? (faculties.get(instituteLabel('course', c.category)) ?? null) : null,
          name: c.name,
          slug: courseSlug(`${c.name} ${name}`),
          code: c.code,
          category: c.category,
          award: c.award,
          awardLevel: classOfAward(c.award),
          duration: c.duration,
          // 0 = not in the file, like the tuition: the page leaves it out.
          durationMonths: c.duration ? monthsOf(c.duration) : 0,
          studyModes: c.studyModes,
          intakes: [],
          tuitionPerSemesterUGX: c.tuition,
          entryRequirements: c.entryRequirements,
          description: c.description,
          careers: c.careers,
          remarks: c.remarks,
          status: 'PUBLISHED' as const,
        })),
      });
    };
    for (const part of chunks(institutions.add)) {
      await this.prisma.$transaction(async (tx) => {
        const made = await tx.institution.createManyAndReturn({
          data: part.map((r) => ({
            ...r.data,
            instituteNo: r.instituteNo,
            slug: slug(
              `${r.data.name} ${sameName(r.data.name).includes(sameName(r.districtName)) ? '' : r.districtName}`,
            ),
            districtId: r.districtId,
            status: 'VERIFIED' as const,
            verifiedAt: new Date(),
            profileScore: score(r.data, 'institution', { programmes: r.courses.length }),
          })),
          select: { id: true, instituteNo: true },
        });
        const ids = new Map(made.map((m) => [m.instituteNo, m.id]));
        for (const r of part) await courses(tx, ids.get(r.instituteNo)!, r.data.name, r.courses);
      }, BIG);
    }
    for (const part of chunks(institutions.change)) {
      await this.prisma.$transaction(async (tx) => {
        for (const { row, now, data } of part) {
          if (Object.keys(data).length)
            await tx.institution.update({
              where: { id: now.id },
              data: data as Prisma.InstitutionUncheckedUpdateInput,
            });
          await courses(tx, now.id, row.data.name, newCourses(row, now.programmes));
        }
      }, BIG);
    }
  }
}

const BIG = { timeout: 60_000, maxWait: 10_000 };

/** The fees of the file, when they are not the ones saved last. `fill`: only when the page has none at all. */
function newFees(
  r: FileSchool,
  now: { classLabel: string; tuitionUGX: number; year: number }[],
  fill: boolean,
) {
  if (!r.fees.length) return false;
  if (fill) return !now.length;
  const latest = Math.max(0, ...now.map((f) => f.year));
  const had = now.filter((f) => f.year === latest);
  return !(
    had.length === r.fees.length &&
    r.fees.every((f) => had.some((h) => h.classLabel === f.classLabel && h.tuitionUGX === f.tuitionUGX))
  );
}
/** Courses are only added: what the institution's page has already stays as it is. */
function newCourses(r: FileInstitute, now: { name: string }[]) {
  const have = new Set(now.map((p) => sameName(p.name)));
  return r.courses.filter((c) => !have.has(sameName(c.name)));
}

function score(
  d: {
    phone: string | null;
    email: string | null;
    website: string | null;
    address: string | null;
    religion?: string | null;
    ownership: string | null;
  },
  kind: 'school' | 'institution',
  has: { fees?: number; programmes?: number },
) {
  return profileStrength({ ...d, ...has, photos: 0, hasCover: false, documents: 0, lat: null } as never, kind)
    .score;
}

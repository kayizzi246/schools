import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import type { AdminSchoolInput, InstitutionProfileInput } from '@edu/shared';
import { AuditService } from '../audit/audit.service';
import type { RequestUser } from '../common/request-user';
import { ManageService } from '../manage/manage.service';
import { PrismaService } from '../prisma/prisma.service';
import { fileKind, linesFromExcel, linesFromPdf, readRow, toTable, type ParsedRow } from './school-import';
import { schoolTemplate } from './school-template';

/** The year fees are for: this year in Kampala. */
const thisYear = () => new Date(Date.now() + 3 * 3600_000).getUTCFullYear();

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

  /** The Excel file to fill in, with today's districts in its list. */
  async template() {
    return schoolTemplate(await this.prisma.district.findMany({ select: { name: true } }));
  }

  /** Reads the file and says, row by row, what would be added. Writes nothing. */
  async preview(file: Buffer) {
    const { rows, headings } = await this.read(file);
    const ready = rows.filter((r) => r.ready).length;
    return { headings, rows: rows.map(({ input: _input, ...r }) => r), total: rows.length, ready };
  }

  /** Adds every ready row of the file (or only the lines asked for). The file is read again: no row from the client is trusted. */
  async importFile(admin: RequestUser, file: Buffer, lines?: number[]) {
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

  private async read(file: Buffer) {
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
    if (table.rows.length > 1000) throw new BadRequestException('At most 1,000 schools per file');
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
    const rows = parsed.map((r) => {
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
    const headings = table.headings.map((h, i) => ({ text: h, use: table.columns[i] }));
    return { rows, headings };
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
    const id = await this.prisma.$transaction(async (tx) => {
      const s = await tx.school.create({
        data: {
          ...this.manage.schoolData(input, d.id),
          slug,
          status: 'VERIFIED',
          verifiedAt: new Date(),
          facilities: { connect: (input.facilities ?? []).map((f) => ({ slug: f })) },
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

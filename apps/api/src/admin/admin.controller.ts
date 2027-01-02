import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import {
  ROLES,
  adminSchoolSchema,
  decisionSchema,
  siteContentSchema,
  type AdminSchoolInput,
  type DecisionInput,
  type SiteContent,
  institutionProfileSchema,
  type InstitutionProfileInput,
} from '@edu/shared';
import { z } from 'zod';
import { Auth, CurrentUser } from '../auth/decorators';
import type { RequestUser } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { isAccessFile } from './access-file';
import { OldSiteImportService, isOldSiteFile } from './old-site-import.service';
import { AccessImportService } from './access-import.service';
import { AdminSchoolsService, adminSchoolList } from './admin-schools.service';
import { AdminService } from './admin.service';
import { AdminUsersService } from './admin-users.service';
import { ModerationService, type QueueFilter, type QueueKind } from './moderation.service';
import { REPORTS, ReportsService } from './reports.service';

const queueFilter = z
  .enum(['all', 'schools', 'institutions', 'materials', 'reviews', 'changes', 'bursaries'])
  .catch('all');
const queueKind = z.enum(['school', 'institution', 'material', 'review', 'change', 'bursary']);
const userUpdate = z
  .object({ role: z.enum(ROLES).optional(), status: z.enum(['ACTIVE', 'SUSPENDED']).optional() })
  .refine((v) => v.role || v.status, 'Nothing to change');
const listItem = z.object({ name: z.string().trim().min(2).max(60) });
/** true = pause, false = resume. */
const pauseBody = z.object({ on: z.boolean() });
const featuredSchema = z.object({
  type: z.enum(['SCHOOL', 'INSTITUTION']),
  id: z.string().min(1).max(40),
  until: z.string().date().nullable(),
});
const planSchema = z.object({
  name: z.string().trim().min(2).max(40),
  priceUGX: z.coerce.number().int().min(0).max(100_000_000),
  periodDays: z.coerce.number().int().min(7).max(3650),
  features: z.array(z.string().trim().min(1).max(120)).max(15),
  active: z.boolean(),
});
const settingsSchema = z
  .object({
    commissionRatePct: z.coerce.number().min(0).max(90),
    featuredPerPage: z.coerce.number().int().min(0).max(3), // business rule: max 3 featured per page
    pesapalFeeBorneBy: z.enum(['PROVIDER', 'PLATFORM']),
    pesapalFeePct: z.coerce.number().min(0).max(10),
    minPayoutUGX: z.coerce.number().int().min(1000).max(10_000_000),
    passDayUGX: z.coerce.number().int().min(500).max(1_000_000),
    passWeekUGX: z.coerce.number().int().min(500).max(1_000_000),
    passMonthUGX: z.coerce.number().int().min(500).max(1_000_000),
  })
  .partial();
const payoutAction = z.object({
  reason: z.string().trim().min(5).max(500).optional(),
  reference: z.string().trim().min(3).max(80).optional(),
});
/** The uploaded table (kept in memory, never stored). */
const tableUpload = FileInterceptor('file', { limits: { fileSize: 60 * 1024 * 1024, files: 1 } });
interface Upload {
  buffer: Buffer;
  size: number;
}
const needFile = (f: Upload | undefined) => {
  if (!f?.buffer?.length) throw new BadRequestException('Choose an Access, Excel or PDF file');
  return f.buffer;
};
const lineList = z
  .string()
  .max(10_000)
  .optional()
  .transform((v) =>
    v
      ? v
          .split(',')
          .map(Number)
          .filter((n) => Number.isInteger(n) && n > 0)
      : undefined,
  );

const day = (v: string | undefined, fallback: Date) =>
  v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00+03:00`) : fallback;

@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly moderation: ModerationService,
    private readonly reports: ReportsService,
    private readonly schools: AdminSchoolsService,
    private readonly access: AccessImportService,
    private readonly people: AdminUsersService,
    private readonly oldSite: OldSiteImportService,
  ) {}

  // ───── moderators and super admins ─────

  @Get('overview')
  @Auth('MODERATOR', 'SUPER_ADMIN')
  overview() {
    return this.admin.overview();
  }

  /** The super admin's home page. */
  @Get('dashboard')
  @Auth('SUPER_ADMIN')
  dashboard(@Query('days') days?: string) {
    return this.admin.dashboard(z.enum(['7', '30', '90']).transform(Number).catch(30).parse(days));
  }

  @Get('queue')
  @Auth('MODERATOR', 'SUPER_ADMIN')
  queue(@Query('type') type?: string) {
    return this.moderation.queue(queueFilter.parse(type) as QueueFilter);
  }

  @Get('queue/:kind/:id')
  @Auth('MODERATOR', 'SUPER_ADMIN')
  detail(@Param('kind') kind: string, @Param('id') id: string) {
    return this.moderation.detail(queueKind.parse(kind) as QueueKind, id);
  }

  @Post('queue/:kind/:id/decision')
  @Auth('MODERATOR', 'SUPER_ADMIN')
  decide(
    @CurrentUser() user: RequestUser,
    @Param('kind') kind: string,
    @Param('id') id: string,
    @Body(new ZodPipe(decisionSchema)) b: DecisionInput,
  ) {
    return this.moderation.decide(user, queueKind.parse(kind) as QueueKind, id, b);
  }

  // ───── super admin only ─────

  /** Delete a review or a bursary from the queue. Schools, institutions and materials have their own delete. */
  @Delete('queue/:kind/:id')
  @Auth('SUPER_ADMIN')
  removeFromQueue(@CurrentUser() user: RequestUser, @Param('kind') kind: string, @Param('id') id: string) {
    const k = z.enum(['review', 'bursary']).safeParse(kind);
    if (!k.success) throw new BadRequestException('This cannot be deleted here');
    return this.moderation.remove(user, k.data, id);
  }

  /** Every school, to find and edit. The edit pages use /manage/school?id=. */
  @Get('schools')
  @Auth('SUPER_ADMIN')
  listSchools(@Query() query: Record<string, string>) {
    return this.schools.list(adminSchoolList.parse(query));
  }

  /** Add one school; it is live at once (owner, 2026-12-18). */
  @Post('schools')
  @Auth('SUPER_ADMIN')
  addSchool(@CurrentUser() user: RequestUser, @Body(new ZodPipe(adminSchoolSchema)) b: AdminSchoolInput) {
    return this.schools.create(user, b);
  }

  /** Take a school offline for now, or put it back as it was. */
  @Post('schools/:id/pause')
  @HttpCode(200)
  @Auth('SUPER_ADMIN')
  pauseSchool(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodPipe(pauseBody)) b: z.infer<typeof pauseBody>,
  ) {
    return this.schools.pause(user, 'school', id, b.on);
  }

  /** The same for a university or college, with its courses. */
  @Post('institutions/:id/pause')
  @HttpCode(200)
  @Auth('SUPER_ADMIN')
  pauseInstitution(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodPipe(pauseBody)) b: z.infer<typeof pauseBody>,
  ) {
    return this.schools.pause(user, 'institution', id, b.on);
  }

  /** Delete a school and its page for good; orders and payments stay. */
  @Delete('schools/:id')
  @Auth('SUPER_ADMIN')
  removeSchool(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.schools.remove(user, id);
  }

  /** Every university and institute, to find and edit (/manage/institution?id=). */
  @Get('institutions')
  @Auth('SUPER_ADMIN')
  listInstitutions(@Query() query: Record<string, string>) {
    return this.schools.listInstitutions(adminSchoolList.parse(query));
  }

  @Post('institutions')
  @Auth('SUPER_ADMIN')
  addInstitution(
    @CurrentUser() user: RequestUser,
    @Body(new ZodPipe(institutionProfileSchema)) b: InstitutionProfileInput,
  ) {
    return this.schools.createInstitution(user, b);
  }

  /** Delete a university or college with its courses for good; orders and payments stay. */
  @Delete('institutions/:id')
  @Auth('SUPER_ADMIN')
  removeInstitution(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.schools.removeInstitution(user, id);
  }

  /** An Excel file with the right headings and lists, to fill in and upload. */
  @Get('schools/upload/template')
  @Auth('SUPER_ADMIN')
  async schoolTemplate(@Res() res: Response) {
    const file = await this.schools.template();
    res
      .set({
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="schools-template.xlsx"',
      })
      .send(file);
  }

  /**
   * Every school (or those of the list's filters) in one Excel file, to fill in and upload again. `numbers=1`: only
   * the names and the phone numbers.
   */
  @Get('schools/export')
  @Auth('SUPER_ADMIN')
  async exportSchools(
    @CurrentUser() user: RequestUser,
    @Query() query: Record<string, string>,
    @Res() res: Response,
  ) {
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="schools.xlsx"',
      'Cache-Control': 'no-store',
    });
    await this.schools.exportTo(user, adminSchoolList.parse(query), res, query.numbers === '1');
  }

  /** Read an Access file, or a PDF / Excel table of schools, and show what would be added. Writes nothing. */
  @Post('schools/upload/preview')
  @Auth('SUPER_ADMIN')
  @UseInterceptors(tableUpload)
  previewSchools(@UploadedFile() file?: Upload) {
    const f = needFile(file);
    if (isOldSiteFile(f)) return this.oldSite.preview(f);
    return isAccessFile(f) ? this.access.preview(f) : this.schools.preview(f);
  }

  /** Add the ready rows of the same file (optionally only some lines: "3,4,9"). */
  @Post('schools/upload')
  @Auth('SUPER_ADMIN')
  @UseInterceptors(tableUpload)
  uploadSchools(
    @CurrentUser() user: RequestUser,
    @UploadedFile() file?: Upload,
    @Body('lines') lines?: string,
  ) {
    const f = needFile(file);
    if (isOldSiteFile(f)) return this.oldSite.import(user, f);
    return isAccessFile(f)
      ? this.access.import(user, f)
      : this.schools.importFile(user, f, lineList.parse(lines));
  }

  @Get('users')
  @Auth('SUPER_ADMIN')
  users(
    @Query('q') q?: string,
    @Query('role') role?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
  ) {
    return this.admin.users({ q: q?.slice(0, 80), role, status, page: Number(page) || 1 });
  }

  @Patch('users/:id')
  @Auth('SUPER_ADMIN')
  updateUser(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodPipe(userUpdate)) b: z.infer<typeof userUpdate>,
  ) {
    return this.admin.updateUser(user, id, b);
  }

  /** Delete a person for good; payments stay as records, without the name. */
  @Delete('users/:id')
  @Auth('SUPER_ADMIN')
  removeUser(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.people.remove(user, id);
  }

  /** Link an owner account to a listing without one (e.g. bulk-imported). */
  @Post('listings/:kind/:id/owner')
  @Auth('SUPER_ADMIN')
  assignOwner(
    @CurrentUser() user: RequestUser,
    @Param('kind') kind: string,
    @Param('id') id: string,
    @Body(new ZodPipe(z.object({ phone: z.string().trim().min(9).max(20) }))) b: { phone: string },
  ) {
    return this.admin.assignOwner(user, z.enum(['school', 'institution']).parse(kind), id, b.phone);
  }

  @Get('lists')
  @Auth('SUPER_ADMIN')
  lists() {
    return this.admin.lists();
  }

  @Post('lists/:kind')
  @Auth('SUPER_ADMIN')
  addListItem(
    @CurrentUser() user: RequestUser,
    @Param('kind') kind: string,
    @Body(new ZodPipe(listItem)) b: z.infer<typeof listItem>,
  ) {
    return this.admin.addListItem(user, z.enum(['subjects', 'facilities']).parse(kind), b.name);
  }

  @Delete('lists/:kind/:slug')
  @Auth('SUPER_ADMIN')
  removeListItem(@CurrentUser() user: RequestUser, @Param('kind') kind: string, @Param('slug') slug: string) {
    return this.admin.removeListItem(user, z.enum(['subjects', 'facilities']).parse(kind), slug);
  }

  @Get('featured')
  @Auth('SUPER_ADMIN')
  featured() {
    return this.admin.featured();
  }

  @Get('featured/find')
  @Auth('SUPER_ADMIN')
  findListings(@Query('q') q = '') {
    return q.trim().length < 2 ? [] : this.admin.findListings(q.trim().slice(0, 80));
  }

  @Put('featured')
  @Auth('SUPER_ADMIN')
  setFeatured(
    @CurrentUser() user: RequestUser,
    @Body(new ZodPipe(featuredSchema)) b: z.infer<typeof featuredSchema>,
  ) {
    return this.admin.setFeatured(user, b.type, b.id, b.until ? new Date(`${b.until}T23:59:59+03:00`) : null);
  }

  @Get('plans')
  @Auth('SUPER_ADMIN')
  plans() {
    return this.admin.plans();
  }

  @Put('plans/:code')
  @Auth('SUPER_ADMIN')
  updatePlan(
    @CurrentUser() user: RequestUser,
    @Param('code') code: string,
    @Body(new ZodPipe(planSchema)) b: z.infer<typeof planSchema>,
  ) {
    return this.admin.updatePlan(user, z.enum(['FREE', 'STANDARD', 'FEATURED']).parse(code), b);
  }

  @Get('settings')
  @Auth('SUPER_ADMIN')
  settings() {
    return this.admin.getSettings();
  }

  @Patch('settings')
  @Auth('SUPER_ADMIN')
  updateSettings(
    @CurrentUser() user: RequestUser,
    @Body(new ZodPipe(settingsSchema)) b: z.infer<typeof settingsSchema>,
  ) {
    return this.admin.updateSettings(user, b);
  }

  @Get('site-content')
  @Auth('SUPER_ADMIN')
  siteContent() {
    return this.admin.siteContent();
  }

  @Put('site-content')
  @Auth('SUPER_ADMIN')
  updateSiteContent(@CurrentUser() user: RequestUser, @Body(new ZodPipe(siteContentSchema)) b: SiteContent) {
    return this.admin.updateSiteContent(user, b);
  }

  @Get('payouts')
  @Auth('SUPER_ADMIN')
  payouts(@Query('status') status?: string) {
    const s = z.enum(['REQUESTED', 'APPROVED', 'PAID', 'REJECTED']).optional().catch(undefined).parse(status);
    return this.admin.payouts(s);
  }

  @Post('payouts/:id/:action')
  @Auth('SUPER_ADMIN')
  payoutAction(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Param('action') action: string,
    @Body(new ZodPipe(payoutAction)) b: z.infer<typeof payoutAction>,
  ) {
    return this.admin.payoutAction(user, id, z.enum(['approve', 'reject', 'paid']).parse(action), b);
  }

  @Get('audit')
  @Auth('SUPER_ADMIN')
  audit(
    @Query('entity') entity?: string,
    @Query('entityId') entityId?: string,
    @Query('actorId') actorId?: string,
    @Query('action') action?: string,
    @Query('page') page?: string,
  ) {
    return this.admin.auditLog({ entity, entityId, actorId, action, page: Number(page) || 1 });
  }

  @Get('search-analytics')
  @Auth('SUPER_ADMIN')
  searchAnalytics(@Query('days') days?: string) {
    return this.admin.searchAnalytics(Number(days) || 30);
  }

  /** GET /admin/reports/sales?from=2026-11-01&to=2026-11-30&format=csv|pdf (dates in Kampala time, "to" inclusive). */
  @Get('reports/:name')
  @Auth('SUPER_ADMIN')
  async report(
    @Param('name') name: string,
    @Res() res: Response,
    @Query('from') fromQ?: string,
    @Query('to') toQ?: string,
    @Query('format') format = 'csv',
  ) {
    const report = z.enum(REPORTS).parse(name);
    const to = new Date(day(toQ, new Date()).getTime() + 864e5);
    const from = day(fromQ, new Date(to.getTime() - 31 * 864e5));
    const table = await this.reports.build(report, from, to);
    const file = `${report}-${fromQ ?? 'last-30-days'}${toQ ? `-to-${toQ}` : ''}`;
    if (format === 'pdf') {
      const pdf = await this.reports.pdf(table, from, new Date(to.getTime() - 1));
      res
        .set({
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${file}.pdf"`,
        })
        .send(pdf);
      return;
    }
    res
      .set({
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${file}.csv"`,
      })
      .send(this.reports.csv(table));
  }
}

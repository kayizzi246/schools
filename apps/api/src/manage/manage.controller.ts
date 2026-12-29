import { Throttle } from '@nestjs/throttler';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  activitiesSchema,
  admissionsSchema,
  campusSchema,
  feesSchema,
  institutionProfileSchema,
  bursarySchema,
  personnelSchema,
  programmeSchema,
  resultsSchema,
  schoolProfileSchema,
  staffInviteSchema,
  uploadRequestSchema,
  videoUrlSchema,
  type ActivitiesInput,
  type AdmissionsInput,
  type BursaryInput,
  type FeesInput,
  type InstitutionProfileInput,
  type PersonnelInput,
  type ProgrammeInput,
  type ResultsInput,
  type SchoolProfileInput,
} from '@edu/shared';
import { z } from 'zod';
import { Auth, CurrentUser } from '../auth/decorators';
import { BursariesService } from '../bursaries/bursaries.service';
import type { RequestUser } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { ManageService, type Kind } from './manage.service';

const ROLE_KIND: Record<string, Kind> = {
  SCHOOL_ADMIN: 'school',
  SCHOOL_STAFF: 'school',
  INSTITUTION_ADMIN: 'institution',
  INSTITUTION_STAFF: 'institution',
};
const keySchema = z.object({
  key: z.string().min(5).max(300),
  caption: z.string().trim().max(120).nullable().optional(),
});
const captionSchema = z.object({
  /** Leave out to keep the caption. */
  caption: z.string().trim().max(120).nullable().optional(),
  /** Schools: the facility this photo shows (null = none; leave out to keep it). */
  facilitySlug: z.string().max(60).nullable().optional(),
});
const profileDocSchema = z.object({
  key: z.string().min(5).max(300),
  name: z.string().trim().min(2).max(120).default('School profile'),
});
const logoSchema = z.object({ key: z.string().min(5).max(300) });
const orderSchema = z.object({ ids: z.array(z.string().min(1).max(40)).max(100) });
const docSchema = z.object({
  key: z.string().min(5).max(300),
  name: z.string().trim().min(2).max(120),
  docKind: z.enum(['REGISTRATION_CERTIFICATE', 'LICENCE', 'ACCREDITATION', 'OTHER']),
});
const importSchema = z.object({ csv: z.string().min(10).max(2_000_000), dryRun: z.boolean().default(true) });

/**
 * School & institution portal API: /manage/school/* and /manage/institution/*.
 * Every route resolves the caller's own listing (membership) — ids from the client are never trusted,
 * except admins who may pass ?id= to help an owner.
 */
@ApiTags('manage')
@Controller('manage/:kind')
@Auth('SCHOOL_ADMIN', 'SCHOOL_STAFF', 'INSTITUTION_ADMIN', 'INSTITUTION_STAFF', 'MODERATOR', 'SUPER_ADMIN')
export class ManageController {
  constructor(
    private readonly manage: ManageService,
    private readonly bursaries: BursariesService,
  ) {}

  private kind(user: RequestUser, raw: string): Kind {
    if (raw !== 'school' && raw !== 'institution') throw new BadRequestException('Unknown listing type');
    const mine = ROLE_KIND[user.role];
    if (mine && mine !== raw) throw new ForbiddenException(`Your account manages a ${mine}, not a ${raw}`);
    return raw;
  }

  private async ctx(user: RequestUser, raw: string, id?: string, ownerOnly = false) {
    const kind = this.kind(user, raw);
    return { kind, id: await this.manage.resolve(user, kind, id, { ownerOnly }) };
  }

  /** Create my listing (first step after registering as a school/institution). */
  @Post()
  create(@CurrentUser() user: RequestUser, @Param('kind') raw: string, @Body() body: unknown) {
    const kind = this.kind(user, raw);
    const input = (kind === 'school' ? schoolProfileSchema : institutionProfileSchema).safeParse(body);
    if (!input.success) throw this.invalid(input.error);
    return this.manage.create(user, kind, input.data);
  }

  @Get()
  async get(@CurrentUser() user: RequestUser, @Param('kind') raw: string, @Query('id') qid?: string) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return kind === 'school'
      ? this.manage.getSchool(id, user.role === 'SUPER_ADMIN')
      : this.manage.getInstitution(id, user.role === 'SUPER_ADMIN');
  }

  @Get('overview')
  async overview(@CurrentUser() user: RequestUser, @Param('kind') raw: string, @Query('id') qid?: string) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.manage.overview(kind, id, user.role === 'SUPER_ADMIN');
  }

  @Patch('profile')
  async profile(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body() body: unknown,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    const input = (kind === 'school' ? schoolProfileSchema : institutionProfileSchema).safeParse(body);
    if (!input.success) throw this.invalid(input.error);
    return this.manage.updateProfile(
      user,
      kind,
      id,
      input.data as SchoolProfileInput | InstitutionProfileInput,
    );
  }

  @Post('submit')
  async submit(@CurrentUser() user: RequestUser, @Param('kind') raw: string, @Query('id') qid?: string) {
    const { kind, id } = await this.ctx(user, raw, qid, true);
    return this.manage.submit(user, kind, id);
  }

  // Schools
  @Put('fees')
  async fees(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(feesSchema)) b: FeesInput,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    if (kind !== 'school')
      throw new BadRequestException('Fees are for schools; institutions set tuition per programme');
    return this.manage.putFees(user, id, b);
  }

  @Put('admissions')
  async admissions(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(admissionsSchema)) b: AdmissionsInput,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    if (kind !== 'school') throw new BadRequestException('Admissions are for schools');
    return this.manage.putAdmissions(user, id, b);
  }

  private async school(user: RequestUser, raw: string, qid?: string) {
    const { kind, id } = await this.ctx(user, raw, qid);
    if (kind !== 'school') throw new BadRequestException('This section is for schools');
    return id;
  }

  @Put('personnel')
  async personnel(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(personnelSchema)) b: PersonnelInput,
    @Query('id') qid?: string,
  ) {
    return this.manage.putPersonnel(user, await this.school(user, raw, qid), b);
  }

  @Put('activities')
  async activities(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(activitiesSchema)) b: ActivitiesInput,
    @Query('id') qid?: string,
  ) {
    return this.manage.putActivities(user, await this.school(user, raw, qid), b);
  }

  @Put('results')
  async results(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(resultsSchema)) b: ResultsInput,
    @Query('id') qid?: string,
  ) {
    return this.manage.putResults(user, await this.school(user, raw, qid), b);
  }

  // Bursaries (listed at /bursaries after a moderator approves them; every save goes back to Pending)
  @Get('bursaries')
  async listBursaries(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.bursaries.forListing(kind, id);
  }

  @Post('bursaries')
  async createBursary(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(bursarySchema)) b: BursaryInput,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.bursaries.create(user, kind, id, b);
  }

  @Put('bursaries/:bursaryId')
  async updateBursary(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Param('bursaryId') bursaryId: string,
    @Body(new ZodPipe(bursarySchema)) b: BursaryInput,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.bursaries.update(user, kind, id, bursaryId, b);
  }

  @Delete('bursaries/:bursaryId')
  async removeBursary(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Param('bursaryId') bursaryId: string,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.bursaries.remove(user, kind, id, bursaryId);
  }

  @Put('logo')
  async logo(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(logoSchema)) b: z.infer<typeof logoSchema>,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.manage.setLogo(user, kind, id, b.key);
  }

  @Delete('logo')
  async removeLogo(@CurrentUser() user: RequestUser, @Param('kind') raw: string, @Query('id') qid?: string) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.manage.setLogo(user, kind, id, null);
  }

  /** Back to the school's own logo (undo the AI version). */
  @Delete('logo/ai')
  async plainLogo(@CurrentUser() user: RequestUser, @Param('kind') raw: string, @Query('id') qid?: string) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.manage.plainLogo(user, kind, id);
  }

  @Put('profile-doc')
  async profileDoc(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(profileDocSchema)) b: z.infer<typeof profileDocSchema>,
    @Query('id') qid?: string,
  ) {
    return this.manage.setProfileDoc(user, await this.school(user, raw, qid), b.key, b.name);
  }

  @Delete('profile-doc')
  async removeProfileDoc(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Query('id') qid?: string,
  ) {
    return this.manage.removeProfileDoc(user, await this.school(user, raw, qid));
  }

  /** Premium: the school video link (null removes it). */
  @Put('video')
  async video(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(videoUrlSchema)) b: z.infer<typeof videoUrlSchema>,
    @Query('id') qid?: string,
  ) {
    return this.manage.setVideo(user, await this.school(user, raw, qid), b.url);
  }

  /** Premium: an uploaded school video. It is compressed in the background, then replaces the link or older video. */
  @Post('video')
  async uploadVideo(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(logoSchema)) b: z.infer<typeof logoSchema>,
    @Query('id') qid?: string,
  ) {
    return this.manage.uploadVideo(user, await this.school(user, raw, qid), b.key);
  }

  // Institutions
  private async inst(user: RequestUser, raw: string, qid?: string) {
    const { kind, id } = await this.ctx(user, raw, qid);
    if (kind !== 'institution')
      throw new BadRequestException('Only institutions have programmes and campuses');
    return id;
  }

  @Post('programmes')
  async addProgramme(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(programmeSchema)) b: ProgrammeInput,
    @Query('id') qid?: string,
  ) {
    return this.manage.createProgramme(user, await this.inst(user, raw, qid), b);
  }

  @Put('programmes/:pid')
  async editProgramme(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Param('pid') pid: string,
    @Body(new ZodPipe(programmeSchema)) b: ProgrammeInput,
    @Query('id') qid?: string,
  ) {
    return this.manage.updateProgramme(user, await this.inst(user, raw, qid), pid, b);
  }

  @Delete('programmes/:pid')
  async archiveProgramme(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Param('pid') pid: string,
    @Query('id') qid?: string,
  ) {
    return this.manage.archiveProgramme(user, await this.inst(user, raw, qid), pid);
  }

  @Post('programmes/import')
  async importProgrammes(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(importSchema)) b: z.infer<typeof importSchema>,
    @Query('id') qid?: string,
  ) {
    return this.manage.importProgrammes(user, await this.inst(user, raw, qid), b.csv, b.dryRun);
  }

  @Post('campuses')
  async addCampus(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(campusSchema)) b: z.infer<typeof campusSchema>,
    @Query('id') qid?: string,
  ) {
    return this.manage.upsertCampus(user, await this.inst(user, raw, qid), b);
  }

  @Put('campuses/:cid')
  async editCampus(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Param('cid') cid: string,
    @Body(new ZodPipe(campusSchema)) b: z.infer<typeof campusSchema>,
    @Query('id') qid?: string,
  ) {
    return this.manage.upsertCampus(user, await this.inst(user, raw, qid), b, cid);
  }

  @Delete('campuses/:cid')
  async deleteCampus(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Param('cid') cid: string,
    @Query('id') qid?: string,
  ) {
    return this.manage.deleteCampus(user, await this.inst(user, raw, qid), cid);
  }

  // Photos & documents
  @Post('uploads')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async upload(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(uploadRequestSchema)) b: z.infer<typeof uploadRequestSchema>,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.manage.presignUpload(user, kind, id, b);
  }

  @Post('photos')
  async addPhoto(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(keySchema)) b: z.infer<typeof keySchema>,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.manage.addPhoto(user, kind, id, b.key, b.caption ?? null);
  }

  @Put('photos/order')
  async order(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(orderSchema)) b: z.infer<typeof orderSchema>,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.manage.reorderPhotos(user, kind, id, b.ids);
  }

  @Patch('photos/:photoId')
  async caption(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Param('photoId') photoId: string,
    @Body(new ZodPipe(captionSchema)) b: z.infer<typeof captionSchema>,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.manage.updatePhoto(user, kind, id, photoId, b.caption, b.facilitySlug);
  }

  @Post('photos/:photoId/cover')
  async cover(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Param('photoId') photoId: string,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.manage.setCover(user, kind, id, photoId);
  }

  /** Back to the school's own photo (undo the AI version). */
  @Delete('photos/:photoId/ai')
  async plainPhoto(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Param('photoId') photoId: string,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.manage.plainPhoto(user, kind, id, photoId);
  }

  @Delete('photos/:photoId')
  async deletePhoto(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Param('photoId') photoId: string,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.manage.deletePhoto(user, kind, id, photoId);
  }

  @Post('documents')
  async addDocument(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(docSchema)) b: z.infer<typeof docSchema>,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.manage.addDocument(user, kind, id, b);
  }

  @Delete('documents/:docId')
  async deleteDocument(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Param('docId') docId: string,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid);
    return this.manage.deleteDocument(user, kind, id, docId);
  }

  // Staff (owner only)
  @Post('staff')
  async invite(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Body(new ZodPipe(staffInviteSchema)) b: z.infer<typeof staffInviteSchema>,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid, true);
    return this.manage.inviteStaff(user, kind, id, b);
  }

  @Delete('staff/:userId')
  async removeStaff(
    @CurrentUser() user: RequestUser,
    @Param('kind') raw: string,
    @Param('userId') userId: string,
    @Query('id') qid?: string,
  ) {
    const { kind, id } = await this.ctx(user, raw, qid, true);
    return this.manage.removeStaff(user, kind, id, userId);
  }

  private invalid(error: z.ZodError) {
    return new BadRequestException({
      message: 'Validation failed',
      errors: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
}

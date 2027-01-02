import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { Prisma, type PlanCode } from '@edu/db';
import {
  FACULTIES,
  PROGRAMME_CSV_HEADERS,
  PLAN_NAMES,
  UPLOAD_KINDS,
  parseCsv,
  planFor,
  schoolPlan,
  INSTITUTION_PHOTO_LIMIT,
  freeFeaturesAfter,
  isArtsCombination,
  categoryOf,
  categoryParts,
  curriculaOf,
  curriculumChoice,
  levelsOfType,
  profileStrength,
  typeOfLevels,
  programmeSchema,
  institutionGroup,
  slugify,
  PLACE_SLUGS,
  type ActivitiesInput,
  type AdmissionsInput,
  type campusSchema,
  type FeesInput,
  type InstitutionProfileInput,
  type PersonnelInput,
  type ProgrammeInput,
  type ResultsInput,
  type SchoolProfileInput,
  type UploadKind,
} from '@edu/shared';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service';
import { OtpService } from '../auth/otp.service';
import { OwnershipService } from '../auth/ownership.service';
import { randomToken } from '../common/crypto';
import type { RequestUser } from '../common/request-user';
import { env } from '../config/env';
import { MediaQueue } from '../media/media.queue';
import { MediaService, SMALL_PHOTO } from '../media/media.service';
import { NotificationService } from '../notifications/notification.service';
import { attachPlans, waiting } from '../payments/waiting-terms';
import { PrismaService } from '../prisma/prisma.service';
import { StatsService } from '../stats/stats.service';
import { ScanService } from '../storage/scan.service';
import { StorageService } from '../storage/storage.service';
import { publicUrl } from '../storage/storage.util';
import { momentum, STREAK_WEEKS, weekStart } from './momentum';

export type Kind = 'school' | 'institution';
type Tx = Prisma.TransactionClient;
type DocKind = 'REGISTRATION_CERTIFICATE' | 'LICENCE' | 'ACCREDITATION' | 'OTHER';

/** Institution photo limits per plan (unchanged); schools follow the school plans (Basic 2, Standard 5, Premium 20). */
export const photoLimit = (kind: Kind, plan: PlanCode) =>
  kind === 'school' ? schoolPlan(plan).photos : INSTITUTION_PHOTO_LIMIT[plan];
const ADMIN = new Set(['SUPER_ADMIN', 'MODERATOR']);
const ENTITY = { school: 'School', institution: 'Institution' } as const;
const TARGET = { school: 'SCHOOL', institution: 'INSTITUTION' } as const;
/** Listing uploads: storage folder and bucket per kind (documents stay private, the rest is public). */
type ListingUpload = 'photo' | 'document' | 'person' | 'brochure' | 'logo' | 'schoolVideo';
const UPLOAD_DIR: Record<ListingUpload, string> = {
  photo: 'photos',
  document: 'documents',
  person: 'people',
  brochure: 'brochures',
  logo: 'logo',
  schoolVideo: 'video',
};
const bucketOf = (u: ListingUpload) => (u === 'document' || u === 'schoolVideo' ? 'private' : 'public');

interface ListingRow {
  id: string;
  name: string;
  slug: string;
  status: string;
  planCode: PlanCode;
}

/** School & institution owners/staff managing their own listing. Controllers resolve ownership first. */
@Injectable()
export class ManageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly own: OwnershipService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly scan: ScanService,
    private readonly stats: StatsService,
    private readonly notify: NotificationService,
    private readonly media: MediaQueue,
    private readonly mediaService: MediaService,
    private readonly otp: OtpService,
  ) {}

  // ───────────────────────── access ─────────────────────────

  /** The listing this user manages (admins may pass an id to help a school). */
  async resolve(user: RequestUser, kind: Kind, id?: string, opts: { ownerOnly?: boolean } = {}) {
    // The team and sending in for review: the owner or the super admin, not a moderator.
    if (id && (user.role === 'SUPER_ADMIN' || (ADMIN.has(user.role) && !opts.ownerOnly))) return id;
    const listingId =
      kind === 'school' ? await this.own.mySchoolId(user) : await this.own.myInstitutionId(user);
    if (kind === 'school') await this.own.assertSchool(user, listingId, opts);
    else await this.own.assertInstitution(user, listingId, opts);
    return listingId;
  }

  private where(kind: Kind, id: string) {
    return kind === 'school' ? { schoolId: id } : { institutionId: id };
  }

  private async listing(kind: Kind, id: string): Promise<ListingRow> {
    const select = { id: true, name: true, slug: true, status: true, planCode: true } as const;
    const l =
      kind === 'school'
        ? await this.prisma.school.findUnique({ where: { id }, select })
        : await this.prisma.institution.findUnique({ where: { id }, select });
    if (!l) throw new NotFoundException('Listing not found');
    return l;
  }

  private revalidate(kind: Kind, l: ListingRow) {
    this.audit.revalidate([`${kind}:${l.slug}`, 'listings']);
  }

  async uniqueSlug(kind: Kind, base: string) {
    const root = slugify(base).slice(0, 70) || kind;
    for (let i = 0; i < 50; i++) {
      const slug = i ? `${root}-${i + 1}` : root;
      const taken =
        // /schools/kira is the page of the area.
        (kind === 'school' && PLACE_SLUGS.has(slug)) ||
        (kind === 'school'
          ? await this.prisma.school.findUnique({ where: { slug }, select: { id: true } })
          : await this.prisma.institution.findUnique({ where: { slug }, select: { id: true } }));
      if (!taken) return slug;
    }
    return `${root}-${Date.now().toString(36)}`;
  }

  private async district(slug: string) {
    const d = await this.prisma.district.findUnique({ where: { slug }, select: { id: true, name: true } });
    if (!d)
      throw new BadRequestException({
        message: 'Validation failed',
        errors: [{ path: 'districtSlug', message: 'Choose a district from the list' }],
      });
    return d;
  }

  // ───────────────────────── create & read ─────────────────────────

  async create(user: RequestUser, kind: Kind, input: SchoolProfileInput | InstitutionProfileInput) {
    const need = kind === 'school' ? 'SCHOOL_ADMIN' : 'INSTITUTION_ADMIN';
    if (user.role !== need)
      throw new ForbiddenException(`Only a ${kind} account can create a ${kind} listing`);
    const existing = await this.prisma.membership.findFirst({
      where: {
        userId: user.id,
        ...(kind === 'school' ? { schoolId: { not: null } } : { institutionId: { not: null } }),
      },
    });
    if (existing) throw new ConflictException(`Your account already manages a ${kind}`);
    const d = await this.district(input.districtSlug);
    const slug = await this.uniqueSlug(kind, `${input.name} ${d.name}`);
    const id = await this.prisma.$transaction(async (tx) => {
      let created: { id: string };
      if (kind === 'school') {
        const s = input as SchoolProfileInput;
        const own = await this.facilitiesOf(s, tx);
        created = await tx.school.create({
          data: {
            ...this.schoolData(s, d.id),
            facilities: { connect: own.listed },
            otherFacilities: own.others,
            slug,
            status: 'DRAFT',
          },
        });
      } else {
        created = await tx.institution.create({
          data: { ...this.institutionData(input as InstitutionProfileInput, d.id), slug, status: 'DRAFT' },
        });
      }
      await tx.membership.create({
        data: { userId: user.id, role: 'OWNER', ...this.where(kind, created.id) },
      });
      await attachPlans(tx, user.id, this.where(kind, created.id));
      await this.audit.log(
        { actorId: user.id, entity: ENTITY[kind], entityId: created.id, action: 'create', after: input },
        tx,
      );
      return created.id;
    });
    await this.refreshScore(kind, id);
    return { id, slug };
  }

  /**
   * The facilities of the form: those in our list, and the school's own. One that was typed but is in the list is
   * ticked there instead; a tick that is no longer in the list is left out.
   */
  async facilitiesOf(
    s: Pick<SchoolProfileInput, 'facilities' | 'otherFacilities'>,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const typed = [...new Map((s.otherFacilities ?? []).map((n) => [n.toLowerCase(), n])).values()];
    const rows = await db.facility.findMany({
      where: {
        OR: [
          { slug: { in: [...(s.facilities ?? []), ...typed.map((n) => slugify(n))] } },
          { name: { in: typed, mode: 'insensitive' } },
        ],
      },
      select: { id: true, slug: true, name: true },
    });
    const known = new Set(rows.flatMap((r) => [r.slug, r.name.toLowerCase()]));
    return {
      listed: rows.map((r) => ({ id: r.id })),
      others: typed.filter((n) => !known.has(n.toLowerCase()) && !known.has(slugify(n))),
    };
  }

  /**
   * The form's answers as columns (packages/shared/src/school-fields.ts): search works on levels, boarding, gender and
   * curricula, so the type, category and curriculum are translated. `undefined` leaves a column as it is.
   */
  schoolData(s: SchoolProfileInput, districtId: string) {
    const type = s.type ?? typeOfLevels(s.levels ?? []);
    const { boardingType, gender } = s.category ? categoryParts(s.category) : s;
    return {
      name: s.name,
      type,
      levels: type
        ? levelsOfType(type, {
            levels: s.levels,
            combinations: s.combinationsALevel,
            combType: s.combType,
          })
        : (s.levels ?? []),
      boardingType: boardingType ?? 'DAY',
      gender: gender ?? 'MIXED',
      categoryKnown: Boolean(s.category || (s.boardingType && s.gender)),
      curricula: s.curriculum
        ? curriculaOf(s.curriculum)
        : s.curricula?.length
          ? s.curricula
          : ['UNEB' as const],
      religion: s.religion ?? null,
      ownership: s.ownership ?? null,
      country: s.country,
      districtId,
      bursariesNote: s.bursariesNote,
      unebCentre: s.unebCentre,
      unebCentreNo: s.unebCentreNo,
      unebRanking: s.unebRanking,
      subjectsOLevel: s.subjectsOLevel,
      combType: s.combType ?? null,
      combinationsALevel: s.combinationsALevel,
      combinationsArts: s.combinationsALevel.filter((c) =>
        s.combinationsArts ? s.combinationsArts.includes(c) : isArtsCombination(c),
      ),
      vocationalStatus: s.vocationalStatus ?? null,
      vocationalSubjects: s.vocationalSubjects,
      address: s.address,
      phone: s.phone,
      otherPhones: s.otherPhones?.filter((p) => p !== s.phone),
      bursarPhone: s.bursarPhone,
      directorPhone: s.directorPhone,
      email: s.email,
      website: s.website,
      whatsapp: s.whatsapp,
      lat: s.lat,
      lng: s.lng,
      description: s.description,
      foundedYear: s.foundedYear,
      studentsCount: s.studentsCount,
      registrationNo: s.registrationNo,
    };
  }

  institutionData(i: InstitutionProfileInput, districtId: string) {
    return {
      name: i.name,
      description: i.description,
      address: i.address,
      districtId,
      lat: i.lat,
      lng: i.lng,
      phone: i.phone,
      email: i.email,
      website: i.website,
      whatsapp: i.whatsapp,
      foundedYear: i.foundedYear,
      studentsCount: i.studentsCount,
      shortName: i.shortName,
      type: (i.instituteType && institutionGroup(i.instituteType)) || i.type,
      instituteType: i.instituteType,
      category: i.category,
      ownership: i.ownership,
      country: i.country,
      academicUnits: i.academicUnits,
      awards: i.awards,
      registrarPhone: i.registrarPhone,
      vcPhone: i.vcPhone,
      deanPhone: i.deanPhone,
      accreditationNo: i.accreditationNo,
      hostels: i.hostels,
    };
  }

  private photoView(p: {
    id: string;
    key: string;
    variants: Prisma.JsonValue;
    width?: number | null;
    height?: number | null;
    caption: string | null;
    isCover: boolean;
    sortOrder: number;
    facility?: { slug: string } | null;
  }) {
    const v = (p.variants ?? {}) as Record<string, string>;
    return {
      id: p.id,
      url: publicUrl(v.lg ?? p.key),
      thumb: publicUrl(v.sm ?? v.md ?? p.key),
      caption: p.caption,
      isCover: p.isCover,
      sortOrder: p.sortOrder,
      facilitySlug: p.facility?.slug ?? null,
      /** Shown in the version made clearer by AI; the school can go back to its own. */
      ai: Boolean(v.plainLg),
      small: Boolean(p.width && p.height && Math.max(p.width, p.height) < SMALL_PHOTO),
    };
  }

  private async common(kind: Kind, id: string) {
    const [photos, documents, memberships] = await Promise.all([
      this.prisma.photo.findMany({
        where: this.where(kind, id),
        orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }],
        include: { facility: { select: { slug: true } } },
      }),
      this.prisma.listingDocument.findMany({ where: this.where(kind, id), orderBy: { createdAt: 'desc' } }),
      this.prisma.membership.findMany({
        where: this.where(kind, id),
        include: { user: { select: { id: true, name: true, phone: true, lastLoginAt: true } } },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    return {
      photos: photos.map((p) => this.photoView(p)),
      documents: await Promise.all(
        documents.map(async (d) => ({
          id: d.id,
          kind: d.kind,
          name: d.name,
          createdAt: d.createdAt,
          url: await this.storage.presignGet('private', d.key, 300),
        })),
      ),
      staff: memberships.map((m) => ({
        userId: m.user.id,
        name: m.user.name,
        phone: m.user.phone,
        role: m.role,
        lastLoginAt: m.user.lastLoginAt,
      })),
    };
  }

  private async changes(entityIds: string[]) {
    const rows = await this.prisma.changeRequest.findMany({
      where: { entityId: { in: entityIds } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    return rows.map((c) => ({
      id: c.id,
      entity: c.entity,
      entityId: c.entityId,
      section: c.section,
      status: c.status,
      reason: c.reason,
      createdAt: c.createdAt,
      reviewedAt: c.reviewedAt,
    }));
  }

  /** Everything the school editor needs, including items waiting for review. `admin`: no plan limits. */
  async getSchool(id: string, admin = false) {
    const s = await this.prisma.school.findUnique({
      where: { id },
      include: {
        district: { select: { slug: true, name: true } },
        facilities: { select: { slug: true } },
        fees: { orderBy: [{ year: 'desc' }, { sortOrder: 'asc' }] },
        admissions: { orderBy: [{ year: 'desc' }, { classLabel: 'asc' }] },
        personnel: { orderBy: { sortOrder: 'asc' } },
        activities: { orderBy: { sortOrder: 'asc' } },
        results: { orderBy: [{ exam: 'asc' }, { year: 'desc' }] },
      },
    });
    if (!s) throw new NotFoundException('School not found');
    const editPlan: PlanCode = admin ? 'FEATURED' : s.planCode;
    const feesYear = s.fees[0]?.year ?? null;
    const pendingFees = await this.prisma.changeRequest.findFirst({
      where: { entity: 'School', entityId: id, section: 'fees', status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
    });
    return {
      kind: 'school' as const,
      id: s.id,
      slug: s.slug,
      name: s.name,
      status: s.status,
      rejectionReason: s.rejectionReason,
      hasPendingChanges: s.hasPendingChanges,
      planCode: s.planCode,
      /** What the person editing may fill in: the super admin everything, for free (owner, 2026-12-29). */
      editPlan,
      photoLimit: photoLimit('school', editPlan),
      planFeatures: schoolPlan(editPlan),
      videoUrl: s.videoUrl,
      videoFile: s.videoKey
        ? { url: publicUrl(s.videoKey), poster: s.videoPosterKey ? publicUrl(s.videoPosterKey) : null }
        : null,
      videoProcessing: s.videoRawKey !== null,
      videoError: s.videoError,
      logoUrl: s.logoKey ? publicUrl(s.logoKey) : null,
      logoAi: /-ai\.webp$/.test(s.logoKey ?? ''),
      imageAi: MediaService.aiEnabled(),
      /** "SchoolID" on the form. */
      schoolNo: s.schoolNo,
      profile: {
        name: s.name,
        type: s.type,
        category: s.categoryKnown ? categoryOf(s.gender, s.boardingType) : null,
        religion: s.religion,
        curriculum: curriculumChoice(s.curricula),
        districtSlug: s.district.slug,
        ownership: s.ownership,
        country: s.country,
        bursariesNote: s.bursariesNote,
        unebCentre: s.unebCentre,
        unebCentreNo: s.unebCentreNo,
        unebRanking: s.unebRanking,
        subjectsOLevel: s.subjectsOLevel,
        combType: s.combType,
        combinationsALevel: s.combinationsALevel,
        combinationsArts: s.combinationsArts,
        vocationalStatus: s.vocationalStatus,
        vocationalSubjects: s.vocationalSubjects,
        address: s.address,
        email: s.email,
        website: s.website,
        phone: s.phone,
        otherPhones: s.otherPhones,
        bursarPhone: s.bursarPhone,
        directorPhone: s.directorPhone,
        whatsapp: s.whatsapp,
        lat: s.lat,
        lng: s.lng,
        // The school's team ticks them too (owner, 2026-12-30).
        facilities: s.facilities.map((f) => f.slug),
        otherFacilities: s.otherFacilities,
        // What the type, category and curriculum stand for; also keeps an answer that is not on the new lists.
        levels: s.levels,
        boardingType: s.categoryKnown ? s.boardingType : undefined,
        gender: s.categoryKnown ? s.gender : undefined,
        curricula: s.curricula,
      },
      profileDoc: s.profileDocKey
        ? { name: s.profileDocName ?? 'School profile', url: publicUrl(s.profileDocKey) }
        : null,
      personnel: s.personnel.map((p) => ({
        name: p.name,
        title: p.title,
        caption: p.caption,
        photoKey: p.photoKey,
        photoUrl: p.photoKey ? publicUrl(p.photoKey) : null,
      })),
      activities: s.activities.map((a) => ({ kind: a.kind, name: a.name, feeUGX: a.feeUGX })),
      results: s.results.map((r) => ({
        exam: r.exam,
        year: r.year,
        candidates: r.candidates,
        firstGrades: r.firstGrades,
      })),
      feesYear,
      fees: s.fees
        .filter((f) => f.year === feesYear)
        .map(({ classLabel, boardingType, tuitionUGX, requirementsUGX }) => ({
          classLabel,
          boardingType,
          tuitionUGX,
          requirementsUGX,
        })),
      pendingFees: pendingFees ? (pendingFees.after as unknown as FeesInput) : null,
      admissions: s.admissions.map((a) => ({
        classLabel: a.classLabel,
        requirements: a.requirements,
        interviewDate: a.interviewDate?.toISOString().slice(0, 10) ?? null,
        reportingDate: a.reportingDate?.toISOString().slice(0, 10) ?? null,
        placesLeft: a.placesLeft,
        year: a.year,
      })),
      ...(await this.common('school', id)),
      changes: await this.changes([id]),
    };
  }

  async getInstitution(id: string, admin = false) {
    const i = await this.prisma.institution.findUnique({
      where: { id },
      include: {
        district: { select: { slug: true, name: true } },
        campuses: {
          include: { district: { select: { slug: true, name: true } } },
          orderBy: [{ isMain: 'desc' }, { name: 'asc' }],
        },
        faculties: { orderBy: { name: 'asc' } },
        programmes: {
          where: { status: { not: 'ARCHIVED' } },
          include: { faculty: { select: { name: true, field: true } } },
          orderBy: [{ awardLevel: 'asc' }, { name: 'asc' }],
        },
      },
    });
    if (!i) throw new NotFoundException('Institution not found');
    const pending = await this.prisma.changeRequest.findMany({
      where: { entity: 'Programme', entityId: { in: i.programmes.map((p) => p.id) }, status: 'PENDING' },
      select: { entityId: true },
    });
    const pendingIds = new Set(pending.map((p) => p.entityId));
    return {
      kind: 'institution' as const,
      id: i.id,
      slug: i.slug,
      name: i.name,
      status: i.status,
      rejectionReason: i.rejectionReason,
      hasPendingChanges: i.hasPendingChanges,
      planCode: i.planCode,
      editPlan: admin ? ('FEATURED' as const) : i.planCode,
      photoLimit: photoLimit('institution', admin ? 'FEATURED' : i.planCode),
      logoUrl: i.logoKey ? publicUrl(i.logoKey) : null,
      logoAi: /-ai\.webp$/.test(i.logoKey ?? ''),
      imageAi: MediaService.aiEnabled(),
      profile: {
        name: i.name,
        shortName: i.shortName,
        type: i.type,
        instituteType: i.instituteType,
        category: i.category,
        ownership: i.ownership,
        country: i.country,
        academicUnits: i.academicUnits,
        awards: i.awards,
        registrarPhone: i.registrarPhone,
        vcPhone: i.vcPhone,
        deanPhone: i.deanPhone,
        accreditationNo: i.accreditationNo,
        hostels: i.hostels,
        description: i.description,
        address: i.address,
        districtSlug: i.district.slug,
        lat: i.lat,
        lng: i.lng,
        phone: i.phone,
        email: i.email,
        website: i.website,
        whatsapp: i.whatsapp,
        foundedYear: i.foundedYear,
        studentsCount: i.studentsCount,
      },
      campuses: i.campuses.map((c) => ({
        id: c.id,
        name: c.name,
        districtSlug: c.district.slug,
        district: c.district.name,
        address: c.address,
        lat: c.lat,
        lng: c.lng,
        isMain: c.isMain,
      })),
      faculties: i.faculties.map((f) => ({ id: f.id, name: f.name, field: f.field })),
      programmes: i.programmes.map((p) => ({
        id: p.id,
        slug: p.slug,
        status: p.status,
        hasPendingEdit: pendingIds.has(p.id),
        name: p.name,
        code: p.code,
        facultyName: p.faculty?.name ?? null,
        facultyField: p.faculty?.field ?? null,
        category: p.category,
        award: p.award,
        duration: p.duration,
        keySubjects: p.keySubjects,
        remarks: p.remarks,
        awardLevel: p.awardLevel,
        durationMonths: p.durationMonths,
        studyModes: p.studyModes,
        intakes: p.intakes,
        tuitionPerSemesterUGX: p.tuitionPerSemesterUGX,
        entryRequirements: p.entryRequirements,
        description: p.description,
        careers: p.careers,
      })),
      ...(await this.common('institution', id)),
      changes: await this.changes([id, ...i.programmes.map((p) => p.id)]),
    };
  }

  /** Dashboard home: KPIs, profile strength, 30-day series (paid plans), latest enquiries. */
  async overview(kind: Kind, id: string, admin = false) {
    const select = {
      id: true,
      name: true,
      slug: true,
      status: true,
      planCode: true,
      avgRating: true,
      reviewCount: true,
      profileScore: true,
      rejectionReason: true,
      hasPendingChanges: true,
      responseTimeMins: true,
      whatsapp: true,
    } as const;
    const l =
      kind === 'school'
        ? await this.prisma.school.findUnique({ where: { id }, select })
        : await this.prisma.institution.findUnique({ where: { id }, select });
    if (!l) throw new NotFoundException('Listing not found');
    const programmeIds =
      kind === 'institution'
        ? (await this.prisma.programme.findMany({ where: { institutionId: id }, select: { id: true } })).map(
            (p) => p.id,
          )
        : [];
    const since90 = new Date(Date.now() - 90 * 864e5);
    const kampalaDay = (d: Date) => new Date(d.getTime() + 3 * 36e5).toISOString().slice(0, 10);
    const [counted, sent, byStatus, shortlisted, recent, strength, subscription, top] = await Promise.all([
      this.stats.series(TARGET[kind], [id], 30),
      this.prisma.enquiry.findMany({
        where: { ...this.where(kind, id), createdAt: { gte: new Date(Date.now() - 31 * 864e5) } },
        select: { createdAt: true },
      }),
      this.prisma.enquiry.groupBy({
        by: ['status'],
        where: this.where(kind, id),
        _count: { _all: true },
      }),
      this.prisma.shortlistItem.count({
        where:
          kind === 'school'
            ? { schoolId: id }
            : { OR: [{ institutionId: id }, { programmeId: { in: programmeIds } }] },
      }),
      this.prisma.enquiry.findMany({
        where: this.where(kind, id),
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          contactName: true,
          contactPhone: true,
          message: true,
          classLabel: true,
          status: true,
          createdAt: true,
          programme: { select: { name: true } },
        },
      }),
      this.strength(kind, id),
      this.prisma.subscription.findFirst({
        where: { ...this.where(kind, id), status: 'ACTIVE', endsAt: { not: null } },
        orderBy: { endsAt: 'desc' },
        include: { plan: { select: { name: true, code: true } } },
      }),
      kind === 'institution'
        ? this.prisma.enquiry.groupBy({
            by: ['programmeId'],
            where: { institutionId: id, programmeId: { not: null }, createdAt: { gte: since90 } },
            _count: { _all: true },
            orderBy: { _count: { programmeId: 'desc' } },
            take: 6,
          })
        : Promise.resolve([] as { programmeId: string | null; _count: { _all: number } }[]),
    ]);
    // Leads per day come from the messages themselves, so the numbers always agree with the list of leads.
    const perDay = new Map<string, number>();
    for (const e of sent) {
      const day = kampalaDay(e.createdAt);
      perDay.set(day, (perDay.get(day) ?? 0) + 1);
    }
    const series = counted.map((d) => ({
      ...d,
      enquiries: perDay.get(d.date.toISOString().slice(0, 10)) ?? 0,
    }));
    const pipeline = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
    const names = top.length
      ? await this.prisma.programme.findMany({
          where: { id: { in: top.map((t) => t.programmeId!).filter(Boolean) } },
          select: { id: true, name: true },
        })
      : [];
    const fullAnalytics = admin || l.planCode !== 'FREE';
    const week = await this.week(kind, id, strength.score, l.reviewCount);
    const paid = await this.prisma.subscription.findFirst({
      where: { ...this.where(kind, id), ...waiting },
      select: { plan: { select: { name: true } } },
    });
    return {
      week,
      listing: l,
      kpis: {
        newEnquiries: pipeline.NEW ?? 0,
        views30d: series.reduce((a, d) => a + d.views, 0),
        enquiries30d: series.reduce((a, d) => a + d.enquiries, 0),
        shortlisted,
        rating: l.avgRating,
        reviewCount: l.reviewCount,
      },
      fullAnalytics,
      series: fullAnalytics
        ? series.map((d) => ({
            date: d.date.toISOString().slice(0, 10),
            views: d.views,
            enquiries: d.enquiries,
            shortlists: d.shortlists,
            clicks: d.clicks,
          }))
        : [],
      strength,
      recentEnquiries: recent.map((e) => ({
        id: e.id,
        name: e.contactName,
        phone: e.contactPhone,
        message: e.message.slice(0, 160),
        about: e.programme?.name ?? e.classLabel,
        status: e.status,
        createdAt: e.createdAt,
      })),
      /** A plan that is paid and starts the day we verify the listing. */
      waitingPlan: paid?.plan.name ?? null,
      subscription: subscription
        ? { plan: subscription.plan.name, code: subscription.plan.code, endsAt: subscription.endsAt }
        : null,
      pipeline,
      topProgrammes: top.map((t) => ({
        name: names.find((n) => n.id === t.programmeId)?.name ?? 'Not given',
        enquiries: t._count._all,
      })),
    };
  }

  /** Weekly goals, reply streak and milestones for the dashboard home (see momentum.ts). */
  private async week(kind: Kind, id: string, profileScore: number, reviews: number) {
    const now = new Date();
    const where = this.where(kind, id);
    const [days, leads, allViews, allLeads] = await Promise.all([
      this.stats.series(TARGET[kind], [id], 84),
      this.prisma.enquiry.findMany({
        where: {
          ...where,
          OR: [
            { createdAt: { gte: new Date(weekStart(now).getTime() - STREAK_WEEKS * 7 * 864e5) } },
            { status: 'NEW' },
          ],
        },
        select: { createdAt: true, firstResponseAt: true, status: true },
      }),
      this.prisma.dailyStat.aggregate({
        where: { targetType: TARGET[kind], targetId: id },
        _sum: { views: true },
      }),
      this.prisma.enquiry.count({ where }),
    ]);
    return momentum({
      now,
      views: days.map((d) => d.views),
      leads,
      profileScore,
      totals: { views: allViews._sum.views ?? 0, leads: allLeads, reviews },
    });
  }

  async strength(kind: Kind, id: string) {
    if (kind === 'school') {
      const s = await this.prisma.school.findUniqueOrThrow({
        where: { id },
        include: {
          _count: {
            select: {
              photos: true,
              fees: true,
              admissions: true,
              facilities: true,
              activities: true,
              personnel: true,
              results: true,
              bursaries: true,
            },
          },
          photos: { where: { isCover: true }, select: { id: true } },
        },
      });
      return profileStrength(
        {
          ...s,
          ...s._count,
          photoLimit: photoLimit('school', s.planCode),
          hasCover: s.photos.length > 0,
        },
        'school',
      );
    }
    const i = await this.prisma.institution.findUniqueOrThrow({
      where: { id },
      include: {
        _count: { select: { photos: true, campuses: true, bursaries: true } },
        photos: { where: { isCover: true }, select: { id: true } },
      },
    });
    const programmes = await this.prisma.programme.count({
      where: { institutionId: id, status: 'PUBLISHED' },
    });
    return profileStrength(
      {
        ...i,
        ...i._count,
        photoLimit: photoLimit('institution', i.planCode),
        hasCover: i.photos.length > 0,
        programmes,
      },
      'institution',
    );
  }

  async refreshScore(kind: Kind, id: string) {
    const { score } = await this.strength(kind, id);
    if (kind === 'school') await this.prisma.school.update({ where: { id }, data: { profileScore: score } });
    else await this.prisma.institution.update({ where: { id }, data: { profileScore: score } });
  }

  // ───────────────────────── profile ─────────────────────────

  /** Profile fields apply at once (DECISIONS: only fees, programmes and documents are re-checked). */
  async updateProfile(
    user: RequestUser,
    kind: Kind,
    id: string,
    input: SchoolProfileInput | InstitutionProfileInput,
  ) {
    const d = await this.district(input.districtSlug);
    const l = await this.listing(kind, id);
    if (l.status === 'SUSPENDED' && user.role !== 'SUPER_ADMIN')
      throw new ForbiddenException('This page is paused. Contact support.');
    if (kind === 'school') {
      const s = input as SchoolProfileInput;
      const before = await this.prisma.school.findUniqueOrThrow({
        where: { id },
        include: { facilities: { select: { slug: true } } },
      });
      const own = await this.facilitiesOf(s);
      await this.prisma.school.update({
        where: { id },
        data: {
          ...this.schoolData(s, d.id),
          // Left out of the request: they stay as saved.
          facilities: s.facilities ? { set: own.listed } : { connect: own.listed },
          ...(s.otherFacilities && { otherFacilities: own.others }),
        },
      });
      await this.audit.log({
        actorId: user.id,
        entity: 'School',
        entityId: id,
        action: 'update_profile',
        before: { ...this.pick(before, s), facilities: before.facilities.map((f) => f.slug) },
        after: s,
      });
      await this.showFree(user, id, ManageService.profileFeatures(s));
    } else {
      const i = input as InstitutionProfileInput;
      const before = await this.prisma.institution.findUniqueOrThrow({ where: { id } });
      await this.prisma.institution.update({ where: { id }, data: this.institutionData(i, d.id) });
      await this.audit.log({
        actorId: user.id,
        entity: 'Institution',
        entityId: id,
        action: 'update_profile',
        before: this.pick(before, i),
        after: i,
      });
    }
    await this.refreshScore(kind, id);
    this.revalidate(kind, l);
    return { ok: true };
  }

  private pick(before: object, after: object) {
    const b = before as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(after)
        .filter((k) => k in b)
        .map((k) => [k, b[k]]),
    );
  }

  /** Draft / rejected → waiting for review. */
  async submit(user: RequestUser, kind: Kind, id: string) {
    const l = await this.listing(kind, id);
    if (!['DRAFT', 'REJECTED'].includes(l.status))
      throw new BadRequestException(
        l.status === 'PENDING' ? 'Already waiting for review' : 'This listing is already live',
      );
    const full =
      kind === 'school'
        ? await this.prisma.school.findUniqueOrThrow({ where: { id } })
        : await this.prisma.institution.findUniqueOrThrow({ where: { id } });
    const missing = [
      !full.phone && 'a phone number',
      // The school form has no description (owner, 2026-12-28).
      kind === 'institution' &&
        (full.description?.length ?? 0) < 50 &&
        'a description (at least 50 characters)',
    ].filter(Boolean);
    if (missing.length) throw new BadRequestException(`Before submitting, add ${missing.join(' and ')}.`);
    if (kind === 'school')
      await this.prisma.school.update({ where: { id }, data: { status: 'PENDING', rejectionReason: null } });
    else
      await this.prisma.institution.update({
        where: { id },
        data: { status: 'PENDING', rejectionReason: null },
      });
    await this.audit.log({
      actorId: user.id,
      entity: ENTITY[kind],
      entityId: id,
      action: 'submit',
      before: { status: l.status },
      after: { status: 'PENDING' },
    });
    return { status: 'PENDING' };
  }

  // ───────────────────────── change requests ─────────────────────────

  /**
   * Live items: store the edit as a ChangeRequest; the public keeps seeing the current data until approved.
   * Items that are not public yet (draft, rejected) are changed at once.
   */
  private async viaReview(
    user: RequestUser,
    target: {
      entity: 'School' | 'Institution' | 'Programme';
      id: string;
      kind: Kind;
      listingId: string;
      live: boolean;
    },
    section: string,
    before: unknown,
    after: unknown,
    apply: (tx: Tx) => Promise<void>,
  ) {
    // The super admin is the one who checks: what they change is live at once (owner, 2026-12-28).
    const own = target.live && user.role === 'SUPER_ADMIN';
    if (!target.live || own) {
      await this.prisma.$transaction(async (tx) => {
        await apply(tx);
        if (own) {
          await tx.changeRequest.updateMany({
            where: { entity: target.entity, entityId: target.id, section, status: 'PENDING' },
            data: {
              status: 'REJECTED',
              reason: 'Changed by our team',
              reviewedAt: new Date(),
              reviewedById: user.id,
            },
          });
          await this.refreshPending(tx, target.kind, target.listingId);
        }
        await this.audit.log(
          {
            actorId: user.id,
            entity: target.entity,
            entityId: target.id,
            action: `update_${section}`,
            before,
            after,
          },
          tx,
        );
      });
      if (own) this.revalidate(target.kind, await this.listing(target.kind, target.listingId));
      return { applied: true, pending: false };
    }
    await this.prisma.$transaction(async (tx) => {
      // A newer edit replaces an older one that is still waiting.
      await tx.changeRequest.updateMany({
        where: { entity: target.entity, entityId: target.id, section, status: 'PENDING' },
        data: { status: 'REJECTED', reason: 'Replaced by a newer update', reviewedAt: new Date() },
      });
      await tx.changeRequest.create({
        data: {
          entity: target.entity,
          entityId: target.id,
          section,
          before: (before ?? {}) as Prisma.InputJsonValue,
          after: (after ?? {}) as Prisma.InputJsonValue,
          submittedById: user.id,
        },
      });
      if (target.kind === 'school')
        await tx.school.update({ where: { id: target.listingId }, data: { hasPendingChanges: true } });
      else
        await tx.institution.update({ where: { id: target.listingId }, data: { hasPendingChanges: true } });
      await this.audit.log(
        {
          actorId: user.id,
          entity: target.entity,
          entityId: target.id,
          action: `request_${section}`,
          before,
          after,
        },
        tx,
      );
    });
    return { applied: false, pending: true };
  }

  /** "Changes waiting" on the listing: true while any change of it (or of its programmes) is still to be checked. */
  private async refreshPending(tx: Tx, kind: Kind, id: string) {
    const programmes =
      kind === 'institution'
        ? await tx.programme.findMany({ where: { institutionId: id }, select: { id: true } })
        : [];
    const left = await tx.changeRequest.count({
      where: { status: 'PENDING', entityId: { in: [id, ...programmes.map((x) => x.id)] } },
    });
    const data = { hasPendingChanges: left > 0 };
    if (kind === 'school') await tx.school.update({ where: { id }, data });
    else await tx.institution.update({ where: { id }, data });
  }

  // ───────────────────────── fees & admissions (schools) ─────────────────────────

  async putFees(user: RequestUser, id: string, input: FeesInput) {
    const l = await this.listing('school', id);
    const current = await this.prisma.schoolFee.findMany({
      where: { schoolId: id, year: input.year },
      orderBy: { sortOrder: 'asc' },
    });
    const before = {
      year: input.year,
      fees: current.map(({ classLabel, boardingType, tuitionUGX, requirementsUGX }) => ({
        classLabel,
        boardingType,
        tuitionUGX,
        requirementsUGX,
      })),
    };
    const r = await this.viaReview(
      user,
      { entity: 'School', id, kind: 'school', listingId: id, live: l.status === 'VERIFIED' },
      'fees',
      before,
      input,
      (tx) => ManageService.applyFees(tx, id, input),
    );
    await this.refreshScore('school', id);
    return r;
  }

  /** Replace one year's fees and refresh the denormalised minimum fee used for sorting/filtering. */
  static async applyFees(tx: Tx, schoolId: string, input: FeesInput) {
    await tx.schoolFee.deleteMany({ where: { schoolId, year: input.year } });
    await tx.schoolFee.createMany({
      data: input.fees.map((f, i) => ({
        ...f,
        requirementsUGX: f.requirementsUGX ?? null,
        schoolId,
        year: input.year,
        sortOrder: i,
      })),
    });
    const latest = await tx.schoolFee.aggregate({ where: { schoolId }, _max: { year: true } });
    const min = await tx.schoolFee.aggregate({
      where: { schoolId, year: latest._max.year ?? input.year },
      _min: { tuitionUGX: true },
    });
    await tx.school.update({ where: { id: schoolId }, data: { minFeeUGX: min._min.tuitionUGX } });
  }

  async putAdmissions(user: RequestUser, id: string, input: AdmissionsInput) {
    const before = await this.prisma.schoolAdmissionInfo.findMany({ where: { schoolId: id } });
    await this.prisma.$transaction(async (tx) => {
      await tx.schoolAdmissionInfo.deleteMany({ where: { schoolId: id } });
      await tx.schoolAdmissionInfo.createMany({
        data: input.items.map((a) => ({
          classLabel: a.classLabel,
          requirements: a.requirements,
          placesLeft: a.placesLeft,
          year: a.year,
          schoolId: id,
          interviewDate: a.interviewDate ? new Date(a.interviewDate) : null,
          reportingDate: a.reportingDate ? new Date(a.reportingDate) : null,
        })),
      });
      await this.audit.log(
        {
          actorId: user.id,
          entity: 'School',
          entityId: id,
          action: 'update_admissions',
          before,
          after: input,
        },
        tx,
      );
    });
    await this.refreshScore('school', id);
    this.revalidate('school', await this.listing('school', id));
    return { ok: true };
  }

  // ───────────────────────── school page sections (live straight away) ─────────────────────────

  /** Replace the people shown on the school page. New photos must be this school's "person" uploads. */
  async putPersonnel(user: RequestUser, id: string, input: PersonnelInput) {
    const before = await this.prisma.schoolPersonnel.findMany({ where: { schoolId: id } });
    const known = new Set(before.map((p) => p.photoKey).filter(Boolean));
    for (const p of input.items)
      if (p.photoKey && !known.has(p.photoKey)) await this.confirm('school', id, p.photoKey, 'person');
    await this.prisma.$transaction(async (tx) => {
      await tx.schoolPersonnel.deleteMany({ where: { schoolId: id } });
      await tx.schoolPersonnel.createMany({
        data: input.items.map((p, i) => ({
          schoolId: id,
          name: p.name,
          title: p.title,
          caption: p.caption,
          photoKey: p.photoKey ?? null,
          sortOrder: i,
        })),
      });
      await this.audit.log(
        {
          actorId: user.id,
          entity: 'School',
          entityId: id,
          action: 'update_personnel',
          before,
          after: input,
        },
        tx,
      );
    });
    const kept = new Set(input.items.map((p) => p.photoKey).filter(Boolean));
    await Promise.all(
      [...known].filter((k) => !kept.has(k)).map((k) => this.storage.remove('public', k as string)),
    );
    this.revalidate('school', await this.listing('school', id));
    return { ok: true };
  }

  async putActivities(user: RequestUser, id: string, input: ActivitiesInput) {
    const before = await this.prisma.schoolActivity.findMany({ where: { schoolId: id } });
    await this.prisma.$transaction(async (tx) => {
      await tx.schoolActivity.deleteMany({ where: { schoolId: id } });
      await tx.schoolActivity.createMany({
        data: input.items.map((a, i) => ({
          schoolId: id,
          kind: a.kind,
          name: a.name,
          // Games have no fee; activities without a fee are free.
          feeUGX: a.kind === 'GAME' ? null : a.feeUGX,
          sortOrder: i,
        })),
      });
      await this.audit.log(
        {
          actorId: user.id,
          entity: 'School',
          entityId: id,
          action: 'update_activities',
          before,
          after: input,
        },
        tx,
      );
    });
    this.revalidate('school', await this.listing('school', id));
    return { ok: true };
  }

  /** UNEB results go live straight away (decided 2026-12-09); every change is in the audit log. */
  async putResults(user: RequestUser, id: string, input: ResultsInput) {
    const before = await this.prisma.schoolResult.findMany({ where: { schoolId: id } });
    await this.prisma.$transaction(async (tx) => {
      await tx.schoolResult.deleteMany({ where: { schoolId: id } });
      await tx.schoolResult.createMany({
        data: input.items.map((r) => ({
          schoolId: id,
          exam: r.exam,
          year: r.year,
          candidates: r.candidates,
          firstGrades: r.firstGrades,
        })),
      });
      await this.audit.log(
        { actorId: user.id, entity: 'School', entityId: id, action: 'update_results', before, after: input },
        tx,
      );
    });
    await this.showFree(user, id, { results: input.items.length > 0 });
    this.revalidate('school', await this.listing('school', id));
    return { ok: true };
  }

  /** Logo of a school or institution (replaces the previous one); goes live straight away, like photos. */
  async setLogo(user: RequestUser, kind: Kind, id: string, key: string | null) {
    let aiFrom: string | null = null;
    if (key) {
      await this.confirm(kind, id, key, 'logo');
      const raw = key;
      ({ key, aiFrom } = await this.mediaService.logo(raw).catch(() => ({ key: raw, aiFrom: null }))); // keep the original if it cannot be read
    }
    const before =
      kind === 'school'
        ? await this.prisma.school.findUniqueOrThrow({ where: { id }, select: { logoKey: true } })
        : await this.prisma.institution.findUniqueOrThrow({ where: { id }, select: { logoKey: true } });
    if (kind === 'school') await this.prisma.school.update({ where: { id }, data: { logoKey: key } });
    else await this.prisma.institution.update({ where: { id }, data: { logoKey: key } });
    if (before.logoKey && before.logoKey !== key) {
      await this.storage.remove('public', before.logoKey);
      const plain = before.logoKey.replace(/-ai\.webp$/, '-clean.webp');
      if (plain !== before.logoKey) await this.storage.remove('public', plain);
    }
    await this.audit.log({
      actorId: user.id,
      entity: kind === 'school' ? 'School' : 'Institution',
      entityId: id,
      action: key ? 'set_logo' : 'remove_logo',
      before,
      after: { logoKey: key },
    });
    await this.refreshScore(kind, id);
    this.revalidate(kind, await this.listing(kind, id));
    if (key && aiFrom) await this.media.logoAi({ kind, id, clean: key, original: aiFrom });
    return { ok: true };
  }

  /** Show the school's own logo again instead of the version made clearer by AI. */
  async plainLogo(user: RequestUser, kind: Kind, id: string) {
    const args = { where: { id }, select: { logoKey: true } };
    const { logoKey } =
      kind === 'school'
        ? await this.prisma.school.findUniqueOrThrow(args)
        : await this.prisma.institution.findUniqueOrThrow(args);
    if (!logoKey?.endsWith('-ai.webp')) return { ok: true };
    const plain = logoKey.replace(/-ai\.webp$/, '-clean.webp');
    const kept = await this.storage.getBuffer('public', plain).catch(() => null);
    if (!kept) throw new NotFoundException('Your own logo was not kept. Please upload it again.');
    if (kind === 'school') await this.prisma.school.update({ where: { id }, data: { logoKey: plain } });
    else await this.prisma.institution.update({ where: { id }, data: { logoKey: plain } });
    await this.audit.log({
      actorId: user.id,
      entity: ENTITY[kind],
      entityId: id,
      action: 'logo_use_original',
      after: { logoKey: plain },
    });
    this.revalidate(kind, await this.listing(kind, id));
    await this.storage.remove('public', logoKey);
    return { ok: true };
  }

  /** The public "School profile" PDF parents can download (replaces the previous one). */
  async setProfileDoc(user: RequestUser, id: string, key: string, name: string) {
    await this.assertSchoolFeature(user, id, 'flier');
    await this.confirm('school', id, key, 'brochure');
    const before = await this.prisma.school.findUniqueOrThrow({
      where: { id },
      select: { profileDocKey: true, profileDocName: true },
    });
    await this.prisma.school.update({ where: { id }, data: { profileDocKey: key, profileDocName: name } });
    await this.showFree(user, id, { flier: true });
    if (before.profileDocKey && before.profileDocKey !== key)
      await this.storage.remove('public', before.profileDocKey);
    await this.audit.log({
      actorId: user.id,
      entity: 'School',
      entityId: id,
      action: 'set_profile_doc',
      before,
      after: { key, name },
    });
    this.revalidate('school', await this.listing('school', id));
    return { ok: true };
  }

  async removeProfileDoc(user: RequestUser, id: string) {
    const before = await this.prisma.school.findUniqueOrThrow({
      where: { id },
      select: { profileDocKey: true, profileDocName: true },
    });
    if (!before.profileDocKey) return { ok: true };
    await this.prisma.school.update({ where: { id }, data: { profileDocKey: null, profileDocName: null } });
    await this.showFree(user, id, { flier: false });
    await this.storage.remove('public', before.profileDocKey);
    await this.audit.log({
      actorId: user.id,
      entity: 'School',
      entityId: id,
      action: 'remove_profile_doc',
      before,
    });
    this.revalidate('school', await this.listing('school', id));
    return { ok: true };
  }

  /** The plan features a saved profile fills in. */
  static profileFeatures(s: SchoolProfileInput) {
    return {
      subjects:
        s.subjectsOLevel.length + s.combinationsALevel.length + s.vocationalSubjects.length > 0 ||
        Boolean(s.combType && s.combType !== 'NOT_APPLICABLE'),
      chat: Boolean(s.whatsapp),
      map: s.lat != null && s.lng != null,
    };
  }

  /** What the super admin puts on a school shows to parents without a paid plan (owner, 2026-12-29). */
  private async showFree(user: RequestUser, id: string, saved: Parameters<typeof freeFeaturesAfter>[2]) {
    if (user.role !== 'SUPER_ADMIN') return;
    const s = await this.prisma.school.findUniqueOrThrow({
      where: { id },
      select: { planCode: true, freeFeatures: true },
    });
    await this.prisma.school.update({
      where: { id },
      data: { freeFeatures: freeFeaturesAfter(s.planCode, s.freeFeatures, saved) },
    });
  }

  /** Plan check for a school feature (owner's subscription model): explains which plan unlocks it. Not for the super admin. */
  async assertSchoolFeature(user: RequestUser, id: string, feature: Parameters<typeof planFor>[0]) {
    const l = await this.listing('school', id);
    if (user.role !== 'SUPER_ADMIN' && !schoolPlan(l.planCode)[feature])
      throw new ForbiddenException(
        `This comes with the ${PLAN_NAMES[planFor(feature)]} plan. Upgrade under Plan & payments.`,
      );
    return l;
  }

  /** Premium: a YouTube / Facebook / Vimeo link shown as a player on the school page. null removes the video (also an uploaded one). */
  async setVideo(user: RequestUser, id: string, url: string | null) {
    const l = url ? await this.assertSchoolFeature(user, id, 'video') : await this.listing('school', id);
    const before = await this.prisma.school.findUniqueOrThrow({
      where: { id },
      select: { videoUrl: true, videoKey: true, videoPosterKey: true, videoRawKey: true },
    });
    await this.prisma.school.update({
      where: { id },
      data: { videoUrl: url, videoKey: null, videoPosterKey: null, videoRawKey: null, videoError: null },
    });
    await this.showFree(user, id, { video: Boolean(url) });
    for (const key of [before.videoKey, before.videoPosterKey])
      if (key) await this.storage.remove('public', key);
    if (before.videoRawKey) await this.storage.remove('private', before.videoRawKey);
    await this.audit.log({
      actorId: user.id,
      entity: 'School',
      entityId: id,
      action: 'set_video',
      before,
      after: { videoUrl: url },
    });
    this.revalidate('school', l);
    return { ok: true };
  }

  /** Premium: an uploaded video. Parents keep seeing the current video until the new one is compressed. */
  async uploadVideo(user: RequestUser, id: string, key: string) {
    await this.assertSchoolFeature(user, id, 'video');
    await this.confirm('school', id, key, 'schoolVideo');
    const before = await this.prisma.school.findUniqueOrThrow({
      where: { id },
      select: { videoRawKey: true },
    });
    await this.prisma.school.update({ where: { id }, data: { videoRawKey: key, videoError: null } });
    await this.showFree(user, id, { video: true });
    if (before.videoRawKey && before.videoRawKey !== key)
      await this.storage.remove('private', before.videoRawKey);
    await this.audit.log({
      actorId: user.id,
      entity: 'School',
      entityId: id,
      action: 'upload_video',
      after: { key },
    });
    await this.media.schoolVideo(id, key);
    return { ok: true };
  }

  // ───────────────────────── programmes & campuses (institutions) ─────────────────────────

  static async facultyId(
    tx: Tx,
    institutionId: string,
    name: string | null,
    field: string | null | undefined,
  ) {
    if (!name) return null;
    const f = FACULTIES.find((x) => x.slug === field)?.slug ?? 'other';
    const row = await tx.faculty.upsert({
      where: { institutionId_name: { institutionId, name } },
      update: field ? { field: f } : {},
      create: { institutionId, name, field: f },
    });
    return row.id;
  }

  private async programmeSlug(name: string, shortName: string | null, instName: string) {
    const base = slugify(`${name} ${shortName ?? instName}`).slice(0, 90);
    for (let i = 0; i < 50; i++) {
      const slug = i ? `${base}-${i + 1}` : base;
      if (!(await this.prisma.programme.findUnique({ where: { slug }, select: { id: true } }))) return slug;
    }
    return `${base}-${Date.now().toString(36)}`;
  }

  static programmeData(p: ProgrammeInput) {
    const { facultyName: _name, facultyField: _field, ...rest } = p;
    return rest;
  }

  /**
   * New programme: live at once while the institution is not verified yet, or when the super admin adds it; otherwise
   * PENDING until approved.
   */
  async createProgramme(user: RequestUser, institutionId: string, p: ProgrammeInput) {
    const inst = await this.prisma.institution.findUniqueOrThrow({ where: { id: institutionId } });
    const live = inst.status === 'VERIFIED' && user.role !== 'SUPER_ADMIN';
    const slug = await this.programmeSlug(p.name, inst.shortName, inst.name);
    const prog = await this.prisma.$transaction(async (tx) => {
      const facultyId = await ManageService.facultyId(tx, institutionId, p.facultyName, p.facultyField);
      const created = await tx.programme.create({
        data: {
          ...ManageService.programmeData(p),
          slug,
          institutionId,
          facultyId,
          status: live ? 'PENDING' : 'PUBLISHED',
        },
      });
      if (live) {
        await tx.changeRequest.create({
          data: {
            entity: 'Programme',
            entityId: created.id,
            section: 'programme_new',
            before: {},
            after: p as unknown as Prisma.InputJsonValue,
            submittedById: user.id,
          },
        });
        await tx.institution.update({ where: { id: institutionId }, data: { hasPendingChanges: true } });
      }
      await this.audit.log(
        { actorId: user.id, entity: 'Programme', entityId: created.id, action: 'create', after: p },
        tx,
      );
      return created;
    });
    await this.refreshScore('institution', institutionId);
    if (!live) this.revalidate('institution', await this.listing('institution', institutionId));
    return { id: prog.id, slug: prog.slug, status: prog.status };
  }

  async updateProgramme(user: RequestUser, institutionId: string, programmeId: string, p: ProgrammeInput) {
    const prog = await this.prisma.programme.findFirst({
      where: { id: programmeId, institutionId },
      include: { faculty: true },
    });
    if (!prog || prog.status === 'ARCHIVED') throw new NotFoundException('Programme not found');
    const inst = await this.prisma.institution.findUniqueOrThrow({
      where: { id: institutionId },
      select: { status: true },
    });
    const before: ProgrammeInput = {
      name: prog.name,
      code: prog.code,
      facultyName: prog.faculty?.name ?? null,
      facultyField: prog.faculty?.field ?? null,
      category: prog.category as ProgrammeInput['category'],
      award: prog.award as ProgrammeInput['award'],
      duration: prog.duration as ProgrammeInput['duration'],
      keySubjects: prog.keySubjects,
      remarks: prog.remarks,
      awardLevel: prog.awardLevel,
      durationMonths: prog.durationMonths,
      studyModes: prog.studyModes,
      intakes: prog.intakes,
      tuitionPerSemesterUGX: prog.tuitionPerSemesterUGX,
      entryRequirements: prog.entryRequirements,
      description: prog.description,
      careers: prog.careers,
    };
    if (user.role === 'SUPER_ADMIN' && prog.status !== 'PUBLISHED') {
      // Waiting or rejected: the super admin's version is live at once and closes the request.
      await this.prisma.$transaction(async (tx) => {
        await ManageService.applyProgramme(tx, institutionId, programmeId, p);
        await tx.programme.update({ where: { id: programmeId }, data: { status: 'PUBLISHED' } });
        await tx.changeRequest.updateMany({
          where: { entity: 'Programme', entityId: programmeId, status: 'PENDING' },
          data: {
            status: 'APPROVED',
            after: p as unknown as Prisma.InputJsonValue,
            reviewedAt: new Date(),
            reviewedById: user.id,
          },
        });
        await this.refreshPending(tx, 'institution', institutionId);
        await this.audit.log(
          {
            actorId: user.id,
            entity: 'Programme',
            entityId: programmeId,
            action: 'update_programme',
            before,
            after: p,
          },
          tx,
        );
      });
      this.audit.revalidate([`programme:${prog.slug}`, 'listings']);
      this.revalidate('institution', await this.listing('institution', institutionId));
      return { applied: true, pending: false };
    }
    if (prog.status === 'PENDING' && inst.status === 'VERIFIED') {
      // Still a new programme waiting for review: update the waiting request instead of the row.
      await this.prisma.$transaction(async (tx) => {
        await ManageService.applyProgramme(tx, institutionId, programmeId, p);
        await tx.changeRequest.updateMany({
          where: { entity: 'Programme', entityId: programmeId, section: 'programme_new', status: 'PENDING' },
          data: { after: p as unknown as Prisma.InputJsonValue },
        });
      });
      return { applied: false, pending: true };
    }
    const live = inst.status === 'VERIFIED' && prog.status === 'PUBLISHED';
    const r = await this.viaReview(
      user,
      { entity: 'Programme', id: programmeId, kind: 'institution', listingId: institutionId, live },
      'programme',
      before,
      p,
      (tx) => ManageService.applyProgramme(tx, institutionId, programmeId, p),
    );
    if (prog.status === 'REJECTED') {
      // Fixed after a rejection: back into the queue (or live, while the institution itself is not verified).
      await this.prisma.programme.update({
        where: { id: programmeId },
        data: { status: inst.status === 'VERIFIED' ? 'PENDING' : 'PUBLISHED' },
      });
      if (inst.status === 'VERIFIED')
        await this.prisma.changeRequest.create({
          data: {
            entity: 'Programme',
            entityId: programmeId,
            section: 'programme_new',
            before: {},
            after: p as unknown as Prisma.InputJsonValue,
            submittedById: user.id,
          },
        });
    }
    return r;
  }

  static async applyProgramme(tx: Tx, institutionId: string, programmeId: string, p: ProgrammeInput) {
    const facultyId = await ManageService.facultyId(tx, institutionId, p.facultyName, p.facultyField);
    await tx.programme.update({
      where: { id: programmeId },
      data: { ...ManageService.programmeData(p), facultyId },
    });
  }

  async archiveProgramme(user: RequestUser, institutionId: string, programmeId: string) {
    const prog = await this.prisma.programme.findFirst({ where: { id: programmeId, institutionId } });
    if (!prog) throw new NotFoundException('Programme not found');
    await this.prisma.programme.update({ where: { id: programmeId }, data: { status: 'ARCHIVED' } });
    await this.prisma.changeRequest.updateMany({
      where: { entity: 'Programme', entityId: programmeId, status: 'PENDING' },
      data: { status: 'REJECTED', reason: 'Programme removed by the institution', reviewedAt: new Date() },
    });
    await this.audit.log({
      actorId: user.id,
      entity: 'Programme',
      entityId: programmeId,
      action: 'archive',
      before: { status: prog.status },
    });
    this.audit.revalidate([`programme:${prog.slug}`, 'listings']);
    return { ok: true };
  }

  /** CSV import (Excel → Save As CSV). Valid rows are created; invalid rows come back with line numbers. */
  async importProgrammes(user: RequestUser, institutionId: string, csv: string, dryRun: boolean) {
    const rows = parseCsv(csv);
    if (rows.length < 2) throw new BadRequestException('The file has no programme rows. Use the template.');
    const header = rows[0]!.map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
    const required = [
      'name',
      'award',
      'duration_months',
      'study_modes',
      'intakes',
      'tuition_per_semester_ugx',
    ];
    const missing = required.filter((h) => !header.includes(h));
    if (missing.length)
      throw new BadRequestException(`Missing columns: ${missing.join(', ')}. Use the template.`);
    if (rows.length > 501) throw new BadRequestException('Import at most 500 programmes at a time.');
    const col = (r: string[], h: (typeof PROGRAMME_CSV_HEADERS)[number]) => {
      const i = header.indexOf(h);
      return i >= 0 ? (r[i] ?? '').trim() : '';
    };
    const list = (v: string) =>
      v
        .split(/[|/,;]+/)
        .map((x) => x.trim().toUpperCase())
        .filter(Boolean);
    const valid: ProgrammeInput[] = [];
    const errors: { line: number; message: string }[] = [];
    const seen = new Set<string>();
    rows.slice(1).forEach((r, i) => {
      const line = i + 2;
      const parsed = programmeSchema.safeParse({
        name: col(r, 'name'),
        code: col(r, 'code'),
        facultyName: col(r, 'faculty'),
        facultyField: col(r, 'field').toLowerCase() || null,
        awardLevel: col(r, 'award').toUpperCase(),
        durationMonths: col(r, 'duration_months'),
        studyModes: list(col(r, 'study_modes')),
        intakes: list(col(r, 'intakes')).map((x) => x.slice(0, 3)),
        tuitionPerSemesterUGX: col(r, 'tuition_per_semester_ugx').replace(/[,\s]|ugx/gi, ''),
        entryRequirements: col(r, 'entry_requirements'),
        description: col(r, 'description'),
        careers: col(r, 'careers'),
      });
      if (!parsed.success) {
        errors.push({
          line,
          message: parsed.error.issues.map((x) => `${x.path.join('.') || 'row'}: ${x.message}`).join('; '),
        });
      } else if (seen.has(parsed.data.name.toLowerCase())) {
        errors.push({ line, message: `"${parsed.data.name}" appears twice in the file` });
      } else {
        seen.add(parsed.data.name.toLowerCase());
        valid.push(parsed.data);
      }
    });
    const existing = new Set(
      (
        await this.prisma.programme.findMany({
          where: { institutionId, status: { not: 'ARCHIVED' } },
          select: { name: true },
        })
      ).map((p) => p.name.toLowerCase()),
    );
    const fresh = valid.filter((p) => !existing.has(p.name.toLowerCase()));
    const skippedExisting = valid.length - fresh.length;
    if (dryRun) return { valid: fresh.length, skippedExisting, errors, preview: fresh.slice(0, 10) };
    for (const p of fresh) await this.createProgramme(user, institutionId, p);
    await this.audit.log({
      actorId: user.id,
      entity: 'Institution',
      entityId: institutionId,
      action: 'import_programmes',
      after: { created: fresh.length, errors: errors.length },
    });
    return { created: fresh.length, skippedExisting, errors };
  }

  async upsertCampus(
    user: RequestUser,
    institutionId: string,
    input: z.infer<typeof campusSchema>,
    campusId?: string,
  ) {
    const d = await this.district(input.districtSlug);
    const { districtSlug: _slug, ...data } = input;
    const row = await this.prisma.$transaction(async (tx) => {
      if (input.isMain) await tx.campus.updateMany({ where: { institutionId }, data: { isMain: false } });
      if (campusId) {
        const c = await tx.campus.findFirst({ where: { id: campusId, institutionId } });
        if (!c) throw new NotFoundException('Campus not found');
        return tx.campus.update({ where: { id: campusId }, data: { ...data, districtId: d.id } });
      }
      return tx.campus.create({ data: { ...data, districtId: d.id, institutionId } });
    });
    await this.audit.log({
      actorId: user.id,
      entity: 'Campus',
      entityId: row.id,
      action: campusId ? 'update' : 'create',
      after: input,
    });
    this.revalidate('institution', await this.listing('institution', institutionId));
    return { id: row.id };
  }

  async deleteCampus(user: RequestUser, institutionId: string, campusId: string) {
    const c = await this.prisma.campus.findFirst({ where: { id: campusId, institutionId } });
    if (!c) throw new NotFoundException('Campus not found');
    await this.prisma.campus.delete({ where: { id: campusId } });
    await this.audit.log({
      actorId: user.id,
      entity: 'Campus',
      entityId: campusId,
      action: 'delete',
      before: c,
    });
    return { ok: true };
  }

  // ───────────────────────── photos & documents ─────────────────────────

  async presignUpload(
    user: RequestUser,
    kind: Kind,
    id: string,
    req: { kind: UploadKind; contentType: string; size: number; filename: string },
  ) {
    const upload = req.kind as ListingUpload;
    if (!(upload in UPLOAD_DIR)) throw new BadRequestException('Unsupported upload');
    if ((upload === 'person' || upload === 'brochure' || upload === 'schoolVideo') && kind !== 'school')
      throw new BadRequestException('Only schools have personnel, a school profile and a video');
    const rule = UPLOAD_KINDS[upload];
    if (!(rule.types as readonly string[]).includes(req.contentType))
      throw new BadRequestException(`Allowed file types: ${rule.types.join(', ')}`);
    if (req.size > rule.maxMB * 1024 * 1024)
      throw new BadRequestException(`Files must be under ${rule.maxMB} MB`);
    if (upload === 'photo') await this.assertPhotoRoom(user, kind, id);
    if (upload === 'brochure') await this.assertSchoolFeature(user, id, 'flier');
    if (upload === 'schoolVideo') await this.assertSchoolFeature(user, id, 'video');
    const bucket = bucketOf(upload);
    const key = this.storage.newKey(`${kind}s/${id}/${UPLOAD_DIR[upload]}`, req.filename);
    return {
      key,
      // A video takes longer on a slow connection.
      url: await this.storage.presignPut(
        bucket,
        key,
        req.contentType,
        req.size,
        upload === 'schoolVideo' ? 3600 : 600,
      ),
      headers: { 'Content-Type': req.contentType },
    };
  }

  private async assertPhotoRoom(user: RequestUser, kind: Kind, id: string) {
    const l = await this.listing(kind, id);
    const count = await this.prisma.photo.count({ where: this.where(kind, id) });
    const admin = user.role === 'SUPER_ADMIN';
    const max = photoLimit(kind, admin ? 'FEATURED' : l.planCode);
    if (count >= max)
      throw new ForbiddenException(
        admin ? `At most ${max} photos.` : `Your plan allows ${max} photos. Upgrade for more.`,
      );
    return { l, count };
  }

  /** After the browser uploaded to storage: check the object exists and follows the rules, then record it. */
  private async confirm(kind: Kind, id: string, key: string, upload: ListingUpload) {
    if (!key.startsWith(`${kind}s/${id}/${UPLOAD_DIR[upload]}/`) || key.includes('..'))
      throw new BadRequestException('Unknown upload');
    const bucket = bucketOf(upload);
    const h = await this.storage.head(bucket, key);
    if (!h) throw new BadRequestException('Upload not found. Please try again.');
    const rule = UPLOAD_KINDS[upload];
    if (!(rule.types as readonly string[]).includes(h.contentType) || h.size > rule.maxMB * 1024 * 1024) {
      await this.storage.remove(bucket, key);
      throw new BadRequestException('File type or size not allowed');
    }
    if (!(await this.scan.isClean(bucket, key, h.size))) {
      await this.storage.remove(bucket, key);
      throw new BadRequestException('This file was rejected by our virus check.');
    }
  }

  async addPhoto(user: RequestUser, kind: Kind, id: string, key: string, caption: string | null) {
    await this.confirm(kind, id, key, 'photo');
    const { l, count } = await this.assertPhotoRoom(user, kind, id);
    const photo = await this.prisma.photo.create({
      data: { ...this.where(kind, id), key, caption, sortOrder: count, isCover: count === 0 },
    });
    if (kind === 'school' && count + 1 > photoLimit(kind, l.planCode))
      await this.showFree(user, id, { photos: true });
    await this.media.photo(photo.id);
    await this.audit.log({
      actorId: user.id,
      entity: ENTITY[kind],
      entityId: id,
      action: 'add_photo',
      after: { photoId: photo.id },
    });
    await this.refreshScore(kind, id);
    this.revalidate(kind, l);
    return { id: photo.id };
  }

  /** Caption and, for schools, the facility the photo shows (undefined = leave as is, null = none). */
  async updatePhoto(
    user: RequestUser,
    kind: Kind,
    id: string,
    photoId: string,
    caption: string | null | undefined,
    facilitySlug?: string | null,
  ) {
    const p = await this.prisma.photo.findFirst({ where: { id: photoId, ...this.where(kind, id) } });
    if (!p) throw new NotFoundException('Photo not found');
    let facilityId: string | null | undefined;
    if (facilitySlug !== undefined) {
      if (kind !== 'school' && facilitySlug)
        throw new BadRequestException('Only school photos show facilities');
      facilityId = facilitySlug
        ? (await this.prisma.facility.findUnique({ where: { slug: facilitySlug } }))?.id
        : null;
      if (facilityId === undefined) throw new BadRequestException('Unknown facility');
    }
    await this.prisma.photo.update({
      where: { id: photoId },
      data: {
        ...(caption !== undefined ? { caption } : {}),
        ...(facilityId !== undefined ? { facilityId } : {}),
      },
    });
    await this.audit.log({
      actorId: user.id,
      entity: ENTITY[kind],
      entityId: id,
      action: 'caption_photo',
      after: { photoId, caption, facilitySlug },
    });
    this.revalidate(kind, await this.listing(kind, id));
    return { ok: true };
  }

  async reorderPhotos(user: RequestUser, kind: Kind, id: string, ids: string[]) {
    const photos = await this.prisma.photo.findMany({ where: this.where(kind, id), select: { id: true } });
    const mine = new Set(photos.map((p) => p.id));
    if (ids.length !== mine.size || new Set(ids).size !== ids.length || ids.some((x) => !mine.has(x)))
      throw new BadRequestException('Send every photo id once');
    await this.prisma.$transaction(
      ids.map((pid, i) => this.prisma.photo.update({ where: { id: pid }, data: { sortOrder: i } })),
    );
    await this.audit.log({
      actorId: user.id,
      entity: ENTITY[kind],
      entityId: id,
      action: 'reorder_photos',
      after: ids,
    });
    this.revalidate(kind, await this.listing(kind, id));
    return { ok: true };
  }

  async setCover(user: RequestUser, kind: Kind, id: string, photoId: string) {
    const p = await this.prisma.photo.findFirst({ where: { id: photoId, ...this.where(kind, id) } });
    if (!p) throw new NotFoundException('Photo not found');
    await this.prisma.$transaction([
      this.prisma.photo.updateMany({ where: this.where(kind, id), data: { isCover: false } }),
      this.prisma.photo.update({ where: { id: photoId }, data: { isCover: true } }),
    ]);
    await this.audit.log({
      actorId: user.id,
      entity: ENTITY[kind],
      entityId: id,
      action: 'set_cover',
      after: { photoId },
    });
    await this.refreshScore(kind, id);
    this.revalidate(kind, await this.listing(kind, id));
    return { ok: true };
  }

  /** Show the school's own photo again instead of the version made clearer by AI. */
  async plainPhoto(user: RequestUser, kind: Kind, id: string, photoId: string) {
    const p = await this.prisma.photo.findFirst({ where: { id: photoId, ...this.where(kind, id) } });
    if (!p) throw new NotFoundException('Photo not found');
    const { sm, md, lg, plainSm, plainMd, plainLg } = (p.variants ?? {}) as Record<string, string>;
    if (!plainSm || !plainMd || !plainLg) return { ok: true };
    await this.prisma.photo.update({
      where: { id: photoId },
      data: { variants: { sm: plainSm, md: plainMd, lg: plainLg } },
    });
    await this.audit.log({
      actorId: user.id,
      entity: ENTITY[kind],
      entityId: id,
      action: 'photo_use_original',
      after: { photoId },
    });
    this.revalidate(kind, await this.listing(kind, id));
    await Promise.all([sm, md, lg].map((k) => k && this.storage.remove('public', k)));
    return { ok: true };
  }

  async deletePhoto(user: RequestUser, kind: Kind, id: string, photoId: string) {
    const p = await this.prisma.photo.findFirst({ where: { id: photoId, ...this.where(kind, id) } });
    if (!p) throw new NotFoundException('Photo not found');
    await this.prisma.photo.delete({ where: { id: photoId } });
    const keys = [p.key, ...Object.values((p.variants ?? {}) as Record<string, string>)];
    await Promise.all(keys.map((k) => this.storage.remove('public', k)));
    if (p.isCover) {
      const next = await this.prisma.photo.findFirst({
        where: this.where(kind, id),
        orderBy: { sortOrder: 'asc' },
      });
      if (next) await this.prisma.photo.update({ where: { id: next.id }, data: { isCover: true } });
    }
    await this.audit.log({
      actorId: user.id,
      entity: ENTITY[kind],
      entityId: id,
      action: 'delete_photo',
      before: { photoId, key: p.key },
    });
    await this.refreshScore(kind, id);
    this.revalidate(kind, await this.listing(kind, id));
    return { ok: true };
  }

  /** Documents are private (admins only) and always checked: live listings get a ChangeRequest. */
  async addDocument(
    user: RequestUser,
    kind: Kind,
    id: string,
    input: { key: string; name: string; docKind: DocKind },
  ) {
    await this.confirm(kind, id, input.key, 'document');
    const l = await this.listing(kind, id);
    const doc = await this.prisma.listingDocument.create({
      data: { ...this.where(kind, id), key: input.key, name: input.name, kind: input.docKind },
    });
    const after = { documentId: doc.id, name: input.name, kind: input.docKind };
    if (l.status === 'VERIFIED' && user.role !== 'SUPER_ADMIN') {
      await this.viaReview(
        user,
        { entity: ENTITY[kind], id, kind, listingId: id, live: true },
        `document:${doc.id}`,
        {},
        after,
        async () => undefined,
      );
    } else {
      await this.audit.log({
        actorId: user.id,
        entity: ENTITY[kind],
        entityId: id,
        action: 'add_document',
        after,
      });
    }
    await this.refreshScore(kind, id);
    return { id: doc.id };
  }

  async deleteDocument(user: RequestUser, kind: Kind, id: string, docId: string) {
    const d = await this.prisma.listingDocument.findFirst({ where: { id: docId, ...this.where(kind, id) } });
    if (!d) throw new NotFoundException('Document not found');
    await this.prisma.listingDocument.delete({ where: { id: docId } });
    await this.storage.remove('private', d.key);
    await this.prisma.changeRequest.updateMany({
      where: { entityId: id, section: `document:${docId}`, status: 'PENDING' },
      data: { status: 'REJECTED', reason: 'Document removed by the owner', reviewedAt: new Date() },
    });
    await this.audit.log({
      actorId: user.id,
      entity: ENTITY[kind],
      entityId: id,
      action: 'delete_document',
      before: { documentId: docId, name: d.name },
    });
    await this.refreshScore(kind, id);
    return { ok: true };
  }

  // ───────────────────────── staff ─────────────────────────

  async inviteStaff(user: RequestUser, kind: Kind, id: string, input: { name: string; phone: string }) {
    const l = await this.listing(kind, id);
    if (l.planCode === 'FREE' && user.role !== 'SUPER_ADMIN')
      throw new ForbiddenException('Staff accounts come with the Standard plan.');
    const staffRole = kind === 'school' ? 'SCHOOL_STAFF' : 'INSTITUTION_STAFF';
    let u = await this.prisma.user.findUnique({ where: { phone: input.phone } });
    if (u && !['LEARNER', staffRole].includes(u.role))
      throw new ConflictException('This phone number belongs to another kind of account.');
    if (!u) {
      // They choose their own password with "Forgot password" (SMS code). Passwords are never sent by SMS.
      u = await this.prisma.user.create({
        data: {
          phone: input.phone,
          name: input.name,
          role: staffRole,
          passwordHash: await hash(randomToken(24)),
        },
      });
    } else if (u.role === 'LEARNER') {
      u = await this.prisma.user.update({ where: { id: u.id }, data: { role: staffRole } });
    }
    const exists = await this.prisma.membership.findFirst({
      where: { userId: u.id, ...this.where(kind, id) },
    });
    if (exists) throw new ConflictException('This person is already on your team.');
    const member = u.id;
    await this.prisma.$transaction(async (tx) => {
      await tx.membership.create({ data: { userId: member, role: 'STAFF', ...this.where(kind, id) } });
      await attachPlans(tx, member, this.where(kind, id));
    });
    await this.audit.log({
      actorId: user.id,
      entity: ENTITY[kind],
      entityId: id,
      action: 'invite_staff',
      after: { userId: u.id },
    });
    await this.notify.send({ userId: u.id, template: 'staff_invited', data: { name: l.name } });
    // Without SMS a new person cannot get a code, so whoever invites them passes on a link to choose a password. Never
    // for someone who already uses their account: the link would open it.
    if (env.SMS_ENABLED || u.isPhoneVerified || u.lastLoginAt) return { userId: u.id };
    const code = await this.otp.create(u.phone, 'RESET_PASSWORD', { longToken: true, ttlMs: 7 * 864e5 });
    const q = new URLSearchParams({ identifier: u.phone, code });
    return { userId: u.id, inviteUrl: `${env.WEB_ORIGIN.split(',')[0]}/reset-password?${q}` };
  }

  async removeStaff(user: RequestUser, kind: Kind, id: string, userId: string) {
    if (userId === user.id) throw new BadRequestException('You cannot remove yourself.');
    const m = await this.prisma.membership.findFirst({ where: { userId, ...this.where(kind, id) } });
    if (!m) throw new NotFoundException('Not on your team');
    if (m.role === 'OWNER' && user.role !== 'SUPER_ADMIN')
      throw new ForbiddenException('The owner cannot be removed.');
    await this.prisma.membership.delete({ where: { id: m.id } });
    await this.audit.log({
      actorId: user.id,
      entity: ENTITY[kind],
      entityId: id,
      action: 'remove_staff',
      before: { userId },
    });
    return { ok: true };
  }
}

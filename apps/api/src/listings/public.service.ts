import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type TargetType } from '@edu/db';
import {
  FACULTIES,
  categoryLabel,
  instituteLabel,
  shownSchoolPlan,
  slugify,
  type DistrictCount,
} from '@edu/shared';
import { AccessService } from '../access/access.service';
import type { RequestUser } from '../common/request-user';
import { PrismaService } from '../prisma/prisma.service';
import { publicUrl } from '../storage/storage.util';
import { hasBadge } from './badge';
import { PLATFORM_SELLER } from '../auth/ownership.service';

/** Public reviewer name: first name + last-name initial ("Grace N."). */
export function shortName(full: string): string {
  const [first = '', second] = full.trim().split(/\s+/);
  return second ? `${first} ${second[0]}.` : first;
}

const ADMIN = new Set(['MODERATOR', 'SUPER_ADMIN']);
/** 0 means the tuition is not known yet. */
const lowest = (xs: number[]) => {
  const known = xs.filter((x) => x > 0);
  return known.length ? Math.min(...known) : null;
};

const inOrder = <T extends { id: string }>(rows: T[], ids: string[]) =>
  [...rows].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));

/** Public read models for profile pages. Only VERIFIED/PUBLISHED content unless the viewer manages it. */
@Injectable()
export class PublicService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  /** Institutions and programmes open with a pass; the listing's own team and admins always see theirs. */
  private async gate(
    user: RequestUser | undefined,
    kind: 'institution',
    id: string,
    teaser: {
      kind: 'institution' | 'programme';
      name: string;
      district: string;
      photoKey?: string;
    },
  ) {
    if (await this.canPreview(user, kind, id)) return;
    await this.access.assertCanView(user, {
      kind: teaser.kind,
      name: teaser.name,
      district: teaser.district,
      imageUrl: teaser.photoKey ? publicUrl(teaser.photoKey) : null,
    });
  }

  private photos(
    list: {
      key: string;
      variants: Prisma.JsonValue;
      width: number | null;
      height: number | null;
      caption: string | null;
      isCover: boolean;
    }[],
  ) {
    return list.map((p) => {
      const v = (p.variants ?? {}) as Record<string, string>;
      return {
        url: publicUrl(v.lg ?? p.key),
        medium: publicUrl(v.md ?? v.lg ?? p.key),
        thumb: publicUrl(v.sm ?? v.md ?? p.key),
        /** Width / height; null until the picture is processed. */
        ratio: p.width && p.height ? Math.round((p.width / p.height) * 1000) / 1000 : null,
        caption: p.caption,
        isCover: p.isCover,
      };
    });
  }

  private async canPreview(user: RequestUser | undefined, kind: 'school' | 'institution', id: string) {
    if (!user) return false;
    if (ADMIN.has(user.role)) return true;
    const m = await this.prisma.membership.findFirst({
      where: { userId: user.id, ...(kind === 'school' ? { schoolId: id } : { institutionId: id }) },
    });
    return Boolean(m);
  }

  async reviews(targetType: TargetType, targetId: string) {
    const [items, breakdown] = await Promise.all([
      this.prisma.review.findMany({
        where: { targetType, targetId, status: 'PUBLISHED' },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, rating: true, comment: true, createdAt: true, user: { select: { name: true } } },
      }),
      this.prisma.review.groupBy({
        by: ['rating'],
        where: { targetType, targetId, status: 'PUBLISHED' },
        _count: true,
      }),
    ]);
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const b of breakdown) counts[b.rating] = b._count;
    return {
      items: items.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        author: shortName(r.user.name),
      })),
      breakdown: counts,
    };
  }

  async school(slug: string, user?: RequestUser) {
    const s = await this.prisma.school.findUnique({
      where: { slug },
      include: {
        district: { select: { name: true, slug: true } },
        photos: {
          orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }],
          include: { facility: { select: { slug: true } } },
        },
        fees: { orderBy: [{ year: 'desc' }, { sortOrder: 'asc' }] },
        admissions: { orderBy: { classLabel: 'asc' } },
        personnel: { orderBy: { sortOrder: 'asc' } },
        activities: { orderBy: { sortOrder: 'asc' } },
        results: { orderBy: [{ exam: 'asc' }, { year: 'desc' }] },
        facilities: { orderBy: { name: 'asc' }, select: { slug: true, name: true } },
        _count: { select: { memberships: true } },
      },
    });
    if (!s || (s.status !== 'VERIFIED' && !(await this.canPreview(user, 'school', s.id))))
      throw new NotFoundException('School not found');
    // School pages are free (owner, 2026-12-28). Only the bursary details on them need a pass.
    const seeBursaries =
      !s.bursariesNote || (await this.access.canView(user)) || (await this.canPreview(user, 'school', s.id));
    const latestYear = s.fees[0]?.year;
    // What the school's plan shows parents (owner's subscription model, 2026-12-14). Data a school entered on a
    // higher plan stays saved and shows again when it upgrades.
    // What the super admin filled in shows on any plan (owner, 2026-12-29).
    const plan = shownSchoolPlan(s.planCode, s.freeFeatures);
    const similarIds = await this.feesFirst(
      {
        status: 'VERIFIED',
        id: { not: s.id },
        districtId: s.districtId,
        levels: { hasSome: s.levels },
      },
      [{ avgRating: 'desc' }, { reviewCount: 'desc' }, { id: 'asc' }],
      3,
    );
    const similarRows = await this.prisma.school.findMany({
      where: { id: { in: similarIds } },
      select: {
        id: true,
        needsClaim: true,
        _count: { select: { memberships: true } },
        slug: true,
        name: true,
        logoKey: true,
        avgRating: true,
        reviewCount: true,
        minFeeUGX: true,
        levels: true,
        boardingType: true,
        categoryKnown: true,
        district: { select: { name: true } },
        photos: { take: 1, orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
      },
    });
    const similar = inOrder(similarRows, similarIds);
    const claimed = s._count.memberships > 0;
    return {
      id: s.id,
      claimed,
      views30d: claimed ? 0 : await this.views30d('SCHOOL', s.id),
      slug: s.slug,
      name: s.name,
      status: s.status,
      type: s.type,
      country: s.country,
      bursariesNote: seeBursaries ? s.bursariesNote : null,
      bursariesLocked: !seeBursaries,
      unebCentre: s.unebCentre,
      unebCentreNo: s.unebCentreNo,
      unebRanking: s.unebRanking,
      // From the published results, not typed by the school: shown as a band of its own.
      examPublished: Boolean(
        s.examRank && s.unebRanking?.startsWith(`${s.examRankIn}: ${s.examRank.toLocaleString('en-US')} of `),
      ),
      vocationalStatus: s.vocationalStatus,
      combType: plan.subjects ? s.combType : null,
      /** False: the plan hides the subjects, so an empty list does not mean "not given". */
      showsSubjects: plan.subjects,
      levels: s.levels,
      // Empty when the uploaded file did not say.
      boardingType: s.categoryKnown ? s.boardingType : '',
      gender: s.categoryKnown ? s.gender : '',
      curricula: s.curricula,
      religion: s.religion,
      ownership: s.ownership,
      address: s.address,
      district: s.district,
      lat: plan.map ? s.lat : null,
      lng: plan.map ? s.lng : null,
      phone: s.phone,
      // A number kept as the bursar's or the director's stays private, also when it was given twice.
      otherPhones: s.otherPhones.filter((p) => ![s.phone, s.bursarPhone, s.directorPhone].includes(p)),
      email: s.email,
      website: s.website,
      whatsapp: plan.chat ? s.whatsapp : null,
      videoUrl: plan.video ? s.videoUrl : null,
      videoFile:
        plan.video && s.videoKey
          ? { url: publicUrl(s.videoKey), poster: s.videoPosterKey ? publicUrl(s.videoPosterKey) : null }
          : null,
      canApply: plan.applications,
      canChat: plan.chat,
      verified: s.status === 'VERIFIED',
      badge: s.status === 'VERIFIED' && hasBadge(s),
      verifiedAt: s.verifiedAt,
      isFeatured: s.isFeatured && (!s.featuredUntil || s.featuredUntil > new Date()),
      logoUrl: s.logoKey ? publicUrl(s.logoKey) : null,
      avgRating: s.avgRating,
      reviewCount: s.reviewCount,
      responseTimeMins: s.responseTimeMins,
      minFeeUGX: s.minFeeUGX,
      photos: this.photos(s.photos)
        .map((p, i) => ({
          ...p,
          facilitySlug: s.photos[i]!.facility?.slug ?? null,
        }))
        .slice(0, plan.photos),
      // Those of our list and the school's own, together.
      facilities: [
        ...s.facilities,
        ...s.otherFacilities.map((name) => ({ slug: `own-${slugify(name)}`, name })),
      ].sort((a, b) => a.name.localeCompare(b.name)),
      subjectsOLevel: plan.subjects ? s.subjectsOLevel : [],
      combinationsALevel: plan.subjects ? s.combinationsALevel : [],
      combinationsArts: plan.subjects ? s.combinationsArts : [],
      vocationalSubjects: plan.subjects ? s.vocationalSubjects : [],
      profileDoc:
        plan.flier && s.profileDocKey
          ? { name: s.profileDocName ?? 'School profile', url: publicUrl(s.profileDocKey) }
          : null,
      personnel: s.personnel.map((p) => ({
        name: p.name,
        title: p.title,
        caption: p.caption,
        photoUrl: p.photoKey ? publicUrl(p.photoKey) : null,
      })),
      activities: s.activities.map((a) => ({ kind: a.kind, name: a.name, feeUGX: a.feeUGX })),
      // The two latest years per exam (UNEB performance).
      results: (plan.results ? s.results : [])
        .filter((r, _, all) => all.filter((x) => x.exam === r.exam && x.year > r.year).length < 2)
        .map((r) => ({ exam: r.exam, year: r.year, candidates: r.candidates, firstGrades: r.firstGrades })),
      feesYear: latestYear ?? null,
      fees: s.fees
        .filter((f) => f.year === latestYear)
        .map((f) => ({
          classLabel: f.classLabel,
          boardingType: f.boardingType,
          tuitionUGX: f.tuitionUGX,
          requirementsUGX: f.requirementsUGX,
        })),
      admissions: s.admissions.map((a) => ({
        classLabel: a.classLabel,
        requirements: a.requirements,
        interviewDate: a.interviewDate,
        reportingDate: a.reportingDate,
        placesLeft: a.placesLeft,
        year: a.year,
      })),
      reviews: await this.reviews('SCHOOL', s.id),
      similar: similar.map((x) => ({
        id: x.id,
        verified: hasBadge(x),
        slug: x.slug,
        name: x.name,
        rating: x.avgRating,
        reviewCount: x.reviewCount,
        feesFrom: x.minFeeUGX,
        levels: x.levels,
        boardingType: x.categoryKnown ? x.boardingType : '',
        district: x.district.name,
        imageUrl: x.photos[0] ? publicUrl(x.photos[0].key) : null,
        logoUrl: x.logoKey ? publicUrl(x.logoKey) : null,
      })),
    };
  }

  async institution(slug: string, user?: RequestUser) {
    const i = await this.prisma.institution.findUnique({
      where: { slug },
      include: {
        district: { select: { name: true, slug: true } },
        photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
        campuses: { include: { district: { select: { name: true } } } },
        faculties: { orderBy: { name: 'asc' } },
        programmes: {
          where: { status: 'PUBLISHED' },
          orderBy: [{ awardLevel: 'asc' }, { name: 'asc' }],
          include: { faculty: { select: { name: true } } },
        },
        _count: { select: { memberships: true } },
      },
    });
    if (!i || (i.status !== 'VERIFIED' && !(await this.canPreview(user, 'institution', i.id))))
      throw new NotFoundException('Institution not found');
    await this.gate(user, 'institution', i.id, {
      kind: 'institution',
      name: i.name,
      district: i.district.name,
      photoKey: i.logoKey ?? i.photos[0]?.key,
    });
    const claimed = i._count.memberships > 0;
    return {
      id: i.id,
      claimed,
      views30d: claimed ? 0 : await this.views30d('INSTITUTION', i.id),
      slug: i.slug,
      name: i.name,
      shortName: i.shortName,
      type: i.type,
      instituteType: i.instituteType,
      category: i.category,
      ownership: i.ownership,
      country: i.country,
      academicUnits: i.academicUnits,
      awards: i.awards,
      status: i.status,
      verified: i.status === 'VERIFIED',
      accreditationNo: i.accreditationNo,
      isAccredited: i.isAccredited,
      hostels: i.hostels,
      description: i.description,
      address: i.address,
      district: i.district,
      lat: i.lat,
      lng: i.lng,
      phone: i.phone,
      email: i.email,
      website: i.website,
      whatsapp: i.whatsapp,
      foundedYear: i.foundedYear,
      studentsCount: i.studentsCount,
      isFeatured: i.isFeatured && (!i.featuredUntil || i.featuredUntil > new Date()),
      logoUrl: i.logoKey ? publicUrl(i.logoKey) : null,
      avgRating: i.avgRating,
      reviewCount: i.reviewCount,
      responseTimeMins: i.responseTimeMins,
      photos: this.photos(i.photos),
      campuses: i.campuses.map((c) => ({
        id: c.id,
        name: c.name,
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
        name: p.name,
        awardLevel: p.awardLevel,
        durationMonths: p.durationMonths,
        duration: p.duration,
        studyModes: p.studyModes,
        intakes: p.intakes,
        tuitionPerSemesterUGX: p.tuitionPerSemesterUGX,
        faculty: p.faculty?.name ?? null,
      })),
      reviews: await this.reviews('INSTITUTION', i.id),
    };
  }

  async programme(slug: string, user?: RequestUser) {
    const p = await this.prisma.programme.findUnique({
      where: { slug },
      include: {
        faculty: true,
        institution: {
          include: {
            district: { select: { name: true, slug: true } },
            campuses: { include: { district: { select: { name: true } } } },
            photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
          },
        },
      },
    });
    if (!p || p.status !== 'PUBLISHED' || p.institution.status !== 'VERIFIED')
      throw new NotFoundException('Programme not found');
    await this.gate(user, 'institution', p.institution.id, {
      kind: 'programme',
      name: `${p.name} · ${p.institution.name}`,
      district: p.institution.district.name,
      photoKey: p.institution.logoKey ?? undefined,
    });
    const related = await this.prisma.programme.findMany({
      where: {
        status: 'PUBLISHED',
        id: { not: p.id },
        institution: { status: 'VERIFIED' },
        OR: [
          { faculty: { field: p.faculty?.field ?? '__none__' } },
          {
            awardLevel: p.awardLevel,
            name: { contains: p.name.split(' ').slice(-1)[0] ?? '', mode: 'insensitive' },
          },
        ],
      },
      take: 4,
      orderBy: { popularity30d: 'desc' },
      select: {
        id: true,
        slug: true,
        name: true,
        awardLevel: true,
        tuitionPerSemesterUGX: true,
        durationMonths: true,
        duration: true,
        studyModes: true,
        institution: { select: { name: true, district: { select: { name: true } } } },
      },
    });
    const i = p.institution;
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      code: p.code,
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
      faculty: p.faculty
        ? {
            name: p.faculty.name,
            field: p.faculty.field,
            fieldName: FACULTIES.find((f) => f.slug === p.faculty!.field)?.name ?? p.faculty.field,
          }
        : null,
      institution: {
        id: i.id,
        slug: i.slug,
        name: i.name,
        type: i.type,
        district: i.district,
        isAccredited: i.isAccredited,
        hostels: i.hostels,
        avgRating: i.avgRating,
        reviewCount: i.reviewCount,
        phone: i.phone,
        email: i.email,
        website: i.website,
        whatsapp: i.whatsapp,
        address: i.address,
        logoUrl: i.logoKey ? publicUrl(i.logoKey) : null,
        photos: this.photos(i.photos),
        responseTimeMins: i.responseTimeMins,
        lat: i.lat,
        lng: i.lng,
        campuses: i.campuses.map((c) => ({ name: c.name, district: c.district.name })),
      },
      related: related.map((r) => ({
        id: r.id,
        slug: r.slug,
        studyModes: r.studyModes,
        district: r.institution.district.name,
        name: r.name,
        awardLevel: r.awardLevel,
        tuitionPerSemesterUGX: r.tuitionPerSemesterUGX,
        durationMonths: r.durationMonths,
        duration: r.duration,
        institutionName: r.institution.name,
      })),
    };
  }

  async material(slug: string, user?: RequestUser) {
    const m = await this.prisma.material.findUnique({
      where: { slug },
      include: {
        subject: true,
        provider: { select: { id: true, displayName: true, type: true, bio: true, userId: true } },
      },
    });
    const owner = user && m && (m.provider.userId === user.id || ADMIN.has(user.role));
    if (!m || (m.status !== 'PUBLISHED' && !owner)) throw new NotFoundException('Material not found');
    const [providerStats, more, owned] = await Promise.all([
      this.prisma.material.aggregate({
        where: { providerId: m.providerId, status: 'PUBLISHED' },
        _count: true,
        _avg: { avgRating: true },
      }),
      this.prisma.material.findMany({
        where: { providerId: m.providerId, status: 'PUBLISHED', id: { not: m.id } },
        take: 4,
        orderBy: { salesCount: 'desc' },
        select: {
          id: true,
          slug: true,
          title: true,
          priceUGX: true,
          type: true,
          level: true,
          classLabel: true,
          avgRating: true,
          reviewCount: true,
          coverKey: true,
        },
      }),
      user
        ? this.prisma.libraryItem.findUnique({
            where: { userId_materialId: { userId: user.id, materialId: m.id } },
          })
        : null,
    ]);
    return {
      id: m.id,
      slug: m.slug,
      title: m.title,
      type: m.type,
      level: m.level,
      classLabel: m.classLabel,
      subject: { name: m.subject.name, slug: m.subject.slug },
      curriculum: m.curriculum,
      year: m.year,
      description: m.description,
      priceUGX: m.priceUGX,
      pages: m.pages,
      videoDurationSec: m.videoDurationSec,
      status: m.status,
      coverUrl: m.coverKey ? publicUrl(m.coverKey) : null,
      previewUrl: m.previewKey ? publicUrl(m.previewKey) : null,
      hasFile: Boolean(m.fileKey),
      avgRating: m.avgRating,
      reviewCount: m.reviewCount,
      salesCount: m.salesCount,
      downloadCount: m.downloadCount,
      publishedAt: m.publishedAt,
      inLibrary: Boolean(owned),
      provider: {
        id: m.provider.id,
        // Every material is sold by the platform (owner, 2026-12-18).
        displayName: PLATFORM_SELLER,
        type: m.provider.type,
        bio: null,
        materials: providerStats._count,
        avgRating: providerStats._avg.avgRating ?? 0,
      },
      more: more.map((x) => ({
        id: x.id,
        slug: x.slug,
        level: x.level,
        classLabel: x.classLabel,
        reviewCount: x.reviewCount,
        title: x.title,
        priceUGX: x.priceUGX,
        type: x.type,
        avgRating: x.avgRating,
        coverUrl: x.coverKey ? publicUrl(x.coverKey) : null,
      })),
      reviews: await this.reviews('MATERIAL', m.id),
    };
  }

  /** Compare up to 3 items of one category (ids must all be that category). */
  async compare(
    category: 'schools' | 'programmes' | 'institutions' | 'materials',
    ids: string[],
    user?: RequestUser,
  ) {
    // Schools are free and materials have their own prices; institutions and programmes need a pass.
    if (category === 'institutions' || category === 'programmes')
      await this.access.assertCanView(user, { kind: 'compare', name: 'Compare' });
    const where = { id: { in: ids.slice(0, 3) } };
    if (category === 'schools') {
      const seeBursaries = await this.access.canView(user);
      const rows = await this.prisma.school.findMany({
        where: { ...where, status: 'VERIFIED' },
        include: {
          district: true,
          fees: { orderBy: { tuitionUGX: 'asc' } },
          photos: { take: 1, orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
        },
      });
      return rows.map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        // The 800 px version: the original upload can be several MB.
        imageUrl: s.photos[0]
          ? publicUrl((s.photos[0].variants as Record<string, string> | null)?.md ?? s.photos[0].key)
          : null,
        rows: {
          'Fees from (per term)': s.minFeeUGX,
          'Highest fees (per term)': s.fees.at(-1)?.tuitionUGX ?? null,
          Type: s.type,
          Levels: s.levels,
          Category: s.categoryKnown ? categoryLabel(s.gender, s.boardingType) : null,
          Curriculum: s.curricula,
          Faith: s.religion,
          Ownership: s.ownership,
          Bursaries: s.bursariesNote && !seeBursaries ? 'Yes' : s.bursariesNote,
          'UNEB ranking': s.unebRanking,
          Rating: s.avgRating,
          Reviews: s.reviewCount,
          'Usually replies in': s.responseTimeMins,
          District: s.district.name,
        },
      }));
    }
    if (category === 'programmes') {
      const rows = await this.prisma.programme.findMany({
        where: { ...where, status: 'PUBLISHED', institution: { status: 'VERIFIED' } },
        include: { institution: { include: { district: true } } },
      });
      return rows.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        imageUrl: null,
        rows: {
          Institution: p.institution.name,
          Award: p.awardLevel,
          'Tuition (per semester)': p.tuitionPerSemesterUGX || null,
          Duration: p.duration
            ? instituteLabel('duration', p.duration)
            : p.durationMonths
              ? `${p.durationMonths} months`
              : null,
          'Study modes': p.studyModes,
          Intakes: p.intakes,
          'Entry requirements': p.entryRequirements,
          Accredited: p.institution.isAccredited,
          Hostels: p.institution.hostels,
          Rating: p.institution.avgRating,
          District: p.institution.district.name,
        },
      }));
    }
    if (category === 'institutions') {
      const rows = await this.prisma.institution.findMany({
        where: { ...where, status: 'VERIFIED' },
        include: { district: true, programmes: { where: { status: 'PUBLISHED' } } },
      });
      return rows.map((i) => ({
        id: i.id,
        slug: i.slug,
        name: i.name,
        imageUrl: null,
        rows: {
          Type: i.instituteType ? instituteLabel('type', i.instituteType) : i.type,
          Category: i.category && instituteLabel('category', i.category),
          Ownership: i.ownership,
          Programmes: i.programmes.length,
          'Tuition from (per semester)': lowest(i.programmes.map((p) => p.tuitionPerSemesterUGX)),
          Accredited: i.isAccredited,
          Hostels: i.hostels,
          Rating: i.avgRating,
          Reviews: i.reviewCount,
          District: i.district.name,
          Founded: i.foundedYear,
        },
      }));
    }
    const rows = await this.prisma.material.findMany({
      where: { ...where, status: 'PUBLISHED' },
      include: { subject: true, provider: true },
    });
    return rows.map((m) => ({
      id: m.id,
      slug: m.slug,
      name: m.title,
      imageUrl: m.coverKey ? publicUrl(m.coverKey) : null,
      rows: {
        Price: m.priceUGX,
        Type: m.type,
        Level: m.level,
        Class: m.classLabel,
        Subject: m.subject.name,
        Pages: m.pages,
        Provider: PLATFORM_SELLER,
        Rating: m.avgRating,
        Sales: m.salesCount,
      },
    }));
  }

  async plans() {
    const plans = await this.prisma.plan.findMany({ where: { active: true }, orderBy: { priceUGX: 'asc' } });
    return plans.map((p) => ({
      code: p.code,
      name: p.name,
      priceUGX: p.priceUGX,
      periodDays: p.periodDays,
      features: Array.isArray(p.features) ? p.features.map(String) : [],
    }));
  }

  async lists() {
    const [districts, facilities, subjects] = await Promise.all([
      this.prisma.district.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, name: true, slug: true, region: { select: { name: true } } },
      }),
      this.prisma.facility.findMany({ orderBy: { name: 'asc' }, select: { slug: true, name: true } }),
      this.prisma.subject.findMany({ orderBy: { name: 'asc' }, select: { slug: true, name: true } }),
    ]);
    return {
      districts: districts.map((d) => ({ id: d.id, name: d.name, slug: d.slug, region: d.region.name })),
      facilities,
      subjects,
      faculties: FACULTIES,
    };
  }

  /** The first schools of a list: those with fees come before the others (owner, 2026-12-31). */
  private async feesFirst(
    where: Prisma.SchoolWhereInput,
    orderBy: Prisma.SchoolOrderByWithRelationInput[],
    take: number,
  ): Promise<string[]> {
    const pick = (minFeeUGX: Prisma.SchoolWhereInput['minFeeUGX'], n: number) =>
      this.prisma.school.findMany({
        where: { AND: [where, { minFeeUGX }] },
        orderBy,
        take: n,
        select: { id: true },
      });
    const priced = await pick({ not: null }, take);
    const others = priced.length < take ? await pick(null, take - priced.length) : [];
    return [...priced, ...others].map((x) => x.id);
  }

  async home() {
    const popularIds = await this.feesFirst(
      { status: 'VERIFIED', district: { slug: { in: ['kampala', 'wakiso'] } } },
      [{ popularity30d: 'desc' }, { id: 'asc' }],
      24, // the home hero carousel: 3 pages of 8 on laptops, 6 of 4 on phones
    );
    const [popularSchools, popularProgrammes, popularMaterials, counts, reviews] = await Promise.all([
      this.prisma.school.findMany({
        where: { id: { in: popularIds } },
        select: {
          id: true,
          slug: true,
          name: true,
          avgRating: true,
          reviewCount: true,
          minFeeUGX: true,
          levels: true,
          boardingType: true,
          categoryKnown: true,
          isFeatured: true,
          featuredUntil: true,
          district: { select: { name: true } },
          photos: { take: 1, orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
        },
      }),
      this.prisma.programme.findMany({
        where: { status: 'PUBLISHED', institution: { status: 'VERIFIED' } },
        orderBy: { popularity30d: 'desc' },
        take: 4,
        select: {
          slug: true,
          name: true,
          awardLevel: true,
          tuitionPerSemesterUGX: true,
          durationMonths: true,
          duration: true,
          institution: { select: { name: true } },
        },
      }),
      this.prisma.material.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: { popularity30d: 'desc' },
        take: 4,
        select: {
          slug: true,
          title: true,
          priceUGX: true,
          type: true,
          avgRating: true,
          coverKey: true,
          subject: { select: { name: true } },
        },
      }),
      Promise.all([
        this.prisma.school.count({ where: { status: 'VERIFIED' } }),
        this.prisma.institution.count({ where: { status: 'VERIFIED' } }),
        this.prisma.programme.count({ where: { status: 'PUBLISHED', institution: { status: 'VERIFIED' } } }),
        this.prisma.material.count({ where: { status: 'PUBLISHED' } }),
      ]),
      // Home testimonials: recent published 4–5 star reviews with a real comment, on live items only.
      this.prisma.review.findMany({
        where: {
          status: 'PUBLISHED',
          rating: { gte: 4 },
          comment: { not: null },
          OR: [
            { school: { status: 'VERIFIED' } },
            { institution: { status: 'VERIFIED' } },
            { material: { status: 'PUBLISHED' } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 24,
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          user: { select: { name: true } },
          school: { select: { name: true, slug: true } },
          institution: { select: { name: true, slug: true } },
          material: { select: { title: true, slug: true } },
        },
      }),
    ]);
    const testimonials = reviews
      .filter((r) => (r.comment?.trim().length ?? 0) >= 40)
      .slice(0, 9)
      .map((r) => {
        const about = r.school
          ? { name: r.school.name, href: `/schools/${r.school.slug}` }
          : r.institution
            ? { name: r.institution.name, href: `/institutions/${r.institution.slug}` }
            : { name: r.material!.title, href: `/materials/${r.material!.slug}` };
        return {
          id: r.id,
          rating: r.rating,
          comment: r.comment!.trim(),
          date: r.createdAt.toISOString(),
          author: shortName(r.user.name),
          about,
        };
      });
    return {
      counts: { schools: counts[0], institutions: counts[1], programmes: counts[2], materials: counts[3] },
      testimonials,
      popularSchools: inOrder(popularSchools, popularIds).map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        rating: s.avgRating,
        reviewCount: s.reviewCount,
        feesFrom: s.minFeeUGX,
        levels: s.levels,
        boardingType: s.categoryKnown ? s.boardingType : '',
        district: s.district.name,
        featured: s.isFeatured && (!s.featuredUntil || s.featuredUntil > new Date()),
        imageUrl: s.photos[0] ? publicUrl(s.photos[0].key) : null,
      })),
      popularProgrammes: popularProgrammes.map((p) => ({
        slug: p.slug,
        name: p.name,
        awardLevel: p.awardLevel,
        duration: p.duration,
        tuitionPerSemesterUGX: p.tuitionPerSemesterUGX,
        durationMonths: p.durationMonths,
        institutionName: p.institution.name,
      })),
      popularMaterials: popularMaterials.map((m) => ({
        slug: m.slug,
        title: m.title,
        priceUGX: m.priceUGX,
        type: m.type,
        avgRating: m.avgRating,
        subject: m.subject.name,
        coverUrl: m.coverKey ? publicUrl(m.coverKey) : null,
      })),
    };
  }

  /** For "Is this your school?": how often its page was opened in the last 30 days. */
  private async views30d(targetType: TargetType, targetId: string) {
    const since = new Date(Date.now() - 30 * 86_400_000);
    const r = await this.prisma.dailyStat.aggregate({
      where: { targetType, targetId, date: { gt: since } },
      _sum: { views: true },
    });
    return r._sum.views ?? 0;
  }

  /** Districts that have schools in public, the one with the most first. */
  async districts(): Promise<DistrictCount[]> {
    const [districts, counts] = await Promise.all([
      this.prisma.district.findMany({
        select: { id: true, name: true, slug: true, region: { select: { name: true } } },
      }),
      this.prisma.school.groupBy({
        by: ['districtId'],
        where: { status: 'VERIFIED' },
        _count: { _all: true },
      }),
    ]);
    const schools = new Map(counts.map((c) => [c.districtId, c._count._all]));
    return districts
      .map((d) => ({ slug: d.slug, name: d.name, region: d.region.name, schools: schools.get(d.id) ?? 0 }))
      .filter((d) => d.schools > 0)
      .sort((a, b) => b.schools - a.schools || a.name.localeCompare(b.name));
  }

  /** Everything the sitemap needs (public pages only). */
  async sitemap() {
    const [schools, institutions, programmes, materials, districts] = await Promise.all([
      this.prisma.school.findMany({
        where: { status: 'VERIFIED' },
        select: { slug: true, updatedAt: true, levels: true, district: { select: { slug: true } } },
      }),
      this.prisma.institution.findMany({
        where: { status: 'VERIFIED' },
        select: { slug: true, updatedAt: true },
      }),
      this.prisma.programme.findMany({
        where: { status: 'PUBLISHED', institution: { status: 'VERIFIED' } },
        select: { slug: true, updatedAt: true, awardLevel: true, faculty: { select: { field: true } } },
      }),
      this.prisma.material.findMany({
        where: { status: 'PUBLISHED' },
        select: { slug: true, updatedAt: true, level: true, subject: { select: { slug: true } } },
      }),
      this.prisma.district.findMany({
        where: { schools: { some: { status: 'VERIFIED' } } },
        select: { slug: true },
      }),
    ]);
    const districtLevels = new Set(
      schools.flatMap((s) => s.levels.map((l) => `${s.district.slug}/${l.toLowerCase().replace('_', '-')}`)),
    );
    const courseFields = new Set(
      programmes.filter((p) => p.faculty).map((p) => `${p.awardLevel.toLowerCase()}/${p.faculty!.field}`),
    );
    const materialSubjects = new Set(
      materials.map((m) => `${m.level.toLowerCase().replace('_', '-')}/${m.subject.slug}`),
    );
    return {
      schools: schools.map((s) => ({ slug: s.slug, updatedAt: s.updatedAt })),
      institutions,
      programmes: programmes.map((p) => ({ slug: p.slug, updatedAt: p.updatedAt })),
      materials: materials.map((m) => ({ slug: m.slug, updatedAt: m.updatedAt })),
      districts: districts.map((d) => d.slug),
      districtLevels: [...districtLevels],
      courseFields: [...courseFields],
      materialSubjects: [...materialSubjects],
    };
  }
}

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { maskPhone } from '@edu/shared';
import type { RequestUser } from '../common/request-user';
import { PrismaService } from '../prisma/prisma.service';
import { StatsService } from '../stats/stats.service';
import { StorageService } from '../storage/storage.service';
import { publicUrl } from '../storage/storage.util';
import { PLATFORM_SELLER } from '../auth/ownership.service';

/** PDFs bigger than this are served unstamped (stamping is done in memory). */
const WATERMARK_MAX_BYTES = 40 * 1024 * 1024;

/** "My Library": free claims, purchased items, and short-lived links to open them. */
@Injectable()
export class LibraryService {
  private readonly logger = new Logger(LibraryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly stats: StatsService,
  ) {}

  async list(user: RequestUser) {
    const rows = await this.prisma.libraryItem.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        material: {
          include: { subject: { select: { name: true } }, provider: { select: { displayName: true } } },
        },
      },
    });
    const reviewed = new Set(
      (
        await this.prisma.review.findMany({
          where: { userId: user.id, targetType: 'MATERIAL' },
          select: { targetId: true },
        })
      ).map((r) => r.targetId),
    );
    return rows.map((r) => ({
      id: r.id,
      source: r.source,
      addedAt: r.createdAt,
      reviewed: reviewed.has(r.materialId),
      material: {
        id: r.material.id,
        slug: r.material.slug,
        title: r.material.title,
        type: r.material.type,
        level: r.material.level,
        classLabel: r.material.classLabel,
        subject: r.material.subject.name,
        provider: PLATFORM_SELLER,
        pages: r.material.pages,
        fileMime: r.material.fileMime,
        coverUrl: r.material.coverKey ? publicUrl(r.material.coverKey) : null,
        available: Boolean(r.material.fileKey),
      },
    }));
  }

  /** Add a free, published material to the library. Idempotent. */
  async claim(user: RequestUser, materialId: string) {
    const m = await this.prisma.material.findUnique({ where: { id: materialId } });
    if (!m || m.status !== 'PUBLISHED') throw new NotFoundException('Material not found');
    if (m.priceUGX > 0)
      throw new BadRequestException('This material is paid. Buy it to add it to your library.');
    const existing = await this.prisma.libraryItem.findUnique({
      where: { userId_materialId: { userId: user.id, materialId } },
    });
    if (existing) return { id: existing.id, already: true };
    const item = await this.prisma.$transaction(async (tx) => {
      const row = await tx.libraryItem.create({ data: { userId: user.id, materialId, source: 'FREE' } });
      await tx.material.update({ where: { id: materialId }, data: { downloadCount: { increment: 1 } } });
      return row;
    });
    await this.stats.bump('MATERIAL', materialId, 'clicks');
    return { id: item.id, already: false };
  }

  /**
   * A 5-minute signed link to read or download a material the user owns.
   * Removed materials stay readable for people who already have them.
   */
  async open(user: RequestUser, materialId: string, download: boolean) {
    const item = await this.prisma.libraryItem.findUnique({
      where: { userId_materialId: { userId: user.id, materialId } },
      include: { material: true },
    });
    if (!item) throw new ForbiddenException('This material is not in your library');
    const m = item.material;
    if (!m.fileKey) throw new NotFoundException('The file is not available yet');
    const ext = m.fileMime === 'video/mp4' ? 'mp4' : 'pdf';
    const name = `${m.title.replace(/[^\w\- ]+/g, '').slice(0, 80) || 'material'}.${ext}`;
    // Paid PDFs: a copy stamped with the buyer's name and phone (made once per buyer and file version).
    let key = m.fileKey;
    if (
      item.source === 'PURCHASE' &&
      m.fileMime === 'application/pdf' &&
      (m.fileSize ?? 0) <= WATERMARK_MAX_BYTES
    ) {
      key =
        (await this.watermarked(user.id, m.id, m.fileKey).catch((e: Error) => {
          this.logger.warn(`Watermark failed for ${m.id}: ${e.message}`);
          return null;
        })) ?? m.fileKey;
    }
    const url = await this.storage.presignGet('private', key, 300, download ? name : undefined);
    return { url, mime: m.fileMime, expiresInSec: 300, title: m.title, watermarked: key !== m.fileKey };
  }

  /** Stamp every page with "Licensed to <name> · <phone>" and keep the copy in the private bucket. */
  private async watermarked(userId: string, materialId: string, fileKey: string) {
    const version = createHash('sha1').update(fileKey).digest('hex').slice(0, 10);
    const key = `watermarked/${materialId}/${userId}-${version}.pdf`;
    if (await this.storage.head('private', key)) return key;
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true, phone: true },
    });
    const pdf = await PDFDocument.load(await this.storage.getBuffer('private', fileKey), {
      ignoreEncryption: true,
    });
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const text = `Licensed to ${u.name} · ${maskPhone(u.phone)}. Do not share`.replace(/[^ -~·—]/g, '');
    const safe = text.replace(/·/g, '-').replace(/—/g, '-');
    for (const page of pdf.getPages()) {
      const { width, height } = page.getSize();
      page.drawText(safe, { x: 24, y: 14, size: 8, font, color: rgb(0.35, 0.4, 0.45), opacity: 0.8 });
      page.drawText(safe, {
        x: width * 0.12,
        y: height * 0.3,
        size: 18,
        font,
        color: rgb(0.6, 0.6, 0.6),
        opacity: 0.12,
        rotate: degrees(35),
      });
    }
    pdf.setSubject(`Licensed to ${u.name}`);
    await this.storage.put('private', key, Buffer.from(await pdf.save()), 'application/pdf');
    return key;
  }

  /** Learner dashboard KPIs. */
  async overview(user: RequestUser) {
    const [shortlisted, openEnquiries, newReplies, library, recent] = await Promise.all([
      this.prisma.shortlistItem.count({ where: { userId: user.id } }),
      this.prisma.enquiry.count({ where: { senderId: user.id, status: { notIn: ['CLOSED', 'ADMITTED'] } } }),
      this.prisma.enquiry.count({ where: { senderId: user.id, unreadForSender: true } }),
      this.prisma.libraryItem.count({ where: { userId: user.id } }),
      this.prisma.enquiry.findMany({
        where: { senderId: user.id },
        orderBy: { lastMessageAt: 'desc' },
        take: 5,
        select: {
          id: true,
          status: true,
          lastMessageAt: true,
          unreadForSender: true,
          school: { select: { name: true } },
          institution: { select: { name: true } },
          programme: { select: { name: true } },
        },
      }),
    ]);
    return {
      kpis: { shortlisted, openEnquiries, newReplies, library },
      recentEnquiries: recent.map((e) => ({
        id: e.id,
        to: e.school?.name ?? e.institution?.name ?? '',
        about: e.programme?.name ?? null,
        status: e.status,
        lastMessageAt: e.lastMessageAt,
        unread: e.unreadForSender,
      })),
    };
  }
}

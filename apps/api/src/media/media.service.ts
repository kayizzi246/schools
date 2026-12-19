import { Injectable, Logger } from '@nestjs/common';
import { PDFDocument, PDFName, StandardFonts, degrees, rgb } from 'pdf-lib';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import sharp from 'sharp';
import { AuditService } from '../audit/audit.service';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { AI_INPUT, ImageAiSkipped, moreDetail, upscaleImage } from './image-ai';
import { compressVideo, probeVideo, VideoError, videoPoster } from './video';

const VARIANTS = { sm: 400, md: 800, lg: 1600 } as const;
const PREVIEW_PAGES = 3;
/** In the file name. Raised when the way previews are made changes: older ones are then made again at start. */
const PREVIEW_NAME = 'preview-v2';
/** Longest side under this: the dashboard says the photo is small for a computer screen. */
export const SMALL_PHOTO = 1200;
/** Under this the AI would mostly be guessing. */
const PHOTO_AI_MIN = 320;

/** Heavy media work, run by the media queue (never inside a request). */
@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Resize a listing photo to WebP variants (sm/md/lg), strip EXIF (incl. GPS), keep orientation.
   * Returns true when the photo should go to the AI next: every photo, unless the AI is off or the photo is tiny.
   */
  async photoVariants(photoId: string): Promise<boolean> {
    const photo = await this.prisma.photo.findUnique({ where: { id: photoId } });
    if (!photo) return false;
    const original = await this.storage.getBuffer('public', photo.key);
    const meta = await sharp(original).metadata();
    const variants = await this.writeVariants(original, photo.key.replace(/\.[a-z0-9]+$/i, ''));
    const { width, height } = meta.autoOrient;
    await this.prisma.photo.update({ where: { id: photoId }, data: { variants, width, height } });
    this.logger.log(`Photo ${photoId}: ${Object.keys(variants).length} variants`);
    return MediaService.aiEnabled() && Math.max(width, height) >= PHOTO_AI_MIN;
  }

  /** Edges are sharpened lightly, as resizing softens them; m1: 0 leaves flat areas alone, so noise is not sharpened. */
  private async writeVariants(input: Buffer, base: string) {
    const variants: Record<string, string> = {};
    for (const [name, width] of Object.entries(VARIANTS)) {
      const out = await sharp(input)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .sharpen({ sigma: 0.8, m1: 0, m2: 1.5 })
        .webp({ quality: name === 'sm' ? 70 : 82 })
        .toBuffer();
      variants[name] = await this.storage.put('public', `${base}-${name}.webp`, out, 'image/webp');
    }
    return variants;
  }

  /**
   * Make a photo clearer with AI (owner, 2026-12-16: all uploaded photos). The photo is already on the page; the
   * clearer sizes take its place when they are ready. A larger photo goes in smaller, which hides its blur, and the
   * result is used only when it shows more than the school's own photo: a sharp photo stays as it is. The plain
   * sizes stay in `variants` as plainSm/plainMd/plainLg, so the school can go back to its own photo and deleting the
   * photo deletes every file.
   */
  async photoAi(photoId: string) {
    const photo = await this.prisma.photo.findUnique({
      where: { id: photoId },
      include: { school: { select: { slug: true } }, institution: { select: { slug: true } } },
    });
    const plain = (photo?.variants ?? {}) as Record<string, string>;
    if (!photo || !plain.lg || plain.plainLg) return;
    const input = await this.storage.getBuffer('public', photo.key);
    const clear = await this.aiOrSkip(`photo ${photoId}`, input);
    if (!clear) return;
    const large = Math.max(photo.width ?? 0, photo.height ?? 0) > AI_INPUT;
    if (large && !(await moreDetail(clear, input))) {
      this.logger.log(`Photo AI ${photoId}: already clear, the upload stays`);
      return;
    }
    const ai = await this.writeVariants(clear, photo.key.replace(/\.[a-z0-9]+$/i, '') + '-ai');
    const moved = await this.prisma.photo.updateMany({
      where: { id: photoId },
      data: { variants: { ...ai, plainSm: plain.sm!, plainMd: plain.md!, plainLg: plain.lg } },
    });
    if (!moved.count) {
      for (const key of Object.values(ai)) await this.storage.remove('public', key); // photo deleted meanwhile
      return;
    }
    if (photo.school) this.audit.revalidate([`school:${photo.school.slug}`, 'listings']);
    if (photo.institution) this.audit.revalidate([`institution:${photo.institution.slug}`, 'listings']);
    this.logger.log(`Photo AI ${photoId}: ${photo.width}x${photo.height}, ${input.length} bytes in`);
  }

  /** The clearer picture, or null when the AI made another picture of it (trying again would not help). */
  private async aiOrSkip(what: string, input: Buffer) {
    try {
      return await MediaService.aiUpscale(input);
    } catch (e) {
      if (!(e instanceof ImageAiSkipped)) throw e;
      this.logger.warn(`AI skipped, ${what}: ${e.message}`);
      return null;
    }
  }

  /**
   * Make an uploaded logo clear and small (owner, 2026-12-14: "the logos have to be very clear"): trim the empty border
   * around the mark, enlarge small logos to 512 px with a sharp (Lanczos) resampler, sharpen lightly, and save as a
   * high-quality WebP that keeps transparency. Returns the new key (the original is removed). Runs inside the upload
   * request because the logo must show straight away; a logo is small, so this takes well under a second.
   */
  async logo(key: string): Promise<{ key: string; aiFrom: string | null }> {
    const original = await this.storage.getBuffer('public', key);
    const out = await MediaService.cleanLogo(original);
    const next = key.replace(/\.[a-z0-9]+$/i, '') + '-clean.webp';
    await this.storage.put('public', next, out, 'image/webp');
    this.logger.log(`Logo ${key}: ${original.length} → ${out.length} bytes`);
    // Every logo also goes to the AI (background job; owner, 2026-12-17), which needs the original; else drop it now.
    const ai = MediaService.aiEnabled();
    if (!ai && next !== key) await this.storage.remove('public', key);
    return { key: next, aiFrom: ai ? key : null };
  }

  static aiEnabled() {
    return env.IMAGE_AI && env.QUEUE_MODE === 'redis'; // takes seconds to a minute: never inside a request
  }

  /** Smaller than the 512 px we keep logos at, after trimming the border: the AI version is always the better one. */
  static async isSmallLogo(input: Buffer) {
    try {
      const t = await sharp(input, { failOn: 'none' })
        .rotate()
        .trim({ threshold: 12 })
        .toBuffer({ resolveWithObject: true });
      return Math.max(t.info.width, t.info.height) < 512;
    } catch {
      const m = await sharp(input, { failOn: 'none' }).metadata();
      return Math.max(m.width ?? 0, m.height ?? 0) < 512;
    }
  }

  /**
   * An uploaded school video → a small MP4 and a picture, then the school page shows it in place of the link or the
   * older video. The file goes through the disk, not through memory. A file we cannot use is reported to the school.
   */
  async schoolVideo(schoolId: string, rawKey: string) {
    const mine = { id: schoolId, videoRawKey: rawKey }; // nobody uploaded another or removed it meanwhile
    const before = await this.prisma.school.findFirst({
      where: mine,
      select: { slug: true, videoKey: true, videoPosterKey: true },
    });
    if (!before) return;
    const dir = await mkdtemp(path.join(tmpdir(), 'video-'));
    const [raw, mp4, jpg] = ['raw', 'out.mp4', 'poster.jpg'].map((f) => path.join(dir, f)) as [
      string,
      string,
      string,
    ];
    const base = rawKey.replace(/\.[a-z0-9]+$/i, '');
    const [videoKey, videoPosterKey] = [`${base}.mp4`, `${base}.jpg`];
    try {
      await pipeline((await this.storage.getStream('private', rawKey)).body, createWriteStream(raw));
      const seconds = await probeVideo(raw);
      await compressVideo(raw, mp4);
      await videoPoster(mp4, jpg, Math.min(2, seconds / 3));
      await this.storage.putFile(
        'public',
        videoKey,
        createReadStream(mp4),
        (await stat(mp4)).size,
        'video/mp4',
      );
      await this.storage.putFile(
        'public',
        videoPosterKey,
        createReadStream(jpg),
        (await stat(jpg)).size,
        'image/jpeg',
      );
      const moved = await this.prisma.school.updateMany({
        where: mine,
        data: { videoKey, videoPosterKey, videoUrl: null, videoRawKey: null, videoError: null },
      });
      const old = moved.count ? [before.videoKey, before.videoPosterKey] : [videoKey, videoPosterKey];
      for (const key of old) if (key) await this.storage.remove('public', key);
      if (moved.count) this.audit.revalidate([`school:${before.slug}`]);
      this.logger.log(`Video ${schoolId}: ${(await stat(raw)).size} → ${(await stat(mp4)).size} bytes`);
    } catch (e) {
      if (!(e instanceof VideoError)) this.logger.error(`Video ${schoolId}: ${(e as Error).message}`);
      await this.prisma.school.updateMany({
        where: mine,
        data: {
          videoRawKey: null,
          videoError:
            e instanceof VideoError ? e.message : 'We could not prepare this video. Please try again.',
        },
      });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
    await this.storage.remove('private', rawKey);
  }

  /**
   * AI version of a logo (owner, 2026-12-14; every logo since 2026-12-17): the model, then the usual clean-up to a 512 px
   * WebP. A logo that was large enough changes only when the AI version shows more detail. The plain one is kept next to
   * it (-clean.webp), because AI can get small lettering wrong and the school must be able to go back.
   * The new logo replaces the sharp-only one only if the school has not changed its logo meanwhile. Any failure keeps
   * the sharp-only logo (the job is retried by the queue a few times).
   */
  async logoAi(job: { kind: 'school' | 'institution'; id: string; clean: string; original: string }) {
    const input = await this.storage.getBuffer('public', job.original).catch(() => null);
    if (!input) return;
    // For logos from before, the plain version is all there is: never remove that one.
    const drop = async () => {
      if (job.original !== job.clean) await this.storage.remove('public', job.original);
    };
    const upscaled = await this.aiOrSkip(`logo ${job.kind} ${job.id}`, input);
    if (!upscaled) return drop();
    if (!(await MediaService.isSmallLogo(input)) && !(await moreDetail(upscaled, input))) {
      this.logger.log(`Logo AI ${job.kind} ${job.id}: already clear, the upload stays`);
      return drop();
    }
    const out = await MediaService.cleanLogo(upscaled);
    const key = job.clean.replace(/-clean\.webp$/, '') + '-ai.webp';
    await this.storage.put('public', key, out, 'image/webp');
    const where = { id: job.id, logoKey: job.clean };
    const moved =
      job.kind === 'school'
        ? await this.prisma.school.updateMany({ where, data: { logoKey: key } })
        : await this.prisma.institution.updateMany({ where, data: { logoKey: key } });
    await drop();
    if (!moved.count) {
      await this.storage.remove('public', key); // logo replaced while we worked
      return;
    }
    const l =
      job.kind === 'school'
        ? await this.prisma.school.findUnique({ where: { id: job.id }, select: { slug: true } })
        : await this.prisma.institution.findUnique({ where: { id: job.id }, select: { slug: true } });
    if (l) this.audit.revalidate([`${job.kind}:${l.slug}`, 'listings']);
    this.logger.log(`Logo AI ${job.kind} ${job.id}: ${input.length} → ${out.length} bytes`);
  }

  /**
   * Pictures uploaded before the AI was switched on. Not the ones a school set back to its own version. Logos that were
   * never cleaned up belong to scripts/clean-logos.cjs.
   */
  async aiOld() {
    const undone = await this.prisma.auditLog.findMany({
      where: { action: { in: ['photo_use_original', 'logo_use_original'] } },
      select: { action: true, entityId: true, after: true },
    });
    const ownPhotos = new Set(undone.map((u) => (u.after as { photoId?: string } | null)?.photoId));
    const ownLogos = new Set(undone.filter((u) => u.action === 'logo_use_original').map((u) => u.entityId));
    const photos = (
      await this.prisma.photo.findMany({ select: { id: true, width: true, height: true, variants: true } })
    ).filter((p) => {
      const v = (p.variants ?? {}) as Record<string, string>;
      const longest = Math.max(p.width ?? 0, p.height ?? 0);
      return v.lg && !v.plainLg && longest >= PHOTO_AI_MIN && !ownPhotos.has(p.id);
    });
    const where = { logoKey: { endsWith: '-clean.webp' } };
    const select = { id: true, logoKey: true };
    const logos = [
      ...(await this.prisma.school.findMany({ where, select })).map((l) => ({
        ...l,
        kind: 'school' as const,
      })),
      ...(await this.prisma.institution.findMany({ where, select })).map((l) => ({
        ...l,
        kind: 'institution' as const,
      })),
    ].filter((l) => !ownLogos.has(l.id));
    return {
      photos: photos.map((p) => p.id),
      logos: logos.map((l) => ({ kind: l.kind, id: l.id, clean: l.logoKey!, original: l.logoKey! })),
    };
  }

  static aiUpscale(input: Buffer): Promise<Buffer> {
    return upscaleImage(input);
  }

  /** The logo clean-up itself (exported for the one-off script that re-processes old logos). */
  static async cleanLogo(input: Buffer): Promise<Buffer> {
    const LOGO = 512;
    let img = sharp(input, { failOn: 'none' }).rotate();
    // Trim a plain border (white or transparent) but keep a small margin; skip when trimming fails or eats it all.
    try {
      const trimmed = await img.clone().trim({ threshold: 12 }).toBuffer({ resolveWithObject: true });
      if (trimmed.info.width >= 16 && trimmed.info.height >= 16) img = sharp(trimmed.data);
    } catch {
      /* nothing to trim */
    }
    const meta = await img.metadata();
    const small = Math.max(meta.width ?? 0, meta.height ?? 0) < LOGO;
    return img
      .resize({ width: LOGO, height: LOGO, fit: 'inside', kernel: 'lanczos3', withoutEnlargement: false })
      .sharpen(small ? { sigma: 0.9, m1: 0.6, m2: 2 } : { sigma: 0.5 })
      .webp({ quality: 92, alphaQuality: 100, smartSubsample: true, effort: 5 })
      .toBuffer();
  }

  /** Materials whose preview was made the old way (it could hold hidden pages of the paid file). */
  async oldPreviews(): Promise<string[]> {
    const rows = await this.prisma.material.findMany({
      where: { previewKey: { not: null }, NOT: { previewKey: { contains: `/${PREVIEW_NAME}-` } } },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  /**
   * Public preview for a PDF material: the first 3 pages with a diagonal "PREVIEW" watermark,
   * saved to the public bucket. Also records the page count.
   */
  async materialPreview(materialId: string) {
    const m = await this.prisma.material.findUnique({ where: { id: materialId } });
    if (!m?.fileKey || m.fileMime !== 'application/pdf') return;
    const src = await PDFDocument.load(await this.storage.getBuffer('private', m.fileKey), {
      ignoreEncryption: true,
    });
    const pages = src.getPageCount();
    // At most a third of the document; a one-page file has nothing to show without giving it all away.
    const shown = Math.min(PREVIEW_PAGES, Math.max(1, Math.floor(pages / 3)));
    if (pages < 2) {
      if (m.previewKey) await this.storage.remove('public', m.previewKey);
      await this.prisma.material.update({
        where: { id: m.id },
        data: { previewKey: null, pages: m.pages ?? pages },
      });
      return;
    }
    // Links on a page (a table of contents) point at other pages, and copying would take those along, hidden but
    // readable for anyone who opens the file with a tool. So: the pages without links, actions or threads.
    const first = src.getPages().slice(0, shown);
    for (const page of first) for (const key of ['Annots', 'AA', 'B']) page.node.delete(PDFName.of(key));
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, [...first.keys()]);
    const font = await out.embedFont(StandardFonts.HelveticaBold);
    for (const page of copied) {
      out.addPage(page);
      const { width, height } = page.getSize();
      const size = Math.min(width, height) / 9;
      page.drawText('PREVIEW', {
        x: width * 0.18,
        y: height * 0.3,
        size,
        font,
        color: rgb(0.95, 0.61, 0.2),
        opacity: 0.25,
        rotate: degrees(40),
      });
      page.drawText(`Preview: ${shown} of ${pages} pages`, {
        x: 24,
        y: 16,
        size: 9,
        font,
        color: rgb(0.09, 0.2, 0.31),
        opacity: 0.8,
      });
    }
    out.setTitle(`${m.title} (preview)`);
    const bytes = await out.save();
    const key = `materials/${m.id}/${PREVIEW_NAME}-${Date.now().toString(36)}.pdf`;
    await this.storage.put('public', key, Buffer.from(bytes), 'application/pdf');
    if (m.previewKey) await this.storage.remove('public', m.previewKey);
    await this.prisma.material.update({
      where: { id: m.id },
      data: { previewKey: key, pages: m.pages ?? pages },
    });
    this.logger.log(`Material ${m.id}: preview of ${shown}/${pages} pages`);
  }
}

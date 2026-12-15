import { Injectable, Logger } from '@nestjs/common';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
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
import { compressVideo, probeVideo, VideoError, videoPoster } from './video';

const VARIANTS = { sm: 400, md: 800, lg: 1600 } as const;
const PREVIEW_PAGES = 3;

/** Heavy media work, run by the media queue (never inside a request). */
@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  /** Resize a listing photo to WebP variants (sm/md/lg), strip EXIF (incl. GPS), keep orientation. */
  async photoVariants(photoId: string) {
    const photo = await this.prisma.photo.findUnique({ where: { id: photoId } });
    if (!photo) return;
    const original = await this.storage.getBuffer('public', photo.key);
    const meta = await sharp(original).rotate().metadata();
    const variants: Record<string, string> = {};
    for (const [name, width] of Object.entries(VARIANTS)) {
      const out = await sharp(original)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: name === 'sm' ? 70 : 78 })
        .toBuffer();
      const key = photo.key.replace(/\.[a-z0-9]+$/i, '') + `-${name}.webp`;
      await this.storage.put('public', key, out, 'image/webp');
      variants[name] = key;
    }
    await this.prisma.photo.update({
      where: { id: photoId },
      data: { variants, width: meta.width ?? null, height: meta.height ?? null },
    });
    this.logger.log(`Photo ${photoId}: ${Object.keys(variants).length} variants`);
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
    // Small logos also go to the AI upscaler (background job), which needs the original; otherwise drop it now.
    const ai = MediaService.aiEnabled() && (await MediaService.isSmallLogo(original));
    if (!ai && next !== key) await this.storage.remove('public', key);
    return { key: next, aiFrom: ai ? key : null };
  }

  static aiEnabled() {
    return Boolean(env.REPLICATE_API_TOKEN);
  }

  /** Smaller than the 512 px we show logos at, after trimming the border: AI upscaling is worth it. */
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
   * AI upscale of a small logo (owner, 2026-12-14): Real-ESRGAN on Replicate, then the usual clean-up to a 512 px WebP.
   * The new logo replaces the sharp-only one only if the school has not changed its logo meanwhile. Any failure keeps
   * the sharp-only logo (the job is retried by the queue a few times).
   */
  async logoAi(job: { kind: 'school' | 'institution'; id: string; clean: string; original: string }) {
    const input = await this.storage.getBuffer('public', job.original).catch(() => null);
    if (!input) return;
    const upscaled = await MediaService.aiUpscale(input);
    const out = await MediaService.cleanLogo(upscaled);
    const key = job.clean.replace(/-clean\.webp$/, '') + '-ai.webp';
    await this.storage.put('public', key, out, 'image/webp');
    const where = { id: job.id, logoKey: job.clean };
    const moved =
      job.kind === 'school'
        ? await this.prisma.school.updateMany({ where, data: { logoKey: key } })
        : await this.prisma.institution.updateMany({ where, data: { logoKey: key } });
    await this.storage.remove('public', job.original);
    if (!moved.count) {
      await this.storage.remove('public', key); // logo replaced while we worked
      return;
    }
    const l =
      job.kind === 'school'
        ? await this.prisma.school.findUnique({ where: { id: job.id }, select: { slug: true } })
        : await this.prisma.institution.findUnique({ where: { id: job.id }, select: { slug: true } });
    if (l) this.audit.revalidate([`${job.kind}:${l.slug}`, 'listings']);
    // The sharp-only file stays a while for pages still cached with it; it is tiny.
    this.logger.log(`Logo AI ${job.kind} ${job.id}: ${input.length} → ${out.length} bytes`);
  }

  /**
   * Real-ESRGAN via the Replicate HTTP API. The logo is flattened on white (logos are shown on white) and sent as a
   * data URL; 4× for tiny logos, 2× otherwise. Waits up to ~2 minutes.
   */
  static async aiUpscale(input: Buffer): Promise<Buffer> {
    const png = await sharp(input, { failOn: 'none' })
      .rotate()
      .flatten({ background: '#ffffff' })
      .png()
      .toBuffer();
    const meta = await sharp(png).metadata();
    const longest = Math.max(meta.width ?? 0, meta.height ?? 0);
    const scale = longest < 200 ? 4 : 2;
    const [model, version] = env.LOGO_AI_MODEL.split(':');
    const url = version
      ? 'https://api.replicate.com/v1/predictions'
      : `https://api.replicate.com/v1/models/${model}/predictions`;
    const headers = {
      authorization: `Bearer ${env.REPLICATE_API_TOKEN}`,
      'content-type': 'application/json',
      prefer: 'wait=60',
    };
    type Prediction = {
      status: string;
      output?: string | string[] | null;
      error?: string | null;
      urls?: { get?: string };
    };
    let p = (await (
      await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...(version ? { version } : {}),
          input: { image: `data:image/png;base64,${png.toString('base64')}`, scale, face_enhance: false },
        }),
        signal: AbortSignal.timeout(90_000),
      })
    ).json()) as Prediction;
    for (let i = 0; i < 30 && !['succeeded', 'failed', 'canceled'].includes(p.status) && p.urls?.get; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      p = (await (
        await fetch(p.urls.get, {
          headers: { authorization: headers.authorization },
          signal: AbortSignal.timeout(20_000),
        })
      ).json()) as Prediction;
    }
    const out = Array.isArray(p.output) ? p.output[0] : p.output;
    if (p.status !== 'succeeded' || !out)
      throw new Error(`AI upscale ${p.status}: ${p.error ?? 'no output'}`);
    const res = await fetch(out, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`AI upscale download ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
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
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, [...Array(Math.min(PREVIEW_PAGES, pages)).keys()]);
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
      page.drawText(`Preview: ${Math.min(PREVIEW_PAGES, pages)} of ${pages} pages`, {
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
    const key = `materials/${m.id}/preview-${Date.now().toString(36)}.pdf`;
    await this.storage.put('public', key, Buffer.from(bytes), 'application/pdf');
    if (m.previewKey) await this.storage.remove('public', m.previewKey);
    await this.prisma.material.update({
      where: { id: m.id },
      data: { previewKey: key, pages: m.pages ?? pages },
    });
    this.logger.log(`Material ${m.id}: preview of ${Math.min(PREVIEW_PAGES, pages)}/${pages} pages`);
  }
}

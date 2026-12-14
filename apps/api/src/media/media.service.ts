import { Injectable, Logger } from '@nestjs/common';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import sharp from 'sharp';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

const VARIANTS = { sm: 400, md: 800, lg: 1600 } as const;
const PREVIEW_PAGES = 3;

/** Heavy media work, run by the media queue (never inside a request). */
@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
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
  async logo(key: string): Promise<string> {
    const original = await this.storage.getBuffer('public', key);
    const out = await MediaService.cleanLogo(original);
    const next = key.replace(/\.[a-z0-9]+$/i, '') + '-clean.webp';
    await this.storage.put('public', next, out, 'image/webp');
    if (next !== key) await this.storage.remove('public', key);
    this.logger.log(`Logo ${key}: ${original.length} → ${out.length} bytes`);
    return next;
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

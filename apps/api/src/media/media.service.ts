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

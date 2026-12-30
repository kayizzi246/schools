import { Controller, Get, Logger, NotFoundException, Param, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import sharp from 'sharp';
import { StorageService } from '../storage/storage.service';
import { publicUrl } from '../storage/storage.util';

/** The widths the website asks for (LogoImg). */
const WIDTHS = [64, 96, 128, 192, 256];
const KEEP = 1500;

/**
 * A logo at the size it is shown (owner, 2026-12-30: "remove the blur on the logos"): logos are saved at 512 px, and a
 * browser squeezing that into a 60 px box makes small letters soft. The answers stay in memory here and for a week in
 * the browser; a new logo always has a new name.
 */
@ApiTags('media')
@Controller('logo')
export class LogoController {
  private readonly log = new Logger(LogoController.name);
  private readonly kept = new Map<string, Buffer>();

  constructor(private readonly storage: StorageService) {}

  @Get(':width/:kind/:id/logo/:file')
  @SkipThrottle()
  async logo(
    @Param('width') width: string,
    @Param('kind') kind: string,
    @Param('id') id: string,
    @Param('file') file: string,
    @Res() res: Response,
  ) {
    const w = Number(width);
    if (
      !WIDTHS.includes(w) ||
      !/^(schools|institutions)$/.test(kind) ||
      !/^[\w-]{1,60}$/.test(id) ||
      !/^[\w-]{1,120}\.(webp|png|jpe?g)$/i.test(file)
    )
      throw new NotFoundException();
    const key = `${kind}/${id}/logo/${file}`;
    const name = `${w}/${key}`;
    let small = this.kept.get(name);
    if (!small) {
      try {
        small = await sharp(await this.storage.getBuffer('public', key))
          .resize({ width: w, height: w, fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' })
          .sharpen({ sigma: 0.5 })
          .webp({ quality: 92, smartSubsample: true })
          .toBuffer();
      } catch (e) {
        // The full picture is better than a hole.
        this.log.warn(`Logo ${key}: ${e instanceof Error ? e.message : String(e)}`);
        res.setHeader('Cache-Control', 'public, max-age=60');
        return res.redirect(302, publicUrl(key));
      }
    } else this.kept.delete(name);
    this.kept.set(name, small); // last used stays longest
    if (this.kept.size > KEEP) this.kept.delete(this.kept.keys().next().value!);
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    res.type('image/webp').send(small);
  }
}

import { join } from 'node:path';
import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import sharp from 'sharp';
import { AuditService } from '../audit/audit.service';
import type { RequestUser } from '../common/request-user';
import { MediaQueue } from '../media/media.queue';
import { MediaService } from '../media/media.service';
import { PointsService } from '../places/points.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import type { AccessPreview } from './access-import.service';

/** `photos`: JPEG pictures in base64, best first, with the site they are from. `logo`: one picture, base64 too. */
interface OwnSite {
  logo?: unknown;
  facilities?: unknown;
  photos?: unknown;
  from?: unknown;
}
interface Plan {
  add: unknown[];
  fill: Map<string, unknown>;
  /** Addresses on the old site only (checked by the script). */
  logos: { slug: string; url: string }[];
  /** From the schools' own websites. */
  web: { slug: string; web: OwnSite }[];
  count: { read: number; here: number; team: number };
  left: { name: string; reason: string }[];
}
/** The rules are in one place: the script that also runs from the command line. */
const script = () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- a plain script beside dist, not part of the build
  require(join(__dirname, '../../scripts/import-old-site.cjs')) as {
    parse(text: string): unknown[];
    prepare(prisma: PrismaService, records: unknown[]): Promise<Plan>;
    save(prisma: PrismaService, p: Plan): Promise<void>;
  };

/** Without a plan a page shows this many. */
const MAX_PHOTOS = 2;

/** The file read from the owner's old site has one JSON object on each line. */
export const isOldSiteFile = (buf: Buffer) => buf[0] === 0x7b;

/** Upload of the schools of the owner's old site (owner, 2026-12-30), in the same screen as the Access file. */
@Injectable()
export class OldSiteImportService {
  private readonly log = new Logger(OldSiteImportService.name);
  private busy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly media: MediaService,
    private readonly queue: MediaQueue,
    private readonly points: PointsService,
  ) {}

  private async plan(file: Buffer) {
    const records = script().parse(file.toString('utf8'));
    if (!records.length) throw new BadRequestException('There are no schools in this file');
    return script().prepare(this.prisma, records);
  }

  private numbers(p: Plan): AccessPreview {
    const none = { total: 0, new: 0, changed: 0, same: 0, managed: 0 };
    return {
      kind: 'access',
      schools: {
        total: p.count.read,
        new: p.add.length,
        changed: p.fill.size,
        same: p.count.here - p.count.team - p.fill.size,
        managed: p.count.team,
      },
      institutions: none,
      courses: { new: 0 },
      leftOut: p.left,
    };
  }

  /** What the file would do. Writes nothing. */
  async preview(file: Buffer) {
    return this.numbers(await this.plan(file));
  }

  async import(admin: RequestUser, file: Buffer) {
    if (this.busy) throw new ConflictException('An upload is already running. Wait a moment.');
    this.busy = true;
    try {
      const p = await this.plan(file);
      await script().save(this.prisma, p);
      const result = this.numbers(p);
      await this.audit.log({
        actorId: admin.id,
        entity: 'School',
        entityId: 'old-site',
        action: 'import_old_site',
        after: { ...result.schools, leftOut: p.left.length, logos: p.logos.length },
      });
      await this.points.fill().catch((e: Error) => this.log.warn(`Map points later: ${e.message}`));
      this.audit.revalidate(['listings', 'home']);
      // The old site is slow, so the logos come after the answer. The next upload fetches the ones that failed.
      void this.ownSites(p.web).then(() => this.logos(p.logos));
      return result;
    } finally {
      this.busy = false;
    }
  }

  /** Facilities, photos and logo from a school's own website, only where the school has none (owner, 2026-12-30). */
  private async ownSites(list: Plan['web']) {
    let saved = 0;
    let logos = 0;
    for (const { slug, web } of list) {
      try {
        const s = await this.prisma.school.findUnique({
          where: { slug },
          select: {
            id: true,
            logoKey: true,
            _count: { select: { photos: true, facilities: true, memberships: true } },
          },
        });
        if (!s || s._count.memberships) continue;
        if (!s.logoKey && typeof web.logo === 'string') {
          // A logo that cannot be read must not stop the photos.
          logos += await this.saveLogo(s.id, Buffer.from(web.logo, 'base64'), 'own-site').catch(
            (e: Error) => {
              this.log.warn(`Logo of ${slug}: skipped (${e.message})`);
              return 0;
            },
          );
        }
        const slugs = Array.isArray(web.facilities)
          ? web.facilities.filter((x) => typeof x === 'string')
          : [];
        if (slugs.length && !s._count.facilities) {
          const known = await this.prisma.facility.findMany({
            where: { slug: { in: slugs } },
            select: { id: true },
          });
          await this.prisma.school.update({ where: { id: s.id }, data: { facilities: { connect: known } } });
        }
        const photos = Array.isArray(web.photos) ? web.photos.filter((x) => typeof x === 'string') : [];
        for (const [i, base64] of s._count.photos ? [] : photos.slice(0, MAX_PHOTOS).entries()) {
          // Drawn again: only a real picture gets through.
          const jpg = await sharp(Buffer.from(base64, 'base64')).rotate().jpeg({ quality: 88 }).toBuffer();
          const key = `schools/${s.id}/photo/own-site-${i + 1}.jpg`;
          await this.storage.put('public', key, jpg, 'image/jpeg');
          const photo = await this.prisma.photo.create({
            data: {
              schoolId: s.id,
              key,
              sortOrder: i,
              isCover: i === 0,
              caption: typeof web.from === 'string' ? `Photo: ${web.from.slice(0, 80)}` : null,
            },
          });
          await this.queue.photo(photo.id);
          saved++;
        }
        this.audit.revalidate([`school:${slug}`]);
      } catch (e) {
        this.log.warn(`Own website of ${slug}: skipped (${e instanceof Error ? e.message : String(e)})`);
      }
    }
    if (list.length) {
      this.log.log(`Own websites: ${list.length} schools, ${saved} photos and ${logos} logos saved`);
      this.audit.revalidate(['listings', 'home']);
    }
  }

  /** Cleans the picture and puts it on the school; 0 when the school or the admin put a logo there meanwhile. */
  private async saveLogo(id: string, picture: Buffer, name: string) {
    // Drawn again as a PNG: only a real picture gets through.
    const png = await sharp(picture)
      .resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
      .png()
      .toBuffer();
    const raw = `schools/${id}/logo/${name}.png`;
    await this.storage.put('public', raw, png, 'image/png');
    const { key, aiFrom } = await this.media.logo(raw);
    const { count } = await this.prisma.school.updateMany({
      where: { id, logoKey: null },
      data: { logoKey: key },
    });
    if (count && aiFrom) await this.queue.logoAi({ kind: 'school', id, clean: key, original: aiFrom });
    return count;
  }

  private async logos(list: Plan['logos']) {
    let saved = 0;
    for (const { slug, url } of list) {
      try {
        const s = await this.prisma.school.findUnique({
          where: { slug },
          select: { id: true, logoKey: true },
        });
        if (!s || s.logoKey) continue;
        const r = await fetch(url, { signal: AbortSignal.timeout(40_000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const count = await this.saveLogo(s.id, Buffer.from(await r.arrayBuffer()), 'old-site');
        if (count) this.audit.revalidate([`school:${slug}`]);
        saved += count;
      } catch (e) {
        this.log.warn(`Logo of ${slug}: skipped (${e instanceof Error ? e.message : String(e)})`);
      }
    }
    if (list.length) this.log.log(`Old site: ${saved} of ${list.length} logos saved`);
  }
}

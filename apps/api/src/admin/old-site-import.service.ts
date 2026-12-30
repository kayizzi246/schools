import { join } from 'node:path';
import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import sharp from 'sharp';
import { AuditService } from '../audit/audit.service';
import type { RequestUser } from '../common/request-user';
import { MediaQueue } from '../media/media.queue';
import { MediaService } from '../media/media.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import type { AccessPreview } from './access-import.service';

interface Plan {
  add: unknown[];
  fill: Map<string, unknown>;
  /** Addresses on the old site only (checked by the script). */
  logos: { slug: string; url: string }[];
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
      this.audit.revalidate(['listings', 'home']);
      // The old site is slow, so the logos come after the answer. The next upload fetches the ones that failed.
      void this.logos(p.logos);
      return result;
    } finally {
      this.busy = false;
    }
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
        // Drawn again as a PNG: only a real picture gets through.
        const png = await sharp(Buffer.from(await r.arrayBuffer()))
          .resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
          .png()
          .toBuffer();
        const raw = `schools/${s.id}/logo/old-site.png`;
        await this.storage.put('public', raw, png, 'image/png');
        const { key, aiFrom } = await this.media.logo(raw);
        // Not when the school or the admin put one there meanwhile.
        const mine = await this.prisma.school.updateMany({
          where: { id: s.id, logoKey: null },
          data: { logoKey: key },
        });
        if (mine.count && aiFrom)
          await this.queue.logoAi({ kind: 'school', id: s.id, clean: key, original: aiFrom });
        if (mine.count) this.audit.revalidate([`school:${slug}`]);
        saved += mine.count;
      } catch (e) {
        this.log.warn(`Logo of ${slug}: skipped (${e instanceof Error ? e.message : String(e)})`);
      }
    }
    if (list.length) this.log.log(`Old site: ${saved} of ${list.length} logos saved`);
  }
}

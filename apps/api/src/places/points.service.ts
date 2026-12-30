import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gunzip } from 'node:zlib';
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Prisma } from '@edu/db';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { matchPoint, type DistrictPlaces } from './match-point';

const FILE = join(__dirname, '../../data/places.json.gz');
const EVERY_MS = 2 * 60_000;
const BATCH = 1000;

type Table = 'School' | 'Institution';
interface Row {
  id: string;
  name: string;
  address: string | null;
  district: string;
}

/**
 * Gives every listing without a map pin a point (see match-point.ts), from data/places.json.gz (OpenStreetMap; made by
 * scripts/make-places.cjs). The worker looks every two minutes for new listings and for changed names and addresses
 * (the trigger forget_place empties `placeLevel`); an upload of schools does it at once.
 */
@Injectable()
export class PointsService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(PointsService.name);
  private timer?: ReturnType<typeof setInterval>;
  private running: Promise<number> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  onModuleInit() {
    if (process.env.WORKER_PROCESS !== '1') return;
    const run = () =>
      void this.fill()
        .then((n) => {
          if (n) this.audit.revalidate(['listings', 'home']);
        })
        .catch((e: Error) => this.log.warn(`Map points: ${e.message}`));
    run();
    this.timer = setInterval(run, EVERY_MS);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /** How many listings got a point. */
  fill(): Promise<number> {
    return (this.running ??= this.work().finally(() => (this.running = null)));
  }

  private async work() {
    let places: Record<string, DistrictPlaces> | null = null;
    let done = 0;
    for (const table of ['School', 'Institution'] as Table[]) {
      const t = Prisma.raw(`"${table}"`);
      for (;;) {
        const rows = await this.prisma.$queryRaw<Row[]>(Prisma.sql`
          SELECT x.id, x.name, x.address, d.slug AS district FROM ${t} x JOIN "District" d ON d.id = x."districtId"
           WHERE x."placeLevel" IS NULL AND (x.lat IS NULL OR x.lng IS NULL) LIMIT ${BATCH}`);
        if (!rows.length) break;
        // Read only when there is work, and let go afterwards: it is some 20 MB in memory.
        places ??= JSON.parse((await promisify(gunzip)(await readFile(FILE))).toString()) as Record<
          string,
          DistrictPlaces
        >;
        const found = rows.map((r) => {
          const d = places![r.district];
          // A district that is not in the file: looked at once, without a point.
          return d?.centre ? matchPoint(r, d) : { pt: [null, null], level: 'DISTRICT' };
        });
        await this.prisma.$executeRaw(Prisma.sql`
          UPDATE ${t} x SET "placeLat" = v.lat, "placeLng" = v.lng, "placeLevel" = v.level
            FROM unnest(${rows.map((r) => r.id)}::text[], ${rows.map((r) => r.name)}::text[], ${found.map((f) => f.pt[0])}::float8[],
                        ${found.map((f) => f.pt[1])}::float8[], ${found.map((f) => f.level)}::text[]) AS v(id, name, lat, lng, level)
           WHERE x.id = v.id AND x.name = v.name AND x.lat IS NULL`);
        done += rows.length;
        if (rows.length < BATCH) break;
      }
    }
    if (done) this.log.log(`Map points: ${done} listings`);
    return done;
  }
}

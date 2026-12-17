import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@edu/db';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  /** Right after a deploy the database can be out of reach for a moment; one failed try must not stop the app. */
  async onModuleInit(tries = 10, waitMs = 2000) {
    for (let i = 1; ; i++) {
      try {
        return await this.$connect();
      } catch (e) {
        if (i >= tries) throw e;
        new Logger('Database').warn(`Not reachable yet (try ${i} of ${tries}): ${(e as Error).message}`);
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }
}

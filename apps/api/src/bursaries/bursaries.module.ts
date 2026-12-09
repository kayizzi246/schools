import { Controller, Get, Header, Module, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { bursarySearchSchema } from '@edu/shared';
import { BursariesService } from './bursaries.service';

/** Same for every visitor: browsers keep 1 minute, Cloudflare 5 minutes. */
const SHARED = 'public, max-age=60, s-maxage=300, stale-while-revalidate=600';

@ApiTags('public')
@Controller('bursaries')
export class BursariesController {
  constructor(private readonly bursaries: BursariesService) {}

  /** Public directory: published bursaries of verified listings that are still open. */
  @Get()
  @Header('Cache-Control', SHARED)
  search(@Query() q: Record<string, unknown>) {
    return this.bursaries.search(bursarySearchSchema.parse(q));
  }
}

@Module({
  controllers: [BursariesController],
  providers: [BursariesService],
  exports: [BursariesService],
})
export class BursariesModule {}

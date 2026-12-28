import { Controller, Get, Header, Module, Query, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { bursarySearchSchema } from '@edu/shared';
import { AccessService } from '../access/access.service';
import type { AppRequest } from '../common/request-user';
import { BursariesService } from './bursaries.service';

@ApiTags('public')
@Controller('bursaries')
export class BursariesController {
  constructor(
    private readonly bursaries: BursariesService,
    private readonly access: AccessService,
  ) {}

  /** Published bursaries of verified listings that are still open. The details need a pass, so it is never cached. */
  @Get()
  @Header('Cache-Control', 'private, no-store')
  async search(@Query() q: Record<string, unknown>, @Req() req: AppRequest) {
    return this.bursaries.search(bursarySearchSchema.parse(q), await this.access.canView(req.user));
  }
}

@Module({
  controllers: [BursariesController],
  providers: [BursariesService],
  exports: [BursariesService],
})
export class BursariesModule {}

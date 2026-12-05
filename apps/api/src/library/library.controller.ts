import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Auth, CurrentUser } from '../auth/decorators';
import type { RequestUser } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { LibraryService } from './library.service';

const claimSchema = z.object({ materialId: z.string().min(1).max(40) });

@ApiTags('library')
@Controller()
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Get('me/overview')
  @Auth()
  overview(@CurrentUser() user: RequestUser) {
    return this.library.overview(user);
  }

  @Get('library')
  @Auth()
  list(@CurrentUser() user: RequestUser) {
    return this.library.list(user);
  }

  @Post('library/claim')
  @Auth()
  claim(@CurrentUser() user: RequestUser, @Body(new ZodPipe(claimSchema)) b: z.infer<typeof claimSchema>) {
    return this.library.claim(user, b.materialId);
  }

  @Get('library/:materialId/open')
  @Auth()
  open(
    @CurrentUser() user: RequestUser,
    @Param('materialId') id: string,
    @Query('download') download?: string,
  ) {
    return this.library.open(user, id, download === '1');
  }
}

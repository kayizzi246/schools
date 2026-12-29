import { Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Auth, CurrentUser } from '../auth/decorators';
import type { RequestUser } from '../common/request-user';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Auth()
  async list(@CurrentUser() user: RequestUser) {
    const [items, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      this.prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    return { items, unread };
  }

  @Post('read-all')
  @Auth()
  async readAll(@CurrentUser() user: RequestUser) {
    await this.prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }

  /** Everybody deletes their own; another person's copy stays (owner, 2026-12-29). */
  @Delete()
  @Auth()
  async removeAll(@CurrentUser() user: RequestUser) {
    await this.prisma.notification.deleteMany({ where: { userId: user.id } });
    return { ok: true };
  }

  @Delete(':id')
  @Auth()
  async remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.prisma.notification.deleteMany({ where: { id, userId: user.id } });
    return { ok: true };
  }

  @Post(':id/read')
  @Auth()
  async read(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId: user.id },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }
}

import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, PaginationQuerySchema, PushTokenSchema } from '@sportex/shared';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { ZBody } from '../common/decorators/zbody.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

type PageQuery = { page: number; limit: number };

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(PaginationQuerySchema)) { page, limit }: PageQuery,
  ) {
    const where = { clubId: user.clubId, userId: user.id };
    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { ...where, readAt: null } }),
    ]);
    return { items, total, unreadCount, page, limit };
  }

  @Post(':id/read')
  async markRead(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.prisma.notification.updateMany({
      where: { id, clubId: user.clubId, userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }

  @Post('read-all')
  async markAllRead(@CurrentUser() user: AuthUser) {
    await this.prisma.notification.updateMany({
      where: { clubId: user.clubId, userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }

  @Post('push-token')
  async registerPushToken(
    @CurrentUser() user: AuthUser,
    @ZBody(PushTokenSchema) body: { token: string; platform: string },
  ) {
    await this.prisma.pushToken.upsert({
      where: { token: body.token },
      create: {
        clubId: user.clubId,
        userId: user.id,
        token: body.token,
        platform: body.platform,
      },
      update: { userId: user.id, clubId: user.clubId },
    });
    return { ok: true };
  }
}

import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, PaginationQuerySchema } from '@sportex/shared';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { notFound } from '../common/errors';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

type PageQuery = { page: number; limit: number };

@ApiTags('announcements')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(PaginationQuerySchema)) { page, limit }: PageQuery,
  ) {
    const [items, total] = await Promise.all([
      this.prisma.announcement.findMany({
        where: { clubId: user.clubId, publishedAt: { lte: new Date() } },
        orderBy: { publishedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.announcement.count({ where: { clubId: user.clubId, publishedAt: { lte: new Date() } } }),
    ]);
    return { items, total, page, limit };
  }

  @Get(':id')
  async getOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const item = await this.prisma.announcement.findFirst({
      where: { id, clubId: user.clubId },
    });
    if (!item) throw notFound('Announcement');
    return item;
  }
}

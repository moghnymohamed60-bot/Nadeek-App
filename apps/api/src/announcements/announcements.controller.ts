import { Controller, Get, HttpStatus, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, ErrorCodes, PaginationQuerySchema } from '@sportex/shared';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { AppException } from '../common/exceptions/app.exception';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('announcements')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: Record<string, unknown>,
  ) {
    const { page, limit } = PaginationQuerySchema.parse(query);
    const [items, total] = await Promise.all([
      this.prisma.announcement.findMany({
        where: { clubId: user.clubId },
        orderBy: { publishedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.announcement.count({ where: { clubId: user.clubId } }),
    ]);
    return { items, total, page, limit };
  }

  @Get(':id')
  async getOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const item = await this.prisma.announcement.findFirst({
      where: { id, clubId: user.clubId },
    });
    if (!item) {
      throw new AppException(
        ErrorCodes.NOT_FOUND,
        'Announcement not found',
        HttpStatus.NOT_FOUND,
      );
    }
    return item;
  }
}

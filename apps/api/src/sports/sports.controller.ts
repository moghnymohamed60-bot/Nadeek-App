import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '@sportex/shared';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('sports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('sports')
export class SportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    const items = await this.prisma.sport.findMany({
      where: { clubId: user.clubId, isActive: true },
      orderBy: { name: 'asc' },
    });
    return { items };
  }

  @Get(':sportId/teams')
  async listTeams(
    @CurrentUser() user: AuthUser,
    @Param('sportId') sportId: string,
  ) {
    const teams = await this.prisma.team.findMany({
      where: { clubId: user.clubId, sportId },
      include: {
        _count: { select: { players: { where: { status: 'ACTIVE' } } } },
        coach: { select: { fullName: true } },
      },
      orderBy: { name: 'asc' },
    });
    return {
      items: teams.map((t) => ({
        id: t.id,
        name: t.name,
        ageGroup: t.ageGroup,
        gender: t.gender,
        capacity: t.capacity,
        activePlayers: t._count.players,
        isFull: t._count.players >= t.capacity,
        coachName: t.coach?.fullName ?? null,
        season: t.season,
      })),
    };
  }
}

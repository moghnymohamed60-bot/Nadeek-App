import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, ymd } from '@sportex/shared';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { notFound } from '../common/errors';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { bornBetween, teamFits } from './age-groups';

@ApiTags('sports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('sports')
export class SportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    const [sports, mine] = await Promise.all([
      this.prisma.sport.findMany({
        where: { clubId: user.clubId, isActive: true },
        orderBy: [{ isTeamSport: 'desc' }, { createdAt: 'asc' }],
        include: { teams: { select: { minAge: true, maxAge: true } } },
      }),
      user.memberId
        ? this.prisma.teamPlayer.findMany({
            where: { memberId: user.memberId, status: 'ACTIVE' },
            include: { team: true },
          })
        : [],
    ]);
    return {
      items: sports.map(({ teams, ...s }) => ({
        ...s,
        teamCount: teams.length,
        minAge: Math.min(...teams.map((t) => t.minAge ?? 99)),
        maxAge: Math.max(...teams.map((t) => t.maxAge ?? 0)),
        myAgeGroup: mine.find((p) => p.team.sportId === s.id)?.team.ageGroup ?? null,
      })),
    };
  }

  @Get(':sportId/teams')
  async teams(@CurrentUser() user: AuthUser, @Param('sportId') sportId: string) {
    const sport = await this.prisma.sport.findFirst({
      where: { id: sportId, clubId: user.clubId, isActive: true },
    });
    if (!sport) throw notFound('Sport');
    const [teams, members] = await Promise.all([
      this.prisma.team.findMany({
        where: { clubId: user.clubId, sportId },
        include: {
          players: { where: { status: 'ACTIVE' }, select: { memberId: true } },
          registrations: { where: { status: 'PENDING' }, select: { memberId: true } },
          coach: { select: { fullName: true } },
        },
        orderBy: [{ maxAge: 'asc' }, { name: 'asc' }],
      }),
      // The caller and the family, so the app can say who fits and who is already in.
      user.memberId
        ? this.prisma.member.findMany({
            where: {
              clubId: user.clubId,
              deletedAt: null,
              OR: [
                { id: user.memberId },
                { memberFamilyLinks: { some: { ownerMemberId: user.memberId } } },
              ],
            },
          })
        : [],
    ]);
    return {
      sport,
      members: members.map((m) => ({
        id: m.id,
        fullName: m.fullName,
        membershipNo: m.membershipNo,
        birthDate: ymd(m.birthDate),
        isMe: m.id === user.memberId,
      })),
      items: teams.map((t) => ({
        id: t.id,
        name: t.name,
        ageGroup: t.ageGroup,
        gender: t.gender,
        season: t.season,
        isAcademy: t.ageGroup.startsWith('Academy'),
        minAge: t.minAge,
        maxAge: t.maxAge,
        born: bornBetween(t),
        capacity: t.capacity,
        activePlayers: t.players.length,
        isFull: t.players.length >= t.capacity,
        coachName: t.coach?.fullName ?? null,
        fits: members.filter((m) => teamFits(t, m.birthDate)).map((m) => m.id),
        joined: members.filter((m) => t.players.some((p) => p.memberId === m.id)).map((m) => m.id),
        requested: members
          .filter((m) => t.registrations.some((r) => r.memberId === m.id))
          .map((m) => m.id),
      })),
    };
  }
}

import { HttpStatus, Injectable } from '@nestjs/common';
import { AuthUser, ErrorCodes } from '@sportex/shared';
import { AppException } from '../common/exceptions/app.exception';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MembersService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(user: AuthUser) {
    const member = await this.prisma.member.findFirst({
      where: { userId: user.id, clubId: user.clubId, deletedAt: null },
      include: {
        memberships: {
          include: { plan: true },
          orderBy: { endDate: 'desc' },
          take: 1,
        },
        ownedFamilyLinks: {
          include: { member: true },
        },
        teamPlayers: {
          where: { status: 'ACTIVE' },
          include: {
            team: { include: { sport: true } },
            clearances: { orderBy: { issuedAt: 'desc' }, take: 1 },
          },
        },
      },
    });

    if (!member) {
      throw new AppException(
        ErrorCodes.NOT_FOUND,
        'Member profile not found',
        HttpStatus.NOT_FOUND,
      );
    }

    const birthYear = member.birthDate.getUTCFullYear();
    const age = new Date().getUTCFullYear() - birthYear;

    return {
      id: member.id,
      membershipNo: member.membershipNo,
      fullName: member.fullName,
      email: user.email,
      phone: member.phone,
      type: member.type,
      birthDate: member.birthDate,
      age,
      activeMembership: member.memberships[0] ?? null,
      family: member.ownedFamilyLinks.map((fl) => ({
        id: fl.id,
        relation: fl.relation,
        member: {
          id: fl.member.id,
          membershipNo: fl.member.membershipNo,
          fullName: fl.member.fullName,
          type: fl.member.type,
          birthDate: fl.member.birthDate,
        },
      })),
      teams: member.teamPlayers.map((tp) => ({
        playerId: tp.id,
        teamId: tp.teamId,
        teamName: tp.team.name,
        sportName: tp.team.sport.name,
        ageGroup: tp.team.ageGroup,
        jerseyNumber: tp.jerseyNumber,
        clearanceStatus: tp.clearances[0]?.status ?? 'CLEARED',
      })),
    };
  }

  async getSchedule(user: AuthUser, day?: string) {
    const member = await this.prisma.member.findFirst({
      where: { userId: user.id, clubId: user.clubId, deletedAt: null },
      include: {
        teamPlayers: { where: { status: 'ACTIVE' } },
        ownedFamilyLinks: {
          include: {
            member: { include: { teamPlayers: { where: { status: 'ACTIVE' } } } },
          },
        },
      },
    });
    if (!member) return { items: [] };

    const teamIds = new Set<string>();
    for (const tp of member.teamPlayers) teamIds.add(tp.teamId);
    for (const fl of member.ownedFamilyLinks) {
      for (const tp of fl.member.teamPlayers) teamIds.add(tp.teamId);
    }
    const teamIdList = Array.from(teamIds);
    if (teamIdList.length === 0) return { items: [] };

    const [sessions, matches] = await Promise.all([
      this.prisma.session.findMany({
        where: { clubId: user.clubId, teamId: { in: teamIdList } },
        include: { team: { include: { sport: true } } },
        orderBy: { startTime: 'asc' },
      }),
      // Single source of truth for matches (fixes Section 12 design issue #3)
      this.prisma.match.findMany({
        where: { clubId: user.clubId, teamId: { in: teamIdList } },
        include: { team: { include: { sport: true } } },
        orderBy: { matchDate: 'asc' },
      }),
    ]);

    const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

    const combined = [
      ...sessions.map((s) => ({
        id: s.id,
        kind: 'SESSION' as const,
        title: s.title,
        teamName: s.team.name,
        sportName: s.team.sport.name,
        startTime: s.startTime.toISOString(),
        endTime: s.endTime.toISOString(),
        day: dayNames[s.startTime.getUTCDay()],
        location: s.location,
        drills: (s.drills as string[] | null) ?? [],
      })),
      ...matches.map((m) => ({
        id: m.id,
        kind: 'MATCH' as const,
        title: `${m.team.name} vs ${m.opponent}`,
        teamName: m.team.name,
        sportName: m.team.sport.name,
        startTime: m.matchDate.toISOString(),
        endTime: new Date(m.matchDate.getTime() + 90 * 60_000).toISOString(),
        day: dayNames[m.matchDate.getUTCDay()],
        location: m.location ?? 'Club Stadium',
        competition: m.competition,
        drills: [] as string[],
      })),
    ].sort((a, b) => a.startTime.localeCompare(b.startTime));

    const filtered = day
      ? combined.filter((item) => item.day === day.toUpperCase())
      : combined;

    return { items: filtered };
  }

  async getDashboard(user: AuthUser) {
    const member = await this.prisma.member.findFirst({
      where: { userId: user.id, clubId: user.clubId, deletedAt: null },
      include: {
        teamPlayers: {
          where: { status: 'ACTIVE' },
          include: { team: true },
        },
      },
    });
    if (!member || member.teamPlayers.length === 0) {
      return {
        hasTeam: false,
        attendancePercent: 0,
        averageRating: 0,
        sessionsCount: 0,
        recentMatches: [],
        coachFeedback: [],
        upNext: null,
      };
    }

    const playerIds = member.teamPlayers.map((tp) => tp.id);
    const teamIds = member.teamPlayers.map((tp) => tp.teamId);

    const [attendances, ratings, comments, matches, nextSession] =
      await Promise.all([
        this.prisma.attendance.findMany({
          where: { clubId: user.clubId, playerId: { in: playerIds } },
        }),
        this.prisma.playerRating.findMany({
          where: { clubId: user.clubId, playerId: { in: playerIds } },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.coachComment.findMany({
          where: { clubId: user.clubId, playerId: { in: playerIds } },
          include: { coach: true },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        this.prisma.match.findMany({
          where: {
            clubId: user.clubId,
            teamId: { in: teamIds },
            status: 'COMPLETED',
          },
          orderBy: { matchDate: 'desc' },
          take: 5,
        }),
        this.prisma.session.findFirst({
          where: {
            clubId: user.clubId,
            teamId: { in: teamIds },
            startTime: { gte: new Date('2026-12-01T00:00:00Z') },
          },
          orderBy: { startTime: 'asc' },
        }),
      ]);

    const presentCount = attendances.filter(
      (a) => a.status === 'PRESENT' || a.status === 'LATE',
    ).length;
    const attendancePercent =
      attendances.length > 0
        ? Math.round((presentCount / attendances.length) * 100)
        : 100;

    const averageRating =
      ratings.length > 0
        ? Number(
            (
              ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length
            ).toFixed(1),
          )
        : 0;

    return {
      hasTeam: true,
      teamName: member.teamPlayers[0].team.name,
      attendancePercent,
      averageRating,
      sessionsCount: attendances.length,
      recentMatches: matches,
      coachFeedback: comments.map((c) => ({
        id: c.id,
        comment: c.comment,
        coachName: c.coach.fullName,
        createdAt: c.createdAt,
      })),
      upNext: nextSession,
    };
  }

  async getStandings(user: AuthUser) {
    const member = await this.prisma.member.findFirst({
      where: { userId: user.id, clubId: user.clubId, deletedAt: null },
      include: {
        teamPlayers: { where: { status: 'ACTIVE' }, include: { team: true } },
      },
    });

    const competition =
      member?.teamPlayers[0]?.team.leagueName ?? 'Cairo Youth League U16';

    const [standings, results, scorers] = await Promise.all([
      this.prisma.standing.findMany({
        where: { clubId: user.clubId, competition },
        orderBy: [{ points: 'desc' }, { goalsFor: 'desc' }],
      }),
      this.prisma.match.findMany({
        where: { clubId: user.clubId, competition },
        orderBy: { matchDate: 'desc' },
        take: 10,
      }),
      this.prisma.matchScorer.findMany({
        where: { clubId: user.clubId },
        include: { player: { include: { member: true } } },
        orderBy: { goals: 'desc' },
        take: 10,
      }),
    ]);

    return {
      competition,
      standings,
      results,
      scorers: scorers.map((s) => ({
        id: s.id,
        playerName: s.player.member.fullName,
        goals: s.goals,
        assists: s.assists,
      })),
    };
  }

  async exportMyData(user: AuthUser) {
    const member = await this.prisma.member.findFirst({
      where: { userId: user.id, clubId: user.clubId },
      include: {
        memberships: true,
        bookings: true,
        payments: true,
        visitorInvites: true,
        tripBookings: true,
      },
    });
    await this.prisma.auditLog.create({
      data: {
        clubId: user.clubId,
        actorUserId: user.id,
        action: 'PDPL_DATA_EXPORT',
        resourceType: 'Member',
        resourceId: member?.id ?? user.id,
      },
    });
    return {
      exportedAt: new Date().toISOString(),
      user: { id: user.id, email: user.email, role: user.role },
      member,
    };
  }
}

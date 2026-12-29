import { Injectable } from '@nestjs/common';
import { addDays, ageOn, AuthUser, dateOnly, daysBetween, weekStart, ymd, ymdOf, zonedToUtc } from '@sportex/shared';
import { ClockService } from '../clock/clock.service';
import { notFound } from '../common/errors';
import { holdsOf, requireMember, trainingSubject } from '../common/members.access';
import { PrismaService } from '../prisma/prisma.service';
import { attendanceOf, averageRating, monthlyProgress, positionOf, sortTable, StatRow, winPoints } from '../training/training.stats';

const MATCH_MS = 90 * 60_000;

@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: ClockService,
  ) {}

  async getProfile(user: AuthUser) {
    const member = await this.prisma.member.findFirst({
      where: { id: requireMember(user), clubId: user.clubId, deletedAt: null },
      include: {
        memberships: { include: { plan: true }, orderBy: { endDate: 'desc' }, take: 1 },
        ownedFamilyLinks: { include: { member: true }, orderBy: { createdAt: 'asc' } },
        teamPlayers: {
          where: { status: 'ACTIVE' },
          include: { team: { include: { sport: true } } },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });
    if (!member) throw notFound('Member');
    const today = await this.clock.today(user.clubId);
    const [holds, unread] = await Promise.all([
      holdsOf(this.prisma, user.clubId, member.teamPlayers.map((p) => p.id)),
      this.prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    const latest = member.memberships[0];
    return {
      id: member.id,
      membershipNo: member.membershipNo,
      fullName: member.fullName,
      email: user.email,
      phone: member.phone,
      type: member.type,
      birthDate: ymd(member.birthDate),
      age: ageOn(member.birthDate, today),
      joinedOn: member.joinedOn ? ymd(member.joinedOn) : null,
      hasPhoto: Boolean(member.avatarUrl),
      unread,
      membership: latest
        ? {
            startDate: ymd(latest.startDate),
            endDate: ymd(latest.endDate),
            active: ymd(latest.endDate) >= today && latest.status !== 'SUSPENDED',
            planName: latest.plan.name,
            priceEgp: latest.plan.priceEgp,
          }
        : null,
      family: member.ownedFamilyLinks.map((l) => ({
        linkId: l.id,
        relation: l.relation,
        verified: Boolean(l.guardianVerifiedAt),
        memberId: l.member.id,
        membershipNo: l.member.membershipNo,
        fullName: l.member.fullName,
        gender: l.member.gender,
        type: l.member.type,
        birthDate: ymd(l.member.birthDate),
      })),
      teams: member.teamPlayers.map((p) => ({
        playerId: p.id,
        teamId: p.teamId,
        teamName: p.team.name,
        sportId: p.team.sportId,
        sportName: p.team.sport.name,
        ageGroup: p.team.ageGroup,
        season: p.team.season,
        jerseyNumber: p.jerseyNumber,
        position: p.position,
        joinedAt: p.joinedAt,
        clearanceStatus: holds.get(p.id)?.status ?? 'CLEARED',
      })),
    };
  }

  async getHome(user: AuthUser) {
    const profile = await this.getProfile(user);
    const today = await this.clock.today(user.clubId);
    const [schedule, latest, events] = await Promise.all([
      this.getSchedule(user, today, addDays(today, 13)),
      this.prisma.announcement.findMany({
        where: { clubId: user.clubId, publishedAt: { lte: new Date() } },
        orderBy: { publishedAt: 'desc' },
        take: 20,
      }),
      this.prisma.announcement.findMany({
        where: { clubId: user.clubId, eventDate: { gte: dateOnly(today) } },
        orderBy: { eventDate: 'asc' },
        take: 3,
      }),
    ]);
    const days = [...new Set(schedule.items.map((i) => i.day))].slice(0, 2);
    const event = (a: (typeof events)[number]) => ({
      id: a.id,
      title: a.title,
      day: ymd(a.eventDate!),
      place: a.eventPlace,
      time: a.eventTime,
    });
    return {
      profile,
      today,
      news: latest.filter((a) => a.imageUrl).slice(0, 3),
      announcement: latest.find((a) => !a.imageUrl) ?? latest[0] ?? null,
      events: events.map(event),
      nextDay: days[0] ?? null,
      sessions: schedule.items.filter((i) => i.day === days[0]),
      following: schedule.items.filter((i) => days[1] && i.day === days[1]),
      newsThisWeek: latest.filter((a) => ymd(a.publishedAt) >= addDays(today, -7)).length,
    };
  }

  /** Sessions and league matches of the member and the member's children. */
  async getSchedule(user: AuthUser, from?: string, to?: string) {
    const memberId = requireMember(user);
    const [tz, today] = await Promise.all([this.clock.tz(user.clubId), this.clock.today(user.clubId)]);
    const start = from ?? weekStart(today);
    const end = to ?? addDays(start, 6);
    const children = await this.prisma.familyLink.findMany({
      where: { clubId: user.clubId, ownerMemberId: memberId, relation: 'CHILD', guardianVerifiedAt: { not: null } },
    });
    const players = await this.prisma.teamPlayer.findMany({
      where: {
        clubId: user.clubId,
        status: 'ACTIVE',
        memberId: { in: [memberId, ...children.map((c) => c.memberId)] },
      },
      include: { team: { include: { sport: true } }, member: { select: { fullName: true } } },
    });
    const teamIds = [...new Set(players.map((p) => p.teamId))];
    const range = { gte: zonedToUtc(start, 0, 0, tz), lt: zonedToUtc(addDays(end, 1), 0, 0, tz) };
    const [sessions, matches] = await Promise.all([
      this.prisma.session.findMany({
        where: { clubId: user.clubId, teamId: { in: teamIds }, startTime: range },
      }),
      this.prisma.match.findMany({
        where: {
          clubId: user.clubId,
          teamId: { in: teamIds },
          matchDate: range,
          status: { not: 'CANCELLED' },
        },
      }),
    ]);
    const context = (teamId: string) => {
      const mine = players.filter((p) => p.teamId === teamId);
      return {
        teamName: mine[0].team.name,
        sportName: mine[0].team.sport.name,
        playerNames: mine.filter((p) => p.memberId !== memberId).map((p) => p.member.fullName),
      };
    };
    const items = [
      ...sessions.map((s) => ({
        id: s.id,
        kind: s.type as 'COURT' | 'GYM' | 'REST' | 'MATCH',
        title: s.title,
        startTime: s.startTime,
        endTime: s.endTime,
        day: ymdOf(s.startTime, tz),
        location: s.location,
        drills: (s.drills as string[] | null) ?? [],
        notes: s.notes,
        competition: null as string | null,
        ...context(s.teamId),
      })),
      ...matches.map((m) => ({
        id: m.id,
        kind: 'MATCH' as const,
        title: `Match day: ${m.opponent}`,
        startTime: m.matchDate,
        endTime: new Date(m.matchDate.getTime() + MATCH_MS),
        day: ymdOf(m.matchDate, tz),
        location: m.location ?? 'Club courts',
        drills: [] as string[],
        notes: null as string | null,
        competition: m.competition as string | null,
        ...context(m.teamId),
      })),
    ].sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
    return {
      from: start,
      to: end,
      today,
      teams: [...new Set(players.map((p) => p.team.name))],
      items,
    };
  }

  private async player(user: AuthUser, memberId?: string) {
    const subject = await trainingSubject(this.prisma, user, memberId);
    return this.prisma.teamPlayer.findFirst({
      where: { clubId: user.clubId, memberId: subject, status: 'ACTIVE' },
      include: { team: { include: { sport: true } }, member: true },
      orderBy: { joinedAt: 'asc' },
    });
  }

  async getDashboard(user: AuthUser, memberId?: string) {
    const player = await this.player(user, memberId);
    if (!player) return { hasTeam: false as const };
    const { clubId } = user;
    const tz = await this.clock.tz(clubId);
    const now = new Date();
    const [attendance, stats, comment, sessions, nextMatches, sessionRatings] = await Promise.all([
      this.prisma.attendance.findMany({
        where: { clubId, playerId: player.id },
        include: { session: { select: { startTime: true } } },
      }),
      this.prisma.playerStat.findMany({
        where: { clubId, playerId: player.id, match: { status: 'COMPLETED' } },
        include: { match: true },
        orderBy: { match: { matchDate: 'desc' } },
      }),
      this.prisma.coachComment.findFirst({
        where: { clubId, playerId: player.id },
        include: { coach: { select: { fullName: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.session.findMany({
        where: { clubId, teamId: player.teamId, type: { not: 'REST' }, endTime: { gte: now } },
        orderBy: { startTime: 'asc' },
        take: 3,
      }),
      this.prisma.match.findMany({
        where: { clubId, teamId: player.teamId, status: 'SCHEDULED', matchDate: { gte: now } },
        orderBy: { matchDate: 'asc' },
        take: 3,
      }),
      this.prisma.playerRating.findMany({
        where: { clubId, playerId: player.id },
        include: { session: { select: { title: true, startTime: true } } },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);
    const rows: StatRow[] = stats.map((s) => ({
      day: ymdOf(s.match.matchDate, tz),
      ratingPercent: s.ratingPercent,
      assists: s.assists,
      metrics: s.metrics as unknown as StatRow['metrics'],
    }));
    const byMonth = new Map<string, { status: string }[]>();
    for (const a of attendance) {
      const month = ymdOf(a.session.startTime, tz).slice(0, 7);
      byMonth.set(month, [...(byMonth.get(month) ?? []), a]);
    }
    return {
      hasTeam: true as const,
      player: {
        fullName: player.member.fullName,
        position: player.position,
        jerseyNumber: player.jerseyNumber,
        joinedAt: player.joinedAt,
      },
      team: { name: player.team.name, season: player.team.season, sportName: player.team.sport.name },
      attendance: {
        ...attendanceOf(attendance),
        months: [...byMonth]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([month, list]) => ({ month, ...attendanceOf(list) })),
      },
      averageRating: averageRating(rows),
      progress: monthlyProgress(rows),
      upNext: [
        ...sessions.map((s) => ({
          id: s.id,
          title: s.title,
          startTime: s.startTime,
          location: s.location,
        })),
        ...nextMatches.map((m) => ({
          id: m.id,
          title: `Match day: ${m.opponent}`,
          startTime: m.matchDate,
          location: m.location ?? '',
        })),
      ]
        .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
        .slice(0, 3),
      games: stats.slice(0, 6).map((s) => ({
        matchId: s.matchId,
        opponent: s.match.opponent,
        day: ymdOf(s.match.matchDate, tz),
        scoreFor: s.match.scoreFor,
        scoreAgainst: s.match.scoreAgainst,
        points: s.points,
        assists: s.assists,
        ratingPercent: s.ratingPercent,
      })),
      sessionRatings: sessionRatings.map((r) => ({
        title: r.session.title,
        day: ymdOf(r.session.startTime, tz),
        rating: r.rating,
      })),
      feedback: comment
        ? { comment: comment.comment, coachName: comment.coach.fullName, day: ymdOf(comment.createdAt, tz) }
        : null,
    };
  }

  async getStandings(user: AuthUser, memberId?: string) {
    const player = await this.player(user, memberId);
    if (!player?.team.leagueName) return { hasLeague: false as const };
    return {
      hasLeague: true as const,
      myPlayerId: player.id,
      pointsForWin: winPoints(player.team.sport.slug),
      ...(await this.leagueOf(user.clubId, player.teamId)),
    };
  }

  /** The league page of one team. The coach's result screens use it too. */
  async leagueOf(clubId: string, teamId: string) {
    const team = await this.prisma.team.findFirstOrThrow({ where: { id: teamId, clubId } });
    const competition = team.leagueName ?? '';
    const tz = await this.clock.tz(clubId);
    const [table, next, results] = await Promise.all([
      this.prisma.standing.findMany({ where: { clubId, competition } }),
      this.prisma.match.findFirst({
        where: { clubId, teamId, status: 'SCHEDULED' },
        orderBy: { matchDate: 'asc' },
      }),
      this.prisma.match.findMany({
        where: { clubId, teamId, status: 'COMPLETED' },
        orderBy: { matchDate: 'desc' },
        include: {
          scorers: { include: { player: { include: { member: { select: { fullName: true } } } } } },
        },
        take: 40,
      }),
    ]);
    const recent = results.slice(0, 5);
    const totals = new Map<string, { playerId: string; name: string; position: string | null; points: number }>();
    for (const s of recent.flatMap((m) => m.scorers)) {
      const entry = totals.get(s.playerId) ?? {
        playerId: s.playerId,
        name: s.player.member.fullName,
        position: s.player.position,
        points: 0,
      };
      entry.points += s.points;
      totals.set(s.playerId, entry);
    }
    const brief = (m: (typeof results)[number]) => {
      const top = [...m.scorers].sort((a, b) => b.points - a.points)[0];
      return {
        id: m.id,
        opponent: m.opponent,
        day: ymdOf(m.matchDate, tz),
        round: m.round,
        homeAway: m.homeAway,
        scoreFor: m.scoreFor!,
        scoreAgainst: m.scoreAgainst!,
        note: m.note,
        topScorer: top ? { name: top.player.member.fullName, points: top.points } : null,
      };
    };
    const last = next && results.find((m) => m.opponent === next.opponent);
    return {
      team: { id: team.id, name: team.name, season: team.season },
      competition,
      position: positionOf(table, teamId),
      table: sortTable(table).map((r, i) => ({ ...r, place: i + 1, isUs: r.teamId === teamId })),
      nextMatch: next
        ? {
            id: next.id,
            opponent: next.opponent,
            startTime: next.matchDate,
            day: ymdOf(next.matchDate, tz),
            location: next.location,
            homeAway: next.homeAway,
            round: next.round,
          }
        : null,
      lastMeeting: last ? brief(last) : null,
      results: recent.map(brief),
      scorers: [...totals.values()].sort((a, b) => b.points - a.points).slice(0, 8),
      gamesCounted: recent.length,
    };
  }

  /** Everything the club stores about the member (PDPL right of access). */
  async exportMyData(user: AuthUser) {
    const memberId = requireMember(user);
    const own = { clubId: user.clubId, memberId };
    const players = await this.prisma.teamPlayer.findMany({
      where: own,
      include: { team: { select: { name: true } }, attendance: true, playerStats: true, coachComments: true },
    });
    const playerIds = players.map((p) => p.id);
    const [member, memberships, bookings, trips, payments, invites, registrations, notifications, medical] =
      await Promise.all([
        this.prisma.member.findUnique({ where: { id: memberId } }),
        this.prisma.membership.findMany({ where: own }),
        this.prisma.booking.findMany({ where: own }),
        this.prisma.tripBooking.findMany({ where: own }),
        this.prisma.payment.findMany({ where: own, include: { refunds: true } }),
        this.prisma.visitorInvite.findMany({ where: own }),
        this.prisma.teamRegistration.findMany({ where: own }),
        this.prisma.notification.findMany({ where: { userId: user.id } }),
        this.prisma.recoveryPlan.findMany({
          where: { clubId: user.clubId, playerId: { in: playerIds }, sentAt: { not: null } },
        }),
      ]);
    await this.prisma.auditLog.create({
      data: {
        clubId: user.clubId,
        actorUserId: user.id,
        action: 'PDPL_DATA_EXPORT',
        resourceType: 'Member',
        resourceId: memberId,
      },
    });
    return {
      exportedAt: new Date().toISOString(),
      user: { id: user.id, email: user.email, role: user.role },
      member, memberships, bookings, trips, payments, visitorInvites: invites, registrations,
      training: players, recoveryPlans: medical, notifications,
    };
  }

  async getMembership(user: AuthUser) {
    const memberId = requireMember(user);
    const [profile, today, main, lastPaid, request] = await Promise.all([
      this.getProfile(user),
      this.clock.today(user.clubId),
      this.prisma.familyLink.findFirst({
        where: { clubId: user.clubId, ownerMemberId: memberId, member: { type: 'MAIN' } },
        include: { member: true },
      }),
      this.prisma.payment.findFirst({
        where: { clubId: user.clubId, memberId, purpose: 'RENEWAL', status: 'SUCCEEDED' },
        orderBy: { paidAt: 'desc' },
      }),
      this.prisma.membershipSwitchRequest.findFirst({
        where: { clubId: user.clubId, memberId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return {
      profile,
      today,
      daysLeft: profile.membership ? Math.max(0, daysBetween(today, profile.membership.endDate)) : 0,
      linkedTo: main
        ? { fullName: main.member.fullName, membershipNo: main.member.membershipNo }
        : null,
      lastPaid: lastPaid ? { amountEgp: lastPaid.amountEgp, day: ymd(lastPaid.paidAt!) } : null,
      canSwitch: profile.type === 'AFFILIATE' && profile.age >= 21,
      switchRequest: request
        ? { id: request.id, refCode: request.refCode, status: request.status, note: request.reviewNote }
        : null,
    };
  }
}

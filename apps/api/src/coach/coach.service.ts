import { Injectable } from '@nestjs/common';
import {
  addDays, AuthUser, CoachRatingSchema, CreateSessionInput, fmtDay, fmtRange,
  RecordResultInput, ReportInjuryInput, SaveAnalyticsInput, SaveAttendanceInput, weekStart, ymdOf,
  zonedToUtc,
} from '@sportex/shared';
import type { z } from 'zod';
import { ClockService } from '../clock/clock.service';
import { conflict, invalid, notFound } from '../common/errors';
import { holdsOf, requireStaff } from '../common/members.access';
import { MembersService } from '../members/members.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  applyScore, attendanceOf, averageRating, MatchMetrics, ratingPercent, winPoints,
} from '../training/training.stats';

const RECENT_DAYS = 14;

export const severityOf = (pain: number) =>
  pain <= 3 ? 'LOW' : pain <= 6 ? 'MEDIUM' : pain <= 8 ? 'HIGH' : 'CRITICAL';

const minutes = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return { h, m };
};

/** Coaches see training data and "Cleared" or "Medical hold". Nothing here reads a diagnosis. */
@Injectable()
export class CoachService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: ClockService,
    private readonly members: MembersService,
    private readonly notifications: NotificationsService,
  ) {}

  private async team(user: AuthUser, teamId?: string) {
    const team = await this.prisma.team.findFirst({
      where: { clubId: user.clubId, coachId: requireStaff(user), ...(teamId ? { id: teamId } : {}) },
      include: { sport: true },
      orderBy: { createdAt: 'asc' },
    });
    if (!team) throw notFound('Team');
    return team;
  }

  private async player(user: AuthUser, playerId: string) {
    const player = await this.prisma.teamPlayer.findFirst({
      where: {
        id: playerId,
        clubId: user.clubId,
        status: 'ACTIVE',
        team: { coachId: requireStaff(user) },
      },
      include: { member: { select: { id: true, fullName: true } }, team: { include: { sport: true } } },
    });
    if (!player) throw notFound('Player');
    return player;
  }

  private roster(clubId: string, teamId: string) {
    return this.prisma.teamPlayer.findMany({
      where: { clubId, teamId, status: 'ACTIVE' },
      include: {
        member: { select: { id: true, fullName: true } },
        attendance: { select: { status: true } },
      },
      orderBy: [{ jerseyNumber: 'asc' }],
    });
  }

  async teams(user: AuthUser) {
    const items = await this.prisma.team.findMany({
      where: { clubId: user.clubId, coachId: requireStaff(user) },
      select: { id: true, name: true, season: true },
      orderBy: { createdAt: 'asc' },
    });
    return { items };
  }

  async home(user: AuthUser, teamId?: string) {
    const team = await this.team(user, teamId);
    const { clubId } = user;
    const [tz, today, roster, doctor] = await Promise.all([
      this.clock.tz(clubId),
      this.clock.today(clubId),
      this.roster(clubId, team.id),
      this.doctor(clubId),
    ]);
    const start = weekStart(today);
    const [holds, session, marks, unread, league, due] = await Promise.all([
      holdsOf(this.prisma, clubId, roster.map((p) => p.id)),
      this.prisma.session.findFirst({
        where: { clubId, teamId: team.id, type: { not: 'REST' }, endTime: { gt: new Date() } },
        orderBy: { startTime: 'asc' },
      }),
      this.prisma.attendance.findMany({
        where: {
          clubId,
          session: {
            teamId: team.id,
            startTime: { gte: zonedToUtc(start, 0, 0, tz), lt: zonedToUtc(addDays(start, 7), 0, 0, tz) },
          },
        },
        select: { status: true },
      }),
      this.prisma.notification.count({ where: { userId: user.id, readAt: null } }),
      team.leagueName ? this.members.leagueOf(clubId, team.id) : null,
      this.prisma.match.findFirst({
        where: {
          clubId,
          teamId: team.id,
          status: 'SCHEDULED',
          matchDate: { lt: zonedToUtc(addDays(today, 7), 0, 0, tz) },
        },
        orderBy: { matchDate: 'asc' },
      }),
    ]);
    const onHold = roster.filter((p) => holds.get(p.id)?.status === 'MEDICAL_HOLD');
    return {
      coachName: user.fullName,
      team: { id: team.id, name: team.name },
      today,
      unread,
      players: { total: roster.length, cleared: roster.length - onHold.length, onHold: onHold.length },
      nextSession: session
        ? {
            id: session.id,
            title: session.title,
            startTime: session.startTime,
            endTime: session.endTime,
            location: session.location,
          }
        : null,
      attendanceThisWeek: attendanceOf(marks).percent,
      nextMatch: league?.nextMatch ?? null,
      position: league?.position ?? null,
      attention: {
        holds: onHold.map((p) => {
          const hold = holds.get(p.id)!;
          return {
            playerId: p.id,
            fullName: p.member.fullName,
            since: ymdOf(hold.issuedAt, tz),
            byDoctor: Boolean(hold.doctorId),
            doctorName: hold.doctor?.fullName ?? doctor?.fullName ?? null,
          };
        }),
        resultDue: due
          ? { matchId: due.id, opponent: due.opponent, startTime: due.matchDate }
          : null,
      },
    };
  }

  async plan(user: AuthUser, from?: string, teamId?: string) {
    const team = await this.team(user, teamId);
    const [tz, today, players] = await Promise.all([
      this.clock.tz(user.clubId),
      this.clock.today(user.clubId),
      this.prisma.teamPlayer.count({ where: { teamId: team.id, status: 'ACTIVE' } }),
    ]);
    const start = weekStart(from ?? today);
    const range = { gte: zonedToUtc(start, 0, 0, tz), lt: zonedToUtc(addDays(start, 7), 0, 0, tz) };
    const [sessions, matches] = await Promise.all([
      this.prisma.session.findMany({ where: { teamId: team.id, startTime: range } }),
      this.prisma.match.findMany({
        where: { teamId: team.id, matchDate: range, status: { not: 'CANCELLED' } },
      }),
    ]);
    const items = [
      ...sessions.map((s) => ({
        id: s.id,
        kind: s.type as 'COURT' | 'GYM' | 'REST' | 'MATCH',
        title: s.title,
        day: ymdOf(s.startTime, tz),
        startTime: s.startTime,
        endTime: s.endTime as Date | null,
        location: s.location,
        drills: (s.drills as string[] | null) ?? [],
        notes: s.notes,
      })),
      ...matches.map((m) => ({
        id: m.id,
        kind: 'MATCH' as const,
        title: `Match day: ${m.opponent}`,
        day: ymdOf(m.matchDate, tz),
        startTime: m.matchDate,
        endTime: null as Date | null,
        location: m.location ?? 'Club courts',
        drills: [] as string[],
        notes: null as string | null,
      })),
    ].sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
    return { team: { id: team.id, name: team.name }, players, from: start, to: addDays(start, 6), today, items };
  }

  async addSession(user: AuthUser, input: CreateSessionInput, teamId?: string) {
    const team = await this.team(user, teamId);
    const [tz, today] = await Promise.all([this.clock.tz(user.clubId), this.clock.today(user.clubId)]);
    if (input.date < today) throw invalid('Choose today or a later day', 'date');
    const isRest = input.type === 'REST';
    const from = isRest ? { h: 0, m: 0 } : minutes(input.startTime);
    const to = isRest ? { h: 23, m: 59 } : minutes(input.endTime);
    const startTime = zonedToUtc(input.date, from.h, from.m, tz);
    const endTime = zonedToUtc(input.date, to.h, to.m, tz);

    if (!isRest) {
      const clash = await this.prisma.session.findFirst({
        where: {
          teamId: team.id,
          type: { not: 'REST' },
          startTime: { lt: endTime },
          endTime: { gt: startTime },
        },
      });
      if (clash) {
        throw conflict(`This overlaps with ${clash.title}, ${fmtRange(clash.startTime, clash.endTime, tz)}`);
      }
    }

    let id: string;
    if (input.type === 'MATCH') {
      const opponent = input.title.replace(/^match( day)?\s*:?\s*(vs\.?\s+)?/i, '').trim() || input.title;
      // A match counts for the league only when the other team plays in it.
      const inLeague = team.leagueName
        ? await this.prisma.standing.count({
            where: { clubId: user.clubId, competition: team.leagueName, teamName: opponent },
          })
        : 0;
      const match = await this.prisma.match.create({
        data: {
          clubId: user.clubId,
          teamId: team.id,
          opponent,
          matchDate: startTime,
          homeAway: input.homeAway,
          location: input.location,
          competition: inLeague ? team.leagueName! : 'Friendly',
        },
      });
      id = match.id;
    } else {
      const session = await this.prisma.session.create({
        data: {
          clubId: user.clubId,
          teamId: team.id,
          type: input.type,
          title: input.title,
          startTime,
          endTime,
          location: input.location,
          drills: input.drills,
          createdById: requireStaff(user),
        },
      });
      id = session.id;
    }

    let notified = 0;
    if (input.notify) {
      const when = isRest
        ? fmtDay(input.date)
        : `${fmtDay(input.date)}, ${fmtRange(startTime, endTime, tz)}, ${input.location}`;
      notified = await this.tellTeam(user.clubId, team.id, {
        type: 'SESSION_ADDED',
        title: 'New session',
        body: `${input.title}, ${when}`,
        deepLink: `/schedule?day=${input.date}`,
      });
    }
    return { id, title: input.title, day: input.date, startTime, endTime, location: input.location, notified };
  }

  private async tellTeam(
    clubId: string,
    teamId: string,
    note: { type: string; title: string; body: string; deepLink: string },
  ) {
    const players = await this.prisma.teamPlayer.findMany({
      where: { teamId, status: 'ACTIVE' },
      select: { memberId: true },
    });
    for (const p of players) await this.notifications.notifyMember(p.memberId, { clubId, ...note });
    return players.length;
  }

  /** The sessions a coach can still mark, and the marks of the chosen one. */
  async attendance(user: AuthUser, sessionId?: string, teamId?: string) {
    const team = await this.team(user, teamId);
    const [tz, today] = await Promise.all([this.clock.tz(user.clubId), this.clock.today(user.clubId)]);
    const sessions = await this.prisma.session.findMany({
      where: {
        teamId: team.id,
        type: { not: 'REST' },
        startTime: {
          gte: zonedToUtc(addDays(today, -RECENT_DAYS), 0, 0, tz),
          lt: zonedToUtc(addDays(today, 1), 0, 0, tz),
        },
      },
      orderBy: { startTime: 'desc' },
      include: { attendance: true },
    });
    // Without a choice: the session that is on now or starts next today, else the latest one.
    const upcoming = [...sessions].reverse().find((s) => s.endTime > new Date());
    const chosen = sessionId ? sessions.find((s) => s.id === sessionId) : (upcoming ?? sessions[0]);
    if (sessionId && !chosen) throw notFound('Session');
    const roster = await this.roster(user.clubId, team.id);
    const excused = chosen
      ? await this.heldAt(user.clubId, roster.map((p) => p.id), chosen.startTime)
      : new Set<string>();
    return {
      sessions: sessions.map((s) => ({
        id: s.id,
        title: s.title,
        startTime: s.startTime,
        endTime: s.endTime,
        day: ymdOf(s.startTime, tz),
        saved: s.attendance.length > 0,
      })),
      sessionId: chosen?.id ?? null,
      players: roster.map((p) => ({
        playerId: p.id,
        memberId: p.member.id,
        jerseyNumber: p.jerseyNumber,
        fullName: p.member.fullName,
        onHold: excused.has(p.id),
        status: excused.has(p.id)
          ? 'EXCUSED'
          : (chosen?.attendance.find((a) => a.playerId === p.id)?.status ?? null),
      })),
    };
  }

  /** Players who were on medical hold when a session began. */
  private async heldAt(clubId: string, playerIds: string[], at: Date) {
    const rows = await this.prisma.clearance.findMany({
      where: { clubId, playerId: { in: playerIds }, issuedAt: { lte: at } },
      orderBy: { issuedAt: 'desc' },
      select: { playerId: true, status: true },
    });
    const latest = new Map<string, string>();
    for (const r of rows) if (!latest.has(r.playerId)) latest.set(r.playerId, r.status);
    return new Set([...latest].filter(([, s]) => s === 'MEDICAL_HOLD').map(([id]) => id));
  }

  async saveAttendance(user: AuthUser, sessionId: string, input: SaveAttendanceInput) {
    const coachId = requireStaff(user);
    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, clubId: user.clubId, type: { not: 'REST' }, team: { coachId } },
      include: { attendance: true },
    });
    if (!session) throw notFound('Session');
    const [tz, today] = await Promise.all([this.clock.tz(user.clubId), this.clock.today(user.clubId)]);
    const day = ymdOf(session.startTime, tz);
    if (day > today) throw conflict('You can take attendance on the day of the session');

    const roster = await this.roster(user.clubId, session.teamId);
    const held = await this.heldAt(user.clubId, roster.map((p) => p.id), session.startTime);
    const known = new Set(roster.map((p) => p.id));
    if (input.marks.some((m) => !known.has(m.playerId))) throw notFound('Player');
    const marks = new Map<string, SaveAttendanceInput['marks'][number]['status']>(
      input.marks.map((m) => [m.playerId, m.status]),
    );
    for (const id of held) marks.set(id, 'EXCUSED');

    await this.prisma.$transaction(
      [...marks].map(([playerId, status]) =>
        this.prisma.attendance.upsert({
          where: { sessionId_playerId: { sessionId, playerId } },
          create: { clubId: user.clubId, sessionId, playerId, status, markedById: coachId },
          update: { status, markedById: coachId },
        }),
      ),
    );
    // Saving twice must not send the message twice.
    const before = new Map(session.attendance.map((a) => [a.playerId, a.status as string]));
    for (const p of roster) {
      if (marks.get(p.id) !== 'ABSENT' || before.get(p.id) === 'ABSENT') continue;
      await this.notifications.notifyMember(p.member.id, {
        clubId: user.clubId,
        type: 'MARKED_ABSENT',
        title: 'Marked absent',
        body: `${p.member.fullName} missed ${session.title}, ${fmtDay(day)}`,
        deepLink: '/dashboard',
      });
    }
    const values = [...marks.values()];
    return {
      title: session.title,
      day,
      attended: values.filter((s) => s === 'PRESENT' || s === 'LATE').length,
      absent: values.filter((s) => s === 'ABSENT').length,
      excused: values.filter((s) => s === 'EXCUSED').length,
    };
  }

  async players(user: AuthUser, teamId?: string) {
    const team = await this.team(user, teamId);
    const roster = await this.roster(user.clubId, team.id);
    const holds = await holdsOf(this.prisma, user.clubId, roster.map((p) => p.id));
    return {
      team: { id: team.id, name: team.name },
      items: roster.map((p) => ({
        playerId: p.id,
        memberId: p.member.id,
        fullName: p.member.fullName,
        jerseyNumber: p.jerseyNumber,
        position: p.position,
        attendance: attendanceOf(p.attendance).percent,
        onHold: holds.get(p.id)?.status === 'MEDICAL_HOLD',
      })),
    };
  }

  async getPlayer(user: AuthUser, playerId: string) {
    const player = await this.player(user, playerId);
    const { clubId } = user;
    const [tz, today, holds, attendance, stats, matches, comments, doctor] = await Promise.all([
      this.clock.tz(clubId),
      this.clock.today(clubId),
      holdsOf(this.prisma, clubId, [playerId]),
      this.prisma.attendance.findMany({ where: { clubId, playerId }, select: { status: true } }),
      this.prisma.playerStat.findMany({
        where: { clubId, playerId, match: { status: 'COMPLETED' } },
        select: { ratingPercent: true },
      }),
      this.prisma.match.findMany({
        where: { clubId, teamId: player.teamId, status: 'COMPLETED' },
        orderBy: { matchDate: 'desc' },
        take: 5,
        include: { playerStats: { where: { playerId } } },
      }),
      this.prisma.coachComment.findMany({
        where: { clubId, playerId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.doctor(clubId),
    ]);
    const sessions = await this.prisma.session.findMany({
      where: {
        clubId,
        teamId: player.teamId,
        type: { not: 'REST' },
        startTime: { gte: zonedToUtc(today, 0, 0, tz), lt: zonedToUtc(addDays(today, 1), 0, 0, tz) },
      },
      orderBy: { startTime: 'asc' },
      include: { playerRatings: { where: { playerId } } },
    });
    const clearance = holds.get(playerId);
    return {
      playerId,
      memberId: player.member.id,
      fullName: player.member.fullName,
      jerseyNumber: player.jerseyNumber,
      position: player.position,
      teamName: player.team.name,
      sport: player.team.sport.slug,
      attendance: attendanceOf(attendance),
      averageRating: averageRating(
        stats.map((s) => ({ day: '', ratingPercent: s.ratingPercent, assists: 0, metrics: null })),
      ),
      matches: matches.map((m) => {
        const stat = m.playerStats[0];
        const metrics = (stat?.metrics ?? null) as unknown as MatchMetrics | null;
        return {
          id: m.id,
          opponent: m.opponent,
          day: ymdOf(m.matchDate, tz),
          homeAway: m.homeAway,
          scoreFor: m.scoreFor,
          scoreAgainst: m.scoreAgainst,
          stats: stat
            ? { minutes: stat.minutesPlayed, points: stat.points, assists: stat.assists, ...metrics }
            : null,
        };
      }),
      todaySessions: sessions.map((s) => ({
        id: s.id,
        title: s.title,
        startTime: s.startTime,
        rated: s.playerRatings.length > 0,
      })),
      comments: comments.map((c) => ({
        id: c.id,
        comment: c.comment,
        day: ymdOf(c.createdAt, tz),
      })),
      health: {
        onHold: clearance?.status === 'MEDICAL_HOLD',
        since: clearance ? ymdOf(clearance.issuedAt, tz) : null,
        doctorName: clearance?.doctor?.fullName ?? doctor?.fullName ?? null,
      },
    };
  }

  async saveAnalytics(user: AuthUser, playerId: string, input: SaveAnalyticsInput) {
    const coachId = requireStaff(user);
    const player = await this.player(user, playerId);
    const tz = await this.clock.tz(user.clubId);
    const percent = ratingPercent(input.rating as z.infer<typeof CoachRatingSchema>);
    let about: string;
    if (input.matchId) {
      const match = await this.prisma.match.findFirst({
        where: { id: input.matchId, clubId: user.clubId, teamId: player.teamId, status: 'COMPLETED' },
      });
      if (!match) throw notFound('Match');
      const s = input.stats!;
      const data = {
        minutesPlayed: s.minutes,
        points: s.points,
        assists: s.assists,
        ratingPercent: percent,
        metrics: {
          rebounds: s.rebounds,
          steals: s.steals,
          turnovers: s.turnovers,
          fieldGoals: s.fieldGoals,
          threePointers: s.threePointers,
          freeThrows: s.freeThrows,
          rating: input.rating,
        },
      };
      await this.prisma.playerStat.upsert({
        where: { matchId_playerId: { matchId: match.id, playerId } },
        create: { clubId: user.clubId, matchId: match.id, playerId, ...data },
        update: data,
      });
      about = `vs ${match.opponent}, ${fmtDay(ymdOf(match.matchDate, tz))}`;
    } else {
      const session = await this.prisma.session.findFirst({
        where: { id: input.sessionId, clubId: user.clubId, teamId: player.teamId },
      });
      if (!session) throw notFound('Session');
      await this.prisma.playerRating.upsert({
        where: { sessionId_playerId: { sessionId: session.id, playerId } },
        create: { clubId: user.clubId, sessionId: session.id, playerId, coachId, rating: percent },
        update: { rating: percent, coachId },
      });
      about = `${session.title}, ${fmtDay(ymdOf(session.startTime, tz))}`;
    }
    if (input.comment) {
      const latest = await this.prisma.coachComment.findFirst({
        where: { playerId, coachId },
        orderBy: { createdAt: 'desc' },
      });
      if (latest?.comment !== input.comment) {
        await this.prisma.coachComment.create({
          data: {
            clubId: user.clubId,
            playerId,
            coachId,
            sessionId: input.sessionId,
            comment: input.comment,
          },
        });
      }
    }
    await this.notifications.notifyMember(player.member.id, {
      clubId: user.clubId,
      type: 'COACH_FEEDBACK',
      title: 'New feedback from your coach',
      body: `${player.member.fullName}, ${about}`,
      deepLink: '/dashboard',
    });
    return { about, ratingPercent: percent, commented: Boolean(input.comment) };
  }

  private doctor(clubId: string) {
    return this.prisma.staff.findFirst({
      where: { clubId, role: 'DOCTOR', user: { deletedAt: null } },
      orderBy: { createdAt: 'asc' },
      select: { fullName: true },
    });
  }

  async reportInjury(user: AuthUser, playerId: string, input: ReportInjuryInput) {
    const coachId = requireStaff(user);
    const player = await this.player(user, playerId);
    const session = input.sessionId
      ? await this.prisma.session.findFirst({ where: { id: input.sessionId, teamId: player.teamId } })
      : null;
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM team_players WHERE id = ${playerId} FOR UPDATE`;
      const latest = await tx.clearance.findFirst({
        where: { playerId },
        orderBy: { issuedAt: 'desc' },
      });
      if (latest?.status === 'MEDICAL_HOLD') {
        throw conflict(`${player.member.fullName} is already on medical hold`);
      }
      await tx.injuryReport.create({
        data: {
          clubId: user.clubId,
          playerId,
          coachId,
          bodyArea: input.bodyArea,
          side: input.side,
          painLevel: input.painLevel,
          description: input.description,
          severity: severityOf(input.painLevel),
          occurredAt: new Date(),
          sessionTitle: session?.title,
          medicalCase: { create: { clubId: user.clubId, playerId } },
        },
      });
      if (input.stopTraining) {
        await tx.clearance.create({
          data: { clubId: user.clubId, playerId, status: 'MEDICAL_HOLD' },
        });
      }
    });
    await this.notifications.notifyRole('DOCTOR', {
      clubId: user.clubId,
      type: 'MEDICAL_REPORT',
      title: 'New injury report',
      body: `${player.member.fullName}, pain ${input.painLevel}/10`,
      deepLink: '/doctor',
    });
    await this.notifications.notifyMember(player.member.id, {
      clubId: user.clubId,
      type: 'MEDICAL_HOLD',
      title: 'The club doctor will contact you',
      body: input.stopTraining
        ? `${player.member.fullName} is on medical hold until the doctor clears them`
        : `Your coach asked the doctor to check ${player.member.fullName}`,
      deepLink: '/recovery',
    });
    return {
      fullName: player.member.fullName,
      bodyArea: input.bodyArea,
      side: input.side,
      painLevel: input.painLevel,
      onHold: input.stopTraining,
      doctorName: (await this.doctor(user.clubId))?.fullName ?? null,
      sentAt: new Date(),
    };
  }

  async results(user: AuthUser, teamId?: string) {
    const team = await this.team(user, teamId);
    return this.members.leagueOf(user.clubId, team.id);
  }

  private async match(user: AuthUser, id: string) {
    const match = await this.prisma.match.findFirst({
      where: { id, clubId: user.clubId, team: { coachId: requireStaff(user) }, status: { not: 'CANCELLED' } },
      include: { team: { include: { sport: true } }, scorers: true },
    });
    if (!match) throw notFound('Match');
    return match;
  }

  async getMatch(user: AuthUser, id: string) {
    const match = await this.match(user, id);
    const roster = await this.roster(user.clubId, match.teamId);
    return {
      id: match.id,
      teamName: match.team.name,
      sport: match.team.sport.slug,
      opponent: match.opponent,
      round: match.round,
      startTime: match.matchDate,
      location: match.location,
      homeAway: match.homeAway,
      completed: match.status === 'COMPLETED',
      isFuture: match.matchDate > new Date(),
      scoreFor: match.scoreFor,
      scoreAgainst: match.scoreAgainst,
      note: match.note,
      playerOfMatchId: match.playerOfMatchId,
      scorers: match.scorers.map((s) => ({ playerId: s.playerId, points: s.points })),
      countsForLeague: match.competition === match.team.leagueName,
      pointsForWin: winPoints(match.team.sport.slug),
      players: roster.map((p) => ({
        playerId: p.id,
        fullName: p.member.fullName,
        jerseyNumber: p.jerseyNumber,
      })),
    };
  }

  /** Saves or corrects a result. The league table follows in the same transaction. */
  async recordResult(user: AuthUser, id: string, input: RecordResultInput) {
    const match = await this.match(user, id);
    const roster = new Set((await this.roster(user.clubId, match.teamId)).map((p) => p.id));
    const ids = input.scorers.map((s) => s.playerId);
    if (new Set(ids).size !== ids.length) throw invalid('Each scorer can appear once', 'scorers');
    if ([...ids, ...(input.playerOfMatchId ? [input.playerOfMatchId] : [])].some((p) => !roster.has(p))) {
      throw notFound('Player');
    }
    if (input.scorers.reduce((sum, s) => sum + s.points, 0) > input.scoreFor) {
      throw invalid('The scorers have more points than the team', 'scorers');
    }
    const win = winPoints(match.team.sport.slug);
    const league = match.competition === match.team.leagueName ? match.competition : null;

    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM matches WHERE id = ${id} FOR UPDATE`;
      const now = await tx.match.findUniqueOrThrow({ where: { id } });
      if (league) {
        await tx.$queryRaw`SELECT id FROM standings WHERE club_id = ${user.clubId} AND competition = ${league} FOR UPDATE`;
        const rows = await tx.standing.findMany({ where: { clubId: user.clubId, competition: league } });
        const sides = [
          { row: rows.find((r) => r.teamId === match.teamId), us: true },
          { row: rows.find((r) => r.teamName === match.opponent), us: false },
        ];
        for (const { row, us } of sides) {
          if (!row) continue;
          let next: typeof row = row;
          if (now.status === 'COMPLETED') {
            const [a, b] = us ? [now.scoreFor!, now.scoreAgainst!] : [now.scoreAgainst!, now.scoreFor!];
            next = applyScore(next, a, b, win, -1);
          }
          const [a, b] = us
            ? [input.scoreFor, input.scoreAgainst]
            : [input.scoreAgainst, input.scoreFor];
          const { played, won, drawn, lost, goalsFor, goalsAgainst, points } = applyScore(next, a, b, win);
          await tx.standing.update({
            where: { id: row.id },
            data: { played, won, drawn, lost, goalsFor, goalsAgainst, points },
          });
        }
      }
      await tx.match.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          scoreFor: input.scoreFor,
          scoreAgainst: input.scoreAgainst,
          playerOfMatchId: input.playerOfMatchId ?? null,
          note: input.note || null,
        },
      });
      await tx.matchScorer.deleteMany({ where: { matchId: id } });
      await tx.matchScorer.createMany({
        data: input.scorers.map((s) => ({
          clubId: user.clubId,
          matchId: id,
          playerId: s.playerId,
          points: s.points,
          goals: 0,
        })),
      });
      // The table is read after its lock, so two results saved together both count.
    }, { isolationLevel: 'ReadCommitted' });

    const word =
      input.scoreFor > input.scoreAgainst ? 'Won' : input.scoreFor < input.scoreAgainst ? 'Lost' : 'Drew';
    const headline = `${word} ${input.scoreFor}–${input.scoreAgainst} vs ${match.opponent}`;
    await this.tellTeam(user.clubId, match.teamId, {
      type: 'MATCH_RESULT',
      title: headline,
      body: input.note || 'See the updated league table',
      deepLink: '/standings',
    });
    const table = league ? await this.members.leagueOf(user.clubId, match.teamId) : null;
    return { headline, round: match.round, position: table?.position ?? null };
  }

}


import { Injectable } from '@nestjs/common';
import { ageOn, AuthUser, CreateRegistrationInput, ErrorCodes, ReviewInput } from '@sportex/shared';
import { ClockService } from '../clock/clock.service';
import { conflict, invalid, notFound } from '../common/errors';
import { assertCanActFor, requireMember, requireStaff } from '../common/members.access';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { teamFits } from '../sports/age-groups';

const inTeam = () =>
  conflict('This member is already registered in the team', ErrorCodes.ALREADY_IN_TEAM);
const teamFull = () =>
  conflict('This team is full. Choose another age group or sport.', ErrorCodes.TEAM_FULL);

@Injectable()
export class RegistrationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly clock: ClockService,
  ) {}

  async create(user: AuthUser, input: CreateRegistrationInput) {
    const memberId = input.memberId ?? requireMember(user);
    await assertCanActFor(this.prisma, user, [memberId]);
    const [team, member, today] = await Promise.all([
      this.prisma.team.findFirst({
        where: { id: input.teamId, clubId: user.clubId },
        include: { players: { where: { status: 'ACTIVE' }, select: { memberId: true } } },
      }),
      this.prisma.member.findFirst({ where: { id: memberId, clubId: user.clubId, deletedAt: null } }),
      this.clock.today(user.clubId),
    ]);
    if (!team) throw notFound('Team');
    if (!member) throw notFound('Member');
    if (team.players.some((p) => p.memberId === memberId)) throw inTeam();
    if (team.players.length >= team.capacity) throw teamFull();
    if (ageOn(member.birthDate, today) < 18 && !input.guardianConsent) {
      throw invalid('A parent or guardian must agree for a player under 18', 'guardianConsent');
    }
    const pending = await this.prisma.teamRegistration.findFirst({
      where: { teamId: team.id, memberId, status: 'PENDING' },
    });
    if (pending) return this.getOne(user, pending.id);

    const created = await this.prisma.teamRegistration.create({
      data: {
        clubId: user.clubId,
        teamId: team.id,
        memberId,
        requestedByUserId: user.id,
        guardianConsent: input.guardianConsent ?? false,
      },
    });
    await this.notifications.createForUser({
      clubId: user.clubId,
      userId: user.id,
      type: 'REGISTRATION_SENT',
      title: 'Registration request sent',
      body: `${member.fullName}, ${team.name}. The sports team will review it.`,
      deepLink: `/register/status/${created.id}`,
    });
    await this.notifications.notifyRole('ADMIN', {
      clubId: user.clubId,
      type: 'REGISTRATION_REVIEW',
      title: 'New team registration',
      body: `${member.fullName} would like to join ${team.name}`,
      deepLink: '/registrations',
    });
    return this.getOne(user, created.id);
  }

  async listMine(user: AuthUser) {
    const items = await this.prisma.teamRegistration.findMany({
      where: { clubId: user.clubId, requestedByUserId: user.id },
      include: { team: { include: { sport: true } }, member: true },
      orderBy: { createdAt: 'desc' },
    });
    return { items: items.map(view) };
  }

  async getOne(user: AuthUser, id: string) {
    const row = await this.prisma.teamRegistration.findFirst({
      where: { id, clubId: user.clubId, requestedByUserId: user.id },
      include: { team: { include: { sport: true } }, member: true },
    });
    if (!row) throw notFound('Registration');
    return view(row);
  }

  async listForReview(user: AuthUser, status: 'PENDING' | 'APPROVED' | 'REJECTED') {
    const rows = await this.prisma.teamRegistration.findMany({
      where: { clubId: user.clubId, status },
      include: {
        team: {
          include: { sport: true, _count: { select: { players: { where: { status: 'ACTIVE' } } } } },
        },
        member: true,
      },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    return {
      items: rows.map((r) => ({
        ...view(r),
        ageGroupMatches: teamFits(r.team, r.member.birthDate),
        activePlayers: r.team._count.players,
        capacity: r.team.capacity,
        guardianConsent: r.guardianConsent,
      })),
    };
  }

  async review(user: AuthUser, id: string, input: ReviewInput) {
    const reviewerId = requireStaff(user);
    const row = await this.prisma.$transaction(async (tx) => {
      const found = await tx.teamRegistration.findFirst({
        where: { id, clubId: user.clubId },
        include: { team: true, member: true },
      });
      if (!found) throw notFound('Registration');
      // Approvals for one team run one after the other, so the last place is given once.
      await tx.$queryRaw`SELECT id FROM teams WHERE id = ${found.teamId} FOR UPDATE`;
      const claimed = await tx.teamRegistration.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status: input.decision,
          reviewerId,
          reviewNote: input.note,
          reviewedAt: new Date(),
        },
      });
      if (claimed.count === 0) throw conflict('This request was already reviewed');
      if (input.decision === 'APPROVED') {
        const players = await tx.teamPlayer.findMany({ where: { teamId: found.teamId } });
        const active = players.filter((p) => p.status === 'ACTIVE');
        if (active.some((p) => p.memberId === found.memberId)) throw inTeam();
        if (active.length >= found.team.capacity) throw teamFull();
        const used = new Set(active.map((p) => p.jerseyNumber));
        let jerseyNumber = 1;
        while (used.has(jerseyNumber)) jerseyNumber++;
        await tx.teamPlayer.upsert({
          where: { teamId_memberId: { teamId: found.teamId, memberId: found.memberId } },
          create: {
            clubId: user.clubId,
            teamId: found.teamId,
            memberId: found.memberId,
            jerseyNumber,
          },
          update: { status: 'ACTIVE', jerseyNumber, joinedAt: new Date() },
        });
        if (found.guardianConsent) {
          await tx.member.updateMany({
            where: { id: found.memberId, guardianConsentAt: null },
            data: { guardianConsentAt: new Date() },
          });
        }
      }
      return found;
      // Reads after the lock must see what the previous approval saved, not an older snapshot.
    }, { isolationLevel: 'ReadCommitted' });
    const approved = input.decision === 'APPROVED';
    await this.notifications.createForUser({
      clubId: user.clubId,
      userId: row.requestedByUserId,
      type: approved ? 'REGISTRATION_APPROVED' : 'REGISTRATION_REJECTED',
      title: approved ? 'Registration approved' : 'Registration not approved',
      body: approved
        ? `${row.member.fullName} is now in ${row.team.name}`
        : `${row.member.fullName}, ${row.team.name}.${input.note ? ` ${input.note}` : ''}`,
      deepLink: `/register/status/${id}`,
    });
    return { ok: true };
  }
}

function view(r: {
  id: string;
  status: string;
  reviewNote: string | null;
  createdAt: Date;
  team: { id: string; name: string; ageGroup: string; sport: { name: string } };
  member: { id: string; fullName: string; membershipNo: string; birthDate: Date };
}) {
  return {
    id: r.id,
    status: r.status,
    note: r.reviewNote,
    createdAt: r.createdAt,
    teamName: r.team.name,
    ageGroup: r.team.ageGroup,
    sportName: r.team.sport.name,
    memberName: r.member.fullName,
    membershipNo: r.member.membershipNo,
    birthDate: r.member.birthDate.toISOString().slice(0, 10),
  };
}

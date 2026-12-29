import { Injectable } from '@nestjs/common';
import {
  ageOn, AuthUser, fmtDay, RecoverySections, SavePlanInput, ymd, ymdOf, dateOnly,
} from '@sportex/shared';
import type { Prisma } from '../../generated/prisma/client';
import { ClockService } from '../clock/clock.service';
import { conflict, forbidden, invalid, notFound } from '../common/errors';
import { holdsOf, requireMember, requireStaff } from '../common/members.access';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

const ADULT = 18;
const tickKey = (key: string, n: number) => `${key}#${n}`;

/**
 * The only place that reads medical text. Three people may see it: the club doctor, the player,
 * and a verified parent while the player is under 18. Every read is written to the audit log.
 */
@Injectable()
export class MedicalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: ClockService,
    private readonly notifications: NotificationsService,
  ) {}

  private audit(user: AuthUser, action: string, resourceType: string, resourceId: string) {
    return this.prisma.auditLog.create({
      data: { clubId: user.clubId, actorUserId: user.id, action, resourceType, resourceId },
    });
  }

  // Player and parent

  /** The member whose medical data the caller may open. */
  async subject(user: AuthUser, memberId?: string) {
    const own = requireMember(user);
    if (!memberId || memberId === own) return own;
    const today = await this.clock.today(user.clubId);
    const link = await this.prisma.familyLink.findFirst({
      where: {
        clubId: user.clubId,
        ownerMemberId: own,
        memberId,
        relation: 'CHILD',
        guardianVerifiedAt: { not: null },
      },
      include: { member: true },
    });
    if (!link || ageOn(link.member.birthDate, today) >= ADULT) {
      throw forbidden('Medical details are private to the player and the doctor');
    }
    return memberId;
  }

  private async plan(user: AuthUser, planId: string) {
    const plan = await this.prisma.recoveryPlan.findFirst({
      where: { id: planId, clubId: user.clubId, sentAt: { not: null } },
      include: { player: { include: { member: true } }, doctor: true },
    });
    if (!plan) throw notFound('Recovery plan');
    await this.subject(user, plan.player.memberId);
    return plan;
  }

  async recovery(user: AuthUser, memberId?: string) {
    const subject = await this.subject(user, memberId);
    const { clubId } = user;
    const [tz, today, member, players, links] = await Promise.all([
      this.clock.tz(clubId),
      this.clock.today(clubId),
      this.prisma.member.findUniqueOrThrow({ where: { id: subject } }),
      this.prisma.teamPlayer.findMany({ where: { clubId, memberId: subject } }),
      this.prisma.familyLink.findMany({
        where: {
          clubId,
          ownerMemberId: requireMember(user),
          relation: 'CHILD',
          guardianVerifiedAt: { not: null },
        },
        include: { member: true },
      }),
    ]);
    const ids = players.map((p) => p.id);
    const [holds, plans] = await Promise.all([
      holdsOf(this.prisma, clubId, ids),
      this.prisma.recoveryPlan.findMany({
        where: { clubId, playerId: { in: ids }, sentAt: { not: null } },
        orderBy: { sentAt: 'desc' },
        include: {
          doctor: { select: { fullName: true } },
          medicalCase: { include: { injuryReport: true } },
          acknowledgements: { orderBy: { acknowledgedAt: 'desc' }, take: 1 },
          questions: { orderBy: { createdAt: 'asc' } },
          checklistTicks: { where: { day: dateOnly(today) } },
        },
      }),
    ]);
    await this.audit(user, 'MEDICAL_READ', 'Member', subject);
    const active = plans.find((p) => p.medicalCase.status !== 'CLEARED');
    const pastByCase = new Map(
      plans.filter((p) => p.medicalCase.status === 'CLEARED').reverse().map((p) => [p.medicalCaseId, p]),
    );
    const cleared = await this.prisma.clearance.findMany({
      where: { clubId, playerId: { in: ids }, status: 'CLEARED' },
      orderBy: { issuedAt: 'asc' },
    });
    return {
      memberId: subject,
      fullName: member.fullName,
      today,
      onHold: [...holds.values()].some((h) => h.status === 'MEDICAL_HOLD'),
      children: links
        .filter((l) => ageOn(l.member.birthDate, today) < ADULT)
        .map((l) => ({ memberId: l.memberId, fullName: l.member.fullName })),
      plan: active ? this.view(active, today) : null,
      past: [...pastByCase.values()].reverse().map((p) => {
        const done = cleared.find((c) => c.playerId === p.playerId && c.issuedAt >= p.sentAt!);
        return {
          id: p.id,
          title: p.title,
          doctorName: p.doctor.fullName,
          day: ymdOf(p.sentAt!, tz),
          clearedOn: done ? ymdOf(done.issuedAt, tz) : null,
        };
      }),
    };
  }

  private view(
    p: Prisma.RecoveryPlanGetPayload<{
      include: {
        doctor: { select: { fullName: true } };
        medicalCase: { include: { injuryReport: true } };
        acknowledgements: true;
        questions: true;
        checklistTicks: true;
      };
    }>,
    today: string,
  ) {
    const sections = p.sections as unknown as RecoverySections;
    const ticks = new Set(p.checklistTicks.map((t) => t.itemKey));
    const checklist = sections.checklist.map((item) => {
      const times = item.times ?? 1;
      const count = Array.from({ length: times }, (_, i) => tickKey(item.key, i + 1)).filter((k) =>
        ticks.has(k),
      ).length;
      return { ...item, times, count, locked: Boolean(item.from && item.from > today) };
    });
    return {
      id: p.id,
      title: p.title,
      diagnosis: p.medicalCase.diagnosis,
      doctorName: p.doctor.fullName,
      sentAt: p.sentAt!,
      nextCheckupAt: p.nextCheckupAt,
      happenedAt: p.medicalCase.injuryReport.occurredAt,
      happenedDuring: p.medicalCase.injuryReport.sessionTitle,
      confirmedAt: p.acknowledgements[0]?.acknowledgedAt ?? null,
      sections: { ...sections, checklist },
      questions: p.questions.map((q) => ({
        id: q.id,
        question: q.question,
        answer: q.answer,
        createdAt: q.createdAt,
      })),
    };
  }

  async tick(user: AuthUser, planId: string, key: string, count: number) {
    const plan = await this.plan(user, planId);
    const today = await this.clock.today(user.clubId);
    const item = (plan.sections as unknown as RecoverySections).checklist.find((c) => c.key === key);
    if (!item) throw notFound('Checklist item');
    if (item.from && item.from > today) throw conflict(`This starts on ${fmtDay(item.from)}`);
    const day = dateOnly(today);
    const wanted = Math.min(count, item.times ?? 1);
    await this.prisma.$transaction([
      this.prisma.recoveryChecklistTick.deleteMany({
        where: { recoveryPlanId: planId, day, itemKey: { startsWith: `${key}#` } },
      }),
      this.prisma.recoveryChecklistTick.createMany({
        data: Array.from({ length: wanted }, (_, i) => ({
          clubId: user.clubId,
          recoveryPlanId: planId,
          itemKey: tickKey(key, i + 1),
          day,
        })),
      }),
    ]);
    return { ok: true, count: wanted };
  }

  async confirm(user: AuthUser, planId: string) {
    const plan = await this.plan(user, planId);
    const before = await this.prisma.recoveryAcknowledgement.findFirst({
      where: { recoveryPlanId: planId },
    });
    if (before) return { confirmedAt: before.acknowledgedAt };
    const ack = await this.prisma.recoveryAcknowledgement.create({
      data: {
        clubId: user.clubId,
        recoveryPlanId: planId,
        playerId: plan.playerId,
        acknowledgedById: user.id,
      },
    });
    await this.notifications.createForUser({
      clubId: user.clubId,
      userId: plan.doctor.userId,
      type: 'MEDICAL_CONFIRMED',
      title: 'Recovery plan confirmed',
      body: `${plan.player.member.fullName} read and understood the plan`,
      deepLink: `/doctor/${plan.medicalCaseId}`,
    });
    return { confirmedAt: ack.acknowledgedAt };
  }

  async ask(user: AuthUser, planId: string, question: string) {
    const plan = await this.plan(user, planId);
    const saved = await this.prisma.recoveryQuestion.create({
      data: { clubId: user.clubId, recoveryPlanId: planId, askedById: user.id, question },
    });
    await this.notifications.createForUser({
      clubId: user.clubId,
      userId: plan.doctor.userId,
      type: 'MEDICAL_QUESTION',
      title: 'New question about a recovery plan',
      body: `From ${plan.player.member.fullName}`,
      deepLink: `/doctor/${plan.medicalCaseId}`,
    });
    return { id: saved.id };
  }

  // Doctor

  async inbox(user: AuthUser) {
    const cases = await this.prisma.medicalCase.findMany({
      where: { clubId: user.clubId },
      include: {
        injuryReport: { include: { coach: { select: { fullName: true } } } },
        player: { include: { member: true, team: true } },
        recoveryPlans: {
          orderBy: { createdAt: 'desc' },
          include: { questions: { where: { answer: null }, select: { id: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    await this.audit(user, 'MEDICAL_LIST', 'MedicalCase', 'inbox');
    return {
      items: cases.map((c) => ({
        id: c.id,
        status: c.status,
        playerName: c.player.member.fullName,
        teamName: c.player.team.name,
        bodyArea: c.injuryReport.bodyArea,
        side: c.injuryReport.side,
        painLevel: c.injuryReport.painLevel,
        severity: c.injuryReport.severity,
        coachName: c.injuryReport.coach.fullName,
        occurredAt: c.injuryReport.occurredAt,
        planSent: c.recoveryPlans.some((p) => p.sentAt),
        openQuestions: c.recoveryPlans.reduce((sum, p) => sum + p.questions.length, 0),
      })),
    };
  }

  private async case(user: AuthUser, id: string) {
    const found = await this.prisma.medicalCase.findFirst({
      where: { id, clubId: user.clubId },
      include: {
        injuryReport: { include: { coach: { select: { fullName: true } } } },
        player: { include: { member: true, team: { include: { coach: true } } } },
        recoveryPlans: {
          orderBy: { createdAt: 'desc' },
          include: { questions: { orderBy: { createdAt: 'asc' } }, acknowledgements: true },
        },
      },
    });
    if (!found) throw notFound('Case');
    return found;
  }

  async getCase(user: AuthUser, id: string) {
    const c = await this.case(user, id);
    const holds = await holdsOf(this.prisma, user.clubId, [c.playerId]);
    const today = await this.clock.today(user.clubId);
    await this.audit(user, 'MEDICAL_READ', 'MedicalCase', id);
    const [plan] = c.recoveryPlans;
    return {
      id: c.id,
      status: c.status,
      playerId: c.playerId,
      playerName: c.player.member.fullName,
      birthDate: ymd(c.player.member.birthDate),
      age: ageOn(c.player.member.birthDate, today),
      teamName: c.player.team.name,
      onHold: holds.get(c.playerId)?.status === 'MEDICAL_HOLD',
      report: {
        bodyArea: c.injuryReport.bodyArea,
        side: c.injuryReport.side,
        painLevel: c.injuryReport.painLevel,
        severity: c.injuryReport.severity,
        description: c.injuryReport.description,
        occurredAt: c.injuryReport.occurredAt,
        sessionTitle: c.injuryReport.sessionTitle,
        coachName: c.injuryReport.coach.fullName,
      },
      diagnosis: c.diagnosis,
      plan: plan
        ? {
            id: plan.id,
            sections: plan.sections as unknown as RecoverySections,
            nextCheckupAt: plan.nextCheckupAt,
            sentAt: plan.sentAt,
            confirmedAt: plan.acknowledgements[0]?.acknowledgedAt ?? null,
          }
        : null,
      questions: c.recoveryPlans.flatMap((p) =>
        p.questions.map((q) => ({
          id: q.id,
          question: q.question,
          answer: q.answer,
          createdAt: q.createdAt,
        })),
      ),
    };
  }

  /** An unsent draft is edited in place. After sending, every change becomes a new version. */
  async savePlan(user: AuthUser, caseId: string, input: SavePlanInput) {
    const doctorId = requireStaff(user);
    const c = await this.case(user, caseId);
    if (c.status === 'CLEARED') throw conflict('This case is closed');
    if (input.sections.returnDate < input.sections.startDate) {
      throw invalid('The return date must be after the start', 'sections.returnDate');
    }
    const data = {
      doctorId,
      title: input.diagnosis.slice(0, 190),
      sections: input.sections as unknown as Prisma.InputJsonValue,
      nextCheckupAt: input.nextCheckupAt ? new Date(input.nextCheckupAt) : null,
      sentAt: input.send ? new Date() : null,
    };
    const [latest] = c.recoveryPlans;
    await this.prisma.$transaction(async (tx) => {
      if (latest && !latest.sentAt) {
        await tx.recoveryPlan.update({ where: { id: latest.id }, data });
      } else {
        await tx.recoveryPlan.create({
          data: { ...data, clubId: user.clubId, medicalCaseId: caseId, playerId: c.playerId },
        });
      }
      await tx.medicalCase.update({
        where: { id: caseId },
        data: { diagnosis: input.diagnosis, doctorId, ...(input.send ? { status: 'ACTIVE' } : {}) },
      });
      if (input.send) {
        await tx.injuryReport.update({
          where: { id: c.injuryReportId },
          data: { status: 'IN_REVIEW' },
        });
      }
    });
    await this.audit(user, input.send ? 'MEDICAL_PLAN_SENT' : 'MEDICAL_PLAN_SAVED', 'MedicalCase', caseId);
    if (input.send) {
      await this.tellFamily(user.clubId, c.player.memberId, {
        type: 'MEDICAL_PLAN',
        title: 'Your recovery plan is ready',
        body: `${user.fullName} sent a recovery plan for ${c.player.member.fullName}`,
        deepLink: '/recovery',
      });
    }
    return this.getCase(user, caseId);
  }

  /** The player, and the verified parents while the player is a minor. */
  async tellFamily(
    clubId: string,
    memberId: string,
    note: { type: string; title: string; body: string; deepLink: string },
  ) {
    const today = await this.clock.today(clubId);
    const member = await this.prisma.member.findUniqueOrThrow({
      where: { id: memberId },
      include: {
        memberFamilyLinks: {
          where: { relation: 'CHILD', guardianVerifiedAt: { not: null } },
          include: { ownerMember: true },
        },
      },
    });
    const parents =
      ageOn(member.birthDate, today) < ADULT
        ? member.memberFamilyLinks.map((l) => l.ownerMember.userId)
        : [];
    const own = member.userId;
    await this.notifications.createMany(
      [...new Set([own, ...parents])].flatMap((userId) =>
        userId
          ? [
              {
                clubId,
                userId,
                ...note,
                deepLink:
                  userId === own
                    ? note.deepLink
                    : `${note.deepLink}${note.deepLink.includes('?') ? '&' : '?'}memberId=${memberId}`,
              },
            ]
          : [],
      ),
    );
  }

  async listPlayers(user: AuthUser) {
    const players = await this.prisma.teamPlayer.findMany({
      where: { clubId: user.clubId, status: 'ACTIVE' },
      include: { member: { select: { fullName: true } }, team: { select: { name: true } } },
      orderBy: [{ teamId: 'asc' }, { jerseyNumber: 'asc' }],
      take: 1000,
    });
    const holds = await holdsOf(this.prisma, user.clubId, players.map((p) => p.id));
    return {
      items: players.map((p) => ({
        playerId: p.id,
        fullName: p.member.fullName,
        teamName: p.team.name,
        jerseyNumber: p.jerseyNumber,
        status: holds.get(p.id)?.status ?? 'CLEARED',
        since: holds.get(p.id)?.issuedAt ?? null,
      })),
    };
  }

  async setClearance(
    user: AuthUser,
    playerId: string,
    input: { status: 'CLEARED' | 'MEDICAL_HOLD'; note?: string },
  ) {
    const doctorId = requireStaff(user);
    const player = await this.prisma.teamPlayer.findFirst({
      where: { id: playerId, clubId: user.clubId },
      include: { member: true, team: { include: { coach: true } } },
    });
    if (!player) throw notFound('Player');
    const cleared = input.status === 'CLEARED';
    await this.prisma.$transaction(async (tx) => {
      await tx.clearance.create({
        data: { clubId: user.clubId, playerId, doctorId, status: input.status, note: input.note },
      });
      if (cleared) {
        await tx.injuryReport.updateMany({
          where: { playerId, status: { not: 'RESOLVED' } },
          data: { status: 'RESOLVED' },
        });
        await tx.medicalCase.updateMany({
          where: { playerId, status: { not: 'CLEARED' } },
          data: { status: 'CLEARED' },
        });
      }
    });
    await this.audit(user, `MEDICAL_${input.status}`, 'TeamPlayer', playerId);
    const name = player.member.fullName;
    await this.tellFamily(user.clubId, player.memberId, {
      type: cleared ? 'MEDICAL_CLEARED' : 'MEDICAL_HOLD',
      title: cleared ? 'Cleared to train' : 'Medical hold',
      body: cleared ? `${name} can train and play again` : `${name} should not train for now`,
      deepLink: '/recovery',
    });
    if (player.team.coach) {
      // The coach learns the status and nothing else.
      await this.notifications.createForUser({
        clubId: user.clubId,
        userId: player.team.coach.userId,
        type: 'CLEARANCE_CHANGED',
        title: cleared ? 'Player cleared to train' : 'Player on medical hold',
        body: `${name}, ${player.team.name}`,
        deepLink: `/coach/players/${playerId}`,
      });
    }
    return { ok: true, status: input.status };
  }

  async answer(user: AuthUser, questionId: string, answer: string) {
    const q = await this.prisma.recoveryQuestion.findFirst({
      where: { id: questionId, clubId: user.clubId },
      include: { askedBy: { include: { member: true } }, recoveryPlan: { include: { player: true } } },
    });
    if (!q) throw notFound('Question');
    await this.prisma.recoveryQuestion.update({
      where: { id: questionId },
      data: { answer, answeredById: requireStaff(user), answeredAt: new Date() },
    });
    const subject = q.recoveryPlan.player.memberId;
    await this.notifications.createForUser({
      clubId: user.clubId,
      userId: q.askedById,
      type: 'MEDICAL_ANSWER',
      title: 'The doctor answered your question',
      body: 'Open My recovery to read it',
      deepLink: q.askedBy.member?.id === subject ? '/recovery' : `/recovery?memberId=${subject}`,
    });
    return { ok: true };
  }
}

import {
  Controller, Get, HttpStatus, Injectable, Module, Param, Post, UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  addDays, ageOn, AuthUser, CreateVisitorInput, CreateVisitorSchema, dateOnly, ErrorCodes,
  fmtDay, fmtLong, QrTokenSchema, ReviewInput, ymd, zonedToUtc,
} from '@sportex/shared';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { ClockService, refCode } from '../clock/clock.service';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { ZBody } from '../common/decorators/zbody.decorator';
import { conflict, invalid, notFound } from '../common/errors';
import { AppException } from '../common/exceptions/app.exception';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { requireMember, requireStaff } from '../common/members.access';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

export const INVITE_AHEAD_DAYS = 30;
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
const refuse = (code: string, message: string) =>
  new AppException(code, message, HttpStatus.CONFLICT);

/** Is a pass good right now? Returns the reason when it is not. */
export function passProblem(
  pass: { scannedAt: Date | null; expiresAt: Date },
  invite: { status: string; visitDate: Date },
  today: string,
  now = new Date(),
): { code: string; message: string } | null {
  if (invite.status === 'CANCELLED') {
    return { code: ErrorCodes.QR_CANCELLED, message: 'The member cancelled this invitation' };
  }
  if (pass.scannedAt || invite.status === 'COMPLETED') {
    return { code: ErrorCodes.QR_USED, message: 'This invitation was already used' };
  }
  if (invite.status !== 'APPROVED') {
    return { code: ErrorCodes.QR_INVALID, message: 'This invitation is not approved' };
  }
  if (ymd(invite.visitDate) !== today || pass.expiresAt <= now) {
    return {
      code: ErrorCodes.QR_WRONG_DAY,
      message: `This invitation is only valid on ${fmtLong(ymd(invite.visitDate))}`,
    };
  }
  return null;
}

@Injectable()
export class VisitorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
    private readonly clock: ClockService,
  ) {}

  /** The signature is derived from the pass, so only a hash has to be stored. */
  private tokenOf(pass: { id: string; expiresAt: Date }) {
    const body = `${pass.id}.${pass.expiresAt.getTime()}`;
    const signature = createHmac('sha256', this.config.getOrThrow<string>('QR_SIGNING_SECRET'))
      .update(body)
      .digest('base64url');
    return `${body}.${signature}`;
  }

  async create(user: AuthUser, input: CreateVisitorInput) {
    const memberId = requireMember(user);
    const today = await this.clock.today(user.clubId);
    if (input.visitDate < today || input.visitDate > addDays(today, INVITE_AHEAD_DAYS)) {
      throw invalid(`Choose a day within the next ${INVITE_AHEAD_DAYS} days`, 'visitDate');
    }
    if (input.visitorBirthDate > today) throw invalid('Enter a real birth date', 'visitorBirthDate');
    const membership = await this.prisma.membership.findFirst({
      where: { memberId, status: 'ACTIVE', endDate: { gte: dateOnly(input.visitDate) } },
    });
    if (!membership) throw conflict('Your membership must be active on the day of the visit');

    const invite = await this.prisma.visitorInvite.create({
      data: {
        clubId: user.clubId,
        memberId,
        refCode: refCode('VIS', today),
        visitorName: input.visitorName,
        visitorNameAr: input.visitorNameAr || null,
        visitorBirthDate: dateOnly(input.visitorBirthDate),
        visitorAge: ageOn(input.visitorBirthDate, input.visitDate),
        visitorPhone: input.visitorPhone,
        visitDate: dateOnly(input.visitDate),
      },
    });
    await this.notifications.createForUser({
      clubId: user.clubId,
      userId: user.id,
      type: 'VISITOR_SENT',
      title: 'Visitor request sent',
      body: `${invite.visitorName}, ${fmtDay(input.visitDate)}. Waiting for the club admin.`,
      deepLink: `/visitors/${invite.id}`,
    });
    await this.notifications.notifyRole('ADMIN', {
      clubId: user.clubId,
      type: 'VISITOR_REVIEW',
      title: 'New visitor request',
      body: `${user.fullName} invites ${invite.visitorName} on ${fmtDay(input.visitDate)}`,
      deepLink: '/visitors',
    });
    return this.getMine(user, invite.id);
  }

  async listMine(user: AuthUser) {
    const items = await this.prisma.visitorInvite.findMany({
      where: { clubId: user.clubId, memberId: requireMember(user) },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return {
      items: items.map((i) => ({
        id: i.id,
        refCode: i.refCode,
        visitorName: i.visitorName,
        visitDate: ymd(i.visitDate),
        status: i.status,
      })),
    };
  }

  async getMine(user: AuthUser, id: string) {
    const invite = await this.prisma.visitorInvite.findFirst({
      where: { id, clubId: user.clubId, memberId: requireMember(user) },
      include: { pass: true, member: true },
    });
    if (!invite) throw notFound('Invitation');
    const membership = await this.prisma.membership.findFirst({
      where: { memberId: invite.memberId },
      orderBy: { endDate: 'desc' },
    });
    const usable = invite.pass && invite.status === 'APPROVED' && !invite.pass.scannedAt;
    const token = usable ? this.tokenOf(invite.pass!) : null;
    return {
      id: invite.id,
      refCode: invite.refCode,
      status: invite.status,
      visitorName: invite.visitorName,
      visitorNameAr: invite.visitorNameAr,
      visitorBirthDate: invite.visitorBirthDate ? ymd(invite.visitorBirthDate) : null,
      visitDate: ymd(invite.visitDate),
      reviewNote: invite.reviewNote,
      memberName: invite.member.fullName,
      membershipNo: invite.member.membershipNo,
      membershipValidUntil: membership ? ymd(membership.endDate) : null,
      scannedAt: invite.pass?.scannedAt ?? null,
      qrToken: token,
      shareUrl: token
        ? `${this.config.get('CONSOLE_PUBLIC_URL', 'http://localhost:3000')}/pass/${token}`
        : null,
    };
  }

  async cancel(user: AuthUser, id: string) {
    const invite = await this.getMine(user, id);
    const today = await this.clock.today(user.clubId);
    if (invite.visitDate < today) throw conflict('The day of the visit has passed');
    const done = await this.prisma.visitorInvite.updateMany({
      where: { id, status: { in: ['PENDING', 'APPROVED'] } },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    });
    if (done.count === 0) throw conflict('This invitation can no longer be cancelled');
    await this.notifications.createForUser({
      clubId: user.clubId,
      userId: user.id,
      type: 'VISITOR_CANCELLED',
      title: 'Invitation cancelled',
      body: `${invite.visitorName}, ${fmtDay(invite.visitDate)}`,
      deepLink: `/visitors/${id}`,
    });
    return this.getMine(user, id);
  }

  async listForReview(user: AuthUser, status: 'PENDING' | 'APPROVED' | 'REJECTED') {
    const items = await this.prisma.visitorInvite.findMany({
      where: { clubId: user.clubId, status },
      include: { member: { select: { fullName: true, membershipNo: true } } },
      orderBy: { visitDate: 'asc' },
      take: 200,
    });
    return {
      items: items.map((i) => ({
        id: i.id,
        refCode: i.refCode,
        status: i.status,
        visitorName: i.visitorName,
        visitorAge: i.visitorAge,
        visitorPhone: i.visitorPhone,
        visitDate: ymd(i.visitDate),
        memberName: i.member.fullName,
        membershipNo: i.member.membershipNo,
      })),
    };
  }

  async review(user: AuthUser, id: string, input: ReviewInput) {
    const reviewerId = requireStaff(user);
    const [tz, today] = await Promise.all([this.clock.tz(user.clubId), this.clock.today(user.clubId)]);
    const invite = await this.prisma.visitorInvite.findFirst({ where: { id, clubId: user.clubId } });
    if (!invite) throw notFound('Invitation');
    const approved = input.decision === 'APPROVED';
    const day = ymd(invite.visitDate);
    if (approved && day < today) throw conflict('The day of the visit has passed');
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.visitorInvite.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status: input.decision,
          reviewerId,
          reviewNote: input.note,
          reviewedAt: new Date(),
        },
      });
      if (claimed.count === 0) throw conflict('This invitation was already reviewed or cancelled');
      if (approved) {
        const pass = { id: randomUUID(), expiresAt: zonedToUtc(addDays(day, 1), 0, 0, tz) };
        await tx.visitorPass.create({
          data: {
            ...pass,
            clubId: user.clubId,
            inviteId: id,
            qrTokenHash: sha256(this.tokenOf(pass)),
          },
        });
      }
    });
    await this.notifications.notifyMember(invite.memberId, {
      clubId: user.clubId,
      type: approved ? 'VISITOR_APPROVED' : 'VISITOR_REJECTED',
      title: approved ? 'Visitor pass is ready' : 'Visit date not approved',
      body: approved
        ? `${invite.visitorName}: show the QR at the gate on ${fmtDay(day)}`
        : (input.note ?? 'Please choose another date'),
      deepLink: `/visitors/${id}`,
    });
    return { ok: true };
  }

  private async find(token: string, clubId?: string) {
    const [id, expires] = token.split('.');
    const expected = Buffer.from(this.tokenOf({ id: id ?? '', expiresAt: new Date(Number(expires) || 0) }));
    const given = Buffer.from(token);
    const bad = () => refuse(ErrorCodes.QR_INVALID, 'This is not a valid Sportex invitation');
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw bad();
    const pass = await this.prisma.visitorPass.findFirst({
      where: { id, qrTokenHash: sha256(token), ...(clubId ? { clubId } : {}) },
      include: { invite: { include: { member: true } }, club: true },
    });
    if (!pass) throw bad();
    return pass;
  }

  private view(pass: Awaited<ReturnType<VisitorsService['find']>>) {
    return {
      refCode: pass.invite.refCode,
      visitorName: pass.invite.visitorName,
      visitorNameAr: pass.invite.visitorNameAr,
      visitDate: ymd(pass.invite.visitDate),
      memberName: pass.invite.member.fullName,
    };
  }

  /** What the gate sees after a scan. Nothing is used up yet. */
  async check(user: AuthUser, token: string) {
    const pass = await this.find(token, user.clubId);
    const problem = passProblem(pass, pass.invite, await this.clock.today(user.clubId));
    if (problem) throw refuse(problem.code, problem.message);
    return {
      ...this.view(pass),
      visitorAge: pass.invite.visitorAge,
      membershipNo: pass.invite.member.membershipNo,
    };
  }

  async admit(user: AuthUser, token: string) {
    const visitor = await this.check(user, token);
    const pass = await this.find(token, user.clubId);
    await this.prisma.$transaction(async (tx) => {
      // Only one scan can win, and only while the invitation is still approved.
      const invite = await tx.visitorInvite.updateMany({
        where: { id: pass.inviteId, status: 'APPROVED' },
        data: { status: 'COMPLETED' },
      });
      const used = await tx.visitorPass.updateMany({
        where: { id: pass.id, scannedAt: null },
        data: { scannedAt: new Date(), scannedById: requireStaff(user) },
      });
      if (invite.count === 0 || used.count === 0) {
        throw refuse(ErrorCodes.QR_USED, 'This invitation was already used');
      }
    });
    await this.notifications.notifyMember(pass.invite.memberId, {
      clubId: user.clubId,
      type: 'VISITOR_ARRIVED',
      title: 'Your visitor has arrived',
      body: `${pass.invite.visitorName} entered the club`,
      deepLink: `/visitors/${pass.inviteId}`,
    });
    return visitor;
  }

  /** The page behind "Share link". It shows no phone number, birth date or member ID. */
  async publicPass(token: string) {
    const pass = await this.find(token);
    const problem = passProblem(pass, pass.invite, ymd(pass.invite.visitDate));
    return { ...this.view(pass), clubName: pass.club.name, valid: !problem, problem };
  }
}

@ApiTags('visitors')
@Controller('visitors')
export class VisitorsController {
  constructor(private readonly visitors: VisitorsService) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser() user: AuthUser, @ZBody(CreateVisitorSchema) body: CreateVisitorInput) {
    return this.visitors.create(user, body);
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  list(@CurrentUser() user: AuthUser) {
    return this.visitors.listMine(user);
  }

  @Get('pass/:token')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  publicPass(@Param('token') token: string) {
    return this.visitors.publicPass(token);
  }

  @Post('gate/check')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('GATE', 'ADMIN')
  check(@CurrentUser() user: AuthUser, @ZBody(QrTokenSchema) body: { token: string }) {
    return this.visitors.check(user, body.token);
  }

  @Post('gate/admit')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('GATE', 'ADMIN')
  admit(@CurrentUser() user: AuthUser, @ZBody(QrTokenSchema) body: { token: string }) {
    return this.visitors.admit(user, body.token);
  }

  @Get(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.visitors.getMine(user, id);
  }

  @Post(':id/cancel')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.visitors.cancel(user, id);
  }
}

@Module({
  controllers: [VisitorsController],
  providers: [VisitorsService],
  exports: [VisitorsService],
})
export class VisitorsModule {}

import {
  Controller, Get, Headers, Injectable, Module, Param, Post, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ageOn, AuthUser, ErrorCodes, RenewMembershipInput, RenewMembershipSchema, ReviewInput,
  SwitchMembershipInput, SwitchMembershipSchema, ymd,
} from '@sportex/shared';
import { randomUUID } from 'crypto';
import { ClockService, refCode } from '../clock/clock.service';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { ZBody } from '../common/decorators/zbody.decorator';
import { conflict, notFound } from '../common/errors';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { assertCanActFor, requireMember, requireStaff } from '../common/members.access';
import { StorageService } from '../files/storage.service';
import { NotificationsService } from '../notifications/notifications.service';
import { nextPeriod, PaymentsService, RenewalItem } from '../payments/payments.service';
import { PrismaService } from '../prisma/prisma.service';

export const SWITCH_AGE = 21;

@Injectable()
export class MembershipsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly notifications: NotificationsService,
    private readonly storage: StorageService,
    private readonly clock: ClockService,
  ) {}

  private planFor(clubId: string, type: 'MAIN' | 'AFFILIATE') {
    return this.prisma.membershipPlan.findFirst({
      where: { clubId, isActive: true, memberType: type },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** The member and the family, each with a price and the period a renewal would buy. */
  async renewOptions(user: AuthUser) {
    const memberId = requireMember(user);
    const today = await this.clock.today(user.clubId);
    const [me, links, main, affiliate] = await Promise.all([
      this.prisma.member.findUniqueOrThrow({ where: { id: memberId } }),
      this.prisma.familyLink.findMany({
        where: { clubId: user.clubId, ownerMemberId: memberId, member: { deletedAt: null } },
        include: { member: true },
        orderBy: { createdAt: 'asc' },
      }),
      this.planFor(user.clubId, 'MAIN'),
      this.planFor(user.clubId, 'AFFILIATE'),
    ]);
    const people = [
      { member: me, relation: null as string | null },
      ...links.map((l) => ({ member: l.member, relation: l.relation as string | null })),
    ];
    const memberships = await this.prisma.membership.findMany({
      where: { clubId: user.clubId, memberId: { in: people.map((p) => p.member.id) } },
      orderBy: { endDate: 'desc' },
    });
    const items = people.flatMap(({ member, relation }) => {
      const plan = member.type === 'MAIN' ? main : affiliate;
      if (!plan) return [];
      const last = memberships.find((m) => m.memberId === member.id);
      const validUntil = last ? ymd(last.endDate) : null;
      return [
        {
          memberId: member.id,
          fullName: member.fullName,
          membershipNo: member.membershipNo,
          type: member.type,
          gender: member.gender,
          relation,
          planId: plan.id,
          priceEgp: plan.priceEgp,
          validUntil,
          newPeriod: nextPeriod(validUntil, today, plan.durationMonths),
        },
      ];
    });
    return { items: items.sort((a, b) => Number(b.type === 'MAIN') - Number(a.type === 'MAIN')) };
  }

  async renew(user: AuthUser, input: RenewMembershipInput, clientKey?: string) {
    const ids = [...new Set(input.memberIds)];
    await assertCanActFor(this.prisma, user, ids);
    const chosen = (await this.renewOptions(user)).items.filter((i) => ids.includes(i.memberId));
    if (chosen.length !== ids.length) throw notFound('Membership plan');
    const items: RenewalItem[] = chosen.map(({ memberId, planId, priceEgp }) => ({
      memberId,
      planId,
      priceEgp,
    }));
    const payment = await this.payments.createPayment({
      clubId: user.clubId,
      memberId: requireMember(user),
      email: user.email,
      fullName: user.fullName,
      purpose: 'RENEWAL',
      referenceId: randomUUID(),
      amountEgp: items.reduce((sum, i) => sum + i.priceEgp, 0),
      method: input.method,
      idempotencyKey: clientKey ? `renew_${user.id}:${clientKey}`.slice(0, 118) : undefined,
      metadata: { title: 'Annual membership renewal', category: 'Membership', items },
    });
    if (input.method === 'CLUB') {
      await this.notifications.notifyRole('ADMIN', {
        clubId: user.clubId,
        type: 'CLUB_PAYMENT_DUE',
        title: 'Payment to collect at the club',
        body: `${user.fullName} will pay EGP ${payment.amountEgp} for a membership renewal`,
        deepLink: '/payments',
      });
    }
    return { payment, items: chosen };
  }

  async requestSwitch(user: AuthUser, input: SwitchMembershipInput) {
    const memberId = requireMember(user);
    const today = await this.clock.today(user.clubId);
    const member = await this.prisma.member.findUniqueOrThrow({ where: { id: memberId } });
    if (member.type === 'MAIN') throw conflict('You already have a main membership');
    if (ageOn(member.birthDate, today) < SWITCH_AGE) {
      throw conflict(`This is available from age ${SWITCH_AGE}`, ErrorCodes.NOT_ELIGIBLE_AGE);
    }
    const open = await this.prisma.membershipSwitchRequest.findFirst({
      where: { memberId, status: 'PENDING' },
    });
    if (open) throw conflict('Your request is already under review');

    const files: (SwitchMembershipInput['documents'][number] & {
      clubId: string;
      ownerMemberId: string;
      scanStatus: 'CLEAN' | 'INFECTED' | 'PENDING';
    })[] = [];
    for (const doc of input.documents) {
      const sizeBytes = await this.storage.assertUploaded(user, doc.fileKey);
      files.push({
        ...doc,
        sizeBytes,
        clubId: user.clubId,
        ownerMemberId: memberId,
        scanStatus: await this.storage.scan(doc.fileKey, doc.mimeType),
      });
    }
    const bad = files.find((f) => f.scanStatus === 'INFECTED');
    if (bad) throw conflict(`${bad.fileName} is not a safe JPEG, PNG or PDF file. Attach another.`);

    const request = await this.prisma.membershipSwitchRequest.create({
      data: {
        clubId: user.clubId,
        memberId,
        refCode: refCode('MSW', today),
        documents: { create: files },
      },
    });
    await this.notifications.createForUser({
      clubId: user.clubId,
      userId: user.id,
      type: 'SWITCH_SENT',
      title: 'Request submitted',
      body: `${request.refCode} is under review by the club admin`,
      deepLink: `/membership/switch/${request.id}`,
    });
    await this.notifications.notifyRole('ADMIN', {
      clubId: user.clubId,
      type: 'SWITCH_REVIEW',
      title: 'New switch request',
      body: `${member.fullName} asks for a main membership`,
      deepLink: '/switches',
    });
    return this.getSwitch(user, request.id);
  }

  async getSwitch(user: AuthUser, id: string) {
    const r = await this.prisma.membershipSwitchRequest.findFirst({
      where: { id, clubId: user.clubId, memberId: requireMember(user) },
      include: { member: true, documents: { select: { type: true, fileName: true } } },
    });
    if (!r) throw notFound('Request');
    return {
      id: r.id,
      refCode: r.refCode,
      status: r.status,
      note: r.reviewNote,
      createdAt: r.createdAt,
      memberName: r.member.fullName,
      membershipNo: r.member.membershipNo,
      documents: r.documents,
    };
  }

  async listSwitches(user: AuthUser, status: 'PENDING' | 'APPROVED' | 'REJECTED') {
    const today = await this.clock.today(user.clubId);
    const rows = await this.prisma.membershipSwitchRequest.findMany({
      where: { clubId: user.clubId, status },
      include: { member: true, documents: true },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    return {
      items: rows.map((r) => ({
        id: r.id,
        refCode: r.refCode,
        status: r.status,
        note: r.reviewNote,
        createdAt: r.createdAt,
        memberName: r.member.fullName,
        membershipNo: r.member.membershipNo,
        age: ageOn(r.member.birthDate, today),
        documents: r.documents.map(({ id, type, fileName, mimeType, sizeBytes, scanStatus }) => ({
          id, type, fileName, mimeType, sizeBytes, scanStatus,
        })),
      })),
    };
  }

  async reviewSwitch(user: AuthUser, id: string, input: ReviewInput) {
    const reviewerId = requireStaff(user);
    const row = await this.prisma.membershipSwitchRequest.findFirst({
      where: { id, clubId: user.clubId },
      include: { documents: true },
    });
    if (!row) throw notFound('Request');
    const approved = input.decision === 'APPROVED';
    if (approved && row.documents.some((d) => d.scanStatus !== 'CLEAN')) {
      throw conflict('Some documents have not passed the safety scan yet');
    }
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.membershipSwitchRequest.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status: input.decision,
          reviewerId,
          reviewNote: input.note,
          reviewedAt: new Date(),
        },
      });
      if (claimed.count === 0) throw conflict('This request was already reviewed');
      await tx.document.updateMany({
        where: { switchRequestId: id },
        data: { status: approved ? 'VERIFIED' : 'REJECTED' },
      });
      if (approved) await tx.member.update({ where: { id: row.memberId }, data: { type: 'MAIN' } });
    });
    await this.notifications.notifyMember(row.memberId, {
      clubId: user.clubId,
      type: approved ? 'SWITCH_APPROVED' : 'SWITCH_REJECTED',
      title: approved ? 'You are now a main member' : 'Switch request not approved',
      body: approved
        ? 'Your member ID stays the same'
        : (input.note ?? 'Contact the club administration for details'),
      deepLink: approved ? '/membership' : `/membership/switch/${id}`,
    });
    return { ok: true };
  }
}

@ApiTags('memberships')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('memberships')
export class MembershipsController {
  constructor(private readonly memberships: MembershipsService) {}

  @Get('renewal')
  options(@CurrentUser() user: AuthUser) {
    return this.memberships.renewOptions(user);
  }

  @Post('renewal')
  renew(
    @CurrentUser() user: AuthUser,
    @ZBody(RenewMembershipSchema) body: RenewMembershipInput,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.memberships.renew(user, body, key);
  }

  @Post('switch')
  requestSwitch(
    @CurrentUser() user: AuthUser,
    @ZBody(SwitchMembershipSchema) body: SwitchMembershipInput,
  ) {
    return this.memberships.requestSwitch(user, body);
  }

  @Get('switch/:id')
  getSwitch(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.memberships.getSwitch(user, id);
  }
}

@Module({
  controllers: [MembershipsController],
  providers: [MembershipsService],
  exports: [MembershipsService],
})
export class MembershipsModule {}

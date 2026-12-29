import {
  Controller, Delete, Get, HttpStatus, Injectable, Module, Param, Post, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  AddFamilyMemberInput, AddFamilyMemberSchema, ageOn, AuthUser, dateOnly, ErrorCodes,
  FamilyLookupInput, FamilyLookupSchema, ymd, ymdOf,
} from '@sportex/shared';
import { ClockService } from '../clock/clock.service';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { ZBody } from '../common/decorators/zbody.decorator';
import { conflict, isUniqueViolation, notFound } from '../common/errors';
import { AppException } from '../common/exceptions/app.exception';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { requireMember } from '../common/members.access';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { attendanceOf } from '../training/training.stats';

@Injectable()
export class FamilyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly clock: ClockService,
  ) {}

  async list(user: AuthUser) {
    const memberId = requireMember(user);
    const [me, links] = await Promise.all([
      this.prisma.member.findUniqueOrThrow({ where: { id: memberId } }),
      this.prisma.familyLink.findMany({
        where: { clubId: user.clubId, ownerMemberId: memberId, member: { deletedAt: null } },
        include: { member: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    const view = (m: typeof me) => ({
      memberId: m.id,
      fullName: m.fullName,
      membershipNo: m.membershipNo,
      gender: m.gender,
      type: m.type,
      birthDate: ymd(m.birthDate),
    });
    const items = [
      { linkId: null as string | null, relation: null as string | null, isMe: true, ...view(me) },
      ...links.map((l) => ({
        linkId: l.id as string | null,
        relation: l.relation as string | null,
        isMe: false,
        ...view(l.member),
      })),
    ];
    // The main member comes first, then the caller, then the others.
    const rank = (i: (typeof items)[number]) => (i.type === 'MAIN' ? 0 : i.isMe ? 1 : 2);
    return { items: items.sort((a, b) => rank(a) - rank(b)) };
  }

  /** Needs both the ID and the birth date, so nobody can browse the member list. */
  async lookup(user: AuthUser, input: FamilyLookupInput) {
    const own = requireMember(user);
    const member = await this.prisma.member.findFirst({
      where: {
        clubId: user.clubId,
        deletedAt: null,
        birthDate: dateOnly(input.birthDate),
        OR: [{ membershipNo: input.identifier }, { nationalId: input.identifier }],
      },
    });
    if (!member) {
      throw new AppException(
        ErrorCodes.MEMBERSHIP_NOT_FOUND,
        'Member ID and birth date do not match our records',
        HttpStatus.NOT_FOUND,
      );
    }
    if (member.id === own) throw conflict('This is your own membership');
    const linked = await this.prisma.familyLink.findUnique({
      where: { ownerMemberId_memberId: { ownerMemberId: own, memberId: member.id } },
    });
    if (linked) throw conflict('This member is already in your family');
    return {
      memberId: member.id,
      fullName: member.fullName,
      membershipNo: member.membershipNo,
      birthDate: ymd(member.birthDate),
      age: ageOn(member.birthDate, await this.clock.today(user.clubId)),
      type: member.type,
    };
  }

  async add(user: AuthUser, input: AddFamilyMemberInput) {
    const found = await this.lookup(user, input);
    try {
      await this.prisma.familyLink.create({
        data: {
          clubId: user.clubId,
          ownerMemberId: requireMember(user),
          memberId: found.memberId,
          relation: input.relation,
        },
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict('This member is already in your family');
      throw err;
    }
    // The linked person hears about it, since family members can renew and register for them.
    await this.notifications.notifyMember(found.memberId, {
      clubId: user.clubId,
      type: 'FAMILY_ADDED',
      title: 'You were added to a family',
      body: `${user.fullName} added you to a family membership. Contact the club if this is wrong.`,
      deepLink: '/family',
    });
    await this.notifications.createForUser({
      clubId: user.clubId,
      userId: user.id,
      type: 'FAMILY_ADDED',
      title: 'Family membership',
      body: `${found.fullName} is now on your family membership`,
      deepLink: '/family',
    });
    await this.notifications.notifyRole('ADMIN', {
      clubId: user.clubId,
      type: 'FAMILY_REVIEW',
      title: 'Confirm a family link',
      body: `${user.fullName} added ${found.fullName} (${input.relation.toLowerCase()})`,
      deepLink: '/families',
    });
    return found;
  }

  private async link(user: AuthUser, memberId: string) {
    const link = await this.prisma.familyLink.findFirst({
      where: { clubId: user.clubId, ownerMemberId: requireMember(user), memberId },
      include: { member: true },
    });
    if (!link) throw notFound('Family member');
    return link;
  }

  async remove(user: AuthUser, memberId: string) {
    const link = await this.link(user, memberId);
    if (link.member.type === 'MAIN') {
      throw conflict('The main member cannot be removed from the family');
    }
    await this.prisma.familyLink.delete({ where: { id: link.id } });
    return { ok: true };
  }

  async record(user: AuthUser, memberId: string) {
    const link = await this.link(user, memberId);
    const tz = await this.clock.tz(user.clubId);
    // Training times and places stay hidden until the club confirms the link.
    const verified = Boolean(link.guardianVerifiedAt);
    const player = verified
      ? await this.prisma.teamPlayer.findFirst({
          where: { memberId, clubId: user.clubId, status: 'ACTIVE' },
          include: { team: true, attendance: true },
        })
      : null;
    const upcoming = player
      ? await this.prisma.session.findMany({
          where: { teamId: player.teamId, endTime: { gte: new Date() }, type: { not: 'REST' } },
          orderBy: { startTime: 'asc' },
          take: 3,
        })
      : [];
    return {
      memberId,
      verified,
      relation: link.relation,
      fullName: link.member.fullName,
      membershipNo: link.member.membershipNo,
      gender: link.member.gender,
      type: link.member.type,
      birthDate: ymd(link.member.birthDate),
      teamName: player?.team.name ?? null,
      attendance: player && player.attendance.length > 0 ? attendanceOf(player.attendance) : null,
      upcoming: upcoming.map((s) => ({
        id: s.id,
        title: s.title,
        day: ymdOf(s.startTime, tz),
        startTime: s.startTime,
        endTime: s.endTime,
        location: s.location,
      })),
    };
  }
}

@ApiTags('family')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('family')
export class FamilyController {
  constructor(private readonly family: FamilyService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.family.list(user);
  }

  @Post('lookup')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  lookup(@CurrentUser() user: AuthUser, @ZBody(FamilyLookupSchema) body: FamilyLookupInput) {
    return this.family.lookup(user, body);
  }

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  add(@CurrentUser() user: AuthUser, @ZBody(AddFamilyMemberSchema) body: AddFamilyMemberInput) {
    return this.family.add(user, body);
  }

  @Get(':memberId')
  record(@CurrentUser() user: AuthUser, @Param('memberId') memberId: string) {
    return this.family.record(user, memberId);
  }

  @Delete(':memberId')
  remove(@CurrentUser() user: AuthUser, @Param('memberId') memberId: string) {
    return this.family.remove(user, memberId);
  }
}

@Module({ controllers: [FamilyController], providers: [FamilyService] })
export class FamilyModule {}

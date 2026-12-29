import { HttpStatus, Injectable } from '@nestjs/common';
import {
  AuthUser,
  CreateRegistrationInput,
  ErrorCodes,
} from '@sportex/shared';
import { AppException } from '../common/exceptions/app.exception';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RegistrationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(user: AuthUser, input: CreateRegistrationInput) {
    if (!user.memberId) {
      throw new AppException(
        ErrorCodes.FORBIDDEN_ROLE,
        'Only members can register for teams',
        HttpStatus.FORBIDDEN,
      );
    }

    const targetMemberId = input.memberId ?? user.memberId;

    if (targetMemberId !== user.memberId) {
      const link = await this.prisma.familyLink.findFirst({
        where: {
          clubId: user.clubId,
          ownerMemberId: user.memberId,
          memberId: targetMemberId,
        },
      });
      if (!link) {
        throw new AppException(
          ErrorCodes.FORBIDDEN_ROLE,
          'You can only register yourself or linked family members',
          HttpStatus.FORBIDDEN,
        );
      }
    }

    const team = await this.prisma.team.findFirst({
      where: { id: input.teamId, clubId: user.clubId },
      include: {
        _count: { select: { players: { where: { status: 'ACTIVE' } } } },
      },
    });
    if (!team) {
      throw new AppException(
        ErrorCodes.NOT_FOUND,
        'Team not found',
        HttpStatus.NOT_FOUND,
      );
    }

    const existingPlayer = await this.prisma.teamPlayer.findUnique({
      where: {
        teamId_memberId: { teamId: team.id, memberId: targetMemberId },
      },
    });
    if (existingPlayer && existingPlayer.status === 'ACTIVE') {
      throw new AppException(
        ErrorCodes.ALREADY_IN_TEAM,
        'This member is already registered in the team',
        HttpStatus.CONFLICT,
      );
    }

    if (team._count.players >= team.capacity) {
      throw new AppException(
        ErrorCodes.TEAM_FULL,
        'This team is full',
        HttpStatus.CONFLICT,
      );
    }

    const existingPending = await this.prisma.teamRegistration.findFirst({
      where: {
        clubId: user.clubId,
        teamId: team.id,
        memberId: targetMemberId,
        status: 'PENDING',
      },
    });
    if (existingPending) {
      return existingPending;
    }

    const registration = await this.prisma.teamRegistration.create({
      data: {
        clubId: user.clubId,
        teamId: team.id,
        memberId: targetMemberId,
        requestedByUserId: user.id,
        guardianConsent: input.guardianConsent,
        status: 'PENDING',
      },
      include: { team: true, member: true },
    });

    await this.notifications.createForUser({
      clubId: user.clubId,
      userId: user.id,
      type: 'REGISTRATION_SENT',
      title: 'Team registration sent',
      body: `Registration for ${registration.member.fullName} in ${registration.team.name} is pending admin approval.`,
      deepLink: '/register',
    });

    return registration;
  }

  async listMine(user: AuthUser) {
    if (!user.memberId) return { items: [] };
    const items = await this.prisma.teamRegistration.findMany({
      where: { clubId: user.clubId, requestedByUserId: user.id },
      include: { team: { include: { sport: true } }, member: true },
      orderBy: { createdAt: 'desc' },
    });
    return { items };
  }
}

import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { hash, verify } from '@node-rs/argon2';
import { createHash, randomBytes, randomInt } from 'crypto';
import {
  AuthTokensResponse,
  AuthUser,
  ErrorCodes,
  LoginInput,
  SignupCompleteInput,
  SignupConfirmOtpInput,
  SignupVerifyInput,
} from '@sportex/shared';
import { AppException } from '../common/exceptions/app.exception';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';

const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const REFRESH_DAYS = 30;

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  async login(input: LoginInput): Promise<AuthTokensResponse> {
    const club = await this.prisma.club.findUnique({
      where: { slug: input.clubSlug },
    });
    if (!club) {
      throw new AppException(
        ErrorCodes.AUTH_INVALID,
        'Invalid email or password',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const user = await this.prisma.user.findUnique({
      where: {
        clubId_email: { clubId: club.id, email: input.email.toLowerCase() },
      },
      include: { member: true, staff: true },
    });

    if (!user || user.deletedAt || user.status === 'DELETED') {
      throw new AppException(
        ErrorCodes.AUTH_INVALID,
        'Invalid email or password',
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new AppException(
        ErrorCodes.AUTH_LOCKED,
        'Account temporarily locked due to too many failed attempts. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const valid = await verify(user.passwordHash, input.password);
    if (!valid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= MAX_LOGIN_ATTEMPTS;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextAttempts,
          lockedUntil: shouldLock
            ? new Date(Date.now() + LOCK_MINUTES * 60_000)
            : null,
        },
      });
      throw new AppException(
        shouldLock ? ErrorCodes.AUTH_LOCKED : ErrorCodes.AUTH_INVALID,
        shouldLock
          ? 'Account temporarily locked due to too many failed attempts.'
          : 'Invalid email or password',
        shouldLock ? HttpStatus.TOO_MANY_REQUESTS : HttpStatus.UNAUTHORIZED,
      );
    }

    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    }

    const authUser = this.toAuthUser(user);
    return this.issueTokens(authUser);
  }

  async refresh(refreshToken: string): Promise<AuthTokensResponse> {
    const tokenHash = sha256(refreshToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: { include: { member: true, staff: true } },
      },
    });

    if (!existing) {
      throw new AppException(
        ErrorCodes.AUTH_INVALID,
        'Invalid refresh token',
        HttpStatus.UNAUTHORIZED,
      );
    }

    // Reuse detection: revoke all tokens for this user if a revoked token is replayed
    if (existing.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new AppException(
        ErrorCodes.AUTH_INVALID,
        'Refresh token has been revoked',
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (existing.expiresAt < new Date() || existing.user.deletedAt) {
      throw new AppException(
        ErrorCodes.AUTH_INVALID,
        'Refresh token expired',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const authUser = this.toAuthUser(existing.user);
    const tokens = await this.issueTokens(authUser, existing.id);
    return tokens;
  }

  async logout(refreshToken?: string): Promise<{ ok: true }> {
    if (refreshToken) {
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash: sha256(refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { ok: true };
  }

  async signupVerify(input: SignupVerifyInput): Promise<{ sent: true }> {
    const club = await this.prisma.club.findUnique({
      where: { slug: input.clubSlug },
    });
    if (!club) {
      throw new AppException(
        ErrorCodes.MEMBERSHIP_NOT_FOUND,
        'Membership number not found',
        HttpStatus.NOT_FOUND,
      );
    }

    const email = input.email.toLowerCase();
    const existingUser = await this.prisma.user.findUnique({
      where: { clubId_email: { clubId: club.id, email } },
    });
    if (existingUser && !existingUser.deletedAt) {
      throw new AppException(
        ErrorCodes.EMAIL_TAKEN,
        'This email is already registered',
        HttpStatus.CONFLICT,
      );
    }

    const member = await this.prisma.member.findUnique({
      where: {
        clubId_membershipNo: {
          clubId: club.id,
          membershipNo: input.membershipNo.trim(),
        },
      },
    });
    if (!member || member.userId) {
      throw new AppException(
        ErrorCodes.MEMBERSHIP_NOT_FOUND,
        'Membership number and email do not match a club record',
        HttpStatus.NOT_FOUND,
      );
    }

    const otp = String(randomInt(100000, 1000000));
    await this.prisma.otpCode.create({
      data: {
        clubId: club.id,
        email,
        membershipNo: member.membershipNo,
        codeHash: sha256(otp),
        purpose: 'SIGNUP',
        expiresAt: new Date(Date.now() + 10 * 60_000),
      },
    });

    await this.emailService.send({
      to: email,
      subject: 'Your Sportex verification code',
      text: `Your Sportex 6-digit verification code is: ${otp}. It expires in 10 minutes.`,
    });

    return { sent: true };
  }

  async signupConfirmOtp(
    input: SignupConfirmOtpInput,
  ): Promise<{ verificationToken: string }> {
    const club = await this.prisma.club.findUnique({
      where: { slug: input.clubSlug },
    });
    if (!club) {
      throw new AppException(
        ErrorCodes.OTP_INVALID,
        'Invalid or expired verification code',
        HttpStatus.BAD_REQUEST,
      );
    }

    const email = input.email.toLowerCase();
    const record = await this.prisma.otpCode.findFirst({
      where: {
        clubId: club.id,
        email,
        membershipNo: input.membershipNo.trim(),
        purpose: 'SIGNUP',
        usedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (
      !record ||
      record.expiresAt < new Date() ||
      record.attempts >= 5 ||
      record.codeHash !== sha256(input.otp)
    ) {
      if (record) {
        await this.prisma.otpCode.update({
          where: { id: record.id },
          data: { attempts: { increment: 1 } },
        });
      }
      throw new AppException(
        ErrorCodes.OTP_INVALID,
        'Invalid or expired verification code',
        HttpStatus.BAD_REQUEST,
      );
    }

    await this.prisma.otpCode.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });

    const verificationToken = await this.jwtService.signAsync(
      {
        purpose: 'SIGNUP',
        clubId: club.id,
        email,
        membershipNo: input.membershipNo.trim(),
      },
      {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: '15m',
      },
    );

    return { verificationToken };
  }

  async signupComplete(input: SignupCompleteInput): Promise<AuthTokensResponse> {
    let payload: {
      purpose: string;
      clubId: string;
      email: string;
      membershipNo: string;
    };
    try {
      payload = await this.jwtService.verifyAsync(input.verificationToken, {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
    } catch {
      throw new AppException(
        ErrorCodes.OTP_INVALID,
        'Verification session expired. Please verify again.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (payload.purpose !== 'SIGNUP') {
      throw new AppException(
        ErrorCodes.OTP_INVALID,
        'Invalid verification token',
        HttpStatus.BAD_REQUEST,
      );
    }

    const passwordHash = await hash(input.password);

    const createdUser = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: {
          clubId_email: { clubId: payload.clubId, email: payload.email },
        },
      });
      if (existing) {
        throw new AppException(
          ErrorCodes.EMAIL_TAKEN,
          'This email is already registered',
          HttpStatus.CONFLICT,
        );
      }

      const member = await tx.member.findUnique({
        where: {
          clubId_membershipNo: {
            clubId: payload.clubId,
            membershipNo: payload.membershipNo,
          },
        },
      });
      if (!member || member.userId) {
        throw new AppException(
          ErrorCodes.MEMBERSHIP_NOT_FOUND,
          'Membership record is no longer available',
          HttpStatus.NOT_FOUND,
        );
      }

      const user = await tx.user.create({
        data: {
          clubId: payload.clubId,
          email: payload.email,
          passwordHash,
          role: 'MEMBER',
          status: 'ACTIVE',
        },
      });

      const updatedMember = await tx.member.update({
        where: { id: member.id },
        data: {
          userId: user.id,
          fullName: input.fullName,
          phone: input.phone,
        },
      });

      return { ...user, member: updatedMember, staff: null };
    });

    return this.issueTokens(this.toAuthUser(createdUser));
  }

  async requestPasswordReset(
    emailRaw: string,
    clubSlug: string,
  ): Promise<{ sent: true }> {
    const club = await this.prisma.club.findUnique({
      where: { slug: clubSlug },
    });
    if (!club) return { sent: true };

    const email = emailRaw.toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { clubId_email: { clubId: club.id, email } },
    });
    if (!user || user.deletedAt) return { sent: true };

    const code = String(randomInt(100000, 1000000));
    await this.prisma.passwordReset.create({
      data: {
        userId: user.id,
        tokenHash: sha256(code),
        expiresAt: new Date(Date.now() + 15 * 60_000),
      },
    });

    await this.emailService.send({
      to: email,
      subject: 'Reset your Sportex password',
      text: `Your password reset code is: ${code}. It expires in 15 minutes.`,
    });

    return { sent: true };
  }

  async confirmPasswordReset(
    emailRaw: string,
    code: string,
    newPassword: string,
    clubSlug: string,
  ): Promise<{ ok: true }> {
    const club = await this.prisma.club.findUnique({
      where: { slug: clubSlug },
    });
    if (!club) {
      throw new AppException(
        ErrorCodes.OTP_INVALID,
        'Invalid or expired reset code',
        HttpStatus.BAD_REQUEST,
      );
    }

    const user = await this.prisma.user.findUnique({
      where: {
        clubId_email: { clubId: club.id, email: emailRaw.toLowerCase() },
      },
    });
    if (!user) {
      throw new AppException(
        ErrorCodes.OTP_INVALID,
        'Invalid or expired reset code',
        HttpStatus.BAD_REQUEST,
      );
    }

    const reset = await this.prisma.passwordReset.findFirst({
      where: {
        userId: user.id,
        tokenHash: sha256(code),
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!reset) {
      throw new AppException(
        ErrorCodes.OTP_INVALID,
        'Invalid or expired reset code',
        HttpStatus.BAD_REQUEST,
      );
    }

    const passwordHash = await hash(newPassword);
    await this.prisma.$transaction([
      this.prisma.passwordReset.update({
        where: { id: reset.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { ok: true };
  }

  async deleteAccount(user: AuthUser, password: string): Promise<{ ok: true }> {
    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
    });
    if (!dbUser) {
      throw new AppException(
        ErrorCodes.NOT_FOUND,
        'User not found',
        HttpStatus.NOT_FOUND,
      );
    }

    const valid = await verify(dbUser.passwordHash, password);
    if (!valid) {
      throw new AppException(
        ErrorCodes.AUTH_INVALID,
        'Incorrect password',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { deletedAt: now, status: 'DELETED' },
      }),
      this.prisma.member.updateMany({
        where: { userId: user.id },
        data: { deletedAt: now },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      }),
      this.prisma.auditLog.create({
        data: {
          clubId: user.clubId,
          actorUserId: user.id,
          action: 'ACCOUNT_SOFT_DELETED',
          resourceType: 'User',
          resourceId: user.id,
        },
      }),
    ]);

    return { ok: true };
  }

  private toAuthUser(user: {
    id: string;
    clubId: string;
    email: string;
    role: AuthUser['role'];
    member?: {
      id: string;
      fullName: string;
      membershipNo: string;
      type: 'MAIN' | 'AFFILIATE';
    } | null;
    staff?: { id: string; fullName: string; staffId: string } | null;
  }): AuthUser {
    return {
      id: user.id,
      clubId: user.clubId,
      email: user.email,
      role: user.role,
      fullName: user.member?.fullName ?? user.staff?.fullName ?? user.email,
      memberId: user.member?.id,
      membershipNo: user.member?.membershipNo,
      memberType: user.member?.type,
      staffId: user.staff?.id,
    };
  }

  private async issueTokens(
    authUser: AuthUser,
    replacingTokenId?: string,
  ): Promise<AuthTokensResponse> {
    const accessToken = await this.jwtService.signAsync(
      {
        sub: authUser.id,
        clubId: authUser.clubId,
        email: authUser.email,
        role: authUser.role,
        fullName: authUser.fullName,
        memberId: authUser.memberId,
        membershipNo: authUser.membershipNo,
        memberType: authUser.memberType,
        staffId: authUser.staffId,
      },
      {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: '15m',
      },
    );

    const rawRefresh = randomBytes(48).toString('hex');
    const createdRefresh = await this.prisma.refreshToken.create({
      data: {
        userId: authUser.id,
        tokenHash: sha256(rawRefresh),
        expiresAt: new Date(Date.now() + REFRESH_DAYS * 86_400_000),
      },
    });

    if (replacingTokenId) {
      await this.prisma.refreshToken.update({
        where: { id: replacingTokenId },
        data: { revokedAt: new Date(), replacedById: createdRefresh.id },
      });
    }

    return { accessToken, refreshToken: rawRefresh, user: authUser };
  }
}

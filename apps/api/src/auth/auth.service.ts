import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { hash, verify } from '@node-rs/argon2';
import {
  ageOn, AuthTokensResponse, AuthUser, DEFAULT_PREFERENCES, ErrorCodes, LoginChallenge, LoginInput,
  Preferences, SignupCompleteInput, SignupConfirmOtpInput, SignupVerifyInput, ymd, ymdOf,
} from '@sportex/shared';
import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import { AppException } from '../common/exceptions/app.exception';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';

const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const REFRESH_DAYS = 30;
const OTP_MINUTES = 10;
const RESET_MINUTES = 30;
const MAX_CODE_ATTEMPTS = 5;

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const newCode = () => String(randomInt(100000, 1000000));
const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000);

const wrongLogin = () =>
  new AppException(
    ErrorCodes.AUTH_INVALID,
    'Invalid email or password',
    HttpStatus.UNAUTHORIZED,
  );
const wrongCode = (message = 'Invalid or expired verification code') =>
  new AppException(ErrorCodes.OTP_INVALID, message, HttpStatus.BAD_REQUEST);
const noRecord = () =>
  new AppException(
    ErrorCodes.MEMBERSHIP_NOT_FOUND,
    'The member ID and email do not match a club record',
    HttpStatus.NOT_FOUND,
  );
const emailTaken = () =>
  new AppException(
    ErrorCodes.EMAIL_TAKEN,
    'This email is already registered',
    HttpStatus.CONFLICT,
  );
const locked = () =>
  new AppException(
    ErrorCodes.AUTH_LOCKED,
    `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.`,
    HttpStatus.TOO_MANY_REQUESTS,
  );

interface SignupToken {
  purpose: string;
  clubId: string;
  email: string;
  membershipNo: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  async login(input: LoginInput): Promise<AuthTokensResponse | LoginChallenge> {
    const club = await this.prisma.club.findUnique({ where: { slug: input.clubSlug } });
    const user = club
      ? await this.prisma.user.findUnique({
          where: { clubId_email: { clubId: club.id, email: input.email.toLowerCase() } },
          include: { member: true, staff: true },
        })
      : null;
    if (!user || user.deletedAt || user.status === 'DELETED') {
      // Spend the same time as for a real account, so the answer does not reveal who has one.
      await hash(input.password);
      throw wrongLogin();
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) throw locked();

    if (!(await verify(user.passwordHash, input.password))) {
      const attempts = (user.lockedUntil ? 0 : user.failedLoginAttempts) + 1;
      const shouldLock = attempts >= MAX_LOGIN_ATTEMPTS;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: attempts,
          lockedUntil: shouldLock ? inMinutes(LOCK_MINUTES) : null,
        },
      });
      throw shouldLock ? locked() : wrongLogin();
    }
    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    }
    const prefs = { ...DEFAULT_PREFERENCES, ...(user.preferences as Preferences | null) };
    if (prefs.twoStep) {
      const otpId = await this.sendOtp({ clubId: user.clubId, email: user.email, purpose: 'LOGIN' });
      const challengeToken = await this.sign(
        { purpose: 'LOGIN', userId: user.id, otpId },
        `${OTP_MINUTES}m`,
      );
      return { otpRequired: true, challengeToken };
    }
    return this.issueTokens(this.toAuthUser(user));
  }

  async loginWithCode(challengeToken: string, code: string): Promise<AuthTokensResponse> {
    const challenge = await this.readToken<{ purpose: string; userId: string; otpId: string }>(
      challengeToken,
      'LOGIN',
    );
    await this.useOtp(
      await this.prisma.otpCode.findFirst({
        where: { id: challenge.otpId, purpose: 'LOGIN', usedAt: null },
      }),
      code,
    );
    const user = await this.prisma.user.findUnique({
      where: { id: challenge.userId },
      include: { member: true, staff: true },
    });
    if (!user || user.deletedAt) throw wrongLogin();
    return this.issueTokens(this.toAuthUser(user));
  }

  async refresh(refreshToken: string): Promise<AuthTokensResponse> {
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      include: { user: { include: { member: true, staff: true } } },
    });
    const refuse = (message: string) =>
      new AppException(ErrorCodes.AUTH_INVALID, message, HttpStatus.UNAUTHORIZED);
    if (!existing) throw refuse('Invalid refresh token');

    // A token that was already swapped is being replayed: close every session of the account.
    if (existing.revokedAt) {
      await this.revokeAll(existing.userId);
      throw refuse('Refresh token has been revoked');
    }
    if (existing.expiresAt < new Date() || existing.user.deletedAt) {
      throw refuse('Refresh token expired');
    }
    const claimed = await this.prisma.refreshToken.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count === 0) throw refuse('Refresh token has been revoked');
    return this.issueTokens(this.toAuthUser(existing.user), existing.id);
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
    const club = await this.prisma.club.findUnique({ where: { slug: input.clubSlug } });
    if (!club) throw noRecord();
    const email = input.email.toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { clubId_email: { clubId: club.id, email } },
    });
    if (existing) throw emailTaken();
    const member = await this.prisma.member.findUnique({
      where: { clubId_membershipNo: { clubId: club.id, membershipNo: input.membershipNo.trim() } },
    });
    if (!member || member.userId || member.deletedAt || member.email?.toLowerCase() !== email) {
      throw noRecord();
    }
    await this.sendOtp({
      clubId: club.id,
      email,
      purpose: 'SIGNUP',
      membershipNo: member.membershipNo,
    });
    return { sent: true };
  }

  /** Checks the code and returns the club record, which the next step shows read-only. */
  async signupConfirmOtp(input: SignupConfirmOtpInput) {
    const club = await this.prisma.club.findUnique({ where: { slug: input.clubSlug } });
    if (!club) throw wrongCode();
    const email = input.email.toLowerCase();
    const membershipNo = input.membershipNo.trim();
    await this.useOtp(
      await this.prisma.otpCode.findFirst({
        where: { clubId: club.id, email, membershipNo, purpose: 'SIGNUP', usedAt: null },
        orderBy: { createdAt: 'desc' },
      }),
      input.otp,
    );
    const member = await this.prisma.member.findUniqueOrThrow({
      where: { clubId_membershipNo: { clubId: club.id, membershipNo } },
    });
    const verificationToken = await this.sign(
      { purpose: 'SIGNUP', clubId: club.id, email, membershipNo } satisfies SignupToken,
      '30m',
    );
    return {
      verificationToken,
      record: {
        fullName: member.fullName,
        membershipNo: member.membershipNo,
        email,
        type: member.type,
        phone: member.phone,
        birthDate: ymd(member.birthDate),
        needsGuardian: ageOn(member.birthDate, ymdOf(new Date(), club.timezone)) < 18,
      },
    };
  }

  async signupComplete(input: SignupCompleteInput): Promise<AuthTokensResponse> {
    const token = await this.readToken<SignupToken>(input.verificationToken, 'SIGNUP');
    const passwordHash = await hash(input.password);
    const created = await this.prisma.$transaction(async (tx) => {
      const taken = await tx.user.findUnique({
        where: { clubId_email: { clubId: token.clubId, email: token.email } },
      });
      if (taken) throw emailTaken();
      const member = await tx.member.findUnique({
        where: {
          clubId_membershipNo: { clubId: token.clubId, membershipNo: token.membershipNo },
        },
        include: { club: true },
      });
      if (!member || member.userId || member.deletedAt) throw noRecord();

      const isMinor = ageOn(member.birthDate, ymdOf(new Date(), member.club.timezone)) < 18;
      if (isMinor && !input.guardianConsent) {
        throw new AppException(
          ErrorCodes.VALIDATION_ERROR,
          'A parent or guardian must agree before a member under 18 can join',
          HttpStatus.BAD_REQUEST,
          { guardianConsent: ['A parent or guardian must agree'] },
        );
      }
      const user = await tx.user.create({
        data: { clubId: token.clubId, email: token.email, passwordHash, role: 'MEMBER' },
      });
      const updated = await tx.member.update({
        where: { id: member.id },
        data: {
          userId: user.id,
          ...(input.phone ? { phone: input.phone } : {}),
          ...(isMinor ? { guardianConsentAt: new Date() } : {}),
        },
      });
      return { ...user, member: updated, staff: null };
    });
    return this.issueTokens(this.toAuthUser(created));
  }

  async requestPasswordReset(emailRaw: string, clubSlug: string): Promise<{ sent: true }> {
    const user = await this.findAccount(emailRaw, clubSlug);
    if (!user) return { sent: true };
    const id = randomUUID();
    const code = newCode();
    await this.prisma.passwordReset.create({
      data: {
        id,
        userId: user.id,
        tokenHash: this.hashCode(id, code),
        expiresAt: inMinutes(RESET_MINUTES),
      },
    });
    await this.emailService.send({
      to: user.email,
      subject: 'Reset your Sportex password',
      text: `Your password reset code is: ${code}. It expires in ${RESET_MINUTES} minutes. If you did not ask for this, ignore this email.`,
    });
    return { sent: true };
  }

  async confirmPasswordReset(
    emailRaw: string,
    code: string,
    newPassword: string,
    clubSlug: string,
  ): Promise<{ ok: true }> {
    const wrong = () => wrongCode('Invalid or expired reset code');
    const user = await this.findAccount(emailRaw, clubSlug);
    if (!user) throw wrong();
    // Only the newest code counts, and it stops working after five wrong tries.
    const reset = await this.prisma.passwordReset.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });
    if (
      !reset || reset.usedAt || reset.expiresAt < new Date() || reset.attempts >= MAX_CODE_ATTEMPTS
    ) {
      throw wrong();
    }
    if (!this.sameCode(reset.tokenHash, reset.id, code)) {
      await this.prisma.passwordReset.update({
        where: { id: reset.id },
        data: { attempts: { increment: 1 } },
      });
      throw wrong();
    }
    const passwordHash = await hash(newPassword);
    await this.prisma.$transaction([
      this.prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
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

  /** Changes the password, closes the other sessions and keeps this one signed in. */
  async changePassword(user: AuthUser, current: string, next: string) {
    await this.checkPassword(user, current);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hash(next) },
    });
    await this.revokeAll(user.id);
    return this.issueTokens(user);
  }

  /** Closes the account now. A nightly job removes the personal data after the grace period. */
  async deleteAccount(user: AuthUser, password: string): Promise<{ ok: true }> {
    await this.checkPassword(user, password);
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { deletedAt: now, status: 'DELETED' },
      }),
      this.prisma.member.updateMany({ where: { userId: user.id }, data: { deletedAt: now } }),
      this.prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      }),
      this.prisma.pushToken.deleteMany({ where: { userId: user.id } }),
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

  // Helpers

  private async findAccount(emailRaw: string, clubSlug: string) {
    const club = await this.prisma.club.findUnique({ where: { slug: clubSlug } });
    if (!club) return null;
    const user = await this.prisma.user.findUnique({
      where: { clubId_email: { clubId: club.id, email: emailRaw.toLowerCase() } },
    });
    return user && !user.deletedAt ? user : null;
  }

  private async checkPassword(user: AuthUser, password: string) {
    const row = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verify(row.passwordHash, password))) {
      // Not a 401: the session itself is fine, only the typed password is wrong.
      throw new AppException(
        ErrorCodes.VALIDATION_ERROR,
        'The password is not correct',
        HttpStatus.BAD_REQUEST,
        { password: ['The password is not correct'], currentPassword: ['The password is not correct'] },
      );
    }
  }

  private revokeAll(userId: string) {
    return this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private get secret() {
    return this.configService.getOrThrow<string>('JWT_ACCESS_SECRET');
  }

  private hashCode(id: string, code: string) {
    return createHmac('sha256', this.secret).update(`${id}:${code}`).digest('hex');
  }

  private sameCode(stored: string, id: string, code: string) {
    const a = Buffer.from(stored);
    const b = Buffer.from(this.hashCode(id, code));
    return a.length === b.length && timingSafeEqual(a, b);
  }

  private async sendOtp(params: {
    clubId: string;
    email: string;
    purpose: 'SIGNUP' | 'LOGIN';
    membershipNo?: string;
  }) {
    const id = randomUUID();
    const code = newCode();
    await this.prisma.otpCode.create({
      data: { id, ...params, codeHash: this.hashCode(id, code), expiresAt: inMinutes(OTP_MINUTES) },
    });
    await this.emailService.send({
      to: params.email,
      subject: 'Your Sportex verification code',
      text: `Your Sportex 6-digit verification code is: ${code}. It expires in ${OTP_MINUTES} minutes.`,
    });
    return id;
  }

  private async useOtp(
    record: { id: string; codeHash: string; expiresAt: Date; attempts: number } | null,
    code: string,
  ) {
    if (!record || record.expiresAt < new Date() || record.attempts >= MAX_CODE_ATTEMPTS) {
      throw wrongCode();
    }
    if (!this.sameCode(record.codeHash, record.id, code)) {
      await this.prisma.otpCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw wrongCode();
    }
    const claimed = await this.prisma.otpCode.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) throw wrongCode();
  }

  private sign(payload: object, expiresIn: '15m' | '30m' | `${number}m`) {
    return this.jwtService.signAsync(payload, { secret: this.secret, expiresIn });
  }

  private async readToken<T extends { purpose: string }>(token: string, purpose: string) {
    let payload: T;
    try {
      payload = await this.jwtService.verifyAsync<T>(token, { secret: this.secret });
    } catch {
      throw wrongCode('Your verification has expired. Please start again.');
    }
    if (payload.purpose !== purpose) throw wrongCode();
    return payload;
  }

  private toAuthUser(user: {
    id: string;
    clubId: string;
    email: string;
    role: AuthUser['role'];
    member?: { id: string; fullName: string; membershipNo: string; type: 'MAIN' | 'AFFILIATE' } | null;
    staff?: { id: string; fullName: string } | null;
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

  private async issueTokens(authUser: AuthUser, replaces?: string): Promise<AuthTokensResponse> {
    const { id, ...claims } = authUser;
    const accessToken = await this.sign({ sub: id, ...claims }, '15m');
    const refreshToken = randomBytes(48).toString('hex');
    const created = await this.prisma.refreshToken.create({
      data: {
        userId: id,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_DAYS * 86_400_000),
      },
    });
    if (replaces) {
      await this.prisma.refreshToken.update({
        where: { id: replaces },
        data: { replacedById: created.id },
      });
    }
    return { accessToken, refreshToken, user: authUser };
  }
}

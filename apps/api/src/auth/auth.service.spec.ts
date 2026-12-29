import { describe, expect, it, vi, beforeEach } from 'vitest';
import { hash } from '@node-rs/argon2';
import { AuthService } from './auth.service';
import { AppException } from '../common/exceptions/app.exception';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let jwtService: any;
  let configService: any;
  let emailService: any;

  beforeEach(() => {
    prisma = {
      club: { findUnique: vi.fn() },
      user: { findUnique: vi.fn(), update: vi.fn(), create: vi.fn() },
      member: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
      refreshToken: {
        findUnique: vi.fn(),
        create: vi.fn().mockResolvedValue({ id: 'rt-new' }),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      otpCode: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
      passwordReset: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
      auditLog: { create: vi.fn() },
      $transaction: vi.fn((fn: any) =>
        typeof fn === 'function' ? fn(prisma) : Promise.all(fn),
      ),
    };
    jwtService = {
      signAsync: vi.fn().mockResolvedValue('jwt-token'),
      verifyAsync: vi.fn(),
    };
    configService = {
      getOrThrow: vi.fn().mockReturnValue('test-secret-min-32-chars-long-value'),
    };
    emailService = { send: vi.fn() };
    service = new AuthService(prisma, jwtService, configService, emailService);
  });

  it('logs in a valid member and returns tokens', async () => {
    const passwordHash = await hash('Password123!');
    prisma.club.findUnique.mockResolvedValue({ id: 'club-1', slug: 'gezira' });
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      clubId: 'club-1',
      email: 'mona@gezira.club',
      passwordHash,
      role: 'MEMBER',
      status: 'ACTIVE',
      failedLoginAttempts: 0,
      lockedUntil: null,
      deletedAt: null,
      member: {
        id: 'mem-1',
        fullName: 'Mona Adel',
        membershipNo: 'GZ-10001',
        type: 'MAIN',
      },
      staff: null,
    });

    const res = await service.login({
      email: 'mona@gezira.club',
      password: 'Password123!',
      clubSlug: 'gezira',
    });

    if ('otpRequired' in res) throw new Error('No second step expected');
    expect(res.accessToken).toBe('jwt-token');
    expect(res.refreshToken).toBeTruthy();
    expect(res.user.role).toBe('MEMBER');
  });

  it('locks account after 5 failed login attempts', async () => {
    const passwordHash = await hash('Password123!');
    prisma.club.findUnique.mockResolvedValue({ id: 'club-1', slug: 'gezira' });
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      clubId: 'club-1',
      email: 'mona@gezira.club',
      passwordHash,
      role: 'MEMBER',
      status: 'ACTIVE',
      failedLoginAttempts: 4,
      lockedUntil: null,
      deletedAt: null,
    });

    await expect(
      service.login({
        email: 'mona@gezira.club',
        password: 'WrongPassword',
        clubSlug: 'gezira',
      }),
    ).rejects.toThrow(AppException);

    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          failedLoginAttempts: 5,
          lockedUntil: expect.any(Date),
        }),
      }),
    );
  });

  it('revokes all refresh tokens if a revoked refresh token is reused', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-1',
      userId: 'user-1',
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 100000),
      user: { id: 'user-1', deletedAt: null },
    });

    await expect(service.refresh('replayed-token')).rejects.toThrow(
      AppException,
    );
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('rejects signupVerify if membership number is not found', async () => {
    prisma.club.findUnique.mockResolvedValue({ id: 'club-1', slug: 'gezira' });
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.member.findUnique.mockResolvedValue(null);

    await expect(
      service.signupVerify({
        membershipNo: 'GZ-99999',
        email: 'new@gezira.club',
        clubSlug: 'gezira',
      }),
    ).rejects.toThrow(AppException);
  });
});

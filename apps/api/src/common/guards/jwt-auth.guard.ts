import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthUser, ErrorCodes } from '@sportex/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AppException } from '../exceptions/app.exception';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const header = request.headers?.authorization as string | undefined;
    const user = header?.startsWith('Bearer ') ? await this.read(header.slice(7)) : null;
    if (!user) {
      throw new AppException(
        ErrorCodes.AUTH_INVALID,
        'Your session has ended. Please log in again.',
        HttpStatus.UNAUTHORIZED,
      );
    }
    request.user = user;
    return true;
  }

  private async read(token: string): Promise<AuthUser | null> {
    let payload: AuthUser & { sub?: string; purpose?: string };
    try {
      payload = await this.jwtService.verifyAsync(token, {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
    } catch {
      return null;
    }
    // Sign-up and two-step tokens share the key but carry a purpose. They never open a session.
    if (!payload.sub || !payload.role || payload.purpose) return null;
    // A deleted account stops at once instead of when its token runs out.
    const account = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { deletedAt: true, role: true, clubId: true },
    });
    if (!account || account.deletedAt || account.role !== payload.role) return null;
    return {
      id: payload.sub,
      clubId: account.clubId,
      email: payload.email,
      role: payload.role,
      fullName: payload.fullName,
      memberId: payload.memberId,
      membershipNo: payload.membershipNo,
      memberType: payload.memberType,
      staffId: payload.staffId,
    };
  }
}

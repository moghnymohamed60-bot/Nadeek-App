import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthUser, ErrorCodes } from '@sportex/shared';
import { AppException } from '../exceptions/app.exception';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers?.authorization as string | undefined;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new AppException(
        ErrorCodes.AUTH_INVALID,
        'Missing or invalid authorization token',
        HttpStatus.UNAUTHORIZED,
      );
    }
    const token = authHeader.slice(7);
    try {
      const payload = await this.jwtService.verifyAsync<AuthUser & { sub: string }>(
        token,
        { secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET') },
      );
      request.user = {
        id: payload.sub,
        clubId: payload.clubId,
        email: payload.email,
        role: payload.role,
        fullName: payload.fullName,
        memberId: payload.memberId,
        membershipNo: payload.membershipNo,
        memberType: payload.memberType,
        staffId: payload.staffId,
      };
      return true;
    } catch {
      throw new AppException(
        ErrorCodes.AUTH_INVALID,
        'Session expired or invalid',
        HttpStatus.UNAUTHORIZED,
      );
    }
  }
}

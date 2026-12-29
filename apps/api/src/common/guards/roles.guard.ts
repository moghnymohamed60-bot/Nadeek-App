import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthUser, ErrorCodes, Role } from '@sportex/shared';
import { ROLES_KEY } from '../decorators/auth.decorators';
import { AppException } from '../exceptions/app.exception';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }
    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthUser | undefined;
    if (!user || !requiredRoles.includes(user.role)) {
      throw new AppException(
        ErrorCodes.FORBIDDEN_ROLE,
        'You do not have permission to access this resource',
        HttpStatus.FORBIDDEN,
      );
    }
    return true;
  }
}

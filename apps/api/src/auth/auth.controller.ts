import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  AuthUser,
  ChangePasswordSchema,
  DeleteAccountSchema,
  LoginCodeSchema,
  LoginInput,
  LoginSchema,
  PasswordResetConfirmSchema,
  PasswordResetRequestSchema,
  RefreshTokenSchema,
  SignupCompleteInput,
  SignupCompleteSchema,
  SignupConfirmOtpInput,
  SignupConfirmOtpSchema,
  SignupVerifyInput,
  SignupVerifySchema,
} from '@sportex/shared';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ZBody } from '../common/decorators/zbody.decorator';
import { AuthService } from './auth.service';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  login(@ZBody(LoginSchema) body: LoginInput) {
    return this.authService.login(body);
  }

  @Post('login/code')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  loginWithCode(@ZBody(LoginCodeSchema) body: { challengeToken: string; code: string }) {
    return this.authService.loginWithCode(body.challengeToken, body.code);
  }

  @Post('refresh')
  refresh(
    @ZBody(RefreshTokenSchema)
    body: { refreshToken: string },
  ) {
    return this.authService.refresh(body.refreshToken);
  }

  @Post('logout')
  logout(@Body() body: { refreshToken?: string }) {
    return this.authService.logout(body?.refreshToken);
  }

  @Post('signup/verify')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  signupVerify(
    @ZBody(SignupVerifySchema) body: SignupVerifyInput,
  ) {
    return this.authService.signupVerify(body);
  }

  @Post('signup/confirm-otp')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  signupConfirmOtp(
    @ZBody(SignupConfirmOtpSchema)
    body: SignupConfirmOtpInput,
  ) {
    return this.authService.signupConfirmOtp(body);
  }

  @Post('signup/complete')
  signupComplete(
    @ZBody(SignupCompleteSchema)
    body: SignupCompleteInput,
  ) {
    return this.authService.signupComplete(body);
  }

  @Post('password-reset/request')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  requestReset(
    @ZBody(PasswordResetRequestSchema)
    body: { email: string; clubSlug: string },
  ) {
    return this.authService.requestPasswordReset(body.email, body.clubSlug);
  }

  @Post('password-reset/confirm')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  confirmReset(
    @ZBody(PasswordResetConfirmSchema)
    body: { email: string; code: string; newPassword: string; clubSlug: string },
  ) {
    return this.authService.confirmPasswordReset(
      body.email,
      body.code,
      body.newPassword,
      body.clubSlug,
    );
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Post('change-password')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  changePassword(
    @CurrentUser() user: AuthUser,
    @ZBody(ChangePasswordSchema) body: { currentPassword: string; newPassword: string },
  ) {
    return this.authService.changePassword(user, body.currentPassword, body.newPassword);
  }

  @Post('delete-account')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  deleteAccount(
    @CurrentUser() user: AuthUser,
    @ZBody(DeleteAccountSchema)
    body: { password: string },
  ) {
    return this.authService.deleteAccount(user, body.password);
  }
}

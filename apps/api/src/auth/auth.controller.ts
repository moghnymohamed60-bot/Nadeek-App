import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  AuthUser,
  DeleteAccountSchema,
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
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AuthService } from './auth.service';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  login(@Body(new ZodValidationPipe(LoginSchema)) body: LoginInput) {
    return this.authService.login(body);
  }

  @Post('refresh')
  refresh(
    @Body(new ZodValidationPipe(RefreshTokenSchema))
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
    @Body(new ZodValidationPipe(SignupVerifySchema)) body: SignupVerifyInput,
  ) {
    return this.authService.signupVerify(body);
  }

  @Post('signup/confirm-otp')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  signupConfirmOtp(
    @Body(new ZodValidationPipe(SignupConfirmOtpSchema))
    body: SignupConfirmOtpInput,
  ) {
    return this.authService.signupConfirmOtp(body);
  }

  @Post('signup/complete')
  signupComplete(
    @Body(new ZodValidationPipe(SignupCompleteSchema))
    body: SignupCompleteInput,
  ) {
    return this.authService.signupComplete(body);
  }

  @Post('password-reset/request')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  requestReset(
    @Body(new ZodValidationPipe(PasswordResetRequestSchema))
    body: { email: string; clubSlug: string },
  ) {
    return this.authService.requestPasswordReset(body.email, body.clubSlug);
  }

  @Post('password-reset/confirm')
  confirmReset(
    @Body(new ZodValidationPipe(PasswordResetConfirmSchema))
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

  @Post('delete-account')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  deleteAccount(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(DeleteAccountSchema))
    body: { password: string },
  ) {
    return this.authService.deleteAccount(user, body.password);
  }
}

import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, DaySchema } from '@sportex/shared';
import { z } from 'zod';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { MembersService } from './members.service';

const RangeSchema = z
  .object({ from: DaySchema.optional(), to: DaySchema.optional() })
  .refine((r) => !r.from || !r.to || r.from <= r.to, 'The end must not be before the start');

@ApiTags('members')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('members/me')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get('home')
  home(@CurrentUser() user: AuthUser) {
    return this.members.getHome(user);
  }

  @Get('profile')
  profile(@CurrentUser() user: AuthUser) {
    return this.members.getProfile(user);
  }

  @Get('membership')
  membership(@CurrentUser() user: AuthUser) {
    return this.members.getMembership(user);
  }

  @Get('schedule')
  schedule(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(RangeSchema)) range: z.infer<typeof RangeSchema>,
  ) {
    return this.members.getSchedule(user, range.from, range.to);
  }

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser, @Query('memberId') memberId?: string) {
    return this.members.getDashboard(user, memberId);
  }

  @Get('standings')
  standings(@CurrentUser() user: AuthUser, @Query('memberId') memberId?: string) {
    return this.members.getStandings(user, memberId);
  }

  @Get('export')
  export(@CurrentUser() user: AuthUser) {
    return this.members.exportMyData(user);
  }
}

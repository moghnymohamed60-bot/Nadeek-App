import { Controller, Get, Module, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  AuthUser, CreateSessionInput, CreateSessionSchema, DaySchema, RecordResultInput,
  RecordResultSchema, ReportInjuryInput, ReportInjurySchema, SaveAnalyticsInput,
  SaveAnalyticsSchema, SaveAttendanceInput, SaveAttendanceSchema,
} from '@sportex/shared';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { ZBody } from '../common/decorators/zbody.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { MembersModule } from '../members/members.module';
import { CoachService } from './coach.service';

@ApiTags('coach')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('COACH')
@Controller('coach')
export class CoachController {
  constructor(private readonly coach: CoachService) {}

  @Get('teams')
  teams(@CurrentUser() user: AuthUser) {
    return this.coach.teams(user);
  }

  @Get('home')
  home(@CurrentUser() user: AuthUser, @Query('teamId') teamId?: string) {
    return this.coach.home(user, teamId);
  }

  @Get('plan')
  plan(
    @CurrentUser() user: AuthUser,
    @Query('from', new ZodValidationPipe(DaySchema.optional())) from?: string,
    @Query('teamId') teamId?: string,
  ) {
    return this.coach.plan(user, from, teamId);
  }

  @Post('sessions')
  addSession(
    @CurrentUser() user: AuthUser,
    @ZBody(CreateSessionSchema) body: CreateSessionInput,
    @Query('teamId') teamId?: string,
  ) {
    return this.coach.addSession(user, body, teamId);
  }

  @Get('attendance')
  attendance(
    @CurrentUser() user: AuthUser,
    @Query('sessionId') sessionId?: string,
    @Query('teamId') teamId?: string,
  ) {
    return this.coach.attendance(user, sessionId, teamId);
  }

  @Post('sessions/:id/attendance')
  saveAttendance(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(SaveAttendanceSchema) body: SaveAttendanceInput,
  ) {
    return this.coach.saveAttendance(user, id, body);
  }

  @Get('players')
  players(@CurrentUser() user: AuthUser, @Query('teamId') teamId?: string) {
    return this.coach.players(user, teamId);
  }

  @Get('players/:id')
  player(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.coach.getPlayer(user, id);
  }

  @Post('players/:id/analytics')
  analytics(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(SaveAnalyticsSchema) body: SaveAnalyticsInput,
  ) {
    return this.coach.saveAnalytics(user, id, body);
  }

  @Post('players/:id/injuries')
  injury(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(ReportInjurySchema) body: ReportInjuryInput,
  ) {
    return this.coach.reportInjury(user, id, body);
  }

  @Get('results')
  results(@CurrentUser() user: AuthUser, @Query('teamId') teamId?: string) {
    return this.coach.results(user, teamId);
  }

  @Get('matches/:id')
  match(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.coach.getMatch(user, id);
  }

  @Post('matches/:id/result')
  result(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(RecordResultSchema) body: RecordResultInput,
  ) {
    return this.coach.recordResult(user, id, body);
  }
}

@Module({
  imports: [MembersModule],
  controllers: [CoachController],
  providers: [CoachService],
})
export class CoachModule {}

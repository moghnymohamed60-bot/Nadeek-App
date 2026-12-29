import { Controller, Get, Module, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  AnswerSchema, AuthUser, ClearanceSchema, QuestionSchema, SavePlanInput, SavePlanSchema,
  TickSchema,
} from '@sportex/shared';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { ZBody } from '../common/decorators/zbody.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { MedicalService } from './medical.service';

@ApiTags('medical')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('MEMBER')
@Controller('medical/recovery')
export class RecoveryController {
  constructor(private readonly medical: MedicalService) {}

  @Get()
  recovery(@CurrentUser() user: AuthUser, @Query('memberId') memberId?: string) {
    return this.medical.recovery(user, memberId);
  }

  @Post(':planId/confirm')
  confirm(@CurrentUser() user: AuthUser, @Param('planId') planId: string) {
    return this.medical.confirm(user, planId);
  }

  @Post(':planId/ticks')
  tick(
    @CurrentUser() user: AuthUser,
    @Param('planId') planId: string,
    @ZBody(TickSchema) body: { key: string; count: number },
  ) {
    return this.medical.tick(user, planId, body.key, body.count);
  }

  @Post(':planId/questions')
  ask(
    @CurrentUser() user: AuthUser,
    @Param('planId') planId: string,
    @ZBody(QuestionSchema) body: { question: string },
  ) {
    return this.medical.ask(user, planId, body.question);
  }
}

@ApiTags('doctor')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('DOCTOR')
@Controller('doctor')
export class DoctorController {
  constructor(private readonly medical: MedicalService) {}

  @Get('cases')
  inbox(@CurrentUser() user: AuthUser) {
    return this.medical.inbox(user);
  }

  @Get('cases/:id')
  getCase(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.medical.getCase(user, id);
  }

  @Post('cases/:id/plan')
  savePlan(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(SavePlanSchema) body: SavePlanInput,
  ) {
    return this.medical.savePlan(user, id, body);
  }

  @Get('players')
  players(@CurrentUser() user: AuthUser) {
    return this.medical.listPlayers(user);
  }

  @Post('players/:id/clearance')
  clearance(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(ClearanceSchema) body: { status: 'CLEARED' | 'MEDICAL_HOLD'; note?: string },
  ) {
    return this.medical.setClearance(user, id, body);
  }

  @Post('questions/:id/answer')
  answer(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(AnswerSchema) body: { answer: string },
  ) {
    return this.medical.answer(user, id, body.answer);
  }
}

@Module({
  controllers: [RecoveryController, DoctorController],
  providers: [MedicalService],
  exports: [MedicalService],
})
export class MedicalModule {}

import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CreateRegistrationInput, CreateRegistrationSchema } from '@sportex/shared';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { ZBody } from '../common/decorators/zbody.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RegistrationsService } from './registrations.service';

@ApiTags('registrations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('registrations')
export class RegistrationsController {
  constructor(private readonly registrations: RegistrationsService) {}

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @ZBody(CreateRegistrationSchema) body: CreateRegistrationInput,
  ) {
    return this.registrations.create(user, body);
  }

  @Get('me')
  listMine(@CurrentUser() user: AuthUser) {
    return this.registrations.listMine(user);
  }

  @Get(':id')
  getOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.registrations.getOne(user, id);
  }
}

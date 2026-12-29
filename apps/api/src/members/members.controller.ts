import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser } from '@sportex/shared';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { MembersService } from './members.service';

@ApiTags('members')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('members/me')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Get('profile')
  getProfile(@CurrentUser() user: AuthUser) {
    return this.membersService.getProfile(user);
  }

  @Get('schedule')
  getSchedule(@CurrentUser() user: AuthUser, @Query('day') day?: string) {
    return this.membersService.getSchedule(user, day);
  }

  @Get('dashboard')
  getDashboard(@CurrentUser() user: AuthUser) {
    return this.membersService.getDashboard(user);
  }

  @Get('standings')
  getStandings(@CurrentUser() user: AuthUser) {
    return this.membersService.getStandings(user);
  }

  @Get('export')
  exportData(@CurrentUser() user: AuthUser) {
    return this.membersService.exportMyData(user);
  }
}

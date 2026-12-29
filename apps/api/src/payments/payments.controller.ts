import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  AuthUser, ConfirmMockPaymentInput, ConfirmMockPaymentSchema, PaginationQuerySchema,
} from '@sportex/shared';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { ZBody } from '../common/decorators/zbody.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PaymentsService } from './payments.service';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  list(@CurrentUser() user: AuthUser, @Query() query: Record<string, unknown>) {
    const { page, limit } = PaginationQuerySchema.parse(query);
    return this.payments.list(user, page, limit);
  }

  @Get('summary')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  summary(@CurrentUser() user: AuthUser) {
    return this.payments.summary(user);
  }

  @Get(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payments.getMine(user, id);
  }

  @Post(':id/retry')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  retry(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.payments.retry(user, id);
  }

  @Post(':id/confirm-mock')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  confirmMock(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(ConfirmMockPaymentSchema) body: ConfirmMockPaymentInput,
  ) {
    return this.payments.confirmMockPayment(user, id, body);
  }

  @Post('webhook/paymob')
  @HttpCode(200)
  paymobWebhook(@Body() payload: { obj?: Record<string, unknown> }, @Query('hmac') hmac = '') {
    return this.payments.handlePaymobWebhook(payload, hmac);
  }
}

import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  AuthUser,
  ConfirmMockPaymentInput,
  ConfirmMockPaymentSchema,
  PaginationQuerySchema,
} from '@sportex/shared';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentsService } from './payments.service';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentsService: PaymentsService,
  ) {}

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: Record<string, unknown>,
  ) {
    if (!user.memberId) return { items: [], total: 0, page: 1, limit: 20 };
    const { page, limit } = PaginationQuerySchema.parse(query);
    const where = { clubId: user.clubId, memberId: user.memberId };
    const [items, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.payment.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  @Post(':id/confirm-mock')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  confirmMock(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(ConfirmMockPaymentSchema))
    body: ConfirmMockPaymentInput,
  ) {
    return this.paymentsService.confirmMockPayment(user, id, body);
  }

  @Post('webhook/paymob')
  paymobWebhook(
    @Body() payload: Record<string, unknown>,
    @Headers('hmac') hmac = '',
  ) {
    return this.paymentsService.handlePaymobWebhook(payload, hmac);
  }
}

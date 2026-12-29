import { Global, Module } from '@nestjs/common';
import {
  MockPaymentProvider,
  PaymobPaymentProvider,
} from './payment.providers';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Global()
@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, MockPaymentProvider, PaymobPaymentProvider],
  exports: [PaymentsService],
})
export class PaymentsModule {}

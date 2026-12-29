import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthUser,
  ConfirmMockPaymentInput,
  ErrorCodes,
} from '@sportex/shared';
import { AppException } from '../common/exceptions/app.exception';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  MockPaymentProvider,
  PaymobPaymentProvider,
} from './payment.providers';
import { PaymentProvider } from './payment-provider.interface';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly mockProvider: MockPaymentProvider,
    private readonly paymobProvider: PaymobPaymentProvider,
    private readonly notifications: NotificationsService,
  ) {}

  getActiveProvider(): PaymentProvider {
    const mode = this.configService.get<string>('PAYMENT_PROVIDER', 'mock');
    return mode.toLowerCase() === 'paymob'
      ? this.paymobProvider
      : this.mockProvider;
  }

  async createPayment(params: {
    clubId: string;
    memberId: string;
    email: string;
    fullName: string;
    purpose: 'BOOKING' | 'RENEWAL' | 'TRIP';
    referenceId: string;
    amountEgp: number;
    idempotencyKey?: string;
    metadata?: Record<string, unknown>;
  }) {
    if (params.idempotencyKey) {
      const existing = await this.prisma.payment.findUnique({
        where: { idempotencyKey: params.idempotencyKey },
      });
      if (existing) return existing;
    }

    const provider = this.getActiveProvider();
    const payment = await this.prisma.payment.create({
      data: {
        clubId: params.clubId,
        memberId: params.memberId,
        purpose: params.purpose,
        referenceId: params.referenceId,
        amountEgp: params.amountEgp,
        provider: provider.name,
        status: 'PENDING',
        idempotencyKey: params.idempotencyKey,
        metadata: (params.metadata ?? {}) as object,
      },
    });

    const intent = await provider.createIntent({
      paymentId: payment.id,
      amountEgp: params.amountEgp,
      email: params.email,
      fullName: params.fullName,
    });

    return this.prisma.payment.update({
      where: { id: payment.id },
      data: { providerRef: intent.providerRef },
    });
  }

  async confirmMockPayment(
    user: AuthUser,
    paymentId: string,
    input: ConfirmMockPaymentInput,
  ) {
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, clubId: user.clubId },
    });
    if (!payment) {
      throw new AppException(
        ErrorCodes.NOT_FOUND,
        'Payment not found',
        HttpStatus.NOT_FOUND,
      );
    }

    if (payment.status === 'SUCCEEDED') {
      return payment;
    }

    try {
      this.mockProvider.validateCard(input.cardNumber, input.simulateFailure);
    } catch (err) {
      if (
        err instanceof AppException &&
        (err.getResponse() as { code?: string }).code === ErrorCodes.PAYMENT_FAILED
      ) {
        await this.prisma.payment.update({
          where: { id: payment.id },
          data: { status: 'FAILED' },
        });
      }
      throw err;
    }

    return this.markSucceededAndFulfill(payment.id);
  }

  async handlePaymobWebhook(
    payload: Record<string, unknown>,
    hmac: string,
  ) {
    if (!this.paymobProvider.verifyHmac(payload, hmac)) {
      throw new AppException(
        ErrorCodes.AUTH_INVALID,
        'Invalid webhook signature',
        HttpStatus.UNAUTHORIZED,
      );
    }
    const obj = (payload.obj ?? payload) as {
      success?: boolean;
      order?: { merchant_order_id?: string };
    };
    const paymentId = obj.order?.merchant_order_id;
    if (!paymentId) return { ok: true };

    if (obj.success) {
      await this.markSucceededAndFulfill(paymentId);
    } else {
      await this.prisma.payment.updateMany({
        where: { id: paymentId, status: 'PENDING' },
        data: { status: 'FAILED' },
      });
    }
    return { ok: true };
  }

  async markSucceededAndFulfill(paymentId: string) {
    const payment = await this.prisma.payment.update({
      where: { id: paymentId },
      data: { status: 'SUCCEEDED', paidAt: new Date() },
      include: { member: true },
    });

    if (payment.purpose === 'BOOKING') {
      const booking = await this.prisma.booking.update({
        where: { id: payment.referenceId },
        data: { status: 'CONFIRMED' },
        include: { court: true },
      });
      if (payment.member.userId) {
        await this.notifications.createForUser({
          clubId: payment.clubId,
          userId: payment.member.userId,
          type: 'BOOKING_CONFIRMED',
          title: 'Court booking confirmed',
          body: `${booking.court.name} booked for ${booking.bookingDate.toISOString().slice(0, 10)} at ${booking.startHour}:00.`,
          deepLink: `/bookings/${booking.id}`,
        });
      }
    } else if (payment.purpose === 'TRIP') {
      const tripBooking = await this.prisma.tripBooking.update({
        where: { id: payment.referenceId },
        data: { status: 'CONFIRMED' },
        include: { trip: true },
      });
      if (payment.member.userId) {
        await this.notifications.createForUser({
          clubId: payment.clubId,
          userId: payment.member.userId,
          type: 'TRIP_CONFIRMED',
          title: 'Trip booking confirmed',
          body: `Your trip to ${tripBooking.trip.city} for ${tripBooking.numPeople} is confirmed.`,
          deepLink: `/trips/${tripBooking.tripId}`,
        });
      }
    } else if (payment.purpose === 'RENEWAL') {
      const planId = payment.referenceId;
      const plan = await this.prisma.membershipPlan.findUnique({
        where: { id: planId },
      });
      if (plan) {
        const latest = await this.prisma.membership.findFirst({
          where: { memberId: payment.memberId, clubId: payment.clubId },
          orderBy: { endDate: 'desc' },
        });
        const baseDate =
          latest && latest.endDate > new Date() ? latest.endDate : new Date();
        const newEnd = new Date(baseDate);
        newEnd.setMonth(newEnd.getMonth() + plan.durationMonths);

        await this.prisma.membership.create({
          data: {
            clubId: payment.clubId,
            memberId: payment.memberId,
            planId: plan.id,
            startDate: baseDate,
            endDate: newEnd,
            status: 'ACTIVE',
          },
        });
        if (payment.member.userId) {
          await this.notifications.createForUser({
            clubId: payment.clubId,
            userId: payment.member.userId,
            type: 'MEMBERSHIP_RENEWED',
            title: 'Membership renewed',
            body: `Your ${plan.name} is active until ${newEnd.toISOString().slice(0, 10)}.`,
            deepLink: '/membership',
          });
        }
      }
    }

    return payment;
  }

  async refundPayment(params: {
    clubId: string;
    referenceId: string;
    amountEgp: number;
    reason: string;
  }) {
    if (params.amountEgp <= 0) return null;
    const payment = await this.prisma.payment.findFirst({
      where: {
        clubId: params.clubId,
        referenceId: params.referenceId,
        status: 'SUCCEEDED',
      },
    });
    if (!payment) return null;

    const provider = this.getActiveProvider();
    const res = await provider.refund({
      providerRef: payment.providerRef ?? payment.id,
      amountEgp: params.amountEgp,
    });

    await this.prisma.payment.update({
      where: { id: payment.id },
      data: { status: 'REFUNDED' },
    });

    return this.prisma.refund.create({
      data: {
        clubId: params.clubId,
        paymentId: payment.id,
        amountEgp: params.amountEgp,
        reason: params.reason,
        status: 'SUCCEEDED',
        providerRef: res.refundRef,
      },
    });
  }
}

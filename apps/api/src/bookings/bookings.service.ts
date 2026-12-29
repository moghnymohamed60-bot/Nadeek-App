import { HttpStatus, Injectable } from '@nestjs/common';
import {
  AuthUser,
  CreateBookingInput,
  ErrorCodes,
} from '@sportex/shared';
import { AppException } from '../common/exceptions/app.exception';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { PrismaService } from '../prisma/prisma.service';

export function calculateRefundAmount(
  priceEgp: number,
  startTime: Date,
  now: Date = new Date(),
): number {
  const hoursUntilStart = (startTime.getTime() - now.getTime()) / 3_600_000;
  if (hoursUntilStart >= 24) return priceEgp;
  if (hoursUntilStart >= 4) return Math.round(priceEgp * 0.5);
  return 0;
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentsService: PaymentsService,
    private readonly notifications: NotificationsService,
  ) {}

  async createBooking(
    user: AuthUser,
    input: CreateBookingInput,
    idempotencyKey?: string,
  ) {
    if (!user.memberId) {
      throw new AppException(
        ErrorCodes.FORBIDDEN_ROLE,
        'Only members can book courts',
        HttpStatus.FORBIDDEN,
      );
    }

    if (idempotencyKey) {
      const existing = await this.prisma.booking.findUnique({
        where: { idempotencyKey },
        include: { court: true },
      });
      if (existing) {
        const payment = await this.prisma.payment.findFirst({
          where: { referenceId: existing.id, purpose: 'BOOKING' },
        });
        return { booking: existing, payment };
      }
    }

    const court = await this.prisma.court.findFirst({
      where: { id: input.courtId, clubId: user.clubId, isActive: true },
    });
    if (!court) {
      throw new AppException(
        ErrorCodes.NOT_FOUND,
        'Court not found',
        HttpStatus.NOT_FOUND,
      );
    }

    const endHour = input.startHour + input.durationHours;
    if (input.startHour < court.openHour || endHour > court.closeHour) {
      throw new AppException(
        ErrorCodes.VALIDATION_ERROR,
        `Court is open from ${court.openHour}:00 to ${court.closeHour}:00`,
        HttpStatus.BAD_REQUEST,
      );
    }

    const bookingDate = new Date(`${input.bookingDate}T00:00:00.000Z`);
    const startTime = new Date(bookingDate);
    startTime.setUTCHours(input.startHour, 0, 0, 0);
    const endTime = new Date(bookingDate);
    endTime.setUTCHours(endHour, 0, 0, 0);
    const priceEgp = court.pricePerHourEgp * input.durationHours;

    let booking;
    try {
      booking = await this.prisma.$transaction(async (tx) => {
        const created = await tx.booking.create({
          data: {
            clubId: user.clubId,
            courtId: court.id,
            memberId: user.memberId!,
            bookingDate,
            startHour: input.startHour,
            durationHours: input.durationHours,
            startTime,
            endTime,
            status: 'PENDING_PAYMENT',
            priceEgp,
            idempotencyKey,
          },
          include: { court: true },
        });

        for (let h = input.startHour; h < endHour; h++) {
          await tx.bookingSlotLock.create({
            data: {
              clubId: user.clubId,
              courtId: court.id,
              bookingDate,
              hour: h,
              bookingId: created.id,
            },
          });
        }

        return created;
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'P2002') {
        throw new AppException(
          ErrorCodes.SLOT_TAKEN,
          'This court slot is already booked',
          HttpStatus.CONFLICT,
        );
      }
      throw err;
    }

    const payment = await this.paymentsService.createPayment({
      clubId: user.clubId,
      memberId: user.memberId,
      email: user.email,
      fullName: user.fullName,
      purpose: 'BOOKING',
      referenceId: booking.id,
      amountEgp: priceEgp,
      idempotencyKey: idempotencyKey ? `pay_${idempotencyKey}` : undefined,
      metadata: { courtName: court.name, date: input.bookingDate },
    });

    return { booking, payment };
  }

  async listMyBookings(user: AuthUser) {
    if (!user.memberId) return { items: [] };
    const items = await this.prisma.booking.findMany({
      where: { clubId: user.clubId, memberId: user.memberId },
      include: { court: true },
      orderBy: { startTime: 'desc' },
    });
    return { items };
  }

  async getBooking(user: AuthUser, id: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id, clubId: user.clubId, memberId: user.memberId },
      include: { court: true },
    });
    if (!booking) {
      throw new AppException(
        ErrorCodes.NOT_FOUND,
        'Booking not found',
        HttpStatus.NOT_FOUND,
      );
    }
    return booking;
  }

  async cancelBooking(user: AuthUser, id: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id, clubId: user.clubId, memberId: user.memberId },
      include: { court: true },
    });
    if (!booking) {
      throw new AppException(
        ErrorCodes.NOT_FOUND,
        'Booking not found',
        HttpStatus.NOT_FOUND,
      );
    }
    if (booking.status === 'CANCELLED') {
      return booking;
    }

    const refundEgp =
      booking.status === 'CONFIRMED'
        ? calculateRefundAmount(booking.priceEgp, booking.startTime)
        : 0;

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.bookingSlotLock.deleteMany({
        where: { bookingId: booking.id },
      });
      return tx.booking.update({
        where: { id: booking.id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          refundEgp,
        },
        include: { court: true },
      });
    });

    if (refundEgp > 0) {
      await this.paymentsService.refundPayment({
        clubId: user.clubId,
        referenceId: booking.id,
        amountEgp: refundEgp,
        reason: 'Member cancelled booking',
      });
    }

    await this.notifications.createForUser({
      clubId: user.clubId,
      userId: user.id,
      type: 'BOOKING_CANCELLED',
      title: 'Booking cancelled',
      body: `Your ${booking.court.name} booking was cancelled.${refundEgp > 0 ? ` Refund: ${refundEgp} EGP.` : ''}`,
      deepLink: `/bookings/${booking.id}`,
    });

    return updated;
  }
}

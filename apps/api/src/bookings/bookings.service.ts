import { Injectable } from '@nestjs/common';
import {
  addDays, AuthUser, CreateBookingInput, dateOnly, ErrorCodes, fmtDay, fmtEgp, ymd, zonedToUtc,
} from '@sportex/shared';
import { ClockService } from '../clock/clock.service';
import { conflict, invalid, isUniqueViolation, notFound } from '../common/errors';
import { requireMember } from '../common/members.access';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { PrismaService } from '../prisma/prisma.service';

export const HOLD_MINUTES = 10;
export const BOOK_AHEAD_DAYS = 30;

/** The deposit comes back when cancelling 24 hours ahead, or within 10 minutes of paying. */
export function calculateRefundAmount(
  depositEgp: number,
  startTime: Date,
  now: Date = new Date(),
  paidAt?: Date | null,
): number {
  const hoursLeft = (startTime.getTime() - now.getTime()) / 3_600_000;
  const minutesSincePaid = paidAt ? (now.getTime() - paidAt.getTime()) / 60_000 : Infinity;
  return hoursLeft >= 24 || (hoursLeft > 0 && minutesSincePaid <= 10) ? depositEgp : 0;
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly notifications: NotificationsService,
    private readonly clock: ClockService,
  ) {}

  async createBooking(user: AuthUser, input: CreateBookingInput, clientKey?: string) {
    const memberId = requireMember(user);
    const idempotencyKey = clientKey ? `${user.id}:${clientKey}`.slice(0, 110) : undefined;
    if (idempotencyKey) {
      const existing = await this.prisma.booking.findUnique({
        where: { idempotencyKey },
        include: { court: true },
      });
      if (existing) {
        const payment = await this.prisma.payment.findFirst({ where: { referenceId: existing.id } });
        return { booking: existing, payment };
      }
    }
    const court = await this.prisma.court.findFirst({
      where: { id: input.courtId, clubId: user.clubId, isActive: true },
    });
    if (!court) throw notFound('Court');

    const endHour = input.startHour + input.durationHours;
    if (input.startHour < court.openHour || endHour > court.closeHour) {
      throw invalid(`The court is open from ${court.openHour}:00 to ${court.closeHour}:00`, 'startHour');
    }
    const tz = await this.clock.tz(user.clubId);
    const today = await this.clock.today(user.clubId);
    const startTime = zonedToUtc(input.bookingDate, input.startHour, 0, tz);
    if (startTime <= new Date()) throw invalid('Choose a time in the future', 'startHour');
    if (input.bookingDate > addDays(today, BOOK_AHEAD_DAYS)) {
      throw invalid(`You can book up to ${BOOK_AHEAD_DAYS} days ahead`, 'bookingDate');
    }
    const priceEgp = court.pricePerHourEgp * input.durationHours;
    const depositEgp = Math.ceil((priceEgp * court.depositPercent) / 100);
    await this.releaseExpiredHolds(court.id);

    let booking;
    try {
      booking = await this.prisma.booking.create({
        data: {
          clubId: user.clubId,
          courtId: court.id,
          memberId,
          bookingDate: dateOnly(input.bookingDate),
          startHour: input.startHour,
          durationHours: input.durationHours,
          startTime,
          endTime: new Date(startTime.getTime() + input.durationHours * 3_600_000),
          priceEgp,
          depositEgp,
          openSpots: input.openSpots ?? false,
          holdExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000),
          idempotencyKey,
          // One row per hour. The unique index on (court, day, hour) makes double booking impossible.
          slotLocks: {
            create: Array.from({ length: input.durationHours }, (_, i) => ({
              clubId: user.clubId,
              courtId: court.id,
              bookingDate: dateOnly(input.bookingDate),
              hour: input.startHour + i,
            })),
          },
        },
        include: { court: true },
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw conflict('This court slot is already booked', ErrorCodes.SLOT_TAKEN);
      }
      throw err;
    }
    const payment = await this.payments.createPayment({
      clubId: user.clubId,
      memberId,
      email: user.email,
      fullName: user.fullName,
      purpose: 'BOOKING',
      referenceId: booking.id,
      amountEgp: depositEgp,
      method: input.method ?? 'CARD',
      idempotencyKey: idempotencyKey ? `pay_${idempotencyKey}` : undefined,
      metadata: { title: court.name, category: 'Court bookings' },
    });
    return { booking, payment };
  }

  /** Unpaid holds free their slot after ten minutes. */
  async releaseExpiredHolds(courtId?: string) {
    const expired = await this.prisma.booking.findMany({
      where: {
        status: 'PENDING_PAYMENT',
        holdExpiresAt: { lt: new Date() },
        ...(courtId ? { courtId } : {}),
      },
      select: { id: true },
      take: 200,
    });
    for (const { id } of expired) {
      await this.prisma.$transaction(async (tx) => {
        const ended = await tx.booking.updateMany({
          where: { id, status: 'PENDING_PAYMENT' },
          data: { status: 'CANCELLED', cancelledAt: new Date(), refundEgp: 0 },
        });
        if (ended.count === 0) return;
        await tx.bookingSlotLock.deleteMany({ where: { bookingId: id } });
        await tx.payment.updateMany({
          where: { referenceId: id, status: 'PENDING' },
          data: { status: 'FAILED' },
        });
      });
    }
    return expired.length;
  }

  async listMyBookings(user: AuthUser) {
    const items = await this.prisma.booking.findMany({
      where: { clubId: user.clubId, memberId: requireMember(user) },
      include: { court: true },
      orderBy: { startTime: 'desc' },
      take: 100,
    });
    return { items };
  }

  async getBooking(user: AuthUser, id: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id, clubId: user.clubId, memberId: requireMember(user) },
      include: { court: true, players: { include: { member: { select: { fullName: true } } } } },
    });
    if (!booking) throw notFound('Booking');
    const payment = await this.prisma.payment.findFirst({
      where: { referenceId: id, purpose: 'BOOKING' },
    });
    return {
      ...booking,
      payment,
      players: booking.players.map((p) => p.member.fullName),
      refundIfCancelledEgp:
        booking.status === 'CONFIRMED'
          ? calculateRefundAmount(booking.depositEgp, booking.startTime, new Date(), payment?.paidAt)
          : 0,
    };
  }

  async cancelBooking(user: AuthUser, id: string) {
    const booking = await this.getBooking(user, id);
    if (booking.status === 'CANCELLED') return booking;
    if (booking.startTime <= new Date()) throw conflict('This booking has already started');
    const refundEgp = booking.refundIfCancelledEgp;
    const cancelled = await this.prisma.$transaction(async (tx) => {
      const ended = await tx.booking.updateMany({
        where: { id, status: booking.status },
        data: { status: 'CANCELLED', cancelledAt: new Date(), refundEgp, openSpots: false },
      });
      if (ended.count === 0) return false;
      await tx.bookingSlotLock.deleteMany({ where: { bookingId: id } });
      return true;
    });
    // Leaving an unpaid checkout is not worth a message.
    if (cancelled && booking.status === 'CONFIRMED') {
      await this.payments.refundPayment({
        clubId: user.clubId,
        referenceId: id,
        amountEgp: refundEgp,
        reason: 'Member cancelled booking',
      });
      const day = fmtDay(ymd(booking.bookingDate));
      await this.notifications.createForUser({
        clubId: user.clubId,
        userId: user.id,
        type: 'BOOKING_CANCELLED',
        title: 'Booking cancelled',
        body: `${booking.court.name}, ${day}.${refundEgp > 0 ? ` ${fmtEgp(refundEgp)} is on its way back.` : ''}`,
        deepLink: `/bookings/${id}`,
      });
      const joined = await this.prisma.bookingPlayer.findMany({ where: { bookingId: id } });
      for (const p of joined) {
        await this.notifications.notifyMember(p.memberId, {
          clubId: user.clubId,
          type: 'BOOKING_CANCELLED',
          title: 'Game cancelled',
          body: `The game on ${booking.court.name}, ${day}, was cancelled by its host.`,
          deepLink: '/book',
        });
      }
    }
    return this.getBooking(user, id);
  }

  /** Games whose host switched on "Need more players?". */
  async listOpenGames(user: AuthUser) {
    const memberId = requireMember(user);
    const games = await this.prisma.booking.findMany({
      where: {
        clubId: user.clubId,
        status: 'CONFIRMED',
        openSpots: true,
        startTime: { gt: new Date() },
      },
      include: { court: true, players: true, member: { select: { fullName: true } } },
      orderBy: { startTime: 'asc' },
      take: 20,
    });
    return {
      items: games
        .map((g) => ({
          id: g.id,
          courtName: g.court.name,
          day: ymd(g.bookingDate),
          startHour: g.startHour,
          durationHours: g.durationHours,
          hostName: g.member.fullName,
          spotsLeft: g.court.players - 1 - g.players.length,
          isMine: g.memberId === memberId,
          joined: g.players.some((p) => p.memberId === memberId),
        }))
        .filter((g) => g.spotsLeft > 0 || g.joined),
    };
  }

  async joinGame(user: AuthUser, id: string) {
    const memberId = requireMember(user);
    const host = await this.prisma.$transaction(async (tx) => {
      // Lock the booking row so that two members cannot take the last spot together.
      await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${id} FOR UPDATE`;
      const game = await tx.booking.findFirst({
        where: {
          id,
          clubId: user.clubId,
          status: 'CONFIRMED',
          openSpots: true,
          startTime: { gt: new Date() },
        },
        include: { court: true, players: true },
      });
      if (!game) throw notFound('Game');
      if (game.memberId === memberId) throw conflict('This is your own game');
      if (game.players.some((p) => p.memberId === memberId)) return null;
      if (game.players.length >= game.court.players - 1) throw conflict('This game is full now');
      await tx.bookingPlayer.create({ data: { clubId: user.clubId, bookingId: id, memberId } });
      return game;
    });
    if (host) {
      await this.notifications.notifyMember(host.memberId, {
        clubId: user.clubId,
        type: 'GAME_JOINED',
        title: 'A player joined your game',
        body: `${user.fullName} joined ${host.court.name}, ${fmtDay(ymd(host.bookingDate))}`,
        deepLink: `/bookings/${id}`,
      });
    }
    return { ok: true };
  }
}

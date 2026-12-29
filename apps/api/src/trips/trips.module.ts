import {
  Controller, Get, Headers, Injectable, Module, Param, Post, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  AuthUser, BookTripInput, BookTripSchema, dateOnly, daysBetween, ErrorCodes, fmtDay, fmtEgp,
  GuestLookupSchema, ymd, zonedToUtc,
} from '@sportex/shared';
import type { Prisma } from '../../generated/prisma/client';
import { ClockService, refCode } from '../clock/clock.service';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { ZBody } from '../common/decorators/zbody.decorator';
import { conflict, notFound } from '../common/errors';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { requireMember } from '../common/members.access';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { PrismaService } from '../prisma/prisma.service';

const HOLD_MINUTES = 10;
export const FREE_CANCEL_HOURS = 48;

/** "7:00 AM" as minutes after midnight. */
export function minutesOf(time: string): number {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(time.trim());
  if (!m) return 0;
  const pm = m[3]?.toUpperCase() === 'PM';
  const hour = m[3] ? (Number(m[1]) % 12) + (pm ? 12 : 0) : Number(m[1]);
  return hour * 60 + Number(m[2]);
}

@Injectable()
export class TripsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly notifications: NotificationsService,
    private readonly clock: ClockService,
  ) {}

  /** Confirmed travellers, plus holds that have not run out. */
  private liveBookings(): Prisma.TripBookingWhereInput {
    return {
      OR: [
        { status: 'CONFIRMED' },
        { status: 'PENDING_PAYMENT', holdExpiresAt: { gt: new Date() } },
      ],
    };
  }

  private view(trip: Prisma.TripGetPayload<{ include: { bookings: true } }>) {
    const { bookings, startDate, endDate, ...rest } = trip;
    const taken = bookings.reduce((sum, b) => sum + b.numPeople, 0);
    const start = ymd(startDate);
    const end = ymd(endDate);
    return {
      ...rest,
      startDate: start,
      endDate: end,
      days: daysBetween(start, end) + 1,
      highlights: (rest.highlights as string[] | null) ?? [],
      seatsLeft: Math.max(0, trip.capacity - taken),
    };
  }

  async list(user: AuthUser) {
    const today = await this.clock.today(user.clubId);
    const trips = await this.prisma.trip.findMany({
      where: { clubId: user.clubId, isActive: true, startDate: { gte: dateOnly(today) } },
      include: { bookings: { where: this.liveBookings() } },
      orderBy: { startDate: 'asc' },
    });
    return { items: trips.map((t) => this.view(t)) };
  }

  async get(user: AuthUser, id: string) {
    const trip = await this.prisma.trip.findFirst({
      where: { id, clubId: user.clubId, isActive: true },
      include: { bookings: { where: this.liveBookings() } },
    });
    if (!trip) throw notFound('Trip');
    return this.view(trip);
  }

  /** Guests are looked up by member ID and shown by name only. */
  async guest(user: AuthUser, membershipNo: string) {
    requireMember(user);
    const member = await this.prisma.member.findFirst({
      where: { clubId: user.clubId, membershipNo, deletedAt: null },
      select: { id: true, fullName: true, membershipNo: true },
    });
    if (!member) throw notFound('Member');
    return member;
  }

  async book(user: AuthUser, tripId: string, input: BookTripInput, clientKey?: string) {
    const memberId = requireMember(user);
    const key = clientKey ? `trip_${user.id}:${clientKey}`.slice(0, 110) : undefined;
    if (key) {
      const existing = await this.prisma.tripBooking.findUnique({ where: { idempotencyKey: key } });
      if (existing) {
        const payment = await this.prisma.payment.findFirst({ where: { referenceId: existing.id } });
        return { booking: existing, payment };
      }
    }
    const trip = await this.get(user, tripId);
    const [tz, today] = await Promise.all([this.clock.tz(user.clubId), this.clock.today(user.clubId)]);
    if (this.departure(trip, tz) <= new Date()) throw conflict('This trip has already left');
    const ids = [...new Set(input.memberIds)];
    const people = await this.prisma.member.count({
      where: { id: { in: ids }, clubId: user.clubId, deletedAt: null },
    });
    if (people !== ids.length) throw notFound('Traveller');

    const booking = await this.prisma.$transaction(async (tx) => {
      // Bookings for one trip run one after the other, so seats are never sold twice.
      await tx.$queryRaw`SELECT id FROM trips WHERE id = ${tripId} FOR UPDATE`;
      const live = await tx.tripBooking.findMany({
        where: { tripId, ...this.liveBookings() },
        include: { passengers: { include: { member: { select: { fullName: true } } } } },
      });
      const twice = live.flatMap((b) => b.passengers).find((p) => ids.includes(p.memberId));
      if (twice) throw conflict(`${twice.member.fullName} already has a seat on this trip`);
      const left = trip.capacity - live.reduce((sum, b) => sum + b.numPeople, 0);
      if (ids.length > left) {
        throw conflict(
          left > 0 ? `Only ${left} ${left === 1 ? 'seat is' : 'seats are'} left` : 'This trip is full',
          ErrorCodes.TRIP_FULL,
        );
      }
      return tx.tripBooking.create({
        data: {
          clubId: user.clubId,
          tripId,
          memberId,
          refCode: refCode('TRP', today),
          numPeople: ids.length,
          totalPriceEgp: ids.length * trip.pricePerPersonEgp,
          holdExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000),
          idempotencyKey: key,
          passengers: { create: ids.map((id) => ({ clubId: user.clubId, memberId: id })) },
        },
      });
    });
    const payment = await this.payments.createPayment({
      clubId: user.clubId,
      memberId,
      email: user.email,
      fullName: user.fullName,
      purpose: 'TRIP',
      referenceId: booking.id,
      amountEgp: booking.totalPriceEgp,
      method: input.method,
      idempotencyKey: key ? `pay_${key}` : undefined,
      metadata: { title: trip.title, category: 'Trips' },
    });
    return { booking, payment };
  }

  private departure(trip: { startDate: string; departureTime: string }, tz: string) {
    const minutes = minutesOf(trip.departureTime);
    return zonedToUtc(trip.startDate, Math.floor(minutes / 60), minutes % 60, tz);
  }

  async getBooking(user: AuthUser, id: string) {
    const b = await this.prisma.tripBooking.findFirst({
      where: { id, clubId: user.clubId, memberId: requireMember(user) },
      include: {
        trip: { include: { bookings: { where: this.liveBookings() } } },
        passengers: { include: { member: { select: { fullName: true, membershipNo: true } } } },
      },
    });
    if (!b) throw notFound('Booking');
    const trip = this.view(b.trip);
    const tz = await this.clock.tz(user.clubId);
    const hoursLeft = (this.departure(trip, tz).getTime() - Date.now()) / 3_600_000;
    return {
      id: b.id,
      refCode: b.refCode,
      status: b.status,
      totalPriceEgp: b.totalPriceEgp,
      refundEgp: b.refundEgp,
      trip,
      hasLeft: hoursLeft <= 0,
      refundIfCancelledEgp:
        b.status === 'CONFIRMED' && hoursLeft >= FREE_CANCEL_HOURS ? b.totalPriceEgp : 0,
      passengers: b.passengers.map((p) => ({
        fullName: p.member.fullName,
        membershipNo: p.member.membershipNo,
        isMe: p.memberId === user.memberId,
      })),
    };
  }

  async cancel(user: AuthUser, id: string) {
    const booking = await this.getBooking(user, id);
    if (booking.status === 'CANCELLED') return booking;
    if (booking.hasLeft) throw conflict('This trip has already left');
    const refundEgp = booking.refundIfCancelledEgp;
    const done = await this.prisma.tripBooking.updateMany({
      where: { id, status: booking.status },
      data: { status: 'CANCELLED', cancelledAt: new Date(), refundEgp },
    });
    if (done.count > 0) {
      await this.payments.refundPayment({
        clubId: user.clubId,
        referenceId: id,
        amountEgp: refundEgp,
        reason: 'Member cancelled trip',
      });
      await this.notifications.createForUser({
        clubId: user.clubId,
        userId: user.id,
        type: 'TRIP_CANCELLED',
        title: 'Trip booking cancelled',
        body: `${booking.trip.title}, ${fmtDay(booking.trip.startDate)}.${refundEgp > 0 ? ` ${fmtEgp(refundEgp)} is on its way back.` : ''}`,
        deepLink: `/trips/confirmed/${id}`,
      });
    }
    return this.getBooking(user, id);
  }

  async releaseExpiredHolds() {
    const expired = await this.prisma.tripBooking.findMany({
      where: { status: 'PENDING_PAYMENT', holdExpiresAt: { lt: new Date() } },
      select: { id: true },
      take: 200,
    });
    for (const { id } of expired) {
      await this.prisma.$transaction(async (tx) => {
        const ended = await tx.tripBooking.updateMany({
          where: { id, status: 'PENDING_PAYMENT' },
          data: { status: 'CANCELLED', cancelledAt: new Date(), refundEgp: 0 },
        });
        if (ended.count === 0) return;
        await tx.payment.updateMany({
          where: { referenceId: id, status: 'PENDING' },
          data: { status: 'FAILED' },
        });
      });
    }
    return expired.length;
  }
}

@ApiTags('trips')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('trips')
export class TripsController {
  constructor(private readonly trips: TripsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.trips.list(user);
  }

  @Post('guests/lookup')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  guest(@CurrentUser() user: AuthUser, @ZBody(GuestLookupSchema) body: { membershipNo: string }) {
    return this.trips.guest(user, body.membershipNo);
  }

  @Get('bookings/:id')
  getBooking(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.trips.getBooking(user, id);
  }

  @Post('bookings/:id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.trips.cancel(user, id);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.trips.get(user, id);
  }

  @Post(':id/book')
  book(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(BookTripSchema) body: BookTripInput,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.trips.book(user, id, body, key);
  }
}

@Module({ controllers: [TripsController], providers: [TripsService], exports: [TripsService] })
export class TripsModule {}

import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  addDays, addMonths, AuthUser, ConfirmMockPaymentInput, dateOnly, daysBetween, ErrorCodes,
  fmtDate, fmtDay, fmtEgp, fmtHour, PaymentMethod, ymd, ymdOf,
} from '@sportex/shared';
import { Prisma } from '../../generated/prisma/client';
import { ClockService } from '../clock/clock.service';
import { AppException } from '../common/exceptions/app.exception';
import { conflict, notFound } from '../common/errors';
import { requireMember } from '../common/members.access';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { MockPaymentProvider, PaymobPaymentProvider } from './payment.providers';
import { PaymentProvider } from './payment-provider.interface';

export interface RenewalItem {
  memberId: string;
  planId: string;
  priceEgp: number;
}
type Note = { type: string; title: string; body: string; deepLink: string; memberId?: string };

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly mock: MockPaymentProvider,
    private readonly paymob: PaymobPaymentProvider,
    private readonly notifications: NotificationsService,
    private readonly clock: ClockService,
  ) {}

  getActiveProvider(): PaymentProvider {
    return this.config.get<string>('PAYMENT_PROVIDER', 'mock').toLowerCase() === 'paymob'
      ? this.paymob
      : this.mock;
  }

  async createPayment(params: {
    clubId: string;
    memberId: string;
    email: string;
    fullName: string;
    purpose: 'BOOKING' | 'RENEWAL' | 'TRIP';
    referenceId: string;
    amountEgp: number;
    method: PaymentMethod;
    idempotencyKey?: string;
    metadata?: object;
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
        method: params.method,
        provider: provider.name,
        idempotencyKey: params.idempotencyKey,
        metadata: { ...params.metadata, attempt: 1 },
      },
    });
    // Money handed over at the club never touches the online provider.
    if (params.method === 'CLUB') return payment;
    return this.openIntent(payment.id, params, 1);
  }

  private async openIntent(
    paymentId: string,
    who: { email: string; fullName: string; amountEgp: number; method: PaymentMethod; memberId: string },
    attempt: number,
  ) {
    const member = await this.prisma.member.findUnique({
      where: { id: who.memberId },
      select: { phone: true },
    });
    try {
      const intent = await this.getActiveProvider().createIntent({
        paymentId,
        attempt,
        amountEgp: who.amountEgp,
        method: who.method,
        email: who.email,
        fullName: who.fullName,
        phone: member?.phone,
      });
      return await this.prisma.payment.update({
        where: { id: paymentId },
        data: { providerRef: intent.providerRef, checkoutUrl: intent.checkoutUrl },
      });
    } catch (err) {
      this.logger.error(`Could not open payment ${paymentId}: ${(err as Error).message}`);
      await this.prisma.payment.update({ where: { id: paymentId }, data: { status: 'FAILED' } });
      throw new AppException(
        ErrorCodes.PAYMENT_FAILED,
        'The payment service is not available. Nothing was charged. Please try again.',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async getMine(user: AuthUser, id: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { id, clubId: user.clubId, memberId: requireMember(user) },
    });
    if (!payment) throw notFound('Payment');
    return payment;
  }

  /** A declined online payment can be tried again while its slot is still held. */
  async retry(user: AuthUser, id: string) {
    const payment = await this.getMine(user, id);
    if (payment.status === 'SUCCEEDED') return payment;
    if (payment.method === 'CLUB') throw conflict('This payment is collected at the club');
    await this.assertPayable(payment);
    const attempt = ((payment.metadata as { attempt?: number } | null)?.attempt ?? 1) + 1;
    await this.prisma.payment.update({
      where: { id },
      data: { status: 'PENDING', metadata: { ...(payment.metadata as object), attempt } },
    });
    return this.openIntent(
      id,
      { ...payment, email: user.email, fullName: user.fullName },
      attempt,
    );
  }

  async confirmMockPayment(user: AuthUser, id: string, input: ConfirmMockPaymentInput) {
    const payment = await this.getMine(user, id);
    if (payment.provider !== 'MOCK' || this.getActiveProvider().name !== 'MOCK') {
      throw conflict('This payment is confirmed by the payment provider');
    }
    if (payment.method === 'CLUB') throw conflict('This payment is collected at the club');
    if (payment.status === 'SUCCEEDED') return payment;
    await this.assertPayable(payment);
    try {
      this.mock.validate(payment.method, input);
    } catch (err) {
      if ((err as AppException).getStatus?.() === HttpStatus.PAYMENT_REQUIRED) {
        await this.prisma.payment.updateMany({
          where: { id, status: 'PENDING' },
          data: { status: 'FAILED' },
        });
      }
      throw err;
    }
    await this.fulfil(id);
    return this.getMine(user, id);
  }

  private async assertPayable(p: { purpose: string; referenceId: string; status: string }) {
    if (p.status === 'REFUNDED') throw conflict('This payment was refunded');
    if (p.purpose === 'RENEWAL') return;
    const held =
      p.purpose === 'BOOKING'
        ? await this.prisma.booking.findUnique({ where: { id: p.referenceId } })
        : await this.prisma.tripBooking.findUnique({ where: { id: p.referenceId } });
    const live =
      held?.status === 'PENDING_PAYMENT' && (!held.holdExpiresAt || held.holdExpiresAt > new Date());
    if (!live) {
      throw conflict('Your hold has ended. Please choose again.', ErrorCodes.HOLD_EXPIRED);
    }
  }

  async handlePaymobWebhook(payload: { obj?: Record<string, unknown> }, hmac: string) {
    const obj = payload?.obj;
    if (!obj || !this.paymob.verifyHmac(obj, hmac)) {
      throw new AppException(
        ErrorCodes.AUTH_INVALID,
        'Invalid webhook signature',
        HttpStatus.UNAUTHORIZED,
      );
    }
    const reference = (obj.order as { merchant_order_id?: string } | undefined)?.merchant_order_id;
    const paymentId = reference?.split(':')[0];
    const isPayment = !obj.is_refunded && !obj.is_voided && !obj.has_parent_transaction;
    if (!paymentId || obj.pending || !isPayment) return { ok: true };

    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment || payment.provider !== 'PAYMOB') return { ok: true };
    if (obj.success && obj.amount_cents === payment.amountEgp * 100 && obj.currency === 'EGP') {
      await this.fulfil(paymentId, String(obj.id));
    } else if (!obj.success) {
      await this.prisma.payment.updateMany({
        where: { id: paymentId, status: 'PENDING' },
        data: { status: 'FAILED' },
      });
    }
    return { ok: true };
  }

  /**
   * Marks a payment as paid and delivers what was bought, once.
   * A repeated call does nothing. If the slot is gone by now, the money goes back.
   */
  async fulfil(paymentId: string, transactionRef?: string): Promise<void> {
    const outcome = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.payment.updateMany({
        where: { id: paymentId, status: { in: ['PENDING', 'FAILED'] } },
        data: {
          status: 'SUCCEEDED',
          paidAt: new Date(),
          ...(transactionRef ? { providerRef: transactionRef } : {}),
        },
      });
      if (claimed.count === 0) return null;
      const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
      if (payment.purpose === 'BOOKING') return { payment, ...(await this.deliverBooking(tx, payment.referenceId)) };
      if (payment.purpose === 'TRIP') return { payment, ...(await this.deliverTrip(tx, payment.referenceId)) };
      return { payment, ...(await this.deliverRenewal(tx, payment)) };
    });
    if (!outcome) return;
    const { payment, notes, undeliverable } = outcome;
    if (undeliverable) {
      await this.refundPayment({
        clubId: payment.clubId,
        paymentId: payment.id,
        amountEgp: payment.amountEgp,
        reason: 'The reservation had ended before the payment arrived',
      });
      return;
    }
    const base = { clubId: payment.clubId };
    await this.notifications.notifyMember(payment.memberId, {
      ...base,
      type: 'PAYMENT_RECEIVED',
      title: 'Payment received',
      body: `${fmtEgp(payment.amountEgp)} for ${notes[0].type === 'MEMBERSHIP_RENEWED' ? 'your membership renewal' : notes[0].title.toLowerCase().includes('trip') ? 'your trip' : 'your court booking'}`,
      deepLink: '/(member)/payments',
    });
    for (const { memberId, ...note } of notes) {
      await this.notifications.notifyMember(memberId ?? payment.memberId, { ...base, ...note });
    }
  }

  private async deliverBooking(tx: Prisma.TransactionClient, id: string) {
    const done = await tx.booking.updateMany({
      where: { id, status: 'PENDING_PAYMENT' },
      data: { status: 'CONFIRMED', holdExpiresAt: null },
    });
    if (done.count === 0) return { undeliverable: true, notes: [] as Note[] };
    const b = await tx.booking.findUniqueOrThrow({ where: { id }, include: { court: true } });
    return {
      undeliverable: false,
      notes: [
        {
          type: 'BOOKING_CONFIRMED',
          title: 'Booking confirmed',
          body: `${b.court.name}, ${fmtDay(ymd(b.bookingDate))} at ${fmtHour(b.startHour)}`,
          deepLink: `/bookings/${b.id}`,
        },
      ] as Note[],
    };
  }

  private async deliverTrip(tx: Prisma.TransactionClient, id: string) {
    const done = await tx.tripBooking.updateMany({
      where: { id, status: 'PENDING_PAYMENT' },
      data: { status: 'CONFIRMED', holdExpiresAt: null },
    });
    if (done.count === 0) return { undeliverable: true, notes: [] as Note[] };
    const b = await tx.tripBooking.findUniqueOrThrow({ where: { id }, include: { trip: true } });
    return {
      undeliverable: false,
      notes: [
        {
          type: 'TRIP_CONFIRMED',
          title: 'Trip booking confirmed',
          body: `${b.trip.title}, ${fmtDay(ymd(b.trip.startDate))} for ${b.numPeople} ${b.numPeople === 1 ? 'person' : 'people'}`,
          deepLink: `/trips/confirmed/${b.id}`,
        },
      ] as Note[],
    };
  }

  private async deliverRenewal(
    tx: Prisma.TransactionClient,
    payment: { clubId: string; memberId: string; metadata: unknown },
  ) {
    const items = (payment.metadata as { items: RenewalItem[] }).items;
    const today = ymdOf(new Date(), await this.clock.tz(payment.clubId));
    const notes: Note[] = [];
    for (const item of items) {
      const [plan, latest, member] = await Promise.all([
        tx.membershipPlan.findUniqueOrThrow({ where: { id: item.planId } }),
        tx.membership.findFirst({
          where: { clubId: payment.clubId, memberId: item.memberId },
          orderBy: { endDate: 'desc' },
        }),
        tx.member.findUniqueOrThrow({ where: { id: item.memberId } }),
      ]);
      const period = nextPeriod(latest ? ymd(latest.endDate) : null, today, plan.durationMonths);
      await tx.membership.create({
        data: {
          clubId: payment.clubId,
          memberId: item.memberId,
          planId: plan.id,
          startDate: dateOnly(period.start),
          endDate: dateOnly(period.end),
        },
      });
      notes.push({
        type: 'MEMBERSHIP_RENEWED',
        title: 'Membership renewed',
        body: `${member.fullName}: valid until ${fmtDate(period.end)}`,
        deepLink: '/membership',
      });
    }
    return { undeliverable: false, notes };
  }

  async refundPayment(params: {
    clubId: string;
    amountEgp: number;
    reason: string;
    paymentId?: string;
    referenceId?: string;
  }) {
    if (params.amountEgp <= 0) return null;
    const payment = await this.prisma.payment.findFirst({
      where: {
        clubId: params.clubId,
        status: 'SUCCEEDED',
        ...(params.paymentId ? { id: params.paymentId } : { referenceId: params.referenceId }),
      },
    });
    if (!payment) return null;
    const claimed = await this.prisma.payment.updateMany({
      where: { id: payment.id, status: 'SUCCEEDED' },
      data: { status: 'REFUNDED' },
    });
    if (claimed.count === 0) return null;
    const refund = await this.prisma.refund.create({
      data: {
        clubId: params.clubId,
        paymentId: payment.id,
        amountEgp: Math.min(params.amountEgp, payment.amountEgp),
        reason: params.reason,
      },
    });
    try {
      const provider = payment.provider === 'PAYMOB' ? this.paymob : this.mock;
      const res = await provider.refund({
        providerRef: payment.providerRef ?? payment.id,
        amountEgp: refund.amountEgp,
      });
      return await this.prisma.refund.update({
        where: { id: refund.id },
        data: { status: 'SUCCEEDED', providerRef: res.refundRef },
      });
    } catch (err) {
      // The failed refund stays visible to the admin, who can settle it by hand.
      this.logger.error(`Refund ${refund.id} failed: ${(err as Error).message}`);
      await this.notifications.notifyRole('ADMIN', {
        clubId: params.clubId,
        type: 'REFUND_FAILED',
        title: 'A refund needs attention',
        body: `${fmtEgp(refund.amountEgp)} could not be returned automatically. Refund ${refund.id}`,
      });
      return this.prisma.refund.update({ where: { id: refund.id }, data: { status: 'FAILED' } });
    }
  }

  async list(user: AuthUser, page: number, limit: number) {
    const where = {
      clubId: user.clubId,
      memberId: requireMember(user),
      status: { in: ['SUCCEEDED', 'REFUNDED'] as ('SUCCEEDED' | 'REFUNDED')[] },
    };
    const [rows, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        orderBy: { paidAt: 'desc' },
        include: { refunds: true },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.payment.count({ where }),
    ]);
    const tz = await this.clock.tz(user.clubId);
    return {
      items: rows.map((p) => ({
        id: p.id,
        purpose: p.purpose,
        title: (p.metadata as { title?: string } | null)?.title ?? 'Payment',
        category: categoryOf(p),
        amountEgp: p.amountEgp,
        refundedEgp: p.refunds.reduce((s, r) => s + (r.status === 'FAILED' ? 0 : r.amountEgp), 0),
        status: p.status,
        day: ymdOf(p.paidAt ?? p.createdAt, tz),
        deepLink:
          p.purpose === 'BOOKING'
            ? `/bookings/${p.referenceId}`
            : p.purpose === 'TRIP'
              ? `/trips/confirmed/${p.referenceId}`
              : '/membership',
      })),
      total,
      page,
      limit,
    };
  }

  /** Totals for the last four months, and what is still to be paid. */
  async summary(user: AuthUser) {
    const memberId = requireMember(user);
    const tz = await this.clock.tz(user.clubId);
    const today = await this.clock.today(user.clubId);
    const firstMonth = addMonths(`${today.slice(0, 7)}-01`, -3);
    const [paid, bookings, membership, pendingClub] = await Promise.all([
      this.prisma.payment.findMany({
        where: {
          clubId: user.clubId,
          memberId,
          status: { in: ['SUCCEEDED', 'REFUNDED'] },
          paidAt: { gte: dateOnly(addDays(firstMonth, -1)) },
        },
        include: { refunds: true },
      }),
      this.prisma.booking.findMany({
        where: { clubId: user.clubId, memberId, status: 'CONFIRMED', endTime: { gte: new Date() } },
        include: { court: true },
        orderBy: { startTime: 'asc' },
      }),
      this.prisma.membership.findFirst({
        where: { clubId: user.clubId, memberId },
        include: { plan: true },
        orderBy: { endDate: 'desc' },
      }),
      this.prisma.payment.findMany({
        where: { clubId: user.clubId, memberId, status: 'PENDING', method: 'CLUB' },
      }),
    ]);
    const months = [0, 1, 2, 3].map((i) => ({ month: addMonths(firstMonth, i).slice(0, 7), totalEgp: 0 }));
    const byCategory = new Map<string, number>();
    let count = 0;
    for (const p of paid) {
      const month = months.find((m) => m.month === ymdOf(p.paidAt!, tz).slice(0, 7));
      if (!month) continue;
      const net =
        p.amountEgp - p.refunds.reduce((s, r) => s + (r.status === 'FAILED' ? 0 : r.amountEgp), 0);
      count++;
      month.totalEgp += net;
      if (net > 0) byCategory.set(categoryOf(p), (byCategory.get(categoryOf(p)) ?? 0) + net);
    }
    const dues = [
      ...pendingClub.map((p) => ({
        key: p.id,
        title: (p.metadata as { title?: string } | null)?.title ?? 'Pay at the club',
        detail: 'Pay at the club desk',
        amountEgp: p.amountEgp,
        deepLink: '/membership',
      })),
      ...bookings
        .filter((b) => b.priceEgp > b.depositEgp)
        .map((b) => ({
          key: b.id,
          title: b.court.name,
          detail: `${fmtDay(ymd(b.bookingDate))} • due at the club`,
          amountEgp: b.priceEgp - b.depositEgp,
          deepLink: `/bookings/${b.id}`,
        })),
      ...(membership && daysBetween(today, ymd(membership.endDate)) <= 60
        ? [
            {
              key: membership.id,
              title: 'Membership renewal',
              detail: `Ends ${fmtDate(ymd(membership.endDate))}`,
              amountEgp: membership.plan.priceEgp,
              deepLink: '/membership/renew',
            },
          ]
        : []),
    ];
    return {
      totalEgp: months.reduce((s, m) => s + m.totalEgp, 0),
      count,
      months,
      categories: [...byCategory]
        .map(([name, totalEgp]) => ({ name, totalEgp }))
        .sort((a, b) => b.totalEgp - a.totalEgp),
      dues,
    };
  }
}

/** A renewal starts the day after the current period, or today when it has already ended. */
export function nextPeriod(currentEnd: string | null, today: string, months: number) {
  const start = currentEnd && currentEnd >= today ? addDays(currentEnd, 1) : today;
  return { start, end: addDays(addMonths(start, months), -1) };
}

function categoryOf(p: { purpose: string; metadata: unknown }): string {
  const own = (p.metadata as { category?: string } | null)?.category;
  if (own) return own;
  return p.purpose === 'BOOKING' ? 'Court bookings' : p.purpose === 'TRIP' ? 'Trips' : 'Membership';
}

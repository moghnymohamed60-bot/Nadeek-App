import { describe, expect, it, vi, beforeEach } from 'vitest';
import { BookingsService, calculateRefundAmount } from './bookings.service';
import { addDays, ymdOf } from '@sportex/shared';

describe('BookingsService', () => {
  let service: BookingsService;
  let prisma: any;
  let paymentsService: any;
  let notifications: any;

  const user = {
    id: 'user-1',
    clubId: 'club-1',
    email: 'mona@gezira.club',
    role: 'MEMBER' as const,
    fullName: 'Mona Adel',
    memberId: 'mem-1',
  };

  beforeEach(() => {
    prisma = {
      court: { findFirst: vi.fn() },
      booking: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn(),
        updateMany: vi.fn(),
      },
      bookingSlotLock: { deleteMany: vi.fn() },
      payment: { findFirst: vi.fn() },
      $transaction: vi.fn((fn: any) => fn(prisma)),
    };
    paymentsService = {
      createPayment: vi.fn().mockResolvedValue({ id: 'pay-1', status: 'PENDING' }),
      refundPayment: vi.fn(),
    };
    notifications = { createForUser: vi.fn() };
    service = new BookingsService(prisma, paymentsService, notifications, {
      tz: async () => 'Africa/Cairo',
      today: async () => ymdOf(new Date(), 'Africa/Cairo'),
    } as any);
  });

  it('throws SLOT_TAKEN when BookingSlotLock hits P2002 unique constraint', async () => {
    prisma.court.findFirst.mockResolvedValue({
      id: 'court-1',
      name: 'Padel Court 1',
      pricePerHourEgp: 450,
      depositPercent: 25,
      openHour: 8,
      closeHour: 23,
    });
    prisma.booking.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.createBooking(user, {
        courtId: 'court-1',
        bookingDate: addDays(ymdOf(new Date(), 'Africa/Cairo'), 2),
        startHour: 18,
        durationHours: 1,
        openSpots: false,
        method: 'CARD',
      }),
    ).rejects.toMatchObject({ response: { code: 'SLOT_TAKEN' } });
    expect(paymentsService.createPayment).not.toHaveBeenCalled();
  });

  it('gives the deposit back 24 hours ahead, or within 10 minutes of paying', () => {
    const now = new Date('2026-12-29T10:00:00Z');
    const refund = (start: string, paidAt?: string) =>
      calculateRefundAmount(100, new Date(start), now, paidAt ? new Date(paidAt) : null);
    expect(refund('2026-12-30T10:00:00Z')).toBe(100);
    expect(refund('2026-12-30T09:59:00Z')).toBe(0);
    expect(refund('2026-12-29T18:00:00Z', '2026-12-29T09:55:00Z')).toBe(100);
    expect(refund('2026-12-29T18:00:00Z', '2026-12-29T09:45:00Z')).toBe(0);
    expect(refund('2026-12-29T09:00:00Z', '2026-12-29T09:59:00Z')).toBe(0);
  });
});

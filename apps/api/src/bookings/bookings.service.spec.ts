import { describe, expect, it, vi, beforeEach } from 'vitest';
import { BookingsService, calculateRefundAmount } from './bookings.service';
import { AppException } from '../common/exceptions/app.exception';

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
        create: vi.fn(),
        update: vi.fn(),
      },
      bookingSlotLock: { create: vi.fn(), deleteMany: vi.fn() },
      payment: { findFirst: vi.fn() },
      $transaction: vi.fn((fn: any) => fn(prisma)),
    };
    paymentsService = {
      createPayment: vi.fn().mockResolvedValue({ id: 'pay-1', status: 'PENDING' }),
      refundPayment: vi.fn(),
    };
    notifications = { createForUser: vi.fn() };
    service = new BookingsService(prisma, paymentsService, notifications);
  });

  it('throws SLOT_TAKEN when BookingSlotLock hits P2002 unique constraint', async () => {
    prisma.court.findFirst.mockResolvedValue({
      id: 'court-1',
      name: 'Padel Court 1',
      pricePerHourEgp: 450,
      openHour: 8,
      closeHour: 23,
    });
    prisma.booking.create.mockResolvedValue({ id: 'book-1', court: { name: 'Padel Court 1' } });
    prisma.bookingSlotLock.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.createBooking(user, {
        courtId: 'court-1',
        bookingDate: '2026-12-30',
        startHour: 18,
        durationHours: 1,
      }),
    ).rejects.toThrow(AppException);
  });

  it('calculates refund policy accurately (100% >=24h, 50% >=4h, 0% <4h)', () => {
    const now = new Date('2026-12-29T10:00:00Z');
    expect(
      calculateRefundAmount(900, new Date('2026-12-30T12:00:00Z'), now),
    ).toBe(900);
    expect(
      calculateRefundAmount(900, new Date('2026-12-29T18:00:00Z'), now),
    ).toBe(450);
    expect(
      calculateRefundAmount(900, new Date('2026-12-29T11:00:00Z'), now),
    ).toBe(0);
  });
});

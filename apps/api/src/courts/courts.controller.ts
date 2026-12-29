import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { addDays, AuthUser, dateOnly, DaySchema, zonedToUtc } from '@sportex/shared';
import { z } from 'zod';
import { BOOK_AHEAD_DAYS, BookingsService } from '../bookings/bookings.service';
import { ClockService } from '../clock/clock.service';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { notFound } from '../common/errors';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

const ListSchema = z.object({ sportType: z.enum(['PADEL', 'FOOTBALL']).optional() });
const DateSchema = z.object({ date: DaySchema.optional() });

@ApiTags('courts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('courts')
export class CourtsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: ClockService,
    private readonly bookings: BookingsService,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(ListSchema)) query: z.infer<typeof ListSchema>,
  ) {
    const items = await this.prisma.court.findMany({
      where: { clubId: user.clubId, isActive: true, sportType: query.sportType },
      orderBy: [{ sportType: 'asc' }, { name: 'asc' }],
    });
    return { items };
  }

  @Get(':id/slots')
  async slots(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query(new ZodValidationPipe(DateSchema)) query: z.infer<typeof DateSchema>,
  ) {
    const court = await this.prisma.court.findFirst({
      where: { id, clubId: user.clubId, isActive: true },
    });
    if (!court) throw notFound('Court');
    await this.bookings.releaseExpiredHolds(court.id);
    const [tz, today] = await Promise.all([this.clock.tz(user.clubId), this.clock.today(user.clubId)]);
    const date = query.date ?? today;
    const locks = await this.prisma.bookingSlotLock.findMany({
      where: { courtId: court.id, bookingDate: dateOnly(date) },
      select: { hour: true },
    });
    const taken = new Set(locks.map((l) => l.hour));
    const slots = Array.from({ length: court.closeHour - court.openHour }, (_, i) => {
      const hour = court.openHour + i;
      const past = zonedToUtc(date, hour, 0, tz) <= new Date();
      return { hour, booked: taken.has(hour), past, available: !past && !taken.has(hour) };
    });
    return { court, date, today, lastDay: addDays(today, BOOK_AHEAD_DAYS), slots };
  }
}

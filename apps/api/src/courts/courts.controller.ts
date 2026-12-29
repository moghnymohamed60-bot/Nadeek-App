import { Controller, Get, HttpStatus, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, ErrorCodes } from '@sportex/shared';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { AppException } from '../common/exceptions/app.exception';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('courts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('courts')
export class CourtsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query('sportType') sportType?: 'PADEL' | 'FOOTBALL',
  ) {
    const items = await this.prisma.court.findMany({
      where: {
        clubId: user.clubId,
        isActive: true,
        ...(sportType ? { sportType } : {}),
      },
      orderBy: { name: 'asc' },
    });
    return { items };
  }

  @Get(':id/slots')
  async getSlots(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('date') date?: string,
  ) {
    const court = await this.prisma.court.findFirst({
      where: { id, clubId: user.clubId, isActive: true },
    });
    if (!court) {
      throw new AppException(
        ErrorCodes.NOT_FOUND,
        'Court not found',
        HttpStatus.NOT_FOUND,
      );
    }

    const targetDate = date ?? new Date().toISOString().slice(0, 10);
    const locks = await this.prisma.bookingSlotLock.findMany({
      where: {
        clubId: user.clubId,
        courtId: court.id,
        bookingDate: new Date(`${targetDate}T00:00:00.000Z`),
      },
    });
    const takenHours = new Set(locks.map((l) => l.hour));

    const slots: Array<{ hour: number; available: boolean }> = [];
    for (let h = court.openHour; h < court.closeHour; h++) {
      slots.push({ hour: h, available: !takenHours.has(h) });
    }

    return { court, date: targetDate, slots };
  }
}

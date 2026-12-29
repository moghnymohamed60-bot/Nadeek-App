import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { DEFAULT_TZ, ymdOf } from '@sportex/shared';
import { PrismaService } from '../prisma/prisma.service';

/** What day it is at the club. */
@Injectable()
export class ClockService {
  private readonly zones = new Map<string, string>();
  constructor(private readonly prisma: PrismaService) {}

  async tz(clubId: string): Promise<string> {
    const known = this.zones.get(clubId);
    if (known) return known;
    const club = await this.prisma.club.findUnique({
      where: { id: clubId },
      select: { timezone: true },
    });
    const zone = club?.timezone ?? DEFAULT_TZ;
    this.zones.set(clubId, zone);
    return zone;
  }

  async today(clubId: string): Promise<string> {
    return ymdOf(new Date(), await this.tz(clubId));
  }
}

/** Readable reference such as VIS-2612-7F3KQ2. A database constraint keeps it unique. */
export function refCode(prefix: string, day: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const tail = Array.from(randomBytes(6), (b) => alphabet[b % 32]).join('');
  return `${prefix}-${day.slice(2, 4)}${day.slice(5, 7)}-${tail}`;
}

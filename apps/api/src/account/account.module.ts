import {
  Controller, Get, Header, Injectable, Module, Param, Post, Put, UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  addDays, AuthUser, DEFAULT_PREFERENCES, Preferences, PreferencesSchema, SupportMessageSchema,
} from '@sportex/shared';
import { createHmac, timingSafeEqual } from 'crypto';
import { ClockService } from '../clock/clock.service';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { ZBody } from '../common/decorators/zbody.decorator';
import { notFound } from '../common/errors';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { MembersModule } from '../members/members.module';
import { MembersService } from '../members/members.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

const icsText = (v: string) => v.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
const icsTime = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');

@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
    private readonly members: MembersService,
    private readonly clock: ClockService,
  ) {}

  private calendarToken(userId: string) {
    const mac = createHmac('sha256', this.config.getOrThrow<string>('QR_SIGNING_SECRET'))
      .update(`calendar:${userId}`)
      .digest('base64url');
    return `${userId}.${mac}`;
  }

  async preferences(user: AuthUser) {
    const row = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { preferences: true },
    });
    const preferences = { ...DEFAULT_PREFERENCES, ...(row.preferences as Preferences | null) };
    const base = this.config.get<string>('API_PUBLIC_URL', 'http://localhost:3001/api/v1');
    return {
      ...preferences,
      calendarUrl: preferences.calendarSync
        ? `${base}/calendar/${this.calendarToken(user.id)}`
        : null,
    };
  }

  async setPreferences(user: AuthUser, input: Preferences) {
    const { calendarUrl: _url, ...current } = await this.preferences(user);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { preferences: { ...current, ...input } },
    });
    return this.preferences(user);
  }

  async club(user: AuthUser) {
    const [club, contacts] = await Promise.all([
      this.prisma.club.findUniqueOrThrow({ where: { id: user.clubId } }),
      this.prisma.setting.findUnique({
        where: { clubId_key: { clubId: user.clubId, key: 'contacts' } },
      }),
    ]);
    return {
      name: club.name,
      timezone: club.timezone,
      contacts: (contacts?.value ?? {}) as Record<string, string>,
    };
  }

  async support(user: AuthUser, body: string) {
    await this.prisma.supportMessage.create({ data: { clubId: user.clubId, userId: user.id, body } });
    await this.notifications.notifyRole('ADMIN', {
      clubId: user.clubId,
      type: 'SUPPORT_MESSAGE',
      title: 'New message from a member',
      body: `From ${user.fullName}`,
      deepLink: '/messages',
    });
    return { ok: true };
  }

  /** A private calendar address that phone calendars can subscribe to. */
  async calendar(token: string) {
    const id = token.replace(/\.ics$/, '').split('.')[0];
    const expected = Buffer.from(this.calendarToken(id));
    const given = Buffer.from(token.replace(/\.ics$/, ''));
    const account =
      given.length === expected.length && timingSafeEqual(given, expected)
        ? await this.prisma.user.findFirst({
            where: { id, deletedAt: null, role: 'MEMBER' },
            include: { member: true },
          })
        : null;
    if (!account?.member || !(account.preferences as Preferences | null)?.calendarSync) {
      throw notFound('Calendar');
    }
    const user: AuthUser = {
      id: account.id,
      clubId: account.clubId,
      email: account.email,
      role: account.role,
      fullName: account.member.fullName,
      memberId: account.member.id,
    };
    const today = await this.clock.today(user.clubId);
    const { items } = await this.members.getSchedule(user, addDays(today, -7), addDays(today, 60));
    const events = items
      .filter((i) => i.kind !== 'REST')
      .flatMap((i) => [
        'BEGIN:VEVENT',
        `UID:${i.id}@sportex`,
        `DTSTAMP:${icsTime(new Date())}`,
        `DTSTART:${icsTime(i.startTime)}`,
        `DTEND:${icsTime(i.endTime)}`,
        `SUMMARY:${icsText(i.title)}`,
        `LOCATION:${icsText(i.location)}`,
        'END:VEVENT',
      ]);
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sportex//Schedule//EN', ...events, 'END:VCALENDAR', ''].join('\r\n');
  }
}

@ApiTags('account')
@Controller()
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Get('account/preferences')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  preferences(@CurrentUser() user: AuthUser) {
    return this.account.preferences(user);
  }

  @Put('account/preferences')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  setPreferences(@CurrentUser() user: AuthUser, @ZBody(PreferencesSchema) body: Preferences) {
    return this.account.setPreferences(user, body);
  }

  @Get('account/club')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  club(@CurrentUser() user: AuthUser) {
    return this.account.club(user);
  }

  @Post('account/support')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  support(@CurrentUser() user: AuthUser, @ZBody(SupportMessageSchema) body: { body: string }) {
    return this.account.support(user, body.body);
  }

  @Get('calendar/:token')
  @Header('Content-Type', 'text/calendar; charset=utf-8')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  calendar(@Param('token') token: string) {
    return this.account.calendar(token);
  }
}

@Module({
  imports: [MembersModule],
  controllers: [AccountController],
  providers: [AccountService],
})
export class AccountModule {}

import { Injectable, Logger, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { addDays, dateOnly, fmtDate, fmtDay, fmtTime, ymd, ymdOf } from '@sportex/shared';
import { BookingsModule } from '../bookings/bookings.module';
import { BookingsService } from '../bookings/bookings.service';
import { ClockService } from '../clock/clock.service';
import { StorageService } from '../files/storage.service';
import { MedicalModule } from '../medical/medical.module';
import { MedicalService } from '../medical/medical.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { TripsModule, TripsService } from '../trips/trips.module';

const HOUR = 3_600_000;
const GRACE_DAYS = 30;
const RENEWAL_NOTICE = [30, 7, 1];

/** Work that no request triggers. Every job may run twice without doing anything twice. */
@Injectable()
export class JobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobsService.name);
  private timer?: NodeJS.Timeout;
  private busy = false;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly clock: ClockService,
    private readonly notifications: NotificationsService,
    private readonly bookings: BookingsService,
    private readonly trips: TripsService,
    private readonly medical: MedicalService,
    private readonly storage: StorageService,
  ) {}

  onModuleInit() {
    if (this.config.get('JOBS') === 'off') return;
    this.timer = setInterval(() => void this.runAll(), 60_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async runAll() {
    if (this.busy) return;
    this.busy = true;
    const jobs: [string, () => Promise<unknown>][] = [
      ['booking holds', () => this.bookings.releaseExpiredHolds()],
      ['trip holds', () => this.trips.releaseExpiredHolds()],
      ['session reminders', () => this.sessionReminders()],
      ['check-up reminders', () => this.checkupReminders()],
      ['memberships', () => this.memberships()],
      ['file scans', () => this.rescan()],
      ['account removal', () => this.anonymise()],
    ];
    for (const [name, run] of jobs) {
      try {
        await run();
      } catch (err) {
        this.logger.error(`Job "${name}" failed: ${(err as Error).message}`);
      }
    }
    this.busy = false;
  }

  async sessionReminders(now = new Date()) {
    const soon = await this.prisma.session.findMany({
      where: {
        type: { not: 'REST' },
        remindedAt: null,
        startTime: { gt: now, lte: new Date(now.getTime() + 2 * HOUR) },
      },
      include: { team: { include: { players: { where: { status: 'ACTIVE' } } } } },
      take: 100,
    });
    for (const s of soon) {
      const claimed = await this.prisma.session.updateMany({
        where: { id: s.id, remindedAt: null },
        data: { remindedAt: now },
      });
      if (claimed.count === 0) continue;
      const tz = await this.clock.tz(s.clubId);
      for (const p of s.team.players) {
        await this.notifications.notifyMember(p.memberId, {
          clubId: s.clubId,
          type: 'SESSION_REMINDER',
          title: `${s.title} starts soon`,
          body: `${fmtTime(s.startTime, tz)}, ${s.location}`,
          deepLink: `/schedule?day=${ymdOf(s.startTime, tz)}`,
        });
      }
    }
  }

  async checkupReminders(now = new Date()) {
    const plans = await this.prisma.recoveryPlan.findMany({
      where: {
        sentAt: { not: null },
        nextCheckupAt: { gt: now, lte: new Date(now.getTime() + 24 * HOUR) },
        medicalCase: { status: 'ACTIVE' },
      },
      include: { player: true },
      take: 100,
    });
    for (const p of plans) {
      const deepLink = `/recovery?plan=${p.id}`;
      const sent = await this.prisma.notification.count({
        where: { clubId: p.clubId, type: 'MEDICAL_CHECKUP', deepLink: { startsWith: deepLink } },
      });
      if (sent > 0) continue;
      const tz = await this.clock.tz(p.clubId);
      await this.medical.tellFamily(p.clubId, p.player.memberId, {
        type: 'MEDICAL_CHECKUP',
        title: 'Check-up reminder',
        body: `${fmtDay(ymdOf(p.nextCheckupAt!, tz))}, ${fmtTime(p.nextCheckupAt!, tz)}`,
        deepLink,
      });
    }
  }

  async memberships() {
    const clubs = await this.prisma.club.findMany({ select: { id: true } });
    for (const { id: clubId } of clubs) {
      const today = await this.clock.today(clubId);
      await this.prisma.membership.updateMany({
        where: { clubId, status: 'ACTIVE', endDate: { lt: dateOnly(today) } },
        data: { status: 'EXPIRED' },
      });
      for (const days of RENEWAL_NOTICE) {
        const ending = await this.prisma.membership.findMany({
          where: {
            clubId,
            endDate: dateOnly(addDays(today, days)),
            member: { deletedAt: null, memberships: { none: { startDate: { gt: dateOnly(today) } } } },
          },
          include: { member: true },
          take: 1000,
        });
        for (const m of ending) {
          const deepLink = `/membership/renew?member=${m.memberId}&notice=${days}&end=${ymd(m.endDate)}`;
          if (await this.prisma.notification.count({ where: { clubId, deepLink } })) continue;
          await this.notifications.notifyMember(m.memberId, {
            clubId,
            type: 'RENEWAL_REMINDER',
            title: 'Membership ends soon',
            body: `${m.member.fullName}: valid until ${fmtDate(ymd(m.endDate))}`,
            deepLink,
          });
        }
      }
    }
  }

  async rescan() {
    const pending = await this.prisma.document.findMany({ where: { scanStatus: 'PENDING' }, take: 20 });
    for (const d of pending) {
      const scanStatus = await this.storage.scan(d.fileKey, d.mimeType);
      await this.prisma.document.update({ where: { id: d.id }, data: { scanStatus } });
    }
  }

  /** Removes personal data once the grace period after an account deletion is over. */
  async anonymise(now = new Date()) {
    const limit = new Date(now.getTime() - GRACE_DAYS * 24 * HOUR);
    const users = await this.prisma.user.findMany({
      where: { deletedAt: { lt: limit }, anonymizedAt: null },
      include: { member: { include: { documents: true, teamPlayers: { select: { id: true } } } } },
      take: 20,
    });
    for (const u of users) {
      const m = u.member;
      if (m) {
        for (const key of [...m.documents.map((d) => d.fileKey), ...(m.avatarUrl ? [m.avatarUrl] : [])]) {
          await this.storage.remove(key);
        }
      }
      const players = { playerId: { in: m?.teamPlayers.map((p) => p.id) ?? [] } };
      await this.prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: u.id },
          data: {
            email: `deleted-${u.id}@invalid`,
            passwordHash: '',
            preferences: {},
            anonymizedAt: now,
          },
        });
        await tx.notification.deleteMany({ where: { userId: u.id } });
        await tx.supportMessage.deleteMany({ where: { userId: u.id } });
        await tx.recoveryQuestion.deleteMany({ where: { askedById: u.id } });
        if (!m) return;
        await tx.member.update({
          where: { id: m.id },
          data: {
            fullName: 'Deleted member',
            membershipNo: `DEL-${m.id.slice(0, 30)}`,
            email: null,
            phone: null,
            nationalId: null,
            avatarUrl: null,
            birthDate: dateOnly(`${ymd(m.birthDate).slice(0, 4)}-01-01`),
          },
        });
        await tx.document.deleteMany({ where: { ownerMemberId: m.id } });
        await tx.familyLink.deleteMany({ where: { OR: [{ ownerMemberId: m.id }, { memberId: m.id }] } });
        await tx.visitorInvite.updateMany({
          where: { memberId: m.id },
          data: { visitorName: 'Removed', visitorNameAr: null, visitorPhone: '', visitorBirthDate: null },
        });
        await tx.teamPlayer.updateMany({ where: { memberId: m.id }, data: { status: 'INACTIVE' } });
        await tx.coachComment.deleteMany({ where: players });
        await tx.recoveryQuestion.deleteMany({ where: { recoveryPlan: players } });
        await tx.recoveryChecklistTick.deleteMany({ where: { recoveryPlan: players } });
        await tx.recoveryAcknowledgement.deleteMany({ where: players });
        await tx.recoveryPlan.deleteMany({ where: players });
        await tx.medicalCase.deleteMany({ where: players });
        await tx.injuryReport.deleteMany({ where: players });
        await tx.clearance.deleteMany({ where: players });
      });
    }
    return users.length;
  }
}

@Module({
  imports: [BookingsModule, TripsModule, MedicalModule],
  providers: [JobsService],
  exports: [JobsService],
})
export class JobsModule {}

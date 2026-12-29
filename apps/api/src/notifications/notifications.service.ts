import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEFAULT_PREFERENCES, Preferences } from '@sportex/shared';
import { PrismaService } from '../prisma/prisma.service';

export interface NotificationInput {
  clubId: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  deepLink?: string;
}

/** Settings switch off the push message only. The in-app list always keeps the record. */
const PREFERENCE_BY_TYPE: Record<string, keyof Preferences> = {
  SESSION_ADDED: 'trainingReminders',
  SESSION_REMINDER: 'trainingReminders',
  ANNOUNCEMENT: 'clubNews',
  PAYMENT_RECEIVED: 'paymentAlerts',
  MEMBERSHIP_RENEWED: 'paymentAlerts',
  RENEWAL_REMINDER: 'paymentAlerts',
};

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async createForUser(input: NotificationInput) {
    const saved = await this.prisma.notification.create({ data: input });
    void this.push([input]);
    return saved;
  }

  async createMany(inputs: NotificationInput[]) {
    if (inputs.length === 0) return;
    await this.prisma.notification.createMany({ data: inputs });
    void this.push(inputs);
  }

  /** Notifies the account of a member, or the parents when a child has no account. */
  async notifyMember(memberId: string, input: Omit<NotificationInput, 'userId'>) {
    const member = await this.prisma.member.findFirst({
      where: { id: memberId, clubId: input.clubId },
      include: {
        memberFamilyLinks: { where: { relation: 'CHILD', guardianVerifiedAt: { not: null } },
          include: { ownerMember: true }, },
      },
    });
    const users = member?.userId
      ? [member.userId]
      : (member?.memberFamilyLinks ?? []).flatMap((l) => l.ownerMember.userId ?? []);
    await this.createMany([...new Set(users)].map((userId) => ({ ...input, userId })));
  }

  async notifyRole(role: 'ADMIN' | 'DOCTOR', input: Omit<NotificationInput, 'userId'>) {
    const users = await this.prisma.user.findMany({
      where: { clubId: input.clubId, role, deletedAt: null },
      select: { id: true },
    });
    await this.createMany(users.map((u) => ({ ...input, userId: u.id })));
  }

  private async push(inputs: NotificationInput[]) {
    if (this.config.get('PUSH_ENABLED') !== 'true') return;
    try {
      const users = await this.prisma.user.findMany({
        where: { id: { in: inputs.map((i) => i.userId) }, deletedAt: null },
        select: { id: true, preferences: true, pushTokens: { select: { token: true } } },
      });
      const byId = new Map(users.map((u) => [u.id, u]));
      const messages = inputs.flatMap((i) => {
        const user = byId.get(i.userId);
        const pref = PREFERENCE_BY_TYPE[i.type];
        const prefs = { ...DEFAULT_PREFERENCES, ...(user?.preferences as Preferences | null) };
        if (!user || (pref && !prefs[pref])) return [];
        // Medical wording stays inside the app, never on a lock screen.
        const isMedical = i.type.startsWith('MEDICAL');
        return user.pushTokens.map(({ token }) => ({
          to: token,
          title: i.title,
          body: isMedical ? 'Open Sportex to read it' : i.body,
          data: { deepLink: i.deepLink },
        }));
      });
      for (let i = 0; i < messages.length; i += 100) {
        const res = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(messages.slice(i, i + 100)),
        });
        if (!res.ok) this.logger.warn(`Push service answered ${res.status}`);
      }
    } catch (err) {
      this.logger.warn(`Push failed: ${(err as Error).message}`);
    }
  }
}

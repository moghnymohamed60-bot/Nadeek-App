import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AccountModule } from './account/account.module';
import { AdminModule } from './admin/admin.module';
import { AnnouncementsModule } from './announcements/announcements.module';
import { AuthModule } from './auth/auth.module';
import { BookingsModule } from './bookings/bookings.module';
import { CoachModule } from './coach/coach.module';
import { CourtsModule } from './courts/courts.module';
import { EmailModule } from './email/email.module';
import { FamilyModule } from './family/family.module';
import { FilesModule } from './files/files.module';
import { HealthController } from './health/health.controller';
import { JobsModule } from './jobs/jobs.module';
import { MedicalModule } from './medical/medical.module';
import { MembersModule } from './members/members.module';
import { MembershipsModule } from './memberships/memberships.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PaymentsModule } from './payments/payments.module';
import { PrismaModule } from './prisma/prisma.module';
import { RegistrationsModule } from './registrations/registrations.module';
import { SportsModule } from './sports/sports.module';
import { TripsModule } from './trips/trips.module';
import { VisitorsModule } from './visitors/visitors.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 120 }],
      // Only the automated tests switch the limits off.
      skipIf: () => process.env.RATE_LIMIT === 'off' && process.env.NODE_ENV !== 'production',
    }),
    PrismaModule,
    EmailModule,
    FilesModule,
    NotificationsModule,
    PaymentsModule,
    AuthModule,
    AccountModule,
    MembersModule,
    FamilyModule,
    MembershipsModule,
    AnnouncementsModule,
    SportsModule,
    RegistrationsModule,
    CourtsModule,
    BookingsModule,
    VisitorsModule,
    TripsModule,
    CoachModule,
    MedicalModule,
    AdminModule,
    JobsModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}

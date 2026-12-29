import {
  Controller, Get, Injectable, Module, Param, Post, Put, Query, StreamableFile, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  AnnouncementSchema, AuthUser, CourtSchema, dateOnly, PlanSchema, ReviewInput, ReviewSchema,
  TripSchema, ymd,
} from '@sportex/shared';
import { z } from 'zod';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { ZBody } from '../common/decorators/zbody.decorator';
import { conflict, notFound } from '../common/errors';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { requireStaff } from '../common/members.access';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { StorageService } from '../files/storage.service';
import { MembershipsModule, MembershipsService } from '../memberships/memberships.module';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { PrismaService } from '../prisma/prisma.service';
import { RegistrationsModule } from '../registrations/registrations.module';
import { RegistrationsService } from '../registrations/registrations.service';
import { VisitorsModule, VisitorsService } from '../visitors/visitors.module';

const StatusSchema = z.enum(['PENDING', 'APPROVED', 'REJECTED']).default('PENDING');
type Status = z.infer<typeof StatusSchema>;
type AnnouncementInput = z.infer<typeof AnnouncementSchema>;
type CourtInput = z.infer<typeof CourtSchema>;
type PlanInput = z.infer<typeof PlanSchema>;
type TripInput = z.infer<typeof TripSchema>;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly payments: PaymentsService,
    private readonly storage: StorageService,
  ) {}

  private audit(user: AuthUser, action: string, resourceType: string, resourceId: string) {
    return this.prisma.auditLog.create({
      data: { clubId: user.clubId, actorUserId: user.id, action, resourceType, resourceId },
    });
  }

  async overview(user: AuthUser) {
    const where = { clubId: user.clubId, status: 'PENDING' as const };
    const [registrations, visitors, switches, families, payments, messages] = await Promise.all([
      this.prisma.teamRegistration.count({ where }),
      this.prisma.visitorInvite.count({ where }),
      this.prisma.membershipSwitchRequest.count({ where }),
      this.prisma.familyLink.count({ where: { clubId: user.clubId, guardianVerifiedAt: null } }),
      this.prisma.payment.count({ where: { ...where, method: 'CLUB' } }),
      this.prisma.supportMessage.count({ where: { clubId: user.clubId, closedAt: null } }),
    ]);
    return { registrations, visitors, switches, families, payments, messages };
  }

  // Family links

  async families(user: AuthUser) {
    const links = await this.prisma.familyLink.findMany({
      where: { clubId: user.clubId, guardianVerifiedAt: null },
      include: { ownerMember: true, member: true },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    return {
      items: links.map((l) => ({
        id: l.id,
        relation: l.relation,
        ownerName: l.ownerMember.fullName,
        ownerNo: l.ownerMember.membershipNo,
        ownerBirthDate: ymd(l.ownerMember.birthDate),
        memberName: l.member.fullName,
        memberNo: l.member.membershipNo,
        memberBirthDate: ymd(l.member.birthDate),
        createdAt: l.createdAt,
      })),
    };
  }

  async reviewFamily(user: AuthUser, id: string, input: ReviewInput) {
    const link = await this.prisma.familyLink.findFirst({
      where: { id, clubId: user.clubId, guardianVerifiedAt: null },
      include: { member: true },
    });
    if (!link) throw notFound('Family link');
    const approved = input.decision === 'APPROVED';
    if (approved) {
      await this.prisma.familyLink.update({ where: { id }, data: { guardianVerifiedAt: new Date() } });
    } else {
      await this.prisma.familyLink.delete({ where: { id } });
    }
    await this.audit(user, `FAMILY_LINK_${input.decision}`, 'FamilyLink', id);
    await this.notifications.notifyMember(link.ownerMemberId, {
      clubId: user.clubId,
      type: 'FAMILY_REVIEWED',
      title: approved ? 'Family link confirmed' : 'Family link not confirmed',
      body: approved
        ? `You can now see the training of ${link.member.fullName}`
        : (input.note ?? `Contact the club about ${link.member.fullName}`),
      deepLink: '/family',
    });
    return { ok: true };
  }

  // Documents

  /** Streams a checked document through the API, so no public link to it ever exists. */
  async document(user: AuthUser, id: string) {
    const doc = await this.prisma.document.findFirst({ where: { id, clubId: user.clubId } });
    if (!doc) throw notFound('Document');
    if (doc.scanStatus !== 'CLEAN') throw conflict('This file has not passed the safety scan');
    await this.audit(user, 'DOCUMENT_READ', 'Document', id);
    return new StreamableFile(await this.storage.read(doc.fileKey), {
      type: doc.mimeType,
      disposition: `inline; filename="${doc.type.toLowerCase()}"`,
    });
  }

  // Payments at the club

  async clubPayments(user: AuthUser) {
    const items = await this.prisma.payment.findMany({
      where: { clubId: user.clubId, method: 'CLUB', status: 'PENDING' },
      include: { member: { select: { fullName: true, membershipNo: true } } },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    return {
      items: items.map((p) => ({
        id: p.id,
        amountEgp: p.amountEgp,
        createdAt: p.createdAt,
        title: (p.metadata as { title?: string } | null)?.title ?? 'Payment',
        memberName: p.member.fullName,
        membershipNo: p.member.membershipNo,
      })),
    };
  }

  async markPaid(user: AuthUser, id: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { id, clubId: user.clubId, method: 'CLUB', status: 'PENDING' },
    });
    if (!payment) throw notFound('Payment');
    await this.payments.fulfil(id, `club_${user.staffId}`);
    await this.audit(user, 'CLUB_PAYMENT_RECEIVED', 'Payment', id);
    return { ok: true };
  }

  // Content

  announcementData(input: AnnouncementInput) {
    const { eventDate, eventPlace, eventTime, ...rest } = input;
    return {
      ...rest,
      eventDate: eventDate ? dateOnly(eventDate) : null,
      eventPlace: eventPlace || null,
      eventTime: eventTime || null,
    };
  }

  async postAnnouncement(user: AuthUser, input: AnnouncementInput) {
    const saved = await this.prisma.announcement.create({
      data: { ...this.announcementData(input), clubId: user.clubId, authorId: requireStaff(user) },
    });
    const users = await this.prisma.user.findMany({
      where: { clubId: user.clubId, role: 'MEMBER', deletedAt: null },
      select: { id: true },
    });
    await this.notifications.createMany(
      users.map((u) => ({
        clubId: user.clubId,
        userId: u.id,
        type: 'ANNOUNCEMENT',
        title: input.title,
        body: input.summary,
        deepLink: `/announcements/${saved.id}`,
      })),
    );
    return saved;
  }

  async editAnnouncement(user: AuthUser, id: string, input: AnnouncementInput) {
    const done = await this.prisma.announcement.updateMany({
      where: { id, clubId: user.clubId },
      data: this.announcementData(input),
    });
    if (done.count === 0) throw notFound('Announcement');
    return { ok: true };
  }

  courts(user: AuthUser) {
    return this.prisma.court.findMany({ where: { clubId: user.clubId }, orderBy: { name: 'asc' } });
  }

  async saveCourt(user: AuthUser, input: CourtInput, id?: string) {
    if (!id) return this.prisma.court.create({ data: { ...input, clubId: user.clubId } });
    const done = await this.prisma.court.updateMany({ where: { id, clubId: user.clubId }, data: input });
    if (done.count === 0) throw notFound('Court');
    return { ok: true };
  }

  plans(user: AuthUser) {
    return this.prisma.membershipPlan.findMany({
      where: { clubId: user.clubId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async savePlan(user: AuthUser, input: PlanInput, id?: string) {
    if (!id) return this.prisma.membershipPlan.create({ data: { ...input, clubId: user.clubId } });
    const done = await this.prisma.membershipPlan.updateMany({
      where: { id, clubId: user.clubId },
      data: input,
    });
    if (done.count === 0) throw notFound('Plan');
    return { ok: true };
  }

  async trips(user: AuthUser) {
    const trips = await this.prisma.trip.findMany({
      where: { clubId: user.clubId },
      include: { bookings: { where: { status: 'CONFIRMED' }, select: { numPeople: true } } },
      orderBy: { startDate: 'desc' },
      take: 200,
    });
    return trips.map(({ bookings, ...t }) => ({
      ...t,
      startDate: ymd(t.startDate),
      endDate: ymd(t.endDate),
      booked: bookings.reduce((sum, b) => sum + b.numPeople, 0),
    }));
  }

  async saveTrip(user: AuthUser, input: TripInput, id?: string) {
    const data = {
      ...input,
      startDate: dateOnly(input.startDate),
      endDate: dateOnly(input.endDate),
    };
    if (!id) return this.prisma.trip.create({ data: { ...data, clubId: user.clubId } });
    const done = await this.prisma.trip.updateMany({ where: { id, clubId: user.clubId }, data });
    if (done.count === 0) throw notFound('Trip');
    return { ok: true };
  }

  // Support

  async messages(user: AuthUser) {
    const items = await this.prisma.supportMessage.findMany({
      where: { clubId: user.clubId, closedAt: null },
      include: { user: { select: { email: true, member: { select: { fullName: true, phone: true } } } } },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    return {
      items: items.map((m) => ({
        id: m.id,
        body: m.body,
        createdAt: m.createdAt,
        name: m.user.member?.fullName ?? m.user.email,
        email: m.user.email,
        phone: m.user.member?.phone ?? null,
      })),
    };
  }

  async closeMessage(user: AuthUser, id: string) {
    const done = await this.prisma.supportMessage.updateMany({
      where: { id, clubId: user.clubId, closedAt: null },
      data: { closedAt: new Date() },
    });
    if (done.count === 0) throw notFound('Message');
    return { ok: true };
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly registrations: RegistrationsService,
    private readonly visitors: VisitorsService,
    private readonly memberships: MembershipsService,
  ) {}

  @Get('overview')
  overview(@CurrentUser() user: AuthUser) {
    return this.admin.overview(user);
  }

  @Get('registrations')
  listRegistrations(
    @CurrentUser() user: AuthUser,
    @Query('status', new ZodValidationPipe(StatusSchema)) status: Status,
  ) {
    return this.registrations.listForReview(user, status);
  }

  @Post('registrations/:id/review')
  reviewRegistration(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(ReviewSchema) body: ReviewInput,
  ) {
    return this.registrations.review(user, id, body);
  }

  @Get('visitors')
  listVisitors(
    @CurrentUser() user: AuthUser,
    @Query('status', new ZodValidationPipe(StatusSchema)) status: Status,
  ) {
    return this.visitors.listForReview(user, status);
  }

  @Post('visitors/:id/review')
  reviewVisitor(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(ReviewSchema) body: ReviewInput,
  ) {
    return this.visitors.review(user, id, body);
  }

  @Get('switches')
  listSwitches(
    @CurrentUser() user: AuthUser,
    @Query('status', new ZodValidationPipe(StatusSchema)) status: Status,
  ) {
    return this.memberships.listSwitches(user, status);
  }

  @Post('switches/:id/review')
  reviewSwitch(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(ReviewSchema) body: ReviewInput,
  ) {
    return this.memberships.reviewSwitch(user, id, body);
  }

  @Get('documents/:id/content')
  document(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.admin.document(user, id);
  }

  @Get('families')
  families(@CurrentUser() user: AuthUser) {
    return this.admin.families(user);
  }

  @Post('families/:id/review')
  reviewFamily(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(ReviewSchema) body: ReviewInput,
  ) {
    return this.admin.reviewFamily(user, id, body);
  }

  @Get('payments')
  clubPayments(@CurrentUser() user: AuthUser) {
    return this.admin.clubPayments(user);
  }

  @Post('payments/:id/received')
  markPaid(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.admin.markPaid(user, id);
  }

  @Post('announcements')
  post(@CurrentUser() user: AuthUser, @ZBody(AnnouncementSchema) body: AnnouncementInput) {
    return this.admin.postAnnouncement(user, body);
  }

  @Put('announcements/:id')
  edit(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(AnnouncementSchema) body: AnnouncementInput,
  ) {
    return this.admin.editAnnouncement(user, id, body);
  }

  @Get('courts')
  async courts(@CurrentUser() user: AuthUser) {
    return { items: await this.admin.courts(user) };
  }

  @Post('courts')
  addCourt(@CurrentUser() user: AuthUser, @ZBody(CourtSchema) body: CourtInput) {
    return this.admin.saveCourt(user, body);
  }

  @Put('courts/:id')
  editCourt(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(CourtSchema) body: CourtInput,
  ) {
    return this.admin.saveCourt(user, body, id);
  }

  @Get('plans')
  async plans(@CurrentUser() user: AuthUser) {
    return { items: await this.admin.plans(user) };
  }

  @Post('plans')
  addPlan(@CurrentUser() user: AuthUser, @ZBody(PlanSchema) body: PlanInput) {
    return this.admin.savePlan(user, body);
  }

  @Put('plans/:id')
  editPlan(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(PlanSchema) body: PlanInput,
  ) {
    return this.admin.savePlan(user, body, id);
  }

  @Get('trips')
  async trips(@CurrentUser() user: AuthUser) {
    return { items: await this.admin.trips(user) };
  }

  @Post('trips')
  addTrip(@CurrentUser() user: AuthUser, @ZBody(TripSchema) body: TripInput) {
    return this.admin.saveTrip(user, body);
  }

  @Put('trips/:id')
  editTrip(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZBody(TripSchema) body: TripInput,
  ) {
    return this.admin.saveTrip(user, body, id);
  }

  @Get('messages')
  messages(@CurrentUser() user: AuthUser) {
    return this.admin.messages(user);
  }

  @Post('messages/:id/close')
  close(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.admin.closeMessage(user, id);
  }
}

@Module({
  imports: [RegistrationsModule, VisitorsModule, MembershipsModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}

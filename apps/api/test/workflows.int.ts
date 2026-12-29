import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { addDays, addMonths, SWITCH_DOCUMENTS, weekStart, ymd, ymdOf } from '@sportex/shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { EmailService } from '../src/email/email.service';
import { JobsService } from '../src/jobs/jobs.module';
import { PrismaService } from '../src/prisma/prisma.service';

const PASSWORD = 'Password123!';
const CARD = { cardNumber: '4242 4242 4242 4242', expiry: '12/30', cvv: '123' };
const DECLINED = { ...CARD, cardNumber: '4000 0000 0000 0002' };
const today = ymdOf(new Date());

let app: INestApplication;
let prisma: PrismaService;
const mails: { to: string; text: string }[] = [];
const tokens: Record<string, string> = {};

type Method = 'get' | 'post' | 'put' | 'delete';
async function call(who: string | null, method: Method, path: string, body?: object, headers = {}) {
  const req = request(app.getHttpServer())[method](`/api/v1${path}`).set(headers);
  if (who) req.set('Authorization', `Bearer ${tokens[who]}`);
  return body ? req.send(body) : req;
}
/** Calls that must work. A failure shows the answer of the API. */
async function ok(who: string | null, method: Method, path: string, body?: object, headers = {}) {
  const res = await call(who, method, path, body, headers);
  if (res.status >= 300) throw new Error(`${method} ${path}: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}
async function fails(code: string, who: string | null, method: Method, path: string, body?: object) {
  const res = await call(who, method, path, body);
  expect({ path, code: res.body.code, status: res.status }).toMatchObject({ path, code });
  expect(res.status).toBeGreaterThanOrEqual(400);
  return res;
}
const login = async (name: string, email: string) => {
  tokens[name] = (await ok(null, 'post', '/auth/login', { email, password: PASSWORD, clubSlug: 'gezira' })).accessToken;
};
const notes = async (who: string) =>
  (await ok(who, 'get', '/notifications?limit=100')).items as { type: string; deepLink: string }[];
const lastCode = (to: string) => /\b(\d{6})\b/.exec(mails.filter((m) => m.to === to).at(-1)!.text)![1];

beforeAll(async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(EmailService)
    .useValue({ send: async (m: { to: string; text: string }) => void mails.push(m) })
    .compile();
  app = module.createNestApplication({ logger: ['error'] });
  configureApp(app);
  await app.init();
  prisma = app.get(PrismaService);
  for (const [name, email] of [
    ['haya', 'haya.tanany@gezira.club'], ['ahmed', 'ahmed.tanany@gezira.club'], ['mona', 'mona.adel@gezira.club'],
    ['omar', 'omar.adel@gezira.club'], ['zeina', 'zeina.mahmoud@gezira.club'], ['admin', 'admin@gezira.club'],
    ['doctor', 'doctor@gezira.club'], ['gate', 'gate@gezira.club'], ['coach', 'ahmed.samir@coach.gezira.club'],
  ]) await login(name, email);
}, 120_000);
afterAll(() => app?.close());

describe('1. Sign up', () => {
  const who = { membershipNo: '204540', email: 'layla.hassan@gezira.club', clubSlug: 'gezira' };

  it('needs a matching member, then an emailed code', async () => {
    await fails('MEMBERSHIP_NOT_FOUND', null, 'post', '/auth/signup/verify', { ...who, membershipNo: '999999' });
    await fails('EMAIL_TAKEN', null, 'post', '/auth/signup/verify', { ...who, membershipNo: '204518', email: 'haya.tanany@gezira.club' });
    await ok(null, 'post', '/auth/signup/verify', who);
    const code = lastCode(who.email);
    await fails('OTP_INVALID', null, 'post', '/auth/signup/confirm-otp', { ...who, otp: code === '111111' ? '222222' : '111111' });
    const { verificationToken, record } = await ok(null, 'post', '/auth/signup/confirm-otp', { ...who, otp: code });
    expect(record.fullName).toBe('Layla Hassan');
    await fails('VALIDATION_ERROR', null, 'post', '/auth/signup/complete', { verificationToken, password: 'short' });
    const done = await ok(null, 'post', '/auth/signup/complete', { verificationToken, password: PASSWORD });
    expect(done.user.role).toBe('MEMBER');
    await login('layla', who.email);
    const home = await ok('layla', 'get', '/members/me/home');
    expect(home.profile.membershipNo).toBe('204540');
    expect(home.news).toHaveLength(3);
    expect(home.events.length).toBeGreaterThan(0);
  });

  it('resets a forgotten password with a code', async () => {
    const email = 'zeina.mahmoud@gezira.club';
    await ok(null, 'post', '/auth/password-reset/request', { email, clubSlug: 'gezira' });
    await ok(null, 'post', '/auth/password-reset/confirm', { email, code: lastCode(email), newPassword: 'NewPassword1!', clubSlug: 'gezira' });
    await fails('AUTH_INVALID', null, 'post', '/auth/login', { email, password: PASSWORD, clubSlug: 'gezira' });
    const res = await ok(null, 'post', '/auth/login', { email, password: 'NewPassword1!', clubSlug: 'gezira' });
    tokens.zeina = res.accessToken;
  });
});

describe('2. Book a court', () => {
  const day = addDays(today, 3);
  let courtId: string;
  let bookingId: string;
  const slot = (startHour: number, extra = {}) => ({ courtId, bookingDate: day, startHour, durationHours: 1, ...extra });

  it('books, pays and shows up in payments', async () => {
    const { items } = await ok('haya', 'get', '/courts?sportType=PADEL');
    expect(items.map((c: { name: string }) => c.name)).toEqual(['Padel Court 1', 'Padel Court 2']);
    courtId = items[0].id;
    const key = { 'idempotency-key': 'booking-1' };
    const first = await ok('haya', 'post', '/bookings', slot(18), key);
    const again = await ok('haya', 'post', '/bookings', slot(18), key);
    expect(again.booking.id).toBe(first.booking.id);
    expect(first.payment.amountEgp).toBe(100);
    bookingId = first.booking.id;
    await fails('CARD_INVALID', 'haya', 'post', `/payments/${first.payment.id}/confirm-mock`, { ...CARD, cardNumber: '4242 4242 4242 4241' });
    expect((await ok('haya', 'get', `/bookings/${bookingId}`)).status).toBe('PENDING_PAYMENT');
    await fails('PAYMENT_FAILED', 'haya', 'post', `/payments/${first.payment.id}/confirm-mock`, DECLINED);
    const retry = await ok('haya', 'post', `/payments/${first.payment.id}/retry`);
    await ok('haya', 'post', `/payments/${retry.id}/confirm-mock`, CARD);
    expect((await ok('haya', 'get', `/bookings/${bookingId}`)).status).toBe('CONFIRMED');
    const { items: payments } = await ok('haya', 'get', '/payments');
    expect(JSON.stringify(payments)).toContain('Padel Court 1');
  });

  it('refuses the same hour to a second member, also at the same moment', async () => {
    await fails('SLOT_TAKEN', 'omar', 'post', '/bookings', slot(18));
    const race = await Promise.all(['haya', 'omar', 'mona'].map((w) => call(w, 'post', '/bookings', slot(20))));
    expect(race.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    const { slots } = await ok('omar', 'get', `/courts/${courtId}/slots?date=${day}`);
    expect(slots.find((s: { hour: number }) => s.hour === 18).available).toBe(false);
  });

  it('keeps bookings private and gives the deposit and the hour back', async () => {
    await fails('NOT_FOUND', 'omar', 'get', `/bookings/${bookingId}`);
    await fails('NOT_FOUND', 'omar', 'post', `/bookings/${bookingId}/cancel`);
    const cancelled = await ok('haya', 'post', `/bookings/${bookingId}/cancel`);
    expect(cancelled).toMatchObject({ status: 'CANCELLED', refundEgp: 100 });
    const res = await ok('omar', 'post', '/bookings', slot(18));
    expect(res.booking.id).toBeTruthy();
    const types = (await notes('haya')).map((n) => n.type);
    expect(types).toEqual(expect.arrayContaining(['BOOKING_CONFIRMED', 'BOOKING_CANCELLED']));
  });

  it('frees the hour when nobody pays in time', async () => {
    await prisma.booking.updateMany({ where: { status: 'PENDING_PAYMENT' }, data: { holdExpiresAt: new Date(0) } });
    await app.get(JobsService).runAll();
    const { slots } = await ok('omar', 'get', `/courts/${courtId}/slots?date=${day}`);
    expect(slots.filter((s: { booked: boolean }) => s.booked)).toHaveLength(0);
  });
});

describe('3. Join a sport', () => {
  const teamOf = async (who: string, sport: string, name: string) => {
    const { items } = await ok(who, 'get', '/sports');
    const { items: teams } = await ok(who, 'get', `/sports/${items.find((s: { name: string }) => s.name === sport).id}/teams`);
    return teams.find((t: { name: string }) => t.name === name);
  };

  it('registers a child, and the admin approves', async () => {
    expect((await ok('ahmed', 'get', '/sports')).items).toHaveLength(22);
    const team = await teamOf('ahmed', 'Football', 'Football U12');
    const child = (await ok('ahmed', 'post', '/family/lookup', { identifier: '204519', birthDate: '2015-08-22' })).memberId;
    await fails('FORBIDDEN_ROLE', 'ahmed', 'post', '/registrations', { teamId: team.id, memberId: child, guardianConsent: true });
    await ok('ahmed', 'post', '/family', { identifier: '204519', birthDate: '2015-08-22', relation: 'CHILD' });
    await fails('VALIDATION_ERROR', 'ahmed', 'post', '/registrations', { teamId: team.id, memberId: child });
    const reg = await ok('ahmed', 'post', '/registrations', { teamId: team.id, memberId: child, guardianConsent: true });
    expect(reg.status).toBe('PENDING');
    await fails('FORBIDDEN_ROLE', 'haya', 'post', `/admin/registrations/${reg.id}/review`, { decision: 'APPROVED' });
    await ok('admin', 'post', `/admin/registrations/${reg.id}/review`, { decision: 'APPROVED' });
    await fails('CONFLICT', 'admin', 'post', `/admin/registrations/${reg.id}/review`, { decision: 'REJECTED' });
    expect((await ok('ahmed', 'get', `/registrations/${reg.id}`)).status).toBe('APPROVED');
    expect((await notes('ahmed')).map((n) => n.type)).toContain('REGISTRATION_APPROVED');
    await fails('ALREADY_IN_TEAM', 'ahmed', 'post', '/registrations', { teamId: team.id, memberId: child, guardianConsent: true });
  });

  it('says when a team is full or already joined', async () => {
    const full = await teamOf('haya', 'Basketball', 'Basketball U18');
    expect(full.isFull).toBe(true);
    await fails('TEAM_FULL', 'haya', 'post', '/registrations', { teamId: full.id, guardianConsent: true });
    const own = await teamOf('haya', 'Basketball', 'Basketball U16');
    await fails('ALREADY_IN_TEAM', 'haya', 'post', '/registrations', { teamId: own.id, guardianConsent: true });
  });

  it('gives the last place of a team to one of two approvals', async () => {
    const team = await teamOf('omar', 'Tennis', 'Tennis U20');
    await prisma.team.update({ where: { id: team.id }, data: { capacity: 1 } });
    const a = await ok('omar', 'post', '/registrations', { teamId: team.id });
    const b = await ok('mona', 'post', '/registrations', { teamId: team.id });
    const res = await Promise.all([a, b].map((r) => call('admin', 'post', `/admin/registrations/${r.id}/review`, { decision: 'APPROVED' })));
    expect(res.map((r) => r.status).sort()).toEqual([201, 409]);
  });
});

describe('4. Visitor pass', () => {
  const invite = (visitDate: string) => ({ visitorName: 'Karim Mostafa', visitorBirthDate: '1985-02-10', visitorPhone: '+201001234567', visitDate });
  const approved = async (visitDate: string) => {
    const { id } = await ok('haya', 'post', '/visitors', invite(visitDate));
    await ok('admin', 'post', `/admin/visitors/${id}/review`, { decision: 'APPROVED' });
    return ok('haya', 'get', `/visitors/${id}`);
  };

  it('works once at the gate', async () => {
    const { id } = await ok('haya', 'post', '/visitors', invite(today));
    expect((await ok('haya', 'get', `/visitors/${id}`)).qrToken).toBeNull();
    await ok('admin', 'post', `/admin/visitors/${id}/review`, { decision: 'APPROVED' });
    const { qrToken: token } = await ok('haya', 'get', `/visitors/${id}`);
    expect((await ok(null, 'get', `/visitors/pass/${token}`)).valid).toBe(true);
    await fails('FORBIDDEN_ROLE', 'haya', 'post', '/visitors/gate/admit', { token });
    expect((await ok('gate', 'post', '/visitors/gate/check', { token })).visitorName).toBe('Karim Mostafa');
    const scans = await Promise.all([1, 2].map(() => call('gate', 'post', '/visitors/gate/admit', { token })));
    expect(scans.map((s) => s.status).sort()).toEqual([201, 409]);
    await fails('QR_USED', 'gate', 'post', '/visitors/gate/check', { token });
    expect((await ok('haya', 'get', `/visitors/${id}`)).status).toBe('COMPLETED');
    expect((await notes('haya')).map((n) => n.type)).toEqual(expect.arrayContaining(['VISITOR_APPROVED', 'VISITOR_ARRIVED']));
  });

  it('fails on another day, after a cancellation and when forged', async () => {
    const later = await approved(addDays(today, 2));
    await fails('QR_WRONG_DAY', 'gate', 'post', '/visitors/gate/admit', { token: later.qrToken });
    const gone = await approved(today);
    await ok('haya', 'post', `/visitors/${gone.id}/cancel`);
    await fails('QR_CANCELLED', 'gate', 'post', '/visitors/gate/admit', { token: gone.qrToken });
    await fails('QR_INVALID', 'gate', 'post', '/visitors/gate/check', { token: `${later.qrToken.slice(0, -4)}AAAA` });
    await fails('VALIDATION_ERROR', 'haya', 'post', '/visitors', invite(addDays(today, -1)));
  });
});

describe('5. Switch to a main membership', () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), Buffer.alloc(100)]);
  const upload = async (who: string, bytes = png) => {
    const target = await ok(who, 'post', '/files/presign', { fileName: 'id.png', mimeType: 'image/png', sizeBytes: bytes.length });
    const req = request(app.getHttpServer()).post(`/api/v1${target.url}`);
    for (const [k, v] of Object.entries(target.fields as Record<string, string>)) req.field(k, v);
    expect((await req.attach('file', bytes, 'id.png')).status).toBe(204);
    return target.fileKey as string;
  };

  it('is closed for members under 21', async () => {
    expect((await ok('haya', 'get', '/members/me/membership')).canSwitch).toBe(false);
    const documents = SWITCH_DOCUMENTS.map((type) => ({ type, fileKey: 'x', fileName: 'a.png', mimeType: 'image/png', sizeBytes: 10 }));
    await fails('NOT_ELIGIBLE_AGE', 'haya', 'post', '/memberships/switch', { documents, confirmed: true });
  });

  it('takes 8 documents and changes the type after approval', async () => {
    const documents = [];
    for (const type of SWITCH_DOCUMENTS) {
      documents.push({ type, fileKey: await upload('omar'), fileName: 'id.png', mimeType: 'image/png', sizeBytes: png.length });
    }
    await fails('VALIDATION_ERROR', 'omar', 'post', '/memberships/switch', { documents: documents.slice(1), confirmed: true });
    const fake = await upload('omar', Buffer.from('MZ this is a program, not a picture'));
    await fails('CONFLICT', 'omar', 'post', '/memberships/switch', { documents: [{ ...documents[0], fileKey: fake }, ...documents.slice(1)], confirmed: true });
    const foreign = await upload('mona');
    await fails('FORBIDDEN_ROLE', 'omar', 'post', '/memberships/switch', { documents: [{ ...documents[0], fileKey: foreign }, ...documents.slice(1)], confirmed: true });
    const req = await ok('omar', 'post', '/memberships/switch', { documents, confirmed: true });
    expect(req.documents).toHaveLength(8);
    const [row] = (await ok('admin', 'get', '/admin/switches')).items;
    await fails('FORBIDDEN_ROLE', 'omar', 'get', `/admin/documents/${row.documents[0].id}/content`);
    expect((await call('admin', 'get', `/admin/documents/${row.documents[0].id}/content`)).headers['content-type']).toBe('image/png');
    await ok('admin', 'post', `/admin/switches/${req.id}/review`, { decision: 'APPROVED' });
    expect((await ok('omar', 'get', '/members/me/profile')).type).toBe('MAIN');
    expect((await notes('omar')).map((n) => n.type)).toContain('SWITCH_APPROVED');
  });
});

describe('6. Renewal', () => {
  it('moves the end date one year on for everyone chosen', async () => {
    const { items } = await ok('ahmed', 'get', '/memberships/renewal');
    const chosen = items.slice(0, 2) as { memberId: string; validUntil: string }[];
    const { payment } = await ok('ahmed', 'post', '/memberships/renewal', { memberIds: chosen.map((c) => c.memberId), method: 'CARD' });
    expect(payment.amountEgp).toBe(3000);
    await ok('ahmed', 'post', `/payments/${payment.id}/confirm-mock`, CARD);
    await ok('ahmed', 'post', `/payments/${payment.id}/confirm-mock`, CARD); // a second tap changes nothing
    const after = (await ok('ahmed', 'get', '/memberships/renewal')).items as typeof chosen;
    for (const c of chosen) {
      const now = after.find((a) => a.memberId === c.memberId)!;
      expect(now.validUntil).toBe(addDays(addMonths(addDays(c.validUntil, 1), 12), -1));
    }
  });

  it('waits for the admin when the member pays at the club', async () => {
    const before = await ok('omar', 'get', '/members/me/profile');
    const { payment } = await ok('omar', 'post', '/memberships/renewal', { memberIds: [before.id], method: 'CLUB' });
    expect((await ok('omar', 'get', '/members/me/profile')).membership.endDate).toBe(before.membership.endDate);
    await fails('CONFLICT', 'omar', 'post', `/payments/${payment.id}/confirm-mock`, CARD);
    await ok('admin', 'post', `/admin/payments/${payment.id}/received`);
    expect((await ok('omar', 'get', '/members/me/profile')).membership.endDate > before.membership.endDate).toBe(true);
  });

  it('does not renew for strangers', async () => {
    const stranger = await prisma.member.findFirstOrThrow({ where: { membershipNo: '204530' } });
    await fails('FORBIDDEN_ROLE', 'haya', 'post', '/memberships/renewal', { memberIds: [stranger.id], method: 'CARD' });
  });
});

describe('7. Coach', () => {
  it('shows the home screen of the design', async () => {
    const home = await ok('coach', 'get', '/coach/home');
    expect(home.players).toEqual({ total: 20, cleared: 19, onHold: 1 });
    expect(home.attention.holds[0].fullName).toBe('Zeina Mahmoud');
    expect(home.position).toMatchObject({ place: 3, teams: 8, points: 14, difference: 64 });
    await fails('FORBIDDEN_ROLE', 'haya', 'get', '/coach/home');
  });

  it('adds a session that players see', async () => {
    const date = addDays(today, 8);
    const session = { type: 'COURT', title: 'Court: Free throws', date, startTime: '09:00', endTime: '10:30', location: 'Indoor Hall 2', drills: ['Free throw routine'], notify: true };
    expect((await ok('coach', 'post', '/coach/sessions', session)).notified).toBe(20);
    await fails('CONFLICT', 'coach', 'post', '/coach/sessions', { ...session, startTime: '10:00', endTime: '11:00' });
    const week = await ok('haya', 'get', `/members/me/schedule?from=${date}&to=${date}`);
    expect(week.items.map((i: { title: string }) => i.title)).toContain('Court: Free throws');
    expect((await notes('haya')).map((n) => n.type)).toContain('SESSION_ADDED');
  });

  it('saves attendance, and the percentage follows', async () => {
    const before = (await ok('haya', 'get', '/members/me/dashboard')).attendance;
    expect(before).toMatchObject({ attended: 47, total: 50, percent: 94 });
    const player = await prisma.teamPlayer.findFirstOrThrow({ where: { member: { membershipNo: '204518' } } });
    const { id: teamId, clubId } = await prisma.team.findUniqueOrThrow({ where: { id: player.teamId } });
    const session = await prisma.session.create({
      data: { clubId, teamId, type: 'COURT', title: 'Test session', startTime: new Date(Date.now() - 60_000), endTime: new Date(Date.now() + 3_600_000), location: 'Hall' },
    });
    const sheet = await ok('coach', 'get', `/coach/attendance?sessionId=${session.id}`);
    expect(sheet.players.filter((p: { onHold: boolean }) => p.onHold)).toHaveLength(1);
    const marks = sheet.players.map((p: { playerId: string }) => ({ playerId: p.playerId, status: p.playerId === player.id ? 'ABSENT' : 'PRESENT' }));
    const saved = await ok('coach', 'post', `/coach/sessions/${session.id}/attendance`, { marks });
    expect(saved).toMatchObject({ attended: 18, absent: 1, excused: 1 });
    await ok('coach', 'post', `/coach/sessions/${session.id}/attendance`, { marks });
    expect((await ok('haya', 'get', '/members/me/dashboard')).attendance).toMatchObject({ attended: 47, total: 51, percent: 92 });
    expect((await notes('haya')).filter((n) => n.type === 'MARKED_ABSENT')).toHaveLength(1);
  });

  it('writes match numbers and a comment', async () => {
    const { items } = await ok('coach', 'get', '/coach/players');
    const haya = items.find((p: { fullName: string }) => p.fullName === 'Haya Tanany');
    const player = await ok('coach', 'get', `/coach/players/${haya.playerId}`);
    expect(player.matches).toHaveLength(5);
    const zero = { made: 0, attempts: 0 };
    await ok('coach', 'post', `/coach/players/${haya.playerId}/analytics`, {
      matchId: player.matches[0].id,
      stats: { minutes: 31, points: 19, rebounds: 5, assists: 6, steals: 1, turnovers: 3, fieldGoals: { made: 7, attempts: 12 }, threePointers: zero, freeThrows: zero },
      rating: { effort: 5, skill: 5, teamwork: 5 },
      comment: 'Your best match this season.',
    });
    const board = await ok('haya', 'get', '/members/me/dashboard');
    expect(board.feedback.comment).toBe('Your best match this season.');
    expect(board.games[0]).toMatchObject({ points: 19, ratingPercent: 100 });
  });

  it('records and corrects a result, and everyone sees the table', async () => {
    const league = await ok('coach', 'get', '/coach/results');
    expect(league.nextMatch.opponent).toBe('Ahly U16');
    const path = `/coach/matches/${league.nextMatch.id}/result`;
    const haya = (await ok('coach', 'get', '/coach/players')).items[9].playerId;
    await fails('VALIDATION_ERROR', 'coach', 'post', path, { scoreFor: 10, scoreAgainst: 5, scorers: [{ playerId: haya, points: 11 }] });
    await ok('coach', 'post', path, { scoreFor: 60, scoreAgainst: 64, scorers: [] });
    const saved = await ok('coach', 'post', path, { scoreFor: 70, scoreAgainst: 64, scorers: [{ playerId: haya, points: 18 }], playerOfMatchId: haya });
    expect(saved.position).toMatchObject({ won: 8, lost: 3, points: 16, scored: 782, conceded: 712 });
    const table = await ok('haya', 'get', '/members/me/standings');
    expect(table.results[0]).toMatchObject({ opponent: 'Ahly U16', scoreFor: 70, scoreAgainst: 64 });
    const ahly = table.table.find((r: { teamName: string }) => r.teamName === 'Ahly U16');
    expect(ahly).toMatchObject({ played: 11, lost: 2, points: 17 });
  });
});

describe('8. Injury and recovery', () => {
  const SECRET = 'Left wrist sprain, grade 1';
  const sections = {
    headline: 'Rest your wrist', simple: 'A ligament was stretched.', severity: 'Mild',
    startDate: today, returnDate: addDays(today, 10),
    roadmap: [{ title: 'Rest', from: today }],
    checklist: [
      { key: 'ice', title: 'Ice', detail: '15 minutes', times: 3 },
      { key: 'move', title: 'Move', detail: 'Gently', from: addDays(today, 3) },
    ],
    youCan: [], avoid: [], warnings: [], checkupPlace: 'Club medical room',
  };

  it('goes from the coach to the doctor to the player, and back to cleared', async () => {
    const playerId = (await ok('coach', 'get', '/coach/players')).items[9].playerId;
    const injury = { bodyArea: 'Wrist / hand', side: 'Left', painLevel: 7, description: 'Fell on the left hand.', stopTraining: true };
    await ok('coach', 'post', `/coach/players/${playerId}/injuries`, injury);
    await fails('CONFLICT', 'coach', 'post', `/coach/players/${playerId}/injuries`, injury);
    expect((await ok('coach', 'get', `/coach/players/${playerId}`)).health.onHold).toBe(true);

    const row = (await ok('doctor', 'get', '/doctor/cases')).items.find((c: { playerName: string; status: string }) => c.playerName === 'Haya Tanany' && c.status === 'OPEN');
    await ok('doctor', 'post', `/doctor/cases/${row.id}/plan`, { diagnosis: SECRET, sections, send: false });
    expect((await ok('haya', 'get', '/medical/recovery')).plan).toBeNull();
    await ok('doctor', 'post', `/doctor/cases/${row.id}/plan`, { diagnosis: SECRET, sections, send: true });

    const { plan } = await ok('haya', 'get', '/medical/recovery');
    expect(plan.diagnosis).toBe(SECRET);
    await ok('haya', 'post', `/medical/recovery/${plan.id}/ticks`, { key: 'ice', count: 2 });
    await fails('CONFLICT', 'haya', 'post', `/medical/recovery/${plan.id}/ticks`, { key: 'move', count: 1 });
    await ok('haya', 'post', `/medical/recovery/${plan.id}/confirm`);
    await ok('haya', 'post', `/medical/recovery/${plan.id}/questions`, { question: 'Can I swim?' });
    const question = (await ok('doctor', 'get', `/doctor/cases/${row.id}`)).questions[0];
    await ok('doctor', 'post', `/doctor/questions/${question.id}/answer`, { answer: 'After 10 days.' });
    const seen = (await ok('haya', 'get', '/medical/recovery')).plan;
    expect(seen.sections.checklist[0]).toMatchObject({ count: 2, times: 3 });
    expect(seen.confirmedAt).toBeTruthy();
    expect(seen.questions[0].answer).toBe('After 10 days.');

    // The coach never gets the diagnosis, whatever screen is open.
    for (const path of ['/coach/home', '/coach/players', `/coach/players/${playerId}`, '/notifications?limit=100']) {
      expect(JSON.stringify(await ok('coach', 'get', path))).not.toContain('sprain');
    }
    await fails('FORBIDDEN_ROLE', 'coach', 'get', `/doctor/cases/${row.id}`);
    await fails('FORBIDDEN_ROLE', 'coach', 'get', '/medical/recovery');
    await fails('FORBIDDEN_ROLE', 'admin', 'get', '/doctor/cases');

    await ok('doctor', 'post', `/doctor/players/${playerId}/clearance`, { status: 'CLEARED' });
    expect((await ok('coach', 'get', `/coach/players/${playerId}`)).health.onHold).toBe(false);
    expect((await notes('coach')).map((n) => n.type)).toContain('CLEARANCE_CHANGED');
    expect((await ok('haya', 'get', '/medical/recovery')).past.map((p: { title: string }) => p.title)).toContain(SECRET);
  });

  it('is open to a verified parent only, and every read is logged', async () => {
    const haya = await prisma.member.findFirstOrThrow({ where: { membershipNo: '204518' } });
    const zeina = await prisma.member.findFirstOrThrow({ where: { fullName: 'Zeina Mahmoud' } });
    const before = await prisma.auditLog.count({ where: { action: 'MEDICAL_READ', resourceId: haya.id } });
    await ok('ahmed', 'get', `/medical/recovery?memberId=${haya.id}`);
    expect(await prisma.auditLog.count({ where: { action: 'MEDICAL_READ', resourceId: haya.id } })).toBe(before + 1);
    await fails('FORBIDDEN_ROLE', 'omar', 'get', `/medical/recovery?memberId=${haya.id}`);
    // Adding a child is not enough. The club has to confirm the link first.
    await ok('omar', 'post', '/family', { identifier: zeina.membershipNo, birthDate: ymd(zeina.birthDate), relation: 'CHILD' });
    await fails('FORBIDDEN_ROLE', 'omar', 'get', `/medical/recovery?memberId=${zeina.id}`);
    await fails('FORBIDDEN_ROLE', 'omar', 'get', `/members/me/dashboard?memberId=${zeina.id}`);
    expect((await ok('omar', 'get', '/members/me/schedule')).items).toHaveLength(0);
    const link = (await ok('admin', 'get', '/admin/families')).items.find((l: { memberNo: string }) => l.memberNo === zeina.membershipNo);
    await ok('admin', 'post', `/admin/families/${link.id}/review`, { decision: 'APPROVED' });
    expect((await ok('omar', 'get', `/medical/recovery?memberId=${zeina.id}`)).plan.diagnosis).toContain('ankle');
    // At 18 the data belongs to the player alone.
    const birthDate = zeina.birthDate;
    await prisma.member.update({ where: { id: zeina.id }, data: { birthDate: new Date('2000-01-01') } });
    await fails('FORBIDDEN_ROLE', 'omar', 'get', `/medical/recovery?memberId=${zeina.id}`);
    await prisma.member.update({ where: { id: zeina.id }, data: { birthDate } });
  });
});

describe('9. Trips', () => {
  it('books seats for several people and never oversells', async () => {
    const { items } = await ok('haya', 'get', '/trips');
    expect(items).toHaveLength(6);
    const luxor = items.find((t: { city: string }) => t.city === 'Luxor');
    expect(luxor).toMatchObject({ seatsLeft: 3, days: 3 });
    const me = (await ok('haya', 'get', '/members/me/profile')).id;
    const guest = (await ok('haya', 'post', '/trips/guests/lookup', { membershipNo: '204516' })).id;
    const { booking, payment } = await ok('haya', 'post', `/trips/${luxor.id}/book`, { memberIds: [me, guest], method: 'CARD' });
    expect(payment.amountEgp).toBe(4400);
    await ok('haya', 'post', `/payments/${payment.id}/confirm-mock`, CARD);
    expect((await ok('haya', 'get', `/trips/bookings/${booking.id}`)).status).toBe('CONFIRMED');
    const omar = (await ok('omar', 'get', '/members/me/profile')).id;
    const layla = (await ok('layla', 'get', '/members/me/profile')).id;
    const race = await Promise.all([
      call('omar', 'post', `/trips/${luxor.id}/book`, { memberIds: [omar], method: 'CARD' }),
      call('layla', 'post', `/trips/${luxor.id}/book`, { memberIds: [layla], method: 'CARD' }),
    ]);
    expect(race.map((r) => r.status).sort()).toEqual([201, 409]);
    const cancelled = await ok('haya', 'post', `/trips/bookings/${booking.id}/cancel`);
    expect(cancelled).toMatchObject({ status: 'CANCELLED', refundEgp: 4400 });
    expect((await notes('haya')).map((n) => n.type)).toEqual(expect.arrayContaining(['TRIP_CONFIRMED', 'TRIP_CANCELLED']));
  });
});

describe('10. News, settings and the account', () => {
  it('sends an announcement to every member', async () => {
    const post = await ok('admin', 'post', '/admin/announcements', { title: 'Pool closed on Sunday', summary: 'Maintenance', body: 'The pool opens again on Monday.', category: 'Club administration' });
    const [note] = await notes('haya');
    expect(note).toMatchObject({ type: 'ANNOUNCEMENT', deepLink: `/announcements/${post.id}` });
    expect((await ok('haya', 'get', '/members/me/home')).announcement.title).toBe('Pool closed on Sunday');
    await ok('haya', 'post', '/notifications/read-all');
    expect((await ok('haya', 'get', '/notifications')).unreadCount).toBe(0);
  });

  it('shares the calendar only while the setting is on', async () => {
    const { calendarUrl } = await ok('haya', 'put', '/account/preferences', { calendarSync: true });
    const path = calendarUrl.slice(calendarUrl.indexOf('/calendar'));
    expect((await call(null, 'get', path)).text).toContain('BEGIN:VEVENT');
    await ok('haya', 'put', '/account/preferences', { calendarSync: false });
    await fails('NOT_FOUND', null, 'get', path);
  });

  it('asks for an emailed code when two-step login is on', async () => {
    await ok('mona', 'put', '/account/preferences', { twoStep: true });
    const email = 'mona.adel@gezira.club';
    const step = await ok(null, 'post', '/auth/login', { email, password: PASSWORD, clubSlug: 'gezira' });
    expect(step.otpRequired).toBe(true);
    expect(step.accessToken).toBeUndefined();
    const done = await ok(null, 'post', '/auth/login/code', { challengeToken: step.challengeToken, code: lastCode(email) });
    expect(done.accessToken).toBeTruthy();
  });

  it('exports, deletes and later anonymises an account', async () => {
    expect((await ok('layla', 'get', '/members/me/export')).member.fullName).toBe('Layla Hassan');
    await fails('VALIDATION_ERROR', 'layla', 'post', '/auth/delete-account', { password: 'wrong' });
    await ok('layla', 'post', '/auth/delete-account', { password: PASSWORD });
    expect((await call('layla', 'get', '/members/me/home')).status).toBe(401);
    const user = await prisma.user.findFirstOrThrow({ where: { email: 'layla.hassan@gezira.club' } });
    await app.get(JobsService).anonymise();
    expect((await prisma.member.findFirstOrThrow({ where: { userId: user.id } })).fullName).toBe('Layla Hassan');
    await app.get(JobsService).anonymise(new Date(Date.now() + 31 * 86_400_000));
    expect(await prisma.member.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({ fullName: 'Deleted member', phone: null, nationalId: null });
  });

  it('keeps clubs apart', async () => {
    const other = await prisma.club.create({ data: { name: 'Other club', slug: 'other' } });
    const court = await prisma.court.create({ data: { clubId: other.id, sportType: 'PADEL', name: 'Hidden', pricePerHourEgp: 1 } });
    expect(JSON.stringify(await ok('haya', 'get', '/courts'))).not.toContain('Hidden');
    await fails('NOT_FOUND', 'haya', 'get', `/courts/${court.id}/slots`);
    await fails('NOT_FOUND', 'haya', 'post', '/bookings', { courtId: court.id, bookingDate: addDays(today, 2), startHour: 10, durationHours: 1 });
    await fails('NOT_FOUND', 'admin', 'put', `/admin/courts/${court.id}`, { sportType: 'PADEL', name: 'Mine', surface: '', players: 4, pricePerHourEgp: 1, depositPercent: 25, openHour: 8, closeHour: 23, isActive: true });
  });

  it('runs every job twice without repeating a reminder', async () => {
    const jobs = app.get(JobsService);
    const soon = await prisma.session.findFirstOrThrow({ where: { title: 'Court: Free throws' } });
    const now = new Date(soon.startTime.getTime() - 3_600_000);
    await jobs.sessionReminders(now);
    await jobs.sessionReminders(now);
    expect((await notes('haya')).filter((n) => n.type === 'SESSION_REMINDER' && n.deepLink.endsWith(ymdOf(soon.startTime)))).toHaveLength(1);
    const error = vi.spyOn((jobs as unknown as { logger: { error: () => void } }).logger, 'error');
    await jobs.runAll();
    expect(error).not.toHaveBeenCalled();
  });
});

it('keeps the demo week current', async () => {
  const { from, items } = await ok('haya', 'get', '/members/me/schedule');
  expect(from).toBe(weekStart(today));
  expect(items.some((i: { title: string }) => i.title === 'Match day: Ahly U16')).toBe(true);
});

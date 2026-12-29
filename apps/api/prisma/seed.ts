import 'dotenv/config';
import { hash } from '@node-rs/argon2';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import {
  addDays, addMonths, dateOnly, daysBetween, RecoverySections, weekStart, ymdOf, zonedToUtc,
} from '@sportex/shared';
import { randomUUID } from 'crypto';
import { PrismaClient } from '../generated/prisma/client';
import { refCode } from '../src/clock/clock.service';

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(process.env.DATABASE_URL!) });

export const DEMO_PASSWORD = 'Password123!';
const TZ = 'Africa/Cairo';
/**
 * The design shows the week of 5 – 11 December 2026. The seed moves everything by whole weeks so
 * that this week is always the current one. SEED_ANCHOR=2026-12-05 keeps the dates of the design.
 */
const DESIGN_WEEK = '2026-12-05';
const ANCHOR = weekStart(process.env.SEED_ANCHOR ?? ymdOf(new Date(), TZ));
const SHIFT = daysBetween(DESIGN_WEEK, ANCHOR);
const day = (designDay: string) => addDays(designDay, SHIFT);
const at = (designDay: string, time: string) => {
  const [h, m] = time.split(':').map(Number);
  return zonedToUtc(day(designDay), h, m, TZ);
};

const TEAM_SPORTS = ['Football', 'Basketball', 'Handball', 'Volleyball', 'Water Polo', 'Hockey', 'Cricket'];
const SQUAD_SPORTS = ['Swimming', 'Tennis', 'Squash', 'Table tennis'];
const TRAINING_SPORTS = [
  'Padel', 'Athletics', 'Gymnastics', 'Diving', 'Judo', 'Karate', 'Taekwondo', 'Fencing', 'Golf',
  'Croquet', 'Horse riding',
];
const slugOf = (name: string) => name.toLowerCase().replace(/\s+/g, '-');

const POSITIONS = ['Point guard', 'Shooting guard', 'Small forward', 'Power forward', 'Center'];
/** Name, attendance percent. The order is the shirt number. */
const ROSTER: [string, number][] = [
  ['Alia Hany', 97], ['Mayar Ashraf', 88], ['Yasmin Nader', 91], ['Yara Fathy', 85],
  ['Aya Wael', 93], ['Hana Tarek', 90], ['Zeina Mahmoud', 82], ['Karima Samy', 86],
  ['Sondos Khaled', 89], ['Haya Tanany', 94], ['Malak Amr', 92], ['Mariam Adel', 87],
  ['Amira Maher', 95], ['Noura Magdy', 84], ['Anoud Hisham', 90], ['Mennah Ehab', 88],
  ['Tala Osama', 93], ['Farida Gamal', 86], ['Yomna Karim', 91], ['Esraa Sameh', 89],
];

/** Rounds 1 to 10. They add up to 7 wins, 3 losses, 712 scored and 648 conceded. */
const MATCHES: [string, string, 'HOME' | 'AWAY', number, number][] = [
  ['2026-10-02', 'Smouha U16', 'AWAY', 78, 66],
  ['2026-10-09', 'Zamalek U16', 'HOME', 84, 70],
  ['2026-10-16', 'Ahly U16', 'AWAY', 65, 69],
  ['2026-10-23', 'Al Ittihad U16', 'AWAY', 64, 70],
  ['2026-10-30', 'Olympic U16', 'HOME', 81, 62],
  ['2026-11-06', 'Heliopolis U16', 'HOME', 66, 58],
  ['2026-11-13', 'Maadi U16', 'AWAY', 69, 60],
  ['2026-11-20', 'Ahly U16', 'HOME', 62, 68],
  ['2026-11-27', 'Zamalek U16', 'AWAY', 71, 64],
  ['2026-12-04', 'Smouha U16', 'HOME', 72, 61],
];
/** Points in rounds 6 to 10. Each round adds up to the team score. */
const SCORERS: Record<string, number[]> = {
  'Haya Tanany': [13, 11, 9, 20, 18],
  'Yara Fathy': [12, 17, 12, 12, 10],
  'Sondos Khaled': [10, 10, 15, 7, 6],
  'Mariam Adel': [10, 9, 8, 10, 10],
  'Karima Samy': [6, 6, 5, 7, 7],
  'Aya Wael': [6, 6, 5, 5, 7],
  'Hana Tarek': [5, 5, 4, 5, 7],
  'Malak Amr': [2, 3, 2, 3, 5],
  'Alia Hany': [2, 2, 2, 2, 2],
};
/** Team, won, drawn, lost, scored, conceded. Two points for a win. */
const TABLE: [string, number, number, number, number, number][] = [
  ['Ahly U16', 8, 1, 1, 760, 664],
  ['Al Ittihad U16', 7, 1, 2, 735, 665],
  ['Our team', 7, 0, 3, 712, 648],
  ['Zamalek U16', 6, 0, 4, 698, 676],
  ['Heliopolis U16', 5, 0, 5, 680, 685],
  ['Maadi U16', 4, 0, 6, 655, 687],
  ['Smouha U16', 2, 0, 8, 630, 715],
  ['Olympic U16', 0, 0, 10, 602, 732],
];

const WEEK: ['COURT' | 'GYM' | 'REST', string, string, string, string, string, string[], string][] = [
  ['COURT', '2026-12-05', '10:00', '12:00', 'Technical training', 'Indoor Hall 1', ['Warm-up', 'Passing and catching', 'Jump shots', '5 v 5 play'], 'Passing, jump shots and 5 v 5 play'],
  ['GYM', '2026-12-06', '17:00', '18:00', 'Gym: Lower body', 'Club gym', ['Back squat', 'Romanian deadlift', 'Lunges'], 'Back squat, Romanian deadlift, lunges'],
  ['COURT', '2026-12-06', '18:15', '19:45', 'Court: Attack tactics', 'Indoor Hall 1', ['Fast breaks', 'Pick-and-roll', 'Finishing'], 'Fast breaks, pick-and-roll, finishing'],
  ['COURT', '2026-12-07', '17:00', '19:00', 'Court: Defence', 'Indoor Hall 2', ['Zone and man-to-man', 'Blocking', 'Footwork'], 'Zone and man-to-man, blocking, footwork'],
  ['GYM', '2026-12-08', '17:00', '18:00', 'Gym: Upper body & core', 'Club gym', ['Bench press', 'Seated row', 'Medicine ball'], 'Bench press, seated row, medicine ball'],
  ['COURT', '2026-12-08', '18:15', '19:45', 'Court: Shooting', 'Indoor Hall 1', ['Perimeter shooting', 'Free throws'], 'Perimeter shooting, free throws'],
  ['REST', '2026-12-09', '00:00', '23:59', 'Rest & recovery', 'No team training', [], 'Light stretching, water and sleep'],
  ['GYM', '2026-12-10', '16:15', '17:00', 'Gym: Light activation', 'Club gym', ['Mobility circuit', 'Band shoulder work'], 'Mobility circuit, band shoulder work'],
  ['COURT', '2026-12-10', '17:15', '18:45', 'Court: Match preparation', 'Indoor Hall 1', ['Set plays', 'Transition game', 'Team talk'], 'Set plays, transition game, team talk'],
];

const FIRST = ['Omar', 'Yassin', 'Adam', 'Malek', 'Seif', 'Ziad', 'Karim', 'Hamza', 'Ali', 'Marwan', 'Tarek', 'Fares'];
const LAST = ['Fouad', 'Shawky', 'Nabil', 'Refaat', 'Sabry', 'Lotfy'];

async function main() {
  if (await prisma.club.findUnique({ where: { slug: 'gezira' } })) {
    console.log('Demo data is already there. Nothing to do.');
    return;
  }
  const passwordHash = await hash(DEMO_PASSWORD);
  const club = await prisma.club.create({
    data: { name: 'Gezira Sporting Club', slug: 'gezira', timezone: TZ },
  });
  const clubId = club.id;
  await prisma.setting.create({
    data: {
      clubId,
      key: 'contacts',
      value: { phone: '+20227356000', medicalPhone: '+20227356010', email: 'info@gezira.club' },
    },
  });

  // Staff

  const staff = async (
    role: 'COACH' | 'DOCTOR' | 'ADMIN' | 'GATE',
    email: string,
    staffId: string,
    fullName: string,
    specialty: string,
  ) =>
    prisma.staff.create({
      data: {
        club: { connect: { id: clubId } },
        user: { create: { clubId, email, passwordHash, role } },
        staffId,
        fullName,
        role,
        specialty,
      },
    });
  const coach = await staff('COACH', 'ahmed.samir@coach.gezira.club', 'COACH-001', 'Ahmed Samir', 'Basketball U16');
  const coach2 = await staff('COACH', 'hossam.reda@coach.gezira.club', 'COACH-002', 'Hossam Reda', 'Football');
  const doctor = await staff('DOCTOR', 'doctor@gezira.club', 'DOC-001', 'Dr. Nour Hassan', 'Sports medicine');
  const admin = await staff('ADMIN', 'admin@gezira.club', 'ADM-001', 'Nadia Mansour', 'Club administration');
  await staff('GATE', 'gate@gezira.club', 'GATE-001', 'Tarek Hassan', 'Main gate');

  // Membership plans and members

  const plan = async (name: string, memberType: 'MAIN' | 'AFFILIATE') =>
    prisma.membershipPlan.create({
      data: {
        clubId,
        name,
        memberType,
        durationMonths: 12,
        priceEgp: 1500,
        description: 'One year of club access, from the day the current period ends',
      },
    });
  const plans = {
    MAIN: await plan('Annual main membership', 'MAIN'),
    AFFILIATE: await plan('Annual affiliate membership', 'AFFILIATE'),
  };
  const thisYear = `${day('2026-12-01').slice(0, 7)}-01`;

  interface Person {
    no: string;
    name: string;
    born: string;
    gender?: 'MALE' | 'FEMALE';
    type?: 'MAIN' | 'AFFILIATE';
    email?: string;
    /** false: the member exists on paper and can still sign up in the app */
    account?: boolean;
    starts?: string;
    joined?: string;
  }
  const member = async (p: Person) => {
    const type = p.type ?? 'AFFILIATE';
    const starts = p.starts ?? thisYear;
    return prisma.member.create({
      data: {
        club: { connect: { id: clubId } },
        membershipNo: p.no,
        nationalId: `${p.born.startsWith('20') ? 3 : 2}${p.born.slice(2).replace(/-/g, '')}01${p.no.padStart(5, '0').slice(-5)}`,
        fullName: p.name,
        email: p.email,
        phone: `+20100${p.no.slice(-6).padStart(7, '4')}`,
        type,
        birthDate: dateOnly(p.born),
        gender: p.gender ?? 'FEMALE',
        joinedOn: dateOnly(p.joined ?? '2024-09-01'),
        ...(p.born > '2008-12-31' ? { guardianConsentAt: new Date() } : {}),
        ...(p.email && p.account !== false
          ? { user: { create: { clubId, email: p.email, passwordHash, role: 'MEMBER' as const } } }
          : {}),
        memberships: {
          create: {
            clubId,
            planId: plans[type].id,
            startDate: dateOnly(starts),
            endDate: dateOnly(addDays(addMonths(starts, 12), -1)),
          },
        },
      },
    });
  };

  const ahmed = await member({ no: '204515', name: 'Ahmed Tanany', born: '1979-06-17', gender: 'MALE', type: 'MAIN', email: 'ahmed.tanany@gezira.club', starts: addMonths(thisYear, -10), joined: '2009-03-01' });
  const mona = await member({ no: '204516', name: 'Mona Adel', born: '1983-05-03', email: 'mona.adel@gezira.club', joined: '2009-03-01' });
  const salma = await member({ no: '204517', name: 'Salma Tanany', born: '2013-01-09' });
  // Not linked yet, so "Add family member" can find Youssef.
  await member({ no: '204519', name: 'Youssef Tanany', born: '2015-08-22', gender: 'MALE' });
  // Over 21 and affiliate, for the switch to a main membership.
  await member({ no: '204530', name: 'Omar Adel', born: '2001-04-11', gender: 'MALE', email: 'omar.adel@gezira.club' });
  // On the club's list without an app account, for sign up.
  await member({ no: '204540', name: 'Layla Hassan', born: '1998-10-20', email: 'layla.hassan@gezira.club', account: false });

  const roster: Record<string, { id: string; no: number }> = {};
  for (const [i, [name]] of ROSTER.entries()) {
    const known: Record<string, Partial<Person>> = {
      'Haya Tanany': { no: '204518', born: '2010-03-14', email: 'haya.tanany@gezira.club' },
      'Zeina Mahmoud': { born: '2010-07-02', email: 'zeina.mahmoud@gezira.club' },
    };
    const m = await member({
      no: String(205001 + i),
      name,
      born: `${i % 2 ? 2010 : 2011}-${String((i % 12) + 1).padStart(2, '0')}-${String(((i * 7) % 27) + 1).padStart(2, '0')}`,
      ...known[name],
    });
    roster[name] = { id: m.id, no: i + 1 };
  }
  const haya = roster['Haya Tanany'];
  const link = (ownerMemberId: string, memberId: string, relation: 'SPOUSE' | 'CHILD' | 'PARENT' | 'SIBLING') => ({
    clubId, ownerMemberId, memberId, relation, guardianVerifiedAt: new Date(),
  });
  await prisma.familyLink.createMany({
    data: [
      link(haya.id, ahmed.id, 'PARENT'), link(haya.id, mona.id, 'PARENT'), link(haya.id, salma.id, 'SIBLING'),
      link(ahmed.id, mona.id, 'SPOUSE'), link(ahmed.id, haya.id, 'CHILD'), link(ahmed.id, salma.id, 'CHILD'),
      link(mona.id, ahmed.id, 'SPOUSE'), link(mona.id, haya.id, 'CHILD'), link(mona.id, salma.id, 'CHILD'),
    ],
  });

  // Sports and teams

  const season = '2026/27';
  const groups = (all: boolean) => [
    ...[6, 7, 8, 9, 10].map((age) => ({ ageGroup: `Academy ${age}`, minAge: age, maxAge: age })),
    ...(all
      ? [12, 14, 16, 18, 20].map((age) => ({ ageGroup: `Under ${age}`, minAge: age - 1, maxAge: age }))
      : [{ ageGroup: 'Training group', minAge: 11, maxAge: 20 }]),
  ];
  const teamId: Record<string, string> = {};
  const start = Date.now();
  for (const [i, name] of [...TEAM_SPORTS, ...SQUAD_SPORTS, ...TRAINING_SPORTS].entries()) {
    const sport = await prisma.sport.create({
      data: {
        clubId,
        name,
        slug: slugOf(name),
        isTeamSport: TEAM_SPORTS.includes(name),
        description: TRAINING_SPORTS.includes(name)
          ? 'Academy and training'
          : TEAM_SPORTS.includes(name)
            ? 'Teams and academies'
            : 'Teams and academy',
        createdAt: new Date(start + i * 1000),
      },
    });
    const teams = groups(!TRAINING_SPORTS.includes(name)).map((g) => {
      const teamName = `${name} ${g.ageGroup.replace('Under ', 'U')}`;
      const id = randomUUID();
      teamId[teamName] = id;
      return {
        id,
        clubId,
        sportId: sport.id,
        name: teamName,
        ...g,
        capacity: teamName === 'Basketball U18' ? 12 : 25,
        coachId: teamName === 'Basketball U16' ? coach.id : name === 'Football' ? coach2.id : null,
        leagueName: teamName === 'Basketball U16' ? 'Basketball U16 League' : null,
        season,
      };
    });
    await prisma.team.createMany({ data: teams });
  }

  // A full team, for "This team is full".
  for (const [i, first] of FIRST.entries()) {
    const m = await member({
      no: String(206001 + i),
      name: `${first} ${LAST[i % LAST.length]}`,
      born: `2008-${String(i + 1).padStart(2, '0')}-15`,
      gender: 'MALE',
    });
    await prisma.teamPlayer.create({
      data: { clubId, teamId: teamId['Basketball U18'], memberId: m.id, jerseyNumber: i + 1 },
    });
  }

  const u16 = teamId['Basketball U16'];
  const players: Record<string, string> = {};
  for (const [i, [name]] of ROSTER.entries()) {
    const p = await prisma.teamPlayer.create({
      data: {
        clubId,
        teamId: u16,
        memberId: roster[name].id,
        jerseyNumber: i + 1,
        position: POSITIONS[(i < 10 ? i : i - 10) % 5],
        joinedAt: dateOnly('2024-09-07'),
      },
    });
    players[name] = p.id;
  }

  // This week's plan, and 50 earlier sessions with attendance

  await prisma.session.createMany({
    data: WEEK.map(([type, d, from, to, title, location, drills, notes]) => ({
      clubId, teamId: u16, type, title, location, drills, notes,
      startTime: at(d, from),
      endTime: at(d, to),
      createdById: coach.id,
    })),
  });
  const past = [
    ...Array.from({ length: 15 }, (_, i) => addDays('2026-09-01', i * 2)),
    ...Array.from({ length: 16 }, (_, i) => addDays('2026-10-01', i * 2)),
    ...Array.from({ length: 15 }, (_, i) => addDays('2026-11-01', i * 2)),
    '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03',
  ];
  const sessions = past.map((d, i) => ({
    id: randomUUID(),
    clubId,
    teamId: u16,
    type: i % 3 === 1 ? ('GYM' as const) : ('COURT' as const),
    title: i % 3 === 1 ? 'Gym: Strength' : i % 3 === 2 ? 'Court: Shooting' : 'Technical training',
    startTime: at(d, '17:00'),
    endTime: at(d, '18:30'),
    location: i % 3 === 1 ? 'Club gym' : 'Indoor Hall 1',
    remindedAt: new Date(),
    createdById: coach.id,
  }));
  await prisma.session.createMany({ data: sessions });
  await prisma.attendance.createMany({
    data: ROSTER.flatMap(([name, percent], n) => {
      const missed = Math.round((sessions.length * (100 - percent)) / 100);
      // Spread the missed sessions over the season, starting at another place for each player.
      const absent = new Set(
        Array.from({ length: missed }, (_, k) => (n * 3 + Math.floor((k * 47) / missed)) % 47),
      );
      return sessions.map((s, i) => ({
        clubId,
        sessionId: s.id,
        playerId: players[name],
        status: absent.has(i) ? ('ABSENT' as const) : ('PRESENT' as const),
        markedById: coach.id,
      }));
    }),
  });

  // League

  const league = 'Basketball U16 League';
  const matchIds: string[] = [];
  for (const [i, [d, opponent, homeAway, scoreFor, scoreAgainst]] of MATCHES.entries()) {
    const m = await prisma.match.create({
      data: {
        clubId, teamId: u16, opponent, homeAway, scoreFor, scoreAgainst,
        round: i + 1,
        competition: league,
        status: 'COMPLETED',
        matchDate: at(d, '16:00'),
        location: homeAway === 'HOME' ? 'Indoor Hall 1' : `${opponent.replace(' U16', '')} club`,
      },
    });
    matchIds.push(m.id);
  }
  await prisma.match.create({
    data: {
      clubId, teamId: u16, round: 11, competition: league,
      opponent: 'Ahly U16',
      homeAway: 'HOME',
      matchDate: at('2026-12-11', '16:00'),
      location: 'Indoor Hall 1',
    },
  });
  await prisma.standing.createMany({
    data: TABLE.map(([teamName, won, drawn, lost, goalsFor, goalsAgainst]) => ({
      clubId, competition: league, teamName, won, drawn, lost, goalsFor, goalsAgainst,
      teamId: teamName === 'Our team' ? u16 : null,
      played: won + drawn + lost,
      points: won * 2 + drawn,
    })),
  });
  const recent = matchIds.slice(5);
  await prisma.matchScorer.createMany({
    data: Object.entries(SCORERS).flatMap(([name, points]) =>
      points.map((p, i) => ({ clubId, matchId: recent[i], playerId: players[name], points: p, goals: 0 })),
    ),
  });
  const metrics = (points: number, rating: [number, number, number], rebounds = 5, steals = 2, turnovers = 1) => ({
    rebounds, steals, turnovers,
    fieldGoals: { made: Math.floor(points / 3), attempts: Math.floor(points / 3) + 4 },
    threePointers: { made: points % 3 === 0 ? 1 : 0, attempts: 2 },
    freeThrows: { made: points % 2, attempts: 2 },
    rating: { effort: rating[0], skill: rating[1], teamwork: rating[2] },
  });
  const hayaRatings = [78, 80, 82, 84, 86];
  const hayaAssists = [3, 4, 3, 5, 4];
  await prisma.playerStat.createMany({
    data: [
      {
        clubId, matchId: matchIds[4], playerId: players['Haya Tanany'],
        points: 12, assists: 3, minutesPlayed: 27, ratingPercent: 74, metrics: metrics(12, [4, 3, 4], 4, 1, 2),
      },
      ...Object.entries(SCORERS).flatMap(([name, points]) =>
        points.map((p, i) => ({
          clubId,
          matchId: recent[i],
          playerId: players[name],
          points: p,
          assists: name === 'Haya Tanany' ? hayaAssists[i] : (p + i) % 4,
          minutesPlayed: name === 'Haya Tanany' ? 30 : 14 + p,
          ratingPercent: name === 'Haya Tanany' ? hayaRatings[i] : 66 + p,
          metrics: metrics(p, name === 'Haya Tanany' && i > 2 ? [5, 4, 4] : [4, 4, 4], 4 + (p % 3), 1 + (i % 2)),
        })),
      ),
      {
        clubId, matchId: recent[2], playerId: players['Zeina Mahmoud'],
        points: 0, assists: 0, minutesPlayed: 4, ratingPercent: 72,
        metrics: {
          rebounds: 6, steals: 2, turnovers: 2,
          fieldGoals: { made: 0, attempts: 4 },
          threePointers: { made: 0, attempts: 0 },
          freeThrows: { made: 0, attempts: 0 },
          rating: { effort: 3, skill: 4, teamwork: 5 },
        },
      },
    ],
  });
  await prisma.coachComment.createMany({
    data: [
      {
        clubId, coachId: coach.id, playerId: players['Haya Tanany'], createdAt: at('2026-12-03', '19:00'),
        comment: 'Haya reads the game well and her jump shot has improved. Next focus: faster recovery in defence.',
      },
      {
        clubId, coachId: coach.id, playerId: players['Zeina Mahmoud'], createdAt: at('2026-11-21', '19:00'),
        comment: 'Good energy on defence, Zeina. Next focus: call for the ball earlier on the fast break.',
      },
    ],
  });

  // Medical: Zeina is on hold with an active plan, Haya has an old cleared one

  const injury = async (
    name: string,
    title: string,
    status: 'ACTIVE' | 'CLEARED',
    report: { bodyArea: string; side: string; painLevel: number; description: string; occurredAt: Date; sessionTitle: string },
    sections: RecoverySections,
    sentAt: Date,
    nextCheckupAt?: Date,
  ) =>
    prisma.injuryReport.create({
      data: {
        clubId, playerId: players[name], coachId: coach.id, ...report,
        severity: 'MEDIUM',
        status: status === 'CLEARED' ? 'RESOLVED' : 'IN_REVIEW',
        medicalCase: {
          create: {
            clubId, playerId: players[name], doctorId: doctor.id, diagnosis: title, status,
            recoveryPlans: {
              create: { clubId, playerId: players[name], doctorId: doctor.id, title, sections: sections as object, sentAt, nextCheckupAt },
            },
          },
        },
      },
    });
  await injury(
    'Zeina Mahmoud',
    'Right ankle sprain, grade 2',
    'ACTIVE',
    {
      bodyArea: 'Ankle', side: 'Right', painLevel: 6, sessionTitle: 'Basketball match',
      description: 'Zeina landed on another player’s foot after a rebound. The ankle is swelling.',
      occurredAt: at('2026-12-03', '18:10'),
    },
    {
      headline: 'Rest your ankle. Back in about 3 weeks',
      simple: 'The ligaments on the outside of your ankle were stretched. This is common in basketball and usually heals well with rest and the right exercises.',
      severity: 'Moderate',
      startDate: day('2026-12-04'),
      returnDate: day('2026-12-25'),
      roadmap: [
        { title: 'Rest & protect', from: day('2026-12-04'), to: day('2026-12-10') },
        { title: 'Rehab exercises', from: day('2026-12-11'), to: day('2026-12-20') },
        { title: 'Back to training', from: day('2026-12-21') },
      ],
      checklist: [
        { key: 'bandage', title: 'Wear the compression bandage', detail: 'When you are walking around', times: 1 },
        { key: 'raise', title: 'Keep your foot raised', detail: 'When sitting or lying down', times: 1 },
        { key: 'ice', title: 'Ice the ankle', detail: '15 minutes, 3 times a day', times: 3 },
        { key: 'relief', title: 'Take pain relief only as advised', detail: 'Ask the medical desk if unsure', times: 1 },
        { key: 'move', title: 'Gentle ankle movements', detail: 'Slow circles, no pain', from: day('2026-12-11'), times: 1 },
      ],
      youCan: ['Go to school as normal', 'Walk short distances with the bandage on', 'Do light upper-body exercises, sitting down', 'Join team meetings and watch training'],
      avoid: ['Running, jumping or basketball training', 'Playing matches until you are cleared', 'Walking barefoot on hard floors', 'Hot baths in the first 3 days'],
      warnings: ['The swelling or pain gets worse', 'You feel numbness or tingling in your foot', 'You cannot put any weight on your foot'],
      checkupPlace: 'Club medical room',
    },
    at('2026-12-04', '10:20'),
    at('2026-12-18', '11:00'),
  );
  await injury(
    'Haya Tanany',
    'Left knee strain',
    'CLEARED',
    {
      bodyArea: 'Knee', side: 'Left', painLevel: 4, sessionTitle: 'Court: Defence',
      description: 'Pain at the front of the knee after a turn.',
      occurredAt: at('2026-03-20', '18:00'),
    },
    {
      headline: 'Rest your knee. Back in about 3 weeks',
      simple: 'A muscle around your knee was stretched.',
      severity: 'Mild',
      startDate: day('2026-03-21'),
      returnDate: day('2026-04-14'),
      roadmap: [{ title: 'Rest & protect', from: day('2026-03-21'), to: day('2026-04-14') }],
      checklist: [{ key: 'ice', title: 'Ice the knee', detail: '15 minutes, twice a day', times: 2 }],
      youCan: ['Walk and swim'],
      avoid: ['Jumping'],
      warnings: ['The pain gets worse'],
      checkupPlace: 'Club medical room',
    },
    at('2026-03-21', '11:00'),
  );
  await prisma.clearance.createMany({
    data: [
      { clubId, playerId: players['Haya Tanany'], doctorId: doctor.id, status: 'MEDICAL_HOLD', issuedAt: at('2026-03-21', '11:00') },
      { clubId, playerId: players['Haya Tanany'], doctorId: doctor.id, status: 'CLEARED', issuedAt: at('2026-04-14', '11:00') },
      { clubId, playerId: players['Zeina Mahmoud'], doctorId: doctor.id, status: 'MEDICAL_HOLD', issuedAt: at('2026-12-04', '10:20') },
    ],
  });

  // Courts

  const court = (name: string, sportType: 'PADEL' | 'FOOTBALL', surface: string, people: number, price: number, photoUrl: string) => ({
    clubId, name, sportType, surface, players: people, pricePerHourEgp: price, depositPercent: 25, photoUrl,
  });
  await prisma.court.createMany({
    data: [
      court('Padel Court 1', 'PADEL', 'Artificial turf • Glass walls • Floodlights', 4, 400, 'asset:court-padel'),
      court('Padel Court 2', 'PADEL', 'Artificial turf • Glass walls • Floodlights', 4, 400, 'asset:court-padel'),
      court('Football 5v5 Court', 'FOOTBALL', 'Artificial grass • Floodlights', 10, 500, 'asset:court-football-5'),
      court('Football 7v7 Court', 'FOOTBALL', 'Artificial grass • Floodlights', 14, 700, 'asset:court-football-7'),
    ],
  });

  // Trips. They leave after the demo week, so none is over on the day of the seed.

  const later = (d: string) => day(addDays(d, 7));
  const trip = (
    city: string, title: string, description: string, from: string, to: string, price: number,
    capacity: number, image: string, highlights: string[],
  ) => ({
    clubId, city, title, description, highlights, capacity,
    startDate: dateOnly(later(from)),
    endDate: dateOnly(later(to)),
    pricePerPersonEgp: price,
    imageUrl: `asset:trip-${image}`,
  });
  const base = ['Round-trip air-conditioned coach', 'Club trip supervisor'];
  await prisma.trip.createMany({
    data: [
      trip('Alexandria', 'Alexandria Day Trip', 'Sea breeze, the old citadel and fresh seafood on the Mediterranean', '2026-12-12', '2026-12-12', 450, 12, 'alexandria', [base[0], 'Lunch at a seafront restaurant', 'Qaitbay Citadel and Bibliotheca visit', base[1]]),
      trip('Ain Sokhna', 'Ain Sokhna Beach Day', 'A relaxed day on the Red Sea, two hours from Cairo', '2026-12-18', '2026-12-18', 400, 20, 'sokhna', [base[0], 'Private beach access', 'Lunch by the sea', base[1]]),
      trip('Fayoum', 'Fayoum Lakes and Wadi El Rayan', 'Waterfalls, desert lakes and a pottery village', '2026-12-19', '2026-12-19', 380, 15, 'fayoum', [base[0], 'Wadi El Rayan waterfalls', 'Lunch at Tunis Village', base[1]]),
      trip('Hurghada', 'Hurghada Weekend', 'Three days of sun, snorkelling and coral reefs', '2026-12-24', '2026-12-26', 2400, 8, 'hurghada', [base[0], 'Two nights with breakfast and dinner', 'Boat trip with snorkelling', base[1]]),
      trip('Siwa', 'Siwa Oasis Escape', 'Salt lakes, palm groves and a night under the stars', '2026-12-27', '2026-12-30', 2950, 10, 'siwa', [base[0], 'Three nights with breakfast', 'Desert safari and salt lakes', base[1]]),
      trip('Luxor', 'Luxor Heritage Trip', 'Karnak, the Valley of the Kings and a sunset on the Nile', '2026-12-11', '2026-12-13', 2200, 3, 'luxor', ['Return train tickets', 'Two nights with breakfast', 'Karnak and Valley of the Kings', base[1]]),
    ],
  });

  // News

  const news = async (
    title: string, summary: string, body: string, category: string, published: string,
    extra: { imageUrl?: string; eventDate?: string; eventPlace?: string; eventTime?: string } = {},
  ) =>
    prisma.announcement.create({
      data: {
        clubId, authorId: admin.id, title, summary, body, category, ...extra,
        publishedAt: at(published, '09:00'),
        eventDate: extra.eventDate ? dateOnly(day(extra.eventDate)) : null,
      },
    });
  await news('Summer swimming academy registration is open', 'Places for ages 6 to 14', 'The swimming academy is open for new swimmers aged 6 to 14. Choose Join a sport, then Swimming, to send a request.', 'Swimming', '2026-12-04', { imageUrl: 'asset:news-pool' });
  await news('Tennis courts reopen after renovation', 'New surface and brighter lights', 'All four tennis courts are open again with a new surface and brighter lights.', 'Courts', '2026-12-03', { imageUrl: 'asset:news-tennis' });
  await news('Annual membership renewal reminder', 'Renew early and keep your dates', 'You can renew at any time. The new year starts when the current one ends, so you never lose a day.', 'Membership', '2026-12-02', { imageUrl: 'asset:news-reception' });
  const sportsDay = await news('Family Sports Day', 'Saturday at the main field, for every age', `Family Sports Day is on Saturday ${Number(day('2026-12-12').slice(8))} ${new Date(`${day('2026-12-12')}T00:00:00Z`).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' })} at the main field. Families of all members are welcome, with games for every age.`, 'Club administration', '2026-12-03', { eventDate: '2026-12-12', eventPlace: 'Main field', eventTime: '10:00 AM' });
  await news('Squash Open Tournament', 'Open to all members', 'Sign up at the squash desk. Matches start at 4:00 PM.', 'Events', '2026-11-28', { eventDate: '2026-12-18', eventPlace: 'Squash courts', eventTime: '4:00 PM' });
  await news('Junior Swimming Gala', 'Swimmers under 14', 'Come and cheer for our junior swimmers at the Olympic pool.', 'Events', '2026-11-27', { eventDate: '2026-12-26', eventPlace: 'Olympic pool', eventTime: '11:00 AM' });

  // Haya's payments and notifications

  const pay = (d: string, title: string, category: string, amountEgp: number) => ({
    clubId, memberId: haya.id, title, category, amountEgp, paidAt: at(d, '12:00'),
  });
  await prisma.payment.createMany({
    data: [
      pay('2026-12-01', 'Annual membership renewal', 'Membership', 1500),
      pay('2026-11-24', 'Basketball U16 academy fee', 'Sports academy', 900),
      pay('2026-11-18', 'Padel court booking', 'Court bookings', 300),
      pay('2026-11-05', 'Gym subscription', 'Gym', 600),
      pay('2026-10-22', 'Basketball U16 academy fee', 'Sports academy', 900),
      pay('2026-10-10', 'Visitor invitation', 'Visitor invitations', 150),
      pay('2026-09-28', 'Basketball U16 academy fee', 'Sports academy', 900),
      pay('2026-09-12', 'Tennis court booking', 'Court bookings', 250),
    ].map(({ title, category, ...p }) => ({
      ...p,
      purpose: 'RENEWAL' as const,
      referenceId: randomUUID(),
      provider: 'MOCK' as const,
      status: 'SUCCEEDED' as const,
      createdAt: p.paidAt,
      metadata: { title, category },
    })),
  });
  const user = await prisma.user.findFirstOrThrow({ where: { email: 'haya.tanany@gezira.club' } });
  const note = (type: string, title: string, body: string, deepLink: string, d: string, time: string, read = false) => ({
    clubId, userId: user.id, type, title, body, deepLink,
    createdAt: at(d, time),
    readAt: read ? at(d, '23:00') : null,
  });
  await prisma.notification.createMany({
    data: [
      note('COACH_FEEDBACK', 'New feedback from your coach', 'Ahmed Samir wrote a comment for you', '/dashboard', '2026-12-04', '19:00'),
      note('SESSION_REMINDER', 'Training reminder', 'Technical training at 10:00 AM, Indoor Hall 1', `/schedule?day=${day('2026-12-05')}`, '2026-12-04', '18:00'),
      note('MATCH_DAY', 'Match day on Friday', 'Basketball U16 vs Ahly U16. Arrive by 3:00 PM', `/schedule?day=${day('2026-12-11')}`, '2026-12-04', '17:00'),
      note('ANNOUNCEMENT', 'Family Sports Day', 'Saturday at the main field', `/announcements/${sportsDay.id}`, '2026-12-03', '09:00'),
      note('PAYMENT_RECEIVED', 'Payment received', 'EGP 1,500 for your membership renewal', '/payments', '2026-12-01', '12:00', true),
      note('BOOKING_CONFIRMED', 'Booking confirmed', 'Padel court booking', '/payments', '2026-11-18', '12:00', true),
      note('FAMILY_ADDED', 'Family membership', 'Review your family members’ details', '/family', '2026-11-15', '12:00', true),
    ],
  });
  const zeina = await prisma.user.findFirstOrThrow({ where: { email: 'zeina.mahmoud@gezira.club' } });
  await prisma.notification.create({
    data: {
      clubId, userId: zeina.id, type: 'MEDICAL_PLAN',
      title: 'Your recovery plan is ready',
      body: 'Dr. Nour Hassan sent your diagnosis and plan',
      deepLink: '/recovery',
      createdAt: at('2026-12-04', '10:20'),
    },
  });

  // A few requests, so the admin console is not empty

  const parent = await prisma.user.findFirstOrThrow({ where: { email: 'ahmed.tanany@gezira.club' } });
  await prisma.teamRegistration.create({
    data: {
      clubId,
      memberId: salma.id,
      teamId: teamId['Swimming U14'],
      requestedByUserId: parent.id,
      guardianConsent: true,
    },
  });
  await prisma.visitorInvite.create({
    data: {
      clubId, memberId: ahmed.id,
      refCode: refCode('VIS', ANCHOR),
      visitorName: 'Karim Mostafa',
      visitorNameAr: 'كريم مصطفى',
      visitorBirthDate: dateOnly('1985-02-10'),
      visitorAge: 41,
      visitorPhone: '+201001234567',
      visitDate: dateOnly(later('2026-12-08')),
    },
  });
  console.log(`Demo data is ready. The demo week starts on ${ANCHOR}. Password: ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

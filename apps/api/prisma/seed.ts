import 'dotenv/config';
import * as argon2 from 'argon2';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client';

const adapter = new PrismaMariaDb(process.env.DATABASE_URL!);
const prisma = new PrismaClient({ adapter });

async function main() {
  const existingClub = await prisma.club.findUnique({
    where: { slug: 'gezira' },
  });
  if (existingClub) {
    console.log('Seed data already exists for club "gezira". Skipping.');
    return;
  }

  const passwordHash = await argon2.hash('Password123!');

  // 1. Club
  const club = await prisma.club.create({
    data: {
      name: 'Gezira Sporting Club',
      slug: 'gezira',
      timezone: 'Africa/Cairo',
    },
  });

  // 2. Staff Users (Coach, Doctor, Admin, Gate)
  const coachUser = await prisma.user.create({
    data: {
      clubId: club.id,
      email: 'ahmed.samir@coach.gezira.club',
      passwordHash,
      role: 'COACH',
      status: 'ACTIVE',
    },
  });
  const coachStaff = await prisma.staff.create({
    data: {
      clubId: club.id,
      userId: coachUser.id,
      staffId: 'COACH-001',
      fullName: 'Ahmed Samir',
      phone: '+201001112233',
      role: 'COACH',
      specialty: 'Football U16 Head Coach',
    },
  });

  const doctorUser = await prisma.user.create({
    data: {
      clubId: club.id,
      email: 'doctor@gezira.club',
      passwordHash,
      role: 'DOCTOR',
      status: 'ACTIVE',
    },
  });
  const doctorStaff = await prisma.staff.create({
    data: {
      clubId: club.id,
      userId: doctorUser.id,
      staffId: 'DOC-001',
      fullName: 'Dr. Karim El-Sayed',
      phone: '+201002223344',
      role: 'DOCTOR',
      specialty: 'Sports Medicine',
    },
  });

  const adminUser = await prisma.user.create({
    data: {
      clubId: club.id,
      email: 'admin@gezira.club',
      passwordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });
  await prisma.staff.create({
    data: {
      clubId: club.id,
      userId: adminUser.id,
      staffId: 'ADM-001',
      fullName: 'Nadia Mansour',
      phone: '+201003334455',
      role: 'ADMIN',
      specialty: 'Club Operations',
    },
  });

  const gateUser = await prisma.user.create({
    data: {
      clubId: club.id,
      email: 'gate@gezira.club',
      passwordHash,
      role: 'GATE',
      status: 'ACTIVE',
    },
  });
  await prisma.staff.create({
    data: {
      clubId: club.id,
      userId: gateUser.id,
      staffId: 'GATE-001',
      fullName: 'Tarek Hassan',
      phone: '+201004445566',
      role: 'GATE',
      specialty: 'Main Gate Security',
    },
  });

  // 3. Members & Family (Mona Adel, Salma Ahmed, Youssef Ahmed)
  const monaUser = await prisma.user.create({
    data: {
      clubId: club.id,
      email: 'mona.adel@gezira.club',
      passwordHash,
      role: 'MEMBER',
      status: 'ACTIVE',
    },
  });
  const monaMember = await prisma.member.create({
    data: {
      clubId: club.id,
      userId: monaUser.id,
      membershipNo: 'GZ-10001',
      fullName: 'Mona Adel',
      phone: '+201221112233',
      nationalId: '28504120101234',
      type: 'MAIN',
      birthDate: new Date('1985-04-12'),
      gender: 'FEMALE',
    },
  });

  const salmaMember = await prisma.member.create({
    data: {
      clubId: club.id,
      membershipNo: 'GZ-10002',
      fullName: 'Salma Ahmed',
      type: 'AFFILIATE',
      birthDate: new Date('2011-06-15'),
      gender: 'FEMALE',
      guardianConsentAt: new Date(),
    },
  });

  const youssefMember = await prisma.member.create({
    data: {
      clubId: club.id,
      membershipNo: 'GZ-10003',
      fullName: 'Youssef Ahmed',
      type: 'AFFILIATE',
      birthDate: new Date('2015-09-20'),
      gender: 'MALE',
      guardianConsentAt: new Date(),
    },
  });

  await prisma.familyLink.createMany({
    data: [
      {
        clubId: club.id,
        ownerMemberId: monaMember.id,
        memberId: salmaMember.id,
        relation: 'CHILD',
      },
      {
        clubId: club.id,
        ownerMemberId: monaMember.id,
        memberId: youssefMember.id,
        relation: 'CHILD',
      },
    ],
  });

  // Affiliate over 21 for Membership Switch testing
  const omarUser = await prisma.user.create({
    data: {
      clubId: club.id,
      email: 'omar.adel@gezira.club',
      passwordHash,
      role: 'MEMBER',
      status: 'ACTIVE',
    },
  });
  await prisma.member.create({
    data: {
      clubId: club.id,
      userId: omarUser.id,
      membershipNo: 'GZ-10004',
      fullName: 'Omar Adel',
      phone: '+201224445566',
      nationalId: '30203100105678',
      type: 'AFFILIATE',
      birthDate: new Date('2002-03-10'),
      gender: 'MALE',
    },
  });

  // Unregistered club member record for Signup OTP flow testing
  await prisma.member.create({
    data: {
      clubId: club.id,
      membershipNo: 'GZ-10099',
      fullName: 'Layla Hassan',
      phone: '+201229998877',
      type: 'MAIN',
      birthDate: new Date('1994-07-22'),
      gender: 'FEMALE',
    },
  });

  // 4. Membership Plans & Mona's active membership
  const annualMainPlan = await prisma.membershipPlan.create({
    data: {
      clubId: club.id,
      name: 'Annual Main Membership',
      description: 'Full access to all club facilities, courts, and academies.',
      durationMonths: 12,
      priceEgp: 18500,
      memberType: 'MAIN',
      features: ['All courts priority booking', '4 family links', '24 visitor invites/year'],
    },
  });
  await prisma.membershipPlan.createMany({
    data: [
      {
        clubId: club.id,
        name: 'Semi-Annual Main Membership',
        description: '6-month full club membership.',
        durationMonths: 6,
        priceEgp: 10500,
        memberType: 'MAIN',
        features: ['All courts booking', '2 family links', '10 visitor invites'],
      },
      {
        clubId: club.id,
        name: 'Annual Affiliate Membership',
        description: 'Annual membership for spouse or adult dependent.',
        durationMonths: 12,
        priceEgp: 9200,
        memberType: 'AFFILIATE',
        features: ['All facilities access', 'Academy eligibility'],
      },
      {
        clubId: club.id,
        name: 'Junior Academy Pass',
        description: 'Annual youth membership for under-18 athletes.',
        durationMonths: 12,
        priceEgp: 6500,
        memberType: 'AFFILIATE',
        features: ['Team training access', 'Medical checkups'],
      },
    ],
  });

  await prisma.membership.create({
    data: {
      clubId: club.id,
      memberId: monaMember.id,
      planId: annualMainPlan.id,
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      status: 'ACTIVE',
    },
  });

  // 5. 22 Sports
  const sportNames = [
    'Football', 'Padel', 'Basketball', 'Tennis', 'Swimming', 'Volleyball',
    'Handball', 'Squash', 'Gymnastics', 'Athletics', 'Judo', 'Taekwondo',
    'Karate', 'Fencing', 'Rowing', 'Water Polo', 'Table Tennis', 'Badminton',
    'Cycling', 'Archery', 'Boxing', 'Wrestling',
  ];
  const sports: Record<string, { id: string; name: string }> = {};
  for (const name of sportNames) {
    const slug = name.toLowerCase().replace(/\s+/g, '-');
    const created = await prisma.sport.create({
      data: {
        clubId: club.id,
        name,
        slug,
        description: `${name} academy and competitive teams at Gezira Sporting Club.`,
      },
    });
    sports[slug] = created;
  }

  // 6. Teams
  const footballU16 = await prisma.team.create({
    data: {
      clubId: club.id,
      sportId: sports['football'].id,
      name: 'Gezira Football U16',
      ageGroup: 'U16',
      minAge: 14,
      maxAge: 16,
      gender: 'FEMALE',
      capacity: 25,
      coachId: coachStaff.id,
      season: '2026/2027',
      leagueName: 'Cairo Youth League U16',
    },
  });

  await prisma.team.create({
    data: {
      clubId: club.id,
      sportId: sports['football'].id,
      name: 'Gezira Football U12',
      ageGroup: 'U12',
      minAge: 10,
      maxAge: 12,
      gender: 'MALE',
      capacity: 20,
      coachId: coachStaff.id,
      season: '2026/2027',
      leagueName: 'Cairo Youth League U12',
    },
  });

  const padelFullTeam = await prisma.team.create({
    data: {
      clubId: club.id,
      sportId: sports['padel'].id,
      name: 'Padel Elite Squad',
      ageGroup: 'Open',
      minAge: 16,
      maxAge: 35,
      gender: 'MIXED',
      capacity: 1,
      coachId: coachStaff.id,
      season: '2026/2027',
    },
  });

  await prisma.teamPlayer.create({
    data: {
      clubId: club.id,
      teamId: padelFullTeam.id,
      memberId: monaMember.id,
      jerseyNumber: 1,
      position: 'Left',
    },
  });

  // 7. 20-player Football U16 Roster (Haya Tanany #10, Zeina Mahmoud, Salma Ahmed + 17 others)
  const rosterData = [
    { name: 'Haya Tanany', jersey: 10, pos: 'Midfielder', email: 'haya.tanany@gezira.club', no: 'GZ-20010' },
    { name: 'Zeina Mahmoud', jersey: 7, pos: 'Forward', email: 'zeina.mahmoud@gezira.club', no: 'GZ-20007' },
    { name: 'Salma Ahmed', jersey: 11, pos: 'Winger', existingMemberId: salmaMember.id },
    { name: 'Nour El-Din', jersey: 1, pos: 'Goalkeeper', no: 'GZ-20001' },
    { name: 'Mariam Tarek', jersey: 2, pos: 'Defender', no: 'GZ-20002' },
    { name: 'Farida Sherif', jersey: 3, pos: 'Defender', no: 'GZ-20003' },
    { name: 'Jana Khaled', jersey: 4, pos: 'Defender', no: 'GZ-20004' },
    { name: 'Laila Amr', jersey: 5, pos: 'Defender', no: 'GZ-20005' },
    { name: 'Habiba Wael', jersey: 6, pos: 'Midfielder', no: 'GZ-20006' },
    { name: 'Malak Hisham', jersey: 8, pos: 'Midfielder', no: 'GZ-20008' },
    { name: 'Yara Mostafa', jersey: 9, pos: 'Forward', no: 'GZ-20009' },
    { name: 'Nadine Karim', jersey: 12, pos: 'Goalkeeper', no: 'GZ-20012' },
    { name: 'Kenzy Ashraf', jersey: 13, pos: 'Defender', no: 'GZ-20013' },
    { name: 'Roaa Mohamed', jersey: 14, pos: 'Midfielder', no: 'GZ-20014' },
    { name: 'Talia Yasser', jersey: 15, pos: 'Forward', no: 'GZ-20015' },
    { name: 'Amina Adel', jersey: 16, pos: 'Defender', no: 'GZ-20016' },
    { name: 'Dalia Hossam', jersey: 17, pos: 'Midfielder', no: 'GZ-20017' },
    { name: 'Reem Nabil', jersey: 18, pos: 'Winger', no: 'GZ-20018' },
    { name: 'Sama Ibrahim', jersey: 19, pos: 'Forward', no: 'GZ-20019' },
    { name: 'Hana Osama', jersey: 20, pos: 'Midfielder', no: 'GZ-20020' },
  ];

  const teamPlayers: Array<{ id: string; name: string; jersey: number }> = [];

  for (const p of rosterData) {
    let memberId = p.existingMemberId;
    if (!memberId) {
      let userId: string | undefined;
      if (p.email) {
        const u = await prisma.user.create({
          data: {
            clubId: club.id,
            email: p.email,
            passwordHash,
            role: 'MEMBER',
            status: 'ACTIVE',
          },
        });
        userId = u.id;
      }
      const m = await prisma.member.create({
        data: {
          clubId: club.id,
          userId,
          membershipNo: p.no!,
          fullName: p.name,
          type: 'AFFILIATE',
          birthDate: new Date('2011-05-10'),
          gender: 'FEMALE',
          guardianConsentAt: new Date(),
        },
      });
      memberId = m.id;
    }

    const tp = await prisma.teamPlayer.create({
      data: {
        clubId: club.id,
        teamId: footballU16.id,
        memberId,
        jerseyNumber: p.jersey,
        position: p.pos,
      },
    });
    teamPlayers.push({ id: tp.id, name: p.name, jersey: p.jersey });
  }

  const hayaPlayer = teamPlayers.find((p) => p.name === 'Haya Tanany')!;
  const zeinaPlayer = teamPlayers.find((p) => p.name === 'Zeina Mahmoud')!;

  // Clearances: Zeina on MEDICAL_HOLD, everyone else CLEARED
  for (const tp of teamPlayers) {
    await prisma.clearance.create({
      data: {
        clubId: club.id,
        playerId: tp.id,
        doctorId: doctorStaff.id,
        status: tp.id === zeinaPlayer.id ? 'MEDICAL_HOLD' : 'CLEARED',
        note:
          tp.id === zeinaPlayer.id
            ? 'Right ankle sprain — rehabilitation in progress'
            : 'Cleared for full training and matches',
      },
    });
  }

  // Zeina's Injury Report, Medical Case & Recovery Plan
  const zeinaInjury = await prisma.injuryReport.create({
    data: {
      clubId: club.id,
      playerId: zeinaPlayer.id,
      coachId: coachStaff.id,
      bodyArea: 'Right Ankle',
      description: 'Twisted right ankle during agility drill.',
      severity: 'MEDIUM',
      occurredAt: new Date('2026-12-03T16:30:00Z'),
      status: 'IN_REVIEW',
    },
  });

  const zeinaCase = await prisma.medicalCase.create({
    data: {
      clubId: club.id,
      injuryReportId: zeinaInjury.id,
      playerId: zeinaPlayer.id,
      doctorId: doctorStaff.id,
      diagnosis: 'Grade 1 Lateral Ankle Sprain',
      status: 'ACTIVE',
    },
  });

  await prisma.recoveryPlan.create({
    data: {
      clubId: club.id,
      medicalCaseId: zeinaCase.id,
      playerId: zeinaPlayer.id,
      doctorId: doctorStaff.id,
      title: 'Ankle Stability & Return to Play',
      nextCheckupAt: new Date('2026-12-14T14:00:00Z'),
      sentAt: new Date('2026-12-04T10:00:00Z'),
      sections: {
        diagnosisSimple: 'Mild ligament stretch on the outside of your right ankle.',
        roadmap: ['Rest & Ice (Days 1-3)', 'Mobility & Band Work (Days 4-8)', 'Light Jogging (Days 9-12)'],
        treatmentChecklist: ['Ice 15 mins 3x daily', 'Ankle alphabet stretches', 'Compression wrap during walking'],
        youCan: ['Upper body strength training', 'Swimming with pull buoy'],
        pleaseAvoid: ['Sprinting or sharp cuts', 'Contact drills'],
      },
    },
  });

  // 8. 16 past sessions so Haya Tanany has 15/16 (94%) attendance
  for (let i = 1; i <= 16; i++) {
    const day = new Date(2026, 10, i); // Nov 2026
    const s = await prisma.session.create({
      data: {
        clubId: club.id,
        teamId: footballU16.id,
        type: 'TRAINING',
        title: `Tactical & Conditioning #${i}`,
        startTime: new Date(day.setHours(16, 0, 0, 0)),
        endTime: new Date(day.setHours(17, 30, 0, 0)),
        location: 'Main Pitch 1',
        drills: ['Warm-up', 'Rondo 4v2', 'Finishing'],
        createdById: coachStaff.id,
      },
    });
    for (const tp of teamPlayers) {
      const isHayaAbsent = tp.id === hayaPlayer.id && i === 5;
      await prisma.attendance.create({
        data: {
          clubId: club.id,
          sessionId: s.id,
          playerId: tp.id,
          status: isHayaAbsent ? 'ABSENT' : 'PRESENT',
          markedById: coachStaff.id,
        },
      });
    }
  }

  // Week of 5–11 Dec 2026 sessions
  const decSessions = [
    { date: '2026-12-05', title: 'Passing & Possession', drills: ['Dynamic Warm-up', 'Rondo 5v2', 'Positional Play'] },
    { date: '2026-12-07', title: 'Defensive Compactness', drills: ['Agility Ladder', 'Back-4 Shifting', 'Transition 6v6'] },
    { date: '2026-12-09', title: 'Set Pieces & Finishing', drills: ['Crossing & Volleys', 'Corner Routines', 'Penalty Drills'] },
  ];
  for (const ds of decSessions) {
    await prisma.session.create({
      data: {
        clubId: club.id,
        teamId: footballU16.id,
        type: 'TRAINING',
        title: ds.title,
        startTime: new Date(`${ds.date}T16:00:00Z`),
        endTime: new Date(`${ds.date}T17:30:00Z`),
        location: 'Gezira Main Pitch',
        drills: ds.drills,
        createdById: coachStaff.id,
      },
    });
  }

  // Friday League Match vs Ahly U16 (Dec 11, 2026) — single source of truth in matches table
  await prisma.match.create({
    data: {
      clubId: club.id,
      teamId: footballU16.id,
      opponent: 'Ahly U16',
      matchDate: new Date('2026-12-11T15:00:00Z'),
      homeAway: 'HOME',
      location: 'Gezira Stadium',
      competition: 'Cairo Youth League U16',
      status: 'SCHEDULED',
    },
  });

  // Standings
  await prisma.standing.createMany({
    data: [
      { clubId: club.id, competition: 'Cairo Youth League U16', teamName: 'Gezira U16', teamId: footballU16.id, played: 8, won: 6, drawn: 1, lost: 1, goalsFor: 19, goalsAgainst: 7, points: 19 },
      { clubId: club.id, competition: 'Cairo Youth League U16', teamName: 'Ahly U16', played: 8, won: 6, drawn: 0, lost: 2, goalsFor: 18, goalsAgainst: 8, points: 18 },
      { clubId: club.id, competition: 'Cairo Youth League U16', teamName: 'Wadi Degla U16', played: 8, won: 5, drawn: 1, lost: 2, goalsFor: 14, goalsAgainst: 9, points: 16 },
      { clubId: club.id, competition: 'Cairo Youth League U16', teamName: 'Zamalek U16', played: 8, won: 4, drawn: 2, lost: 2, goalsFor: 12, goalsAgainst: 9, points: 14 },
    ],
  });

  // 9. Courts
  await prisma.court.createMany({
    data: [
      { clubId: club.id, sportType: 'PADEL', name: 'Padel Court 1', pricePerHourEgp: 450, openHour: 8, closeHour: 23 },
      { clubId: club.id, sportType: 'PADEL', name: 'Padel Court 2', pricePerHourEgp: 450, openHour: 8, closeHour: 23 },
      { clubId: club.id, sportType: 'FOOTBALL', name: 'Football 5v5', pricePerHourEgp: 900, openHour: 8, closeHour: 23 },
      { clubId: club.id, sportType: 'FOOTBALL', name: 'Football 7v7', pricePerHourEgp: 1400, openHour: 8, closeHour: 23 },
    ],
  });

  // 10. 6 Trips
  await prisma.trip.createMany({
    data: [
      {
        clubId: club.id,
        city: 'Alexandria',
        title: 'Alexandria Coastal Retreat',
        description: 'Weekend club trip to Alexandria with beachfront hotel and friendly padel matches.',
        startDate: new Date('2027-01-15'),
        endDate: new Date('2027-01-17'),
        pricePerPersonEgp: 3800,
        capacity: 40,
        highlights: ['4-star Corniche hotel', 'Guided Bibliotheca tour', 'Club dinner'],
      },
      {
        clubId: club.id,
        city: 'Hurghada',
        title: 'Hurghada Red Sea Escape',
        description: 'Snorkeling, island boat trip, and resort stay in Hurghada.',
        startDate: new Date('2027-02-05'),
        endDate: new Date('2027-02-08'),
        pricePerPersonEgp: 6900,
        capacity: 45,
        highlights: ['Giftun Island boat trip', 'All-inclusive resort', 'Water sports'],
      },
      {
        clubId: club.id,
        city: 'Sharm El-Sheikh',
        title: 'Sharm El-Sheikh Diving & Sun',
        description: 'Family-friendly winter break in Sharm El-Sheikh.',
        startDate: new Date('2027-02-19'),
        endDate: new Date('2027-02-22'),
        pricePerPersonEgp: 7500,
        capacity: 50,
        highlights: ['Ras Mohammed excursion', 'Naama Bay evening', 'Airport transfers'],
      },
      {
        clubId: club.id,
        city: 'Dahab',
        title: 'Dahab Adventure Camp',
        description: 'Blue Hole snorkeling, desert safari, and lagoon yoga.',
        startDate: new Date('2027-03-04'),
        endDate: new Date('2027-03-07'),
        pricePerPersonEgp: 5400,
        capacity: 30,
        highlights: ['Blue Hole guided snorkel', 'Bedouin dinner', 'Lagoon camp'],
      },
      {
        clubId: club.id,
        city: 'Luxor & Aswan',
        title: 'Nile Cruise: Luxor to Aswan',
        description: '5-day cultural Nile cruise for club members and families.',
        startDate: new Date('2027-03-18'),
        endDate: new Date('2027-03-22'),
        pricePerPersonEgp: 12500,
        capacity: 36,
        highlights: ['5-star Nile cruise', 'Valley of the Kings', 'Philae Temple'],
      },
      {
        clubId: club.id,
        city: 'Ain Sokhna',
        title: 'Ain Sokhna Day & Weekend',
        description: 'Quick Red Sea getaway just 90 minutes from Cairo.',
        startDate: new Date('2027-04-02'),
        endDate: new Date('2027-04-03'),
        pricePerPersonEgp: 2900,
        capacity: 50,
        highlights: ['Private beach access', 'BBQ lunch', 'Coach transport'],
      },
    ],
  });

  // 11. Announcements & Notifications
  await prisma.announcement.createMany({
    data: [
      {
        clubId: club.id,
        title: 'Winter Padel Championship Open for Registration',
        summary: 'Join the 2026 Gezira Winter Padel Open on Courts 1 & 2.',
        body: 'Registrations are now open for Men, Women, and Mixed doubles categories. Matches run every Friday and Saturday evening.',
        category: 'Tournaments',
      },
      {
        clubId: club.id,
        title: 'Friday U16 League Derby vs Ahly',
        summary: 'Support Gezira U16 this Friday at 3:00 PM on Gezira Stadium.',
        body: 'Our U16 girls face Ahly U16 in a top-of-the-table clash. Club members get free grandstand entry.',
        category: 'Academy',
      },
    ],
  });

  await prisma.notification.create({
    data: {
      clubId: club.id,
      userId: monaUser.id,
      type: 'WELCOME',
      title: 'Welcome to Sportex',
      body: 'Your Gezira Sporting Club account is active.',
      deepLink: '/(tabs)/home',
    },
  });

  console.log('Seed completed successfully for Gezira Sporting Club!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

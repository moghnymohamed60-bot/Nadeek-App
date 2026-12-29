/** The shapes the API answers with. Days are "YYYY-MM-DD" in club time, times are ISO strings. */
export type MemberType = 'MAIN' | 'AFFILIATE';
export type Relation = 'SPOUSE' | 'CHILD' | 'PARENT' | 'SIBLING';
export type Gender = 'MALE' | 'FEMALE';
export interface List<T> { items: T[]; total?: number; page?: number; limit?: number }

export interface Person { memberId: string; fullName: string; membershipNo: string; gender: Gender | null; type: MemberType; birthDate: string }
export interface FamilyItem extends Person { linkId: string | null; relation: Relation | null; isMe: boolean }
export interface TeamOfMember { playerId: string; teamId: string; teamName: string; sportId: string; sportName: string; ageGroup: string; season: string; jerseyNumber: number | null; position: string | null; clearanceStatus: string }
export interface Profile {
  id: string; membershipNo: string; fullName: string; email: string | null; phone: string | null; type: MemberType; birthDate: string; age: number;
  joinedOn: string; hasPhoto: boolean; unread: number;
  membership: { startDate: string; endDate: string; active: boolean; planName: string; priceEgp: number } | null;
  family: (Person & { linkId: string; relation: Relation; verified: boolean })[];
  teams: TeamOfMember[];
}
export interface MembershipView { profile: Profile; today: string; daysLeft: number; linkedTo: { fullName: string; membershipNo: string } | null; lastPaid: { amountEgp: number; day: string } | null; canSwitch: boolean; switchRequest: { id: string; status: string } | null }

export type SessionKind = 'COURT' | 'GYM' | 'MATCH' | 'REST';
export interface SessionItem { id: string; kind: SessionKind; title: string; startTime: string; endTime: string; day: string; location: string; drills: string[]; notes: string | null; competition: string | null; teamName: string; sportName: string; playerNames: string[] }
export interface Story { id: string; title: string; summary: string; body: string; category: string; imageUrl: string | null; publishedAt: string; eventDate: string | null; eventPlace: string | null; eventTime: string | null }
export interface HomeView { profile: Profile; today: string; news: Story[]; announcement: Story | null; events: { id: string; title: string; day: string; place: string | null; time: string | null }[]; nextDay: string | null; sessions: SessionItem[]; following: SessionItem[]; newsThisWeek: number }
export interface ScheduleView { from: string; to: string; today: string; teams: string[]; items: SessionItem[] }

export interface Game { matchId: string; opponent: string; day: string; scoreFor: number; scoreAgainst: number; points: number; assists: number; ratingPercent: number }
export interface DashboardView {
  hasTeam: boolean;
  player: { fullName: string; position: string | null; jerseyNumber: number | null; joinedAt: string } | null;
  team: { name: string; season: string; sportName: string } | null;
  attendance: { attended: number; total: number; percent: number | null; months: { month: string; attended: number; total: number }[] };
  averageRating: number | null;
  progress: { month: string; previousMonth: string; ratingChange: number | null; skills: { name: string; value: number; change: number | null }[] } | null;
  upNext: { id: string; title: string; startTime: string; location: string }[];
  games: Game[];
  sessionRatings: { title: string; day: string; rating: number }[];
  feedback: { comment: string; coachName: string; day: string } | null;
}
export interface Position { place: number; teams: number; won: number; drawn: number; lost: number; points: number; scored: number; conceded: number; difference: number; behindNext: number | null; aheadOfNext: number | null; leader: { name: string; points: number } }
export interface MatchResult { id: string; opponent: string; day: string; round: number | null; homeAway: 'HOME' | 'AWAY'; scoreFor: number; scoreAgainst: number; note: string | null; topScorer: { name: string; points: number } | null }
export interface NextMatch { id: string; opponent: string; startTime: string; day: string; location: string; homeAway: 'HOME' | 'AWAY'; round: number | null }
export interface StandingsView {
  hasLeague?: boolean; pointsForWin?: number; myPlayerId?: string; team: { id: string; name: string; season: string } | null; competition: string | null; position: Position | null;
  table: { id: string; teamName: string; played: number; won: number; drawn: number; lost: number; points: number; place: number; isUs: boolean }[];
  nextMatch: NextMatch | null; lastMeeting: MatchResult | null; results: MatchResult[];
  scorers: { playerId: string; name: string; position: string | null; points: number }[]; gamesCounted: number;
}

export interface Payment { id: string; amountEgp: number; status: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED'; method: 'CARD' | 'WALLET' | 'CLUB'; provider: 'MOCK' | 'PAYMOB'; checkoutUrl: string | null; paidAt: string | null }
export interface PaymentItem { id: string; purpose: string; title: string; category: string; amountEgp: number; refundedEgp: number; status: string; day: string; deepLink: string | null }
export interface PaymentSummary { totalEgp: number; count: number; months: { month: string; totalEgp: number }[]; categories: { name: string; totalEgp: number }[]; dues: { key: string; title: string; detail: string; amountEgp: number; deepLink: string }[] }

export interface Court { id: string; name: string; sportType: 'PADEL' | 'FOOTBALL'; surface: string; players: number; depositPercent: number; pricePerHourEgp: number; photoUrl: string | null; openHour: number; closeHour: number }
export interface SlotsView { court: Court; date: string; today: string; lastDay: string; slots: { hour: number; booked: boolean; past: boolean; available: boolean }[] }
export interface Booking { id: string; courtId: string; bookingDate: string; startHour: number; durationHours: number; startTime: string; priceEgp: number; depositEgp: number; openSpots: boolean; status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'CANCELLED'; refundEgp: number | null; holdExpiresAt: string | null; court: Court }
export interface BookingDetails extends Booking { payment: Payment | null; players: string[]; refundIfCancelledEgp: number }
export interface OpenGame { id: string; courtName: string; day: string; startHour: number; durationHours: number; hostName: string; spotsLeft: number; isMine: boolean; joined: boolean }

export interface Sport { id: string; name: string; slug: string; description: string | null; isTeamSport: boolean; teamCount: number; minAge: number | null; maxAge: number | null; myAgeGroup: string | null }
export interface TeamItem { id: string; name: string; ageGroup: string; gender: string; isAcademy: boolean; minAge: number; maxAge: number; born: { from: number; to: number }; capacity: number; activePlayers: number; isFull: boolean; coachName: string | null; fits: string[]; joined: string[]; requested: string[] }
export interface TeamsView { sport: Sport; members: { id: string; fullName: string; membershipNo: string; birthDate: string; isMe: boolean }[]; items: TeamItem[] }
export interface Registration { id: string; status: 'PENDING' | 'APPROVED' | 'REJECTED'; note: string | null; createdAt: string; teamName: string; ageGroup: string; sportName: string; memberName: string; membershipNo: string; birthDate: string }

export interface RenewalItem { memberId: string; fullName: string; membershipNo: string; type: MemberType; gender: Gender | null; relation: Relation | null; planId: string; priceEgp: number; validUntil: string | null; newPeriod: { start: string; end: string } }
export interface SwitchView { id: string; refCode: string; status: 'PENDING' | 'APPROVED' | 'REJECTED'; note: string | null; createdAt: string; memberName: string; membershipNo: string; documents: { type: string; fileName: string }[] }
export interface FoundMember { memberId: string; fullName: string; membershipNo: string; birthDate: string; age: number; type: MemberType }
export interface FamilyRecord { memberId: string; verified: boolean; relation: Relation; fullName: string; membershipNo: string; gender: Gender | null; type: MemberType; birthDate: string; teamName: string | null; attendance: { attended: number; total: number; percent: number | null } | null; upcoming: { id: string; title: string; day: string; startTime: string; endTime: string; location: string }[] }

export type InviteStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED' | 'EXPIRED';
export interface Invite { id: string; refCode: string; status: InviteStatus; visitorName: string; visitorNameAr: string | null; visitorBirthDate: string | null; visitDate: string; reviewNote: string | null; memberName: string; membershipNo: string; membershipValidUntil: string | null; scannedAt: string | null; qrToken: string | null; shareUrl: string | null }

export interface Trip { id: string; city: string; title: string; description: string; imageUrl: string | null; pricePerPersonEgp: number; capacity: number; highlights: string[]; departureTime: string; returnTime: string; meetingPoint: string; startDate: string; endDate: string; days: number; seatsLeft: number }
export interface TripBooking { id: string; refCode: string; status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'CANCELLED'; totalPriceEgp: number; refundEgp: number | null; trip: Trip; hasLeft: boolean; refundIfCancelledEgp: number; passengers: { fullName: string; membershipNo: string; isMe: boolean }[] }

export interface NotificationItem { id: string; type: string; title: string; body: string; deepLink: string | null; readAt: string | null; createdAt: string }
export interface PreferencesView { trainingReminders: boolean; clubNews: boolean; paymentAlerts: boolean; twoStep: boolean; calendarSync: boolean; calendarUrl: string | null }
export interface ClubView { name: string; timezone: string; contacts: { email?: string; phone?: string; medicalPhone?: string } }

export interface RecoveryPlan {
  id: string; title: string; diagnosis: string | null; doctorName: string; sentAt: string; nextCheckupAt: string | null; happenedAt: string; happenedDuring: string | null; confirmedAt: string | null;
  sections: {
    headline: string; simple: string; severity: string; startDate: string; returnDate: string; checkupPlace: string;
    roadmap: { title: string; from: string; to?: string }[];
    checklist: { key: string; title: string; detail: string; from?: string; times: number; count: number; locked: boolean }[];
    youCan: string[]; avoid: string[]; warnings: string[];
  };
  questions: { id: string; question: string; answer: string | null; createdAt: string }[];
}
export interface RecoveryView { memberId: string; fullName: string; today: string; onHold: boolean; children: { memberId: string; fullName: string }[]; plan: RecoveryPlan | null; past: { id: string; title: string; doctorName: string; day: string; clearedOn: string | null }[] }

export interface CoachTeam { id: string; name: string }
export interface CoachHome {
  coachName: string; team: CoachTeam; today: string; unread: number;
  players: { total: number; cleared: number; onHold: number };
  nextSession: { id: string; title: string; startTime: string; endTime: string; location: string } | null;
  attendanceThisWeek: number | null; nextMatch: NextMatch | null; position: Position | null;
  attention: { holds: { playerId: string; fullName: string; since: string; byDoctor: boolean; doctorName: string | null }[]; resultDue: { matchId: string; opponent: string; startTime: string } | null };
}
export interface PlanItem { id: string; kind: SessionKind; title: string; day: string; startTime: string; endTime: string | null; location: string; drills: string[]; notes: string | null }
export interface CoachPlan { team: CoachTeam; players: number; from: string; to: string; today: string; items: PlanItem[] }
export type Mark = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
export interface AttendanceView {
  sessions: { id: string; title: string; startTime: string; endTime: string; day: string; saved: boolean }[];
  sessionId: string | null;
  players: { playerId: string; memberId: string; jerseyNumber: number | null; fullName: string; onHold: boolean; status: Mark | null }[];
}
export interface CoachPlayers { team: CoachTeam; items: { playerId: string; memberId: string; fullName: string; jerseyNumber: number | null; position: string | null; attendance: number | null; onHold: boolean }[] }
export interface Shots { made: number; attempts: number }
export interface MatchStats { minutes: number; points: number; assists: number; rebounds?: number; steals?: number; turnovers?: number; fieldGoals?: Shots; threePointers?: Shots; freeThrows?: Shots; rating?: { effort: number; skill: number; teamwork: number } }
export interface CoachPlayer {
  playerId: string; memberId: string; fullName: string; jerseyNumber: number | null; position: string | null; teamName: string; sport: string;
  attendance: { attended: number; total: number; percent: number | null }; averageRating: number | null;
  matches: { id: string; opponent: string; day: string; homeAway: 'HOME' | 'AWAY'; scoreFor: number; scoreAgainst: number; stats: MatchStats | null }[];
  todaySessions: { id: string; title: string; startTime: string; rated: boolean }[];
  comments: { id: string; comment: string; day: string }[];
  health: { onHold: boolean; since: string | null; doctorName: string | null };
}
export interface CoachMatch {
  id: string; teamName: string; sport: string; opponent: string; round: number | null; startTime: string; location: string | null; homeAway: 'HOME' | 'AWAY';
  completed: boolean; isFuture: boolean; scoreFor: number | null; scoreAgainst: number | null; note: string | null; playerOfMatchId: string | null;
  scorers: { playerId: string; points: number }[]; countsForLeague: boolean; pointsForWin: number;
  players: { playerId: string; fullName: string; jerseyNumber: number | null }[];
}

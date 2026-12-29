import { z } from 'zod';

export const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (v: string) => v.length >= 8 },
  { label: 'Upper and lowercase letters', test: (v: string) => /[a-z]/.test(v) && /[A-Z]/.test(v) },
  { label: 'At least one number', test: (v: string) => /\d/.test(v) },
  { label: 'At least one symbol (! @ # $)', test: (v: string) => /[^A-Za-z0-9\s]/.test(v) },
] as const;

export const NewPasswordSchema = z
  .string()
  .max(128)
  .refine((v) => PASSWORD_RULES.every((r) => r.test(v)), {
    message: 'Use at least 8 characters with upper and lowercase letters, a number and a symbol',
  });

export const DaySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
  }, 'Enter a real date');
const Id = z.string().min(1).max(36);
export const PaymentMethodSchema = z.enum(['CARD', 'WALLET', 'CLUB']);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const RoleSchema = z.enum(['MEMBER', 'COACH', 'DOCTOR', 'ADMIN', 'GATE']);
export type Role = z.infer<typeof RoleSchema>;

export const LoginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  clubSlug: z.string().min(1).default('gezira'),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});

export const SignupVerifySchema = z.object({
  membershipNo: z.string().min(1, 'Membership number is required'),
  email: z.string().email('Enter a valid email address'),
  clubSlug: z.string().min(1).default('gezira'),
});
export type SignupVerifyInput = z.infer<typeof SignupVerifySchema>;

export const SignupConfirmOtpSchema = z.object({
  membershipNo: z.string().min(1),
  email: z.string().email(),
  otp: z.string().length(6, 'Enter the 6-digit code'),
  clubSlug: z.string().min(1).default('gezira'),
});
export type SignupConfirmOtpInput = z.infer<typeof SignupConfirmOtpSchema>;

export const SignupCompleteSchema = z.object({
  verificationToken: z.string().min(1),
  password: NewPasswordSchema,
  phone: z.string().regex(/^\+?\d{8,15}$/, 'Enter a valid phone number').optional(),
  guardianConsent: z.boolean().optional(),
});
export type SignupCompleteInput = z.infer<typeof SignupCompleteSchema>;

export const PasswordResetRequestSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  clubSlug: z.string().min(1).default('gezira'),
});

export const PasswordResetConfirmSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6, 'Enter the 6-digit reset code'),
  newPassword: NewPasswordSchema,
  clubSlug: z.string().min(1).default('gezira'),
});

export const DeleteAccountSchema = z.object({
  password: z.string().min(1, 'Password is required'),
});

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const CreateBookingSchema = z.object({
  courtId: z.string().min(1),
  bookingDate: DaySchema,
  startHour: z.coerce.number().int().min(0).max(23),
  durationHours: z.coerce.number().int().min(1).max(5),
  openSpots: z.boolean().default(false),
  method: z.enum(['CARD', 'WALLET']).default('CARD'),
});
export type CreateBookingInput = z.infer<typeof CreateBookingSchema>;

export const ConfirmMockPaymentSchema = z.object({
  cardNumber: z.string().max(30).optional(),
  expiry: z.string().max(7).optional(),
  cvv: z.string().max(4).optional(),
  walletPhone: z.string().max(20).optional(),
});
export type ConfirmMockPaymentInput = z.infer<typeof ConfirmMockPaymentSchema>;

export const CreateRegistrationSchema = z.object({
  teamId: z.string().min(1),
  memberId: z.string().min(1).optional(),
  guardianConsent: z.boolean().default(false),
});
export type CreateRegistrationInput = z.infer<typeof CreateRegistrationSchema>;

export const RenewMembershipSchema = z.object({
  memberIds: z.array(Id).min(1, 'Choose at least one member').max(20),
  method: PaymentMethodSchema.default('CARD'),
});
export type RenewMembershipInput = z.infer<typeof RenewMembershipSchema>;

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const UPLOAD_MIME = ['image/jpeg', 'image/png', 'application/pdf'] as const;
export const SWITCH_DOCUMENTS = [
  'NATIONAL_ID_FRONT',
  'NATIONAL_ID_BACK',
  'BIRTH_CERTIFICATE',
  'BACHELORS_DEGREE',
  'FATHER_ID_FRONT',
  'FATHER_ID_BACK',
  'MOTHER_ID_FRONT',
  'MOTHER_ID_BACK',
] as const;
export type SwitchDocumentType = (typeof SWITCH_DOCUMENTS)[number];

export const PresignSchema = z.object({
  fileName: z.string().min(1).max(200),
  mimeType: z.enum(UPLOAD_MIME, 'Only JPEG, PNG and PDF files are allowed'),
  sizeBytes: z.number().int().positive().max(MAX_DOCUMENT_BYTES, 'Maximum 5 MB per file'),
});
export type PresignInput = z.infer<typeof PresignSchema>;

export const SwitchDocumentSchema = z.object({
  type: z.enum(SWITCH_DOCUMENTS),
  fileKey: z.string().min(1).max(400),
  fileName: z.string().min(1).max(200),
  mimeType: z.enum(UPLOAD_MIME),
  sizeBytes: z.number().int().positive().max(MAX_DOCUMENT_BYTES),
});
export const SwitchMembershipSchema = z.object({
  documents: z
    .array(SwitchDocumentSchema)
    .length(8, 'All 8 documents are required')
    .refine((d) => new Set(d.map((x) => x.type)).size === 8, 'All 8 documents are required'),
  confirmed: z.literal(true, 'Confirm that the documents are correct'),
});
export type SwitchMembershipInput = z.infer<typeof SwitchMembershipSchema>;

export const FamilyLookupSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter a member ID or national ID').max(40),
  birthDate: DaySchema,
});
export type FamilyLookupInput = z.infer<typeof FamilyLookupSchema>;
export const AddFamilyMemberSchema = FamilyLookupSchema.extend({
  relation: z.enum(['SPOUSE', 'CHILD', 'PARENT', 'SIBLING']),
});
export type AddFamilyMemberInput = z.infer<typeof AddFamilyMemberSchema>;

export const CreateVisitorSchema = z.object({
  visitorName: z.string().trim().min(3, 'Enter the visitor’s full name').max(160),
  visitorNameAr: z.string().trim().max(160).optional(),
  visitorBirthDate: DaySchema,
  visitorPhone: z.string().regex(/^\+?\d{8,15}$/, 'Enter a valid phone number'),
  visitDate: DaySchema,
});
export type CreateVisitorInput = z.infer<typeof CreateVisitorSchema>;
export const QrTokenSchema = z.object({ token: z.string().trim().min(10).max(500) });

export const BookTripSchema = z.object({
  memberIds: z.array(Id).min(1, 'Choose at least one traveller').max(20),
  method: z.enum(['CARD', 'WALLET']).default('CARD'),
});
export type BookTripInput = z.infer<typeof BookTripSchema>;
export const GuestLookupSchema = z.object({ membershipNo: z.string().trim().min(3).max(40) });

const HourMinute = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM');
export const CreateSessionSchema = z
  .object({
    type: z.enum(['COURT', 'GYM', 'MATCH', 'REST']),
    title: z.string().trim().min(2, 'Enter a title').max(160),
    date: DaySchema,
    startTime: HourMinute,
    endTime: HourMinute,
    location: z.string().trim().min(2, 'Enter a place').max(160),
    drills: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
    notify: z.boolean().default(true),
    homeAway: z.enum(['HOME', 'AWAY']).default('HOME'),
  })
  .refine((v) => v.type === 'REST' || v.startTime < v.endTime, {
    message: 'The end time must be after the start time',
    path: ['endTime'],
  });
export type CreateSessionInput = z.infer<typeof CreateSessionSchema>;

export const SaveAttendanceSchema = z.object({
  marks: z
    .array(z.object({ playerId: Id, status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']) }))
    .min(1)
    .max(100),
});
export type SaveAttendanceInput = z.infer<typeof SaveAttendanceSchema>;

const count = z.number().int().min(0).max(200);
const shots = z
  .object({ made: count, attempts: count })
  .refine((v) => v.made <= v.attempts, 'Made shots cannot be more than attempts');
const outOf5 = z.number().int().min(1).max(5);
export const CoachRatingSchema = z.object({ effort: outOf5, skill: outOf5, teamwork: outOf5 });
export const SaveAnalyticsSchema = z
  .object({
    matchId: Id.optional(),
    sessionId: Id.optional(),
    stats: z
      .object({
        minutes: count,
        points: count,
        rebounds: count,
        assists: count,
        steals: count,
        turnovers: count,
        fieldGoals: shots,
        threePointers: shots,
        freeThrows: shots,
      })
      .optional(),
    rating: CoachRatingSchema,
    comment: z.string().trim().max(1000).optional(),
  })
  .refine((v) => Boolean(v.matchId) !== Boolean(v.sessionId), 'Choose one match or one session')
  .refine((v) => !v.matchId || v.stats, { message: 'Enter the match numbers', path: ['stats'] });
export type SaveAnalyticsInput = z.infer<typeof SaveAnalyticsSchema>;

export const BODY_AREAS = ['Ankle', 'Knee', 'Thigh', 'Shoulder', 'Wrist / hand', 'Back', 'Head', 'Other'] as const;
export const ReportInjurySchema = z.object({
  bodyArea: z.enum(BODY_AREAS),
  side: z.enum(['Left', 'Right', 'Both']),
  painLevel: z.number().int().min(0).max(10),
  description: z.string().trim().min(5, 'Describe what happened').max(2000),
  stopTraining: z.boolean().default(true),
  sessionId: Id.optional(),
});
export type ReportInjuryInput = z.infer<typeof ReportInjurySchema>;

export const RecordResultSchema = z.object({
  scoreFor: count,
  scoreAgainst: count,
  scorers: z.array(z.object({ playerId: Id, points: count })).max(40),
  playerOfMatchId: Id.optional(),
  note: z.string().trim().max(1000).optional(),
});
export type RecordResultInput = z.infer<typeof RecordResultSchema>;

const line = z.string().trim().min(1).max(300);
export const RecoverySectionsSchema = z.object({
  headline: line,
  simple: z.string().trim().min(5).max(2000),
  severity: line,
  startDate: DaySchema,
  returnDate: DaySchema,
  roadmap: z.array(z.object({ title: line, from: DaySchema, to: DaySchema.optional() })).min(1).max(8),
  checklist: z
    .array(z.object({ key: z.string().min(1).max(60), title: line, detail: line, from: DaySchema.optional(), times: z.number().int().min(1).max(6).default(1) }))
    .min(1)
    .max(15),
  youCan: z.array(line).max(12),
  avoid: z.array(line).max(12),
  warnings: z.array(line).max(12),
  checkupPlace: line,
});
export type RecoverySections = z.infer<typeof RecoverySectionsSchema>;
export const SavePlanSchema = z.object({
  diagnosis: z.string().trim().min(3, 'Enter a diagnosis').max(500),
  nextCheckupAt: z.iso.datetime().optional(),
  sections: RecoverySectionsSchema,
  send: z.boolean().default(false),
});
export type SavePlanInput = z.infer<typeof SavePlanSchema>;
export const ClearanceSchema = z.object({
  status: z.enum(['CLEARED', 'MEDICAL_HOLD']),
  note: z.string().trim().max(1000).optional(),
});
export const QuestionSchema = z.object({ question: z.string().trim().min(3).max(1000) });
export const AnswerSchema = z.object({ answer: z.string().trim().min(2).max(2000) });
export const TickSchema = z.object({ key: z.string().min(1).max(57), count: z.number().int().min(0).max(6) });

export const ReviewSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  note: z.string().trim().max(1000).optional(),
});
export type ReviewInput = z.infer<typeof ReviewSchema>;

export const AnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(200),
  summary: z.string().trim().min(3).max(300),
  body: z.string().trim().min(3).max(10_000),
  category: z.string().trim().min(2).max(60),
  eventDate: DaySchema.optional(),
  eventPlace: z.string().trim().max(160).optional(),
  eventTime: z.string().trim().max(20).optional(),
});
export const CourtSchema = z
  .object({
    sportType: z.enum(['PADEL', 'FOOTBALL']),
    name: z.string().trim().min(2).max(120),
    surface: z.string().trim().max(200),
    players: z.number().int().min(2).max(30),
    pricePerHourEgp: z.number().int().min(1).max(100_000),
    depositPercent: z.number().int().min(1).max(100),
    openHour: z.number().int().min(0).max(23),
    closeHour: z.number().int().min(1).max(24),
    isActive: z.boolean(),
  })
  .refine((v) => v.openHour < v.closeHour, { message: 'Closing must be after opening', path: ['closeHour'] });
export const PlanSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional(),
  durationMonths: z.number().int().min(1).max(36),
  priceEgp: z.number().int().min(1).max(1_000_000),
  memberType: z.enum(['MAIN', 'AFFILIATE']),
  isActive: z.boolean(),
});
export const TripSchema = z
  .object({
    city: z.string().trim().min(2).max(120),
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().min(5).max(5000),
    startDate: DaySchema,
    endDate: DaySchema,
    departureTime: z.string().trim().min(3).max(20),
    returnTime: z.string().trim().min(3).max(20),
    meetingPoint: z.string().trim().min(2).max(160),
    pricePerPersonEgp: z.number().int().min(1).max(1_000_000),
    capacity: z.number().int().min(1).max(1000),
    highlights: z.array(z.string().trim().min(1).max(200)).max(12),
    isActive: z.boolean(),
  })
  .refine((v) => v.startDate <= v.endDate, { message: 'The return must be after the start', path: ['endDate'] });

export const PreferencesSchema = z
  .object({
    trainingReminders: z.boolean(),
    clubNews: z.boolean(),
    paymentAlerts: z.boolean(),
    twoStep: z.boolean(),
    calendarSync: z.boolean(),
  })
  .partial();
export type Preferences = z.infer<typeof PreferencesSchema>;
export const DEFAULT_PREFERENCES: Required<Preferences> = {
  trainingReminders: true,
  clubNews: true,
  paymentAlerts: true,
  twoStep: false,
  calendarSync: false,
};
export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: NewPasswordSchema,
});
export const LoginCodeSchema = z.object({
  challengeToken: z.string().min(10),
  code: z.string().length(6, 'Enter the 6-digit code'),
});
export const SupportMessageSchema = z.object({
  body: z.string().trim().min(5, 'Write your message').max(2000),
});
export const PushTokenSchema = z.object({
  token: z.string().min(10).max(255),
  platform: z.enum(['ios', 'android', 'web', 'expo']).default('expo'),
});
export const AvatarSchema = z.object({ fileKey: z.string().min(5).max(400) });

export interface AuthUser {
  id: string;
  clubId: string;
  email: string;
  role: Role;
  fullName: string;
  memberId?: string;
  membershipNo?: string;
  memberType?: 'MAIN' | 'AFFILIATE';
  staffId?: string;
}

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface LoginChallenge {
  otpRequired: true;
  challengeToken: string;
}

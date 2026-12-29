import { z } from 'zod';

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
  fullName: z.string().min(2, 'Full name is required'),
  phone: z.string().min(8, 'Enter a valid phone number'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});
export type SignupCompleteInput = z.infer<typeof SignupCompleteSchema>;

export const PasswordResetRequestSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  clubSlug: z.string().min(1).default('gezira'),
});

export const PasswordResetConfirmSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6, 'Enter the 6-digit reset code'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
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
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  startHour: z.coerce.number().int().min(6).max(22),
  durationHours: z.coerce.number().int().min(1).max(5),
});
export type CreateBookingInput = z.infer<typeof CreateBookingSchema>;

export const ConfirmMockPaymentSchema = z.object({
  cardNumber: z.string().min(12).max(19).optional(),
  expiry: z.string().optional(),
  cvv: z.string().optional(),
  simulateFailure: z.boolean().optional(),
});
export type ConfirmMockPaymentInput = z.infer<typeof ConfirmMockPaymentSchema>;

export const CreateRegistrationSchema = z.object({
  teamId: z.string().min(1),
  memberId: z.string().min(1).optional(),
  guardianConsent: z.boolean().default(true),
});
export type CreateRegistrationInput = z.infer<typeof CreateRegistrationSchema>;

export const RenewMembershipSchema = z.object({
  planId: z.string().min(1),
});
export type RenewMembershipInput = z.infer<typeof RenewMembershipSchema>;

export const SwitchDocumentSchema = z.object({
  type: z.enum([
    'BIRTH_CERTIFICATE',
    'BACHELORS_DEGREE',
    'NATIONAL_ID_FRONT',
    'NATIONAL_ID_BACK',
    'PERSONAL_PHOTO',
    'UTILITY_BILL',
    'CRIMINAL_RECORD',
    'MEDICAL_FITNESS',
  ]),
  fileKey: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024),
});

export const SwitchMembershipSchema = z.object({
  documents: z.array(SwitchDocumentSchema).length(8, 'All 8 documents are required'),
});
export type SwitchMembershipInput = z.infer<typeof SwitchMembershipSchema>;

export const AddFamilyMemberSchema = z.object({
  memberId: z.string().min(1),
  relation: z.enum(['SPOUSE', 'CHILD', 'PARENT', 'SIBLING']),
});
export type AddFamilyMemberInput = z.infer<typeof AddFamilyMemberSchema>;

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

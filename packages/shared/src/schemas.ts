import { z } from 'zod';

export const RoleSchema = z.enum(['MEMBER', 'COACH', 'DOCTOR', 'ADMIN', 'GATE']);
export type Role = z.infer<typeof RoleSchema>;

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  clubSlug: z.string().min(1).default('gezira'),
});

export const SignupVerifySchema = z.object({
  membershipNo: z.string().min(1),
  email: z.string().email(),
  clubSlug: z.string().min(1).default('gezira'),
});

export const SignupConfirmOtpSchema = z.object({
  membershipNo: z.string().min(1),
  email: z.string().email(),
  otp: z.string().length(6),
  clubSlug: z.string().min(1).default('gezira'),
});

export const SignupCompleteSchema = z.object({
  verificationToken: z.string().min(1),
  fullName: z.string().min(2),
  phone: z.string().min(8),
  password: z.string().min(8),
});

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

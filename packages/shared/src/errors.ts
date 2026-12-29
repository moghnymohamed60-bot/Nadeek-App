export const ErrorCodes = {
  AUTH_INVALID: 'AUTH_INVALID',
  AUTH_LOCKED: 'AUTH_LOCKED',
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  MEMBERSHIP_NOT_FOUND: 'MEMBERSHIP_NOT_FOUND',
  OTP_INVALID: 'OTP_INVALID',
  ALREADY_IN_TEAM: 'ALREADY_IN_TEAM',
  TEAM_FULL: 'TEAM_FULL',
  CARD_INVALID: 'CARD_INVALID',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  SLOT_TAKEN: 'SLOT_TAKEN',
  NOT_ELIGIBLE_AGE: 'NOT_ELIGIBLE_AGE',
  FORBIDDEN_ROLE: 'FORBIDDEN_ROLE',
  NOT_FOUND: 'NOT_FOUND',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

export interface ApiErrorResponse {
  code: ErrorCode | string;
  message: string;
  fields?: Record<string, string[]>;
}

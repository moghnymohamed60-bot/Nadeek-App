import { HttpStatus } from '@nestjs/common';
import { ErrorCodes } from '@sportex/shared';
import { AppException } from './exceptions/app.exception';

export const notFound = (what: string) =>
  new AppException(ErrorCodes.NOT_FOUND, `${what} not found`, HttpStatus.NOT_FOUND);
export const forbidden = (message: string) =>
  new AppException(ErrorCodes.FORBIDDEN_ROLE, message, HttpStatus.FORBIDDEN);
export const conflict = (message: string, code: string = ErrorCodes.CONFLICT) =>
  new AppException(code, message, HttpStatus.CONFLICT);
export const invalid = (message: string, field?: string) =>
  new AppException(
    ErrorCodes.VALIDATION_ERROR,
    message,
    HttpStatus.BAD_REQUEST,
    field ? { [field]: [message] } : undefined,
  );
export const isUniqueViolation = (err: unknown) => (err as { code?: string })?.code === 'P2002';

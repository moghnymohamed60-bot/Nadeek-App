import { HttpException, HttpStatus } from '@nestjs/common';
import { ApiErrorResponse, ErrorCode } from '@sportex/shared';

export class AppException extends HttpException {
  constructor(
    code: ErrorCode | string,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    fields?: Record<string, string[]>,
  ) {
    const body: ApiErrorResponse = { code, message, ...(fields ? { fields } : {}) };
    super(body, status);
  }
}

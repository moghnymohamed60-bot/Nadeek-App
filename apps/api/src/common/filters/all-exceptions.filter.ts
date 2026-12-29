import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { ApiErrorResponse, ErrorCodes } from '@sportex/shared';
import type { Response } from 'express';

const CODE_BY_STATUS: Record<number, string> = {
  400: ErrorCodes.VALIDATION_ERROR,
  401: ErrorCodes.AUTH_INVALID,
  403: ErrorCodes.FORBIDDEN_ROLE,
  404: ErrorCodes.NOT_FOUND,
  409: ErrorCodes.CONFLICT,
  413: ErrorCodes.VALIDATION_ERROR,
  429: ErrorCodes.RATE_LIMITED,
};

/** Every error leaves the API as { code, message, fields? }. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (error instanceof HttpException) {
      const status = error.getStatus();
      const body = error.getResponse() as string | Partial<ApiErrorResponse>;
      if (typeof body === 'object' && body.code) return res.status(status).json(body);
      const message =
        status === 429
          ? 'Too many attempts. Please wait a minute and try again.'
          : typeof body === 'object' && typeof body.message === 'string'
            ? body.message
            : error.message;
      return res.status(status).json({ code: CODE_BY_STATUS[status] ?? 'ERROR', message });
    }
    this.logger.error(error instanceof Error ? error.stack : String(error));
    return res
      .status(500)
      .json({ code: ErrorCodes.SERVER_ERROR, message: 'Something went wrong. Please try again.' });
  }
}

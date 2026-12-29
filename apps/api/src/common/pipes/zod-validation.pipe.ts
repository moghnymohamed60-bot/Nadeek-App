import { ArgumentMetadata, HttpStatus, Injectable, PipeTransform } from '@nestjs/common';
import { ZodType } from 'zod';
import { ErrorCodes } from '@sportex/shared';
import { AppException } from '../exceptions/app.exception';

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodType) {}

  transform(value: unknown, _metadata: ArgumentMetadata) {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const fields: Record<string, string[]> = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || '_root';
        fields[key] = fields[key] ?? [];
        fields[key].push(issue.message);
      }
      throw new AppException(
        ErrorCodes.VALIDATION_ERROR,
        result.error.issues[0]?.message ?? 'Validation failed',
        HttpStatus.BAD_REQUEST,
        fields,
      );
    }
    return result.data;
  }
}

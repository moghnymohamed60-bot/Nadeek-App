import { Body } from '@nestjs/common';
import { ApiBody } from '@nestjs/swagger';
import { z, ZodType } from 'zod';
import { ZodValidationPipe } from '../pipes/zod-validation.pipe';

/** Validates the body with a shared Zod schema and documents it in OpenAPI. */
export const ZBody =
  (schema: ZodType): ParameterDecorator =>
  (target, key, index) => {
    Body(new ZodValidationPipe(schema))(target, key, index);
    const descriptor = Object.getOwnPropertyDescriptor(target, key!)!;
    const json = z.toJSONSchema(schema, {
      target: 'openapi-3.0',
      io: 'input',
      unrepresentable: 'any',
    });
    ApiBody({ schema: json as object })(target, key!, descriptor);
  };

import { INestApplication } from '@nestjs/common';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

const WEAK = /change-me|test-secret|dev-only/i;

/** Shared by the server and the integration tests, so both run the same pipeline. */
export function configureApp(app: INestApplication) {
  const production = process.env.NODE_ENV === 'production';
  if (production) {
    for (const key of ['JWT_ACCESS_SECRET', 'QR_SIGNING_SECRET']) {
      const value = process.env[key] ?? '';
      if (value.length < 32 || WEAK.test(value)) {
        throw new Error(`${key} must be a private random value of at least 32 characters`);
      }
    }
  }
  app.setGlobalPrefix('api/v1');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  const origins = (process.env.CORS_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean);
  app.enableCors({ origin: origins.length > 0 ? origins : !production });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();
}

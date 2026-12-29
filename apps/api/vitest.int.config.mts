import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

/** Runs the real API against a real MySQL. test/setup.ts starts one when port 3307 is free. */
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['test/**/*.int.ts'],
    globalSetup: ['test/setup.ts'],
    fileParallelism: false,
    hookTimeout: 120_000,
    testTimeout: 30_000,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'mysql://root@127.0.0.1:3307/sportex_test',
      JWT_ACCESS_SECRET: 'integration-access-secret-at-least-32-chars',
      QR_SIGNING_SECRET: 'integration-qr-secret-at-least-32-characters',
      PAYMENT_PROVIDER: 'mock',
      STORAGE_DRIVER: 'local',
      STORAGE_LOCAL_DIR: '.local-storage/test',
      API_PUBLIC_URL: '',
      EMAIL_MODE: 'log',
      RATE_LIMIT: 'off',
      JOBS: 'off',
    },
  },
});

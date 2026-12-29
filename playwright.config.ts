import { defineConfig } from '@playwright/test';

// The browser version of the mobile app, the console and an API with fresh demo data.
// The ports differ from the development ones, so both can run at the same time.
export const MOBILE = 'http://localhost:3102';
export const CONSOLE = 'http://localhost:3100';
const API = 'http://localhost:3101/api/v1';
const reuse = !process.env.CI;

export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/.results',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 2,
  reporter: 'list',
  use: {
    // Edge is part of Windows. CI installs Chromium.
    channel: process.env.CI ? undefined : (process.env.E2E_CHANNEL ?? 'msedge'),
    actionTimeout: 15_000,
    screenshot: 'only-on-failure',
    trace: process.env.CI ? 'retain-on-failure' : 'off',
  },
  webServer: [
    {
      name: 'api',
      // The emailed codes are read from this file.
      command: 'node scripts/dev-local.mjs > e2e/.api.log',
      url: `${API}/health`,
      env: { API_PORT: '3101', DEV_DB_PORT: '3307', CONSOLE_PUBLIC_URL: CONSOLE, RATE_LIMIT: 'off' },
      timeout: 300_000,
      reuseExistingServer: reuse,
    },
    {
      name: 'console',
      command: 'pnpm --filter @sportex/console exec next build && pnpm --filter @sportex/console exec next start -p 3100',
      url: CONSOLE,
      env: { NEXT_PUBLIC_API_URL: API, NEXT_TELEMETRY_DISABLED: '1' },
      timeout: 300_000,
      reuseExistingServer: reuse,
    },
    {
      name: 'mobile',
      command: 'pnpm --filter @sportex/mobile exec expo start --web --port 3102',
      url: MOBILE,
      env: { EXPO_PUBLIC_API_URL: API, EXPO_OFFLINE: '1', EXPO_NO_TELEMETRY: '1' },
      timeout: 300_000,
      reuseExistingServer: reuse,
    },
  ],
});

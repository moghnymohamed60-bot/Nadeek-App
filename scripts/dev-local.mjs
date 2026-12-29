// Runs the API with a disposable, seeded MySQL. No Docker needed. Usage: pnpm dev:local
// DEV_DATABASE_URL uses a MySQL that already runs instead, for example in CI.
// Emails (and their codes) are printed here. Everything is gone when it stops.
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startDevDb } from '../apps/api/scripts/dev-db.mjs';

const cwd = fileURLToPath(new URL('../apps/api', import.meta.url));
const port = process.env.API_PORT ?? '3001';
const ready = process.env.DEV_DATABASE_URL;
const db = ready ? { url: ready, stop: async () => {} } : await startDevDb({ port: Number(process.env.DEV_DB_PORT ?? 3307) });
const env = {
  CONSOLE_PUBLIC_URL: 'http://localhost:3000',
  API_PUBLIC_URL: `http://localhost:${port}/api/v1`,
  ...process.env,
  API_PORT: port,
  DATABASE_URL: db.url,
  STORAGE_DRIVER: 'local',
  EMAIL_MODE: 'log',
  PAYMENT_PROVIDER: 'mock',
};
const step = (name, script) => {
  console.log(`> ${name}`);
  const out = spawnSync(`pnpm run ${script}`, { cwd, env, shell: true, stdio: ['ignore', 'inherit', 'inherit'] });
  if (out.status !== 0) {
    void db.stop();
    throw new Error(`${name} failed`);
  }
};
if (!process.argv.includes('--no-build')) step('Building the API', 'build');
step('Creating the tables', 'db:deploy');
step('Adding the demo data', 'db:seed');
const api = spawn(process.execPath, ['dist/src/main.js'], { cwd, env, stdio: ['ignore', 'inherit', 'inherit'] });
const stop = () => { api.kill(); void db.stop().then(() => process.exit(0)); };
api.on('exit', stop);
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

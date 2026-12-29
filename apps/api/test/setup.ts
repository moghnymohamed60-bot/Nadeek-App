import { execSync } from 'child_process';
import { connect } from 'net';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client';

const url = process.env.TEST_DATABASE_URL ?? 'mysql://root@127.0.0.1:3307/sportex_test';

const isOpen = (port: number, host: string) =>
  new Promise<boolean>((done) => {
    const socket = connect(port, host);
    socket.on('connect', () => (socket.destroy(), done(true)));
    socket.on('error', () => done(false));
  });

export default async function setup() {
  const { hostname, port, pathname } = new URL(url);
  // The tests start from an empty database, so they only ever touch one that is named for tests.
  if (!pathname.endsWith('_test')) throw new Error('The test database name must end with _test');
  let stop: (() => Promise<unknown>) | undefined;
  if (!(await isOpen(Number(port || 3306), hostname))) {
    const { startDevDb } = await import('../scripts/dev-db.mjs' as string);
    ({ stop } = await startDevDb({ port: Number(port), dbName: pathname.slice(1) }));
  }
  const run = (command: string) =>
    execSync(command, { env: { ...process.env, DATABASE_URL: url }, stdio: ['ignore', 'pipe', 'inherit'] });
  const base = new URL(url);
  base.pathname = '/mysql';
  const db = new PrismaClient({ adapter: new PrismaMariaDb(base.toString()) });
  const name = pathname.slice(1).replace(/[^a-z0-9_]/gi, '');
  await db.$executeRawUnsafe(`DROP DATABASE IF EXISTS \`${name}\``);
  await db.$executeRawUnsafe(`CREATE DATABASE \`${name}\``);
  await db.$disconnect();
  run('npx prisma migrate deploy');
  run('npx tsx prisma/seed.ts');
  return async () => {
    await stop?.();
  };
}

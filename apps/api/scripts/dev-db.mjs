// Disposable MySQL 8 for tests and for machines without Docker.
// Data lives in a temp folder and is gone when the process stops.
import { createDB } from 'mysql-memory-server';

export async function startDevDb({ port = 0, dbName = 'sportex' } = {}) {
  const db = await createDB({
    version: '8.0.x',
    dbName,
    port,
    xEnabled: 'OFF',
    logLevel: 'ERROR',
    initSQLString: 'SET GLOBAL innodb_buffer_pool_size = 67108864;',
  });
  return {
    url: `mysql://${db.username}@127.0.0.1:${db.port}/${db.dbName}`,
    stop: () => db.stop(),
  };
}

if (process.argv[1]?.endsWith('dev-db.mjs')) {
  const db = await startDevDb({ port: Number(process.env.DEV_DB_PORT ?? 3307) });
  console.log(`DATABASE_URL="${db.url}"`);
  const stop = () => db.stop().then(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  setInterval(() => {}, 1 << 30);
}

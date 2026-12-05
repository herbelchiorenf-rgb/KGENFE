import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

const TRANSIENT_IDLE_ERRORS = new Set([
  'ECONNRESET',
  'EPIPE',
  'ETIMEDOUT',
  '57P01', // admin_shutdown (Cloud SQL scale-to-zero)
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now
]);

function isTransientIdleDisconnect(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  if (e.code && TRANSIENT_IDLE_ERRORS.has(e.code)) return true;
  if (
    typeof e.message === 'string' &&
    (e.message.includes('Connection terminated unexpectedly') ||
      e.message.includes('terminating connection due to administrator command') ||
      e.message.includes('Client has encountered a connection error'))
  ) {
    return true;
  }
  return false;
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 25000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      allowExitOnIdle: true,
    });

    // pg.Pool automatically evicts disconnected idle clients and reconnects on next query.
    // Attach listener to prevent unhandled EventEmitter errors during Cloud SQL scale-to-zero.
    global._postgresPool.on('error', (err) => {
      if (isTransientIdleDisconnect(err)) {
        return;
      }
      console.warn('SQL pool idle client warning:', err?.message || 'Unknown pool error');
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });

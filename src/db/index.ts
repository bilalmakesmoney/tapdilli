import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import { createMemoryDb } from './memory.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

const hasSqlConfig = Boolean(
  process.env['SQL_HOST'] && process.env['SQL_DB_NAME'] && process.env['SQL_USER'],
);

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;

let db: DrizzleDb;

if (hasSqlConfig) {
  const pool = createPool();
  db = drizzle(pool, { schema });
} else {
  const persistPath = path.resolve(process.cwd(), '.data', 'tapdilli-db.json');
  console.warn(`[AI Studio] SQL_HOST not configured — using persistent local database at ${persistPath}`);
  db = createMemoryDb(persistPath) as unknown as DrizzleDb;
}

export { db };

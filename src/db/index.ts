import { Pool } from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema.ts';

type Database = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  __loboPgPool?: Pool;
  __loboDb?: Database;
};

export function netlifyConnection(): string | undefined {
  return process.env.DATABASE_URL?.trim() || undefined;
}

export function hasSqlConfig(): boolean {
  if (netlifyConnection()) return true;
  return Boolean(
    process.env.SQL_HOST &&
      process.env.SQL_USER &&
      process.env.SQL_PASSWORD &&
      process.env.SQL_DB_NAME
  );
}

function createMockPool(): Pool {
  return {
    query: async () => ({ rows: [] }),
    connect: async () => ({ query: async () => ({ rows: [] }), release: () => {} }),
  } as unknown as Pool;
}

function createMockDb(): Database {
  const noOp = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    create: async (d?: { data?: unknown }) => d?.data ?? {},
    update: async (d?: { data?: unknown }) => d?.data ?? {},
    delete: async () => ({}),
  };
  return new Proxy(
    {},
    {
      get: (_, prop) =>
        prop === 'query'
          ? new Proxy({}, { get: () => noOp })
          : async () => [],
    }
  ) as unknown as Database;
}

function getPool(): Pool {
  if (!globalForDb.__loboPgPool) {
    try {
      const useSsl = process.env.SQL_SSL === 'true';
      const connectionString = netlifyConnection();
      globalForDb.__loboPgPool = new Pool({
        ...(connectionString
          ? { connectionString }
          : {
              host: process.env.SQL_HOST,
              port: Number(process.env.SQL_PORT || 5432),
              user: process.env.SQL_USER,
              password: process.env.SQL_PASSWORD,
              database: process.env.SQL_DB_NAME,
              ssl: useSsl ? { rejectUnauthorized: false } : false,
            }),
        max: 5,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 5_000,
      });
    } catch {
      console.warn('[AI Studio] Database not connected — using mock');
      globalForDb.__loboPgPool = createMockPool();
    }
  }
  return globalForDb.__loboPgPool;
}

export function getDb(): Database {
  if (!globalForDb.__loboDb) {
    try {
      globalForDb.__loboDb = drizzle(getPool(), { schema });
    } catch {
      console.warn('[AI Studio] Database not connected — using mock');
      globalForDb.__loboDb = createMockDb();
    }
  }
  return globalForDb.__loboDb;
}

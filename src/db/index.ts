import { getConnectionString, MissingDatabaseConnectionError } from '@netlify/database';
import { Pool } from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema.ts';

type Database = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  __loboPgPool?: Pool;
  __loboDb?: Database;
};

export function netlifyConnection(): string | undefined {
  try {
    return getConnectionString();
  } catch (error) {
    if (error instanceof MissingDatabaseConnectionError) return undefined;
    throw error;
  }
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

function getPool(): Pool {
  if (!globalForDb.__loboPgPool) {
    const useSsl = process.env.SQL_SSL === 'true';
    const connectionString = netlifyConnection();
    globalForDb.__loboPgPool = new Pool({
      ...(connectionString ? { connectionString } : {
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
  }
  return globalForDb.__loboPgPool;
}

export function getDb(): Database {
  if (!globalForDb.__loboDb) {
    globalForDb.__loboDb = drizzle(getPool(), { schema });
  }
  return globalForDb.__loboDb;
}

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { config } from './config.js';

// The original schema uses TIMESTAMP without a zone. Values are written in UTC, so read them as UTC.
pg.types.setTypeParser(1114, value => new Date(`${value.replace(' ', 'T')}Z`));

let pool: pg.Pool | null = null;

export function db(): pg.Pool {
  if (pool) return pool;
  if (!config.databaseUrl) throw new Error('DATABASE_URL is not set. See .env.example.');
  pool = new pg.Pool({ connectionString: config.databaseUrl, options: '-c TimeZone=UTC', max: config.poolSize, connectionTimeoutMillis: 5000, idleTimeoutMillis: 30000, statement_timeout: 10000 });
  pool.on('error', error => console.error('[db] idle connection failed:', error.message));
  return pool;
}

export async function transaction<T>(run: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  let broken = false;
  try {
    await client.query('BEGIN');
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => { broken = true; });
    throw error;
  } finally { client.release(broken); }
}

/** Apply prisma/migrations in order. A lock keeps instances that start together from colliding. */
export async function migrate(root: string): Promise<string[]> {
  const dir = join(root, 'prisma/migrations');
  const names = readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort();
  return transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(727001)');
    await client.query('SET LOCAL statement_timeout = 0');
    await client.query('CREATE TABLE IF NOT EXISTS "_Migration" ("name" TEXT PRIMARY KEY, "appliedAt" TIMESTAMPTZ NOT NULL DEFAULT now())');
    const done = new Set((await client.query('SELECT "name" FROM "_Migration"')).rows.map(r => r.name as string));
    if (done.size === 0 && (await client.query(`SELECT to_regclass('"User"') AS t`)).rows[0].t) {
      // The database was set up from the first migration by hand or with Prisma.
      await client.query('INSERT INTO "_Migration" ("name") VALUES ($1)', [names[0]]);
      done.add(names[0]!);
    }
    const applied: string[] = [];
    for (const name of names.filter(n => !done.has(n))) {
      await client.query(readFileSync(join(dir, name, 'migration.sql'), 'utf8'));
      await client.query('INSERT INTO "_Migration" ("name") VALUES ($1)', [name]);
      applied.push(name);
    }
    return applied;
  });
}

export async function cleanup(): Promise<void> {
  await db().query('DELETE FROM "Session" WHERE "expiresAt" < now()');
  await db().query('DELETE FROM "PasswordReset" WHERE "expiresAt" < now()');
  if (config.attemptRetentionDays > 0) {
    // Small batches keep locks short on a large table.
    for (;;) {
      const r = await db().query(
        `DELETE FROM "Attempt" WHERE ctid = ANY(ARRAY(SELECT ctid FROM "Attempt" WHERE "answeredAt" < now() - make_interval(days => $1) LIMIT 5000))`,
        [config.attemptRetentionDays]);
      if ((r.rowCount ?? 0) < 5000) break;
    }
  }
}

import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { config } from './config.js';
import { db } from './db.js';
import { cookie, HttpError } from './http.js';
import { Gate } from './limits.js';

export const SESSION_COOKIE = 'modern_english_session';
export interface SessionUser { id: string; email: string; name: string | null; role: 'LEARNER' | 'ADMIN'; hasPassword: boolean }

// ---- Passwords. Hashing is slow on purpose, so it is queued and never starves other requests. ----
// One hash at a time per worker keeps logins from taking over the machine; the rest wait in line.
const gate = new Gate(1, 400);
const COST = { N: 2 ** 15, r: 8, p: 3 };
const derive = (password: string, salt: Buffer, options: ScryptOptions) => new Promise<Buffer>((resolve, reject) =>
  scrypt(password.normalize('NFKC'), salt, 32, { ...options, maxmem: 128 * 1024 * 1024 }, (error, key) => error ? reject(error) : resolve(key)));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await gate.run(() => derive(password, salt, COST));
  return `scrypt$${COST.N}$${COST.r}$${COST.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

const DECOY = `scrypt$${COST.N}$${COST.r}$${COST.p}$${randomBytes(16).toString('base64')}$${randomBytes(32).toString('base64')}`;
/** With no stored hash this still does the work, so timing doesn't reveal which emails exist. */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const [, N, r, p, salt, key] = (stored ?? DECOY).split('$');
  const actual = await gate.run(() => derive(password, Buffer.from(salt!, 'base64'), { N: Number(N), r: Number(r), p: Number(p) }));
  return timingSafeEqual(actual, Buffer.from(key!, 'base64')) && stored !== null;
}

// ---- Sessions ----
export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

const CACHE_MS = 30_000;
const CACHE_MAX = 50_000;
const cache = new Map<string, { user: SessionUser; until: number }>();

export async function createSession(userId: string): Promise<string> {
  const token = newToken();
  await db().query(`INSERT INTO "Session" ("tokenHash","userId","expiresAt") VALUES ($1,$2, now() + make_interval(days => $3))`, [hashToken(token), userId, config.sessionDays]);
  await db().query('UPDATE "User" SET "lastLoginAt" = now() WHERE "id" = $1', [userId]);
  return token;
}

export async function getUser(req: IncomingMessage): Promise<SessionUser | null> {
  const token = cookie(req, SESSION_COOKIE);
  if (!token || token.length > 100) return null;
  const hash = hashToken(token);
  const hit = cache.get(hash);
  if (hit && hit.until > Date.now()) return hit.user;
  const { rows } = await db().query({
    name: 'session',
    text: `SELECT u."id", u."email", u."name", u."role", u."passwordHash" IS NOT NULL AS "hasPassword" FROM "Session" s JOIN "User" u ON u."id" = s."userId"
           WHERE s."tokenHash" = $1 AND s."expiresAt" > now() AND u."status" = 'ACTIVE'`,
    values: [hash],
  });
  const user = rows[0] as SessionUser | undefined;
  if (!user) { cache.delete(hash); return null; }
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.delete(hash);
  cache.set(hash, { user, until: Date.now() + CACHE_MS });
  return user;
}

export async function requireUser(req: IncomingMessage): Promise<SessionUser> {
  const user = await getUser(req);
  if (!user) throw new HttpError(401, 'signed_out', 'Please log in.');
  return user;
}
export async function requireAdmin(req: IncomingMessage): Promise<SessionUser> {
  const user = await requireUser(req);
  if (user.role !== 'ADMIN') throw new HttpError(403, 'not_admin', 'This page is for administrators.');
  return user;
}

// Each worker caches sessions, so a logout or suspension is sent to all of them.
type Forget = { forget: { hash?: string; userId?: string } };
function forgetLocal({ hash, userId }: Forget['forget']): void {
  if (hash) cache.delete(hash);
  if (userId) for (const [key, value] of cache) if (value.user.id === userId) cache.delete(key);
}
export function forget(what: Forget['forget']): void {
  forgetLocal(what);
  process.send?.({ forget: what } satisfies Forget);
}
process.on('message', message => {
  if (message && typeof message === 'object' && 'forget' in message) forgetLocal((message as Forget).forget);
});

export async function endSession(req: IncomingMessage): Promise<void> {
  const token = cookie(req, SESSION_COOKIE);
  if (!token) return;
  const hash = hashToken(token);
  await db().query('DELETE FROM "Session" WHERE "tokenHash" = $1', [hash]);
  forget({ hash });
}
export async function endAllSessions(userId: string): Promise<void> {
  await db().query('DELETE FROM "Session" WHERE "userId" = $1', [userId]);
  forget({ userId });
}

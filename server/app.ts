import { randomUUID, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import * as z from 'zod/v4';
import { coach, feedback, FOCUSES, grade, ITEMS, LEVELS, pickItem, placementSkill, publicItem, shuffled, SKILLS, summarize, type Skill } from '../learning/index.js';
import * as auth from './auth.js';
import { config, features } from './config.js';
import { open, openJson, seal } from './crypto.js';
import { db, transaction } from './db.js';
import { assertSameOrigin, clientIp, cookie, HttpError, isHttps, readJson, redirect, sendJson, setCookie } from './http.js';
import { getLearner, recordWithProfile, saveProfile } from './learners.js';
import { RateLimiter } from './limits.js';
import { askModel } from './llm.js';
import { sendMail } from './mail.js';
import { StaticSite } from './static.js';

type Handler = (req: IncomingMessage, res: ServerResponse, url: URL, id: string) => Promise<void>;

const MINUTE = 60_000, HOUR = 3_600_000;
// A whole school can share one address, so per-address limits are generous and the strict
// login limit applies to the account being tried. Counters are per worker process.
const limits = {
  loginPair: new RateLimiter(8, 15 * MINUTE),
  loginAccount: new RateLimiter(40, 15 * MINUTE),
  signup: new RateLimiter(200, HOUR),
  login: new RateLimiter(600, 15 * MINUTE),
  forgot: new RateLimiter(3, HOUR),
  forgotIp: new RateLimiter(30, HOUR),
  apply: new RateLimiter(10, HOUR),
  user: new RateLimiter(120, MINUTE),
};

const text = (max: number, min = 0) => z.string().trim().min(min).max(max);
const email = z.string().trim().toLowerCase().max(254).pipe(z.email({ error: 'Enter a valid email address.' }));
const password = z.string().min(10, { error: 'Use at least 10 characters for your password.' }).max(200);
const schemas = {
  signup: z.object({ email, password, name: text(80, 1) }),
  login: z.object({ email, password: z.string().max(200) }),
  forgot: z.object({ email }),
  reset: z.object({ token: z.string().min(20).max(100), password }),
  remove: z.object({ password: z.string().max(200).optional(), confirm: z.literal('DELETE') }),
  profile: z.object({ name: text(80, 1), firstLanguage: text(60).default(''), level: z.enum(LEVELS), skill: z.enum(SKILLS), goal: text(500).default(''), focus: z.enum(FOCUSES).default('everyday'), dailyGoal: z.number().int().min(5).max(100).default(20), placed: z.boolean().default(false) }),
  next: z.object({ skill: z.enum(SKILLS).optional(), placement: z.number().int().min(0).max(20).optional(), exclude: z.array(z.string().max(20)).max(60).default([]), speech: z.boolean().default(false), audio: z.boolean().default(true), level: z.enum(LEVELS).optional() }),
  answer: z.object({ ticket: z.string().min(20).max(400), answer: z.string().max(500) }),
  coach: z.object({ level: z.enum(LEVELS), skill: z.enum(SKILLS), focus: z.enum(FOCUSES).default('everyday'), turns: z.array(z.object({ role: z.enum(['user', 'assistant']), content: text(2000, 1) })).min(1).max(12) }),
  application: z.object({
    name: text(100, 1), email, role: text(120).default(''), country: text(80).default(''), area: text(80, 1),
    profile: z.union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Enter a full link that starts with https://' }).max(500)]).default(''),
    interest: text(3000, 1), contribution: text(3000, 1), website: z.string().max(200).default(''),
  }),
  applicationStatus: z.object({ status: z.enum(['PENDING', 'ACCEPTED', 'REJECTED']) }),
  userStatus: z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) }),
};

async function body<T extends z.ZodType>(req: IncomingMessage, schema: T, limit = 16 * 1024): Promise<z.infer<T>> {
  const parsed = schema.safeParse(await readJson(req, limit));
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0]!;
  const custom = issue.code === 'too_small' || issue.code === 'invalid_type' ? `Please check “${issue.path.join('.') || 'request'}”.` : issue.message;
  throw new HttpError(400, 'invalid', issue.path[0] === 'password' && issue.code === 'too_small' ? issue.message : custom);
}

const publicUser = (u: auth.SessionUser) => ({ id: u.id, email: u.email, name: u.name, role: u.role, hasPassword: u.hasPassword });
const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === '23505';

async function startSession(req: IncomingMessage, res: ServerResponse, userId: string): Promise<void> {
  setCookie(req, res, auth.SESSION_COOKIE, await auth.createSession(userId), config.sessionDays * 86400);
}

/** Only call after the owner of `address` has proved they control it. */
async function promoteBootstrapAdmin(userId: string, address: string): Promise<void> {
  if (config.adminEmail && address.toLowerCase() === config.adminEmail) {
    await db().query(`UPDATE "User" SET "role" = 'ADMIN' WHERE "id" = $1`, [userId]);
    auth.forget({ userId });
  }
}

const NEXT = new Set(['learner.html', 'dashboard.html', 'profile.html', 'admin.html']);

async function githubJson(path: string, token: string): Promise<any> {
  const r = await fetch(config.github.api + path, { signal: AbortSignal.timeout(10000), headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'Modern-English' } });
  if (!r.ok) throw new Error(`GitHub ${path} answered ${r.status}`);
  return r.json();
}

const routes: Record<string, Handler> = {
  'GET /healthz': async (_q, res) => sendJson(res, 200, { ok: true }),
  'GET /readyz': async (_q, res) => {
    try { await db().query('SELECT 1'); sendJson(res, 200, { ok: true }); }
    catch { sendJson(res, 503, { ok: false, database: 'unreachable' }); }
  },

  'GET /api/me': async (req, res) => {
    const user = await auth.getUser(req);
    sendJson(res, 200, { authenticated: Boolean(user), user: user ? publicUser(user) : null, features });
  },

  'POST /api/auth/signup': async (req, res) => {
    limits.signup.take(clientIp(req));
    const input = await body(req, schemas.signup);
    const hash = await auth.hashPassword(input.password);
    const id = randomUUID();
    try { await db().query('INSERT INTO "User" ("id","email","passwordHash","name") VALUES ($1,$2,$3,$4)', [id, input.email, hash, input.name]); }
    catch (e) { if (isUniqueViolation(e)) throw new HttpError(409, 'email_taken', 'There is already an account with this email. Log in instead.'); throw e; }
    await startSession(req, res, id);
    sendJson(res, 201, { user: { id, email: input.email, name: input.name, role: 'LEARNER', hasPassword: true } });
  },

  'POST /api/auth/login': async (req, res) => {
    const ip = clientIp(req);
    limits.login.take(ip);
    const input = await body(req, schemas.login);
    const pair = `${ip} ${input.email}`;
    limits.loginPair.check(pair);
    limits.loginAccount.check(input.email);
    const { rows } = await db().query('SELECT "id","email","name","role","status","passwordHash" FROM "User" WHERE "email" = $1', [input.email]);
    const user = rows[0];
    if (!await auth.verifyPassword(input.password, user?.passwordHash ?? null)) {
      limits.loginPair.hit(pair); limits.loginAccount.hit(input.email);
      throw new HttpError(401, 'bad_login', 'The email or password is not correct.');
    }
    if (user.status !== 'ACTIVE') throw new HttpError(403, 'suspended', 'This account is suspended. Contact the project team.');
    limits.loginPair.clear(pair);
    await startSession(req, res, user.id);
    sendJson(res, 200, { user: publicUser({ ...user, hasPassword: true }) });
  },

  'POST /api/auth/logout': async (req, res) => {
    await auth.endSession(req);
    setCookie(req, res, auth.SESSION_COOKIE, '', 0);
    sendJson(res, 200, { ok: true });
  },

  'POST /api/auth/forgot': async (req, res) => {
    if (!features.mail) throw new HttpError(503, 'no_mail', 'Password reset by email is not set up on this site. Contact the project team.');
    limits.forgotIp.take(clientIp(req));
    const input = await body(req, schemas.forgot);
    limits.forgot.take(input.email);
    // Answer before doing the work, so the reply doesn't reveal whether the account exists.
    sendJson(res, 200, { ok: true });
    const { rows } = await db().query(`SELECT "id" FROM "User" WHERE "email" = $1 AND "status" = 'ACTIVE'`, [input.email]);
    if (!rows.length) return;
    const token = auth.newToken();
    await db().query(`INSERT INTO "PasswordReset" ("tokenHash","userId","expiresAt") VALUES ($1,$2, now() + interval '30 minutes')`, [auth.hashToken(token), rows[0].id]);
    await sendMail(input.email, 'Reset your Modern English password', `Use this link within 30 minutes to choose a new password:\n\n${config.siteUrl}/reset.html#${token}\n\nIf you did not ask for this, you can ignore this email.`);
  },

  'POST /api/auth/reset': async (req, res) => {
    limits.login.take(clientIp(req));
    const input = await body(req, schemas.reset);
    const tokenHash = auth.hashToken(input.token);
    const expired = () => new HttpError(400, 'bad_token', 'This link has expired or was already used. Ask for a new one.');
    if (!(await db().query('SELECT 1 FROM "PasswordReset" WHERE "tokenHash" = $1 AND "expiresAt" > now()', [tokenHash])).rows.length) throw expired();
    const hash = await auth.hashPassword(input.password);
    const user = await transaction(async client => {
      const used = await client.query('DELETE FROM "PasswordReset" WHERE "tokenHash" = $1 AND "expiresAt" > now() RETURNING "userId"', [tokenHash]);
      if (!used.rows.length) throw expired();
      const userId = used.rows[0].userId as string;
      await client.query('DELETE FROM "PasswordReset" WHERE "userId" = $1', [userId]);
      return (await client.query(`UPDATE "User" SET "passwordHash" = $2, "emailVerifiedAt" = COALESCE("emailVerifiedAt", now()) WHERE "id" = $1 AND "status" = 'ACTIVE' RETURNING "id","email"`, [userId, hash])).rows[0];
    });
    if (!user) throw expired();
    await auth.endAllSessions(user.id);
    await promoteBootstrapAdmin(user.id, user.email);
    await startSession(req, res, user.id);
    sendJson(res, 200, { ok: true });
  },

  'GET /auth/github': async (req, res, url) => {
    if (!features.github) return redirect(res, '/login.html?auth=not-configured');
    const next = url.searchParams.get('next') ?? '';
    const state = `${auth.newToken()}.${NEXT.has(next) ? next : 'learner.html'}`;
    setCookie(req, res, 'me_oauth', state, 600);
    redirect(res, `${config.github.web}/login/oauth/authorize?${new URLSearchParams({ client_id: config.github.id, redirect_uri: `${config.siteUrl}/auth/callback`, scope: 'read:user user:email', state })}`);
  },

  'GET /auth/callback': async (req, res, url) => {
    const state = Buffer.from(url.searchParams.get('state') ?? '');
    const expected = Buffer.from(cookie(req, 'me_oauth') ?? '');
    const code = url.searchParams.get('code');
    setCookie(req, res, 'me_oauth', '', 0);
    if (!features.github || !code || !expected.length || state.length !== expected.length || !timingSafeEqual(state, expected)) return redirect(res, '/login.html?auth=invalid-state');
    try {
      const r = await fetch(`${config.github.web}/login/oauth/access_token`, {
        method: 'POST', signal: AbortSignal.timeout(10000), headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: config.github.id, client_secret: config.github.secret, code, redirect_uri: `${config.siteUrl}/auth/callback` }),
      });
      const token = (await r.json() as { access_token?: string }).access_token;
      if (!token) throw new Error('GitHub returned no token');
      const [profile, emails] = await Promise.all([githubJson('/user', token), githubJson('/user/emails', token)]);
      const address = (emails as Array<{ email: string; primary: boolean; verified: boolean }>).find(e => e.primary && e.verified)?.email.toLowerCase();
      if (!address) return redirect(res, '/login.html?auth=no-email');
      const user = await githubUser(String(profile.id), address, String(profile.name || profile.login).slice(0, 80));
      if (user.status !== 'ACTIVE') return redirect(res, '/login.html?auth=suspended');
      if (user.email.toLowerCase() === address) await promoteBootstrapAdmin(user.id, address);
      await startSession(req, res, user.id);
      redirect(res, `/${state.toString().split('.').slice(1).join('.')}`);
    } catch (error) {
      console.error('[auth] GitHub sign-in failed:', (error as Error).message);
      redirect(res, '/login.html?auth=failed');
    }
  },

  'GET /api/learner': async (req, res) => {
    const user = await auth.requireUser(req);
    limits.user.take(user.id);
    const { profile, state } = await getLearner(user.id);
    sendJson(res, 200, { profile, summary: profile ? summarize(state, profile, Date.now()) : null });
  },
  'PUT /api/learner': async (req, res) => {
    const user = await auth.requireUser(req);
    limits.user.take(user.id);
    const profile = await body(req, schemas.profile);
    await saveProfile(user.id, profile);
    auth.forget({ userId: user.id });
    sendJson(res, 200, { profile });
  },
  // The question bank and the model stay on the server. The browser gets one question without its answer,
  // plus a sealed ticket that says which question it was and how its options were ordered.
  'POST /api/practice/next': async (req, res) => {
    const user = await auth.requireUser(req);
    limits.user.take(user.id);
    const o = await body(req, schemas.next);
    const { profile, state } = await getLearner(user.id);
    if (!profile) throw new HttpError(409, 'no_profile', 'Set up your profile first.');
    const skill: Skill | null = o.placement !== undefined ? placementSkill(o.placement, o.speech, o.audio) : o.skill ?? profile.skill;
    if (!skill) return sendJson(res, 200, { item: null });
    const item = pickItem(state, { skill, only: o.level, level: profile.level, now: Date.now(), exclude: new Set(o.exclude), allowSpeak: o.speech, allowAudio: o.audio, ...(o.placement !== undefined ? { target: 0.5 } : {}) });
    if (!item) return sendJson(res, 200, { item: null });
    const order = item.type === 'choice' ? shuffled(item.options.length) : [];
    const ticket = seal(JSON.stringify({ u: user.id, i: item.id, o: order, t: Date.now(), n: randomUUID().replace(/-/g, '').slice(0, 20) }));
    sendJson(res, 200, { item: publicItem(item, order), predicted: Math.round(item.predicted * 100) / 100, ticket });
  },
  'POST /api/practice/answer': async (req, res) => {
    const user = await auth.requireUser(req);
    limits.user.take(user.id);
    const input = await body(req, schemas.answer);
    let t: { u: string; i: string; o: number[]; t: number; n: string } | null = null;
    try { t = openJson(input.ticket); } catch { /* tampered */ }
    if (!t || t.u !== user.id || Date.now() - t.t > 12 * 3600e3) throw new HttpError(400, 'bad_ticket', 'This question has expired. Load a new one.');
    const item = ITEMS.get(t.i);
    if (!item) throw new HttpError(400, 'bad_ticket', 'This question is no longer available.');
    // Choices arrive as the position the learner saw; map it back to the stored option.
    const answer = item.type === 'choice' ? String(t.o[Number(input.answer)] ?? -1) : input.answer;
    const { state, profile } = await recordWithProfile(user.id, [{ id: `t${t.n}`, itemId: item.id, answer, at: Date.now() }]);
    sendJson(res, 200, { ...feedback(item, grade(item, answer)), summary: profile ? summarize(state, profile, Date.now()) : null });
  },
  'POST /api/coach': async (req, res) => {
    const user = await auth.requireUser(req);
    limits.user.take(user.id);
    const input = await body(req, schemas.coach, 40 * 1024);
    const last = input.turns.at(-1)!.content;
    if (!features.llm) return sendJson(res, 200, { builtIn: coach(last) });
    try { sendJson(res, 200, { text: await askModel(user.id, input.level, input.skill, input.focus, input.turns) }); }
    catch (error) {
      if (!(error instanceof HttpError)) console.error('[coach] model failed:', (error as Error).message);
      sendJson(res, 200, { builtIn: coach(last), note: error instanceof HttpError ? error.message : 'The AI coach is unavailable right now.' });
    }
  },
  'GET /api/me/export': async (req, res) => {
    const user = await auth.requireUser(req);
    limits.user.take(user.id);
    const learner = await getLearner(user.id);
    const attempts = (await db().query('SELECT "id","itemId","answer","correct","answeredAt" FROM "Attempt" WHERE "userId" = $1 ORDER BY "answeredAt"', [user.id])).rows.map(a => ({ ...a, answer: open(a.answer) }));
    res.setHeader('Content-Disposition', 'attachment; filename="modern-english-data.json"');
    sendJson(res, 200, { exportedAt: new Date().toISOString(), account: { email: user.email, name: user.name }, ...learner, attempts });
  },
  'DELETE /api/me': async (req, res) => {
    const user = await auth.requireUser(req);
    limits.loginPair.check(user.id);
    const input = await body(req, schemas.remove);
    const { rows } = await db().query('SELECT "passwordHash" FROM "User" WHERE "id" = $1', [user.id]);
    if (rows[0]?.passwordHash && !await auth.verifyPassword(input.password ?? '', rows[0].passwordHash)) {
      limits.loginPair.hit(user.id);
      throw new HttpError(403, 'bad_password', 'The password is not correct.');
    }
    try { await db().query('DELETE FROM "User" WHERE "id" = $1', [user.id]); }
    catch (e) {
      if (/^2350[13]$/.test((e as { code?: string }).code ?? '')) throw new HttpError(409, 'has_audit_log', 'This administrator account has an audit history and cannot be deleted.');
      throw e;
    }
    auth.forget({ userId: user.id });
    setCookie(req, res, auth.SESSION_COOKIE, '', 0);
    sendJson(res, 200, { ok: true });
  },

  'POST /api/applications': async (req, res) => {
    limits.apply.take(clientIp(req));
    const a = await body(req, schemas.application);
    // "website" is hidden from people, so only bots fill it in.
    if (!a.website) {
      const role = /teach|pedagog/i.test(a.area) ? 'EDUCATOR' : /engineer|MCP|RAG|tutoring/i.test(a.area) ? 'ENGINEER' : /research|science|NLP/i.test(a.area) ? 'RESEARCHER' : 'CONTRIBUTOR';
      await db().query(
        `INSERT INTO "JoinApplication" ("id","applicantName","applicantEmail","role","motivation","cvDriveUrl","area","affiliation","country","contribution") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [randomUUID(), a.name, a.email, role, a.interest, a.profile || null, a.area, a.role, a.country, a.contribution]);
    }
    sendJson(res, 201, { ok: true });
  },

  'GET /api/admin/overview': async (req, res) => {
    await auth.requireAdmin(req);
    const { rows } = await db().query(`SELECT (SELECT count(*)::int FROM "User") AS "users",
      (SELECT count(*)::int FROM "LearnerProfile" WHERE "state" IS NOT NULL AND "updatedAt" > now() - interval '7 days') AS "active",
      (SELECT count(*)::int FROM "JoinApplication" WHERE "status" = 'PENDING') AS "pending"`);
    sendJson(res, 200, rows[0]);
  },
  'GET /api/admin/applications': async (req, res, url) => {
    await auth.requireAdmin(req);
    const status = z.enum(['PENDING', 'ACCEPTED', 'REJECTED']).catch('PENDING').parse(url.searchParams.get('status'));
    const page = z.coerce.number().int().min(0).max(1000).catch(0).parse(url.searchParams.get('page'));
    const { rows } = await db().query(`SELECT "id","applicantName","applicantEmail","area","affiliation","country","motivation","contribution","cvDriveUrl","status","createdAt" FROM "JoinApplication" WHERE "status" = $1 ORDER BY "createdAt" DESC, "id" LIMIT 26 OFFSET $2`, [status, page * 25]);
    sendJson(res, 200, { applications: rows.slice(0, 25), more: rows.length > 25 });
  },
  'POST /api/admin/applications/:id': async (req, res, _u, id) => {
    const admin = await auth.requireAdmin(req);
    const { status } = await body(req, schemas.applicationStatus);
    await transaction(async client => {
      const r = await client.query('UPDATE "JoinApplication" SET "status" = $2, "reviewedByAdminId" = $3, "reviewedAt" = now() WHERE "id" = $1', [id, status, admin.id]);
      if (!r.rowCount) throw new HttpError(404, 'not_found', 'Application not found.');
      await audit(client, admin.id, `application.${status.toLowerCase()}`, 'JoinApplication', id);
    });
    sendJson(res, 200, { ok: true });
  },
  'GET /api/admin/users': async (req, res, url) => {
    await auth.requireAdmin(req);
    const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100).replace(/[\\%_]/g, '\\$&');
    const { rows } = await db().query(`SELECT u."id",u."email",u."name",u."role",u."status",u."createdAt",COALESCE(p."answered",0) AS "answered" FROM "User" u LEFT JOIN "LearnerProfile" p ON p."userId" = u."id" WHERE $1 = '' OR u."email" ILIKE '%'||$1||'%' OR u."name" ILIKE '%'||$1||'%' ORDER BY u."createdAt" DESC LIMIT 50`, [q]);
    sendJson(res, 200, { users: rows });
  },
  'POST /api/admin/users/:id': async (req, res, _u, id) => {
    const admin = await auth.requireAdmin(req);
    const { status } = await body(req, schemas.userStatus);
    if (id === admin.id) throw new HttpError(400, 'self', 'You cannot suspend your own account.');
    await transaction(async client => {
      const r = await client.query('UPDATE "User" SET "status" = $2 WHERE "id" = $1', [id, status]);
      if (!r.rowCount) throw new HttpError(404, 'not_found', 'User not found.');
      await audit(client, admin.id, `user.${status.toLowerCase()}`, 'User', id);
    });
    if (status === 'SUSPENDED') await auth.endAllSessions(id);
    sendJson(res, 200, { ok: true });
  },
};

type Client = Parameters<Parameters<typeof transaction>[0]>[0];
const audit = (client: Client, adminId: string, action: string, type: string, target: string) =>
  client.query('INSERT INTO "AdminAuditLog" ("id","adminId","action","targetType","targetId") VALUES ($1,$2,$3,$4,$5)', [randomUUID(), adminId, action, type, target]);

async function githubUser(githubId: string, address: string, name: string): Promise<{ id: string; status: string; email: string }> {
  const result = await transaction(async client => {
    const linked = await client.query('SELECT "id","status","email" FROM "User" WHERE "githubId" = $1', [githubId]);
    if (linked.rows.length) return { user: linked.rows[0], reset: false };
    const same = await client.query('SELECT "id","status","email","emailVerifiedAt" FROM "User" WHERE "email" = $1 FOR UPDATE', [address]);
    if (same.rows.length) {
      // GitHub has verified this address. If the existing account never did, someone else may have
      // registered it first, so drop the old password and sessions while linking.
      const reset = !same.rows[0].emailVerifiedAt;
      await client.query(`UPDATE "User" SET "githubId" = $2, "emailVerifiedAt" = COALESCE("emailVerifiedAt", now()), "passwordHash" = CASE WHEN $3 THEN NULL ELSE "passwordHash" END WHERE "id" = $1`, [same.rows[0].id, githubId, reset]);
      return { user: same.rows[0], reset };
    }
    const id = randomUUID();
    await client.query('INSERT INTO "User" ("id","email","name","githubId","emailVerifiedAt") VALUES ($1,$2,$3,$4,now())', [id, address, name, githubId]);
    return { user: { id, status: 'ACTIVE', email: address }, reset: false };
  });
  if (result.reset) await auth.endAllSessions(result.user.id);
  return result.user;
}

const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://github.com https://avatars.githubusercontent.com; connect-src 'self' https://api.dictionaryapi.dev; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

export function createApp(root: string): Server {
  // The build writes a minified copy of the site without the offline engine to dist/public.
  const built = join(root, 'dist/public');
  const site = new StaticSite(existsSync(built) ? built : join(root, 'docs'), { exclude: ['/assets/engine.js'] });
  const server = createServer({ keepAliveTimeout: 65_000, requestTimeout: 30_000 }, (req, res) => {
    void handle(req, res).catch(error => fail(req, res, error));
  });
  server.headersTimeout = 70_000;

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Content-Security-Policy', CSP);
    if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    let url: URL; let path: string;
    try { url = new URL(req.url ?? '/', 'http://local'); path = decodeURIComponent(url.pathname); }
    catch { throw new HttpError(400, 'bad_url', 'Bad address.'); }

    const method = req.method ?? 'GET';
    const exact = routes[`${method} ${path}`];
    if (exact && !path.includes(':')) {
      if (method !== 'GET') assertSameOrigin(req);
      return exact(req, res, url, '');
    }
    const match = path.match(/^(\/api\/admin\/(?:applications|users))\/([\w-]{1,64})$/);
    const withId = match && routes[`${method} ${match[1]}/:id`];
    if (withId) { assertSameOrigin(req); return withId(req, res, url, match[2]!); }
    if (path.startsWith('/api/') || path.startsWith('/auth/')) throw new HttpError(404, 'not_found', 'Not found.');
    if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, 'method', 'Method not allowed.');
    site.serve(req, res, path);
  }

  function fail(req: IncomingMessage, res: ServerResponse, error: unknown): void {
    let known = error instanceof HttpError ? error : null;
    if (!known) {
      const message = (error as Error)?.message ?? String(error);
      console.error(`[app] ${req.method} ${(req.url ?? '').split('?')[0]} failed:`, message);
      known = /timeout exceeded when trying to connect|ECONNREFUSED|Connection terminated/.test(message)
        ? new HttpError(503, 'busy', 'The service is busy. Please try again in a few seconds.', 5)
        : new HttpError(500, 'error', 'Something went wrong on our side. Please try again.');
    }
    if (res.headersSent) { res.end(); return; }
    if (known.retryAfter) res.setHeader('Retry-After', known.retryAfter);
    if (!req.complete) res.setHeader('Connection', 'close');
    sendJson(res, known.status, { error: known.code, message: known.message });
  }
  return server;
}

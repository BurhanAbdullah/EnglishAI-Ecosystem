import { applyAttempt, emptyState, ITEMS, type AttemptInput, type Focus, type LearnerState, type Level, type Profile } from '../learning/index.js';
import { open, openJson, seal, sealJson } from './crypto.js';
import { db, transaction } from './db.js';

export async function getLearner(userId: string): Promise<{ profile: Profile | null; state: LearnerState }> {
  const { rows } = await db().query({
    name: 'learner',
    text: `SELECT u."name", p."level", p."goals", p."targetSkills", p."firstLanguage", p."prefs", p."state" FROM "User" u LEFT JOIN "LearnerProfile" p ON p."userId" = u."id" WHERE u."id" = $1`,
    values: [userId],
  });
  const r = rows[0];
  return {
    profile: r ? toProfile(r) : null,
    state: openJson<LearnerState>(r?.state ?? null) ?? emptyState(),
  };
}

export async function saveProfile(userId: string, p: Profile): Promise<void> {
  await transaction(async client => {
    await client.query('UPDATE "User" SET "name" = $2 WHERE "id" = $1', [userId, p.name]);
    await client.query(
      `INSERT INTO "LearnerProfile" ("userId","level","goals","targetSkills","firstLanguage","prefs") VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT ("userId") DO UPDATE SET "level"=$2,"goals"=$3,"targetSkills"=$4,"firstLanguage"=$5,"prefs"=$6,"updatedAt"=now()`,
      [userId, p.level, seal(p.goal), [p.skill], seal(p.firstLanguage), sealJson({ focus: p.focus, dailyGoal: p.dailyGoal, placed: p.placed })]);
  });
}

/**
 * Grade a batch on the server and fold it into the stored state.
 * Resending a batch is safe: an attempt id that is already stored is skipped.
 */
export async function recordAttempts(userId: string, batch: AttemptInput[]): Promise<LearnerState> {
  return (await recordWithProfile(userId, batch)).state;
}

/** Same as recordAttempts, and also returns the profile from the same read. */
export async function recordWithProfile(userId: string, batch: AttemptInput[]): Promise<{ state: LearnerState; profile: Profile | null }> {
  const now = Date.now();
  const attempts = batch
    .filter(a => ITEMS.has(a.itemId))
    .map(a => ({ ...a, at: Math.min(now, Math.max(now - 60 * 86400e3, a.at)) }))
    .sort((a, b) => a.at - b.at);
  return transaction(async client => {
    let { rows } = await client.query({ name: 'lock-learner', text: 'SELECT p."level",p."state",p."goals",p."targetSkills",p."firstLanguage",p."prefs",u."name" FROM "LearnerProfile" p JOIN "User" u ON u."id" = p."userId" WHERE p."userId" = $1 FOR UPDATE OF p', values: [userId] });
    if (!rows.length) {
      await client.query('INSERT INTO "LearnerProfile" ("userId") VALUES ($1) ON CONFLICT DO NOTHING', [userId]);
      ({ rows } = await client.query('SELECT p."level",p."state",p."goals",p."targetSkills",p."firstLanguage",p."prefs",u."name" FROM "LearnerProfile" p JOIN "User" u ON u."id" = p."userId" WHERE p."userId" = $1 FOR UPDATE OF p', [userId]));
    }
    let state: LearnerState = openJson<LearnerState>(rows[0].state) ?? emptyState();
    const level = (rows[0].level ?? undefined) as Level | undefined;
    const profile = toProfile(rows[0]);
    if (!attempts.length) return { state, profile };
    const known = new Set((await client.query({ name: 'known-attempts', text: 'SELECT "id" FROM "Attempt" WHERE "userId" = $1 AND "id" = ANY($2)', values: [userId, attempts.map(a => a.id)] })).rows.map(r => r.id as string));
    const fresh: Array<AttemptInput & { correct: boolean }> = [];
    for (const attempt of attempts) {
      if (known.has(attempt.id)) continue;
      known.add(attempt.id);
      const result = applyAttempt(state, attempt, level);
      if (!result) continue;
      state = result.state;
      fresh.push({ ...attempt, correct: result.correct });
    }
    if (!fresh.length) return { state, profile };
    await client.query({
      name: 'add-attempts',
      text: `WITH added AS (
               INSERT INTO "Attempt" ("userId","id","itemId","answer","correct","answeredAt")
               SELECT $1, * FROM unnest($2::text[],$3::text[],$4::text[],$5::bool[],$6::timestamptz[]))
             UPDATE "LearnerProfile" SET "state" = $7, "answered" = $8, "updatedAt" = now() WHERE "userId" = $1`,
      values: [userId, fresh.map(a => a.id), fresh.map(a => a.itemId), fresh.map(a => seal(a.answer)), fresh.map(a => a.correct), fresh.map(a => new Date(a.at)), sealJson(state), state.answered],
    });
    return { state, profile };
  });
}

function toProfile(r: any): Profile | null {
  if (!r?.level) return null;
  const prefs = openJson<{ focus?: Focus; dailyGoal?: number; placed?: boolean }>(r.prefs ?? null) ?? {};
  return {
    name: r.name ?? '', firstLanguage: open(r.firstLanguage) ?? '', level: r.level, skill: r.targetSkills?.[0] ?? 'grammar', goal: open(r.goals) ?? '',
    focus: prefs.focus ?? 'everyday', dailyGoal: prefs.dailyGoal ?? 20, placed: prefs.placed ?? true,
  };
}

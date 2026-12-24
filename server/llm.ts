import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import { db } from './db.js';
import { HttpError } from './http.js';
import { Gate } from './limits.js';

const gate = new Gate(config.llm.concurrency, config.llm.concurrency * 4);
export interface CoachTurn { role: 'user' | 'assistant'; content: string }

const FOCUS_TEXT: Record<string, string> = { everyday: 'everyday life', work: 'work and careers', travel: 'travel', exams: 'English exams such as IELTS and TOEFL', study: 'university study' };

export async function askModel(userId: string, level: string, skill: string, focus: string, turns: CoachTurn[]): Promise<string> {
  // Count first, so parallel requests can't slip past the daily limit.
  const { rows } = await db().query(
    `WITH used AS (SELECT count(*)::int AS n FROM "UsageEvent" WHERE "userId" = $2 AND "createdAt" > now() - interval '1 day'),
          cap AS (SELECT COALESCE((SELECT "dailyMessageLimit" FROM "UsagePolicy" WHERE "id" = 1), 100) AS n)
     INSERT INTO "UsageEvent" ("id","userId","agentUsed","tokensOrCallsConsumed")
     SELECT $1, $2, 'coach', 1 FROM used, cap WHERE used.n < cap.n RETURNING "id"`, [randomUUID(), userId]);
  if (!rows.length) throw new HttpError(429, 'daily_limit', 'You have reached today’s limit for the AI coach. The built-in coach still works.');
  const system = `You are an English tutor for a ${level} learner who is working on ${skill} and learning English for ${FOCUS_TEXT[focus] ?? 'everyday life'}. Use examples from that area. Reply in plain text, under 120 words, in English suited to ${level}. ` +
    'When the learner writes a sentence with a mistake, name the mistake, give the corrected sentence and one short reason. When they ask about a rule, explain it with two examples. ' +
    'Finish with one short practice question. Only help with learning English; politely steer anything else back to it.';
  return gate.run(async () => {
    const response = await fetch(`${config.llm.url}/chat/completions`, {
      method: 'POST', signal: AbortSignal.timeout(45000),
      headers: { 'Content-Type': 'application/json', ...(config.llm.key ? { Authorization: `Bearer ${config.llm.key}` } : {}) },
      body: JSON.stringify({ model: config.llm.model, messages: [{ role: 'system', content: system }, ...turns] }),
    });
    if (!response.ok) throw new Error(`Language model answered ${response.status}`);
    const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('Language model returned no text');
    return text.slice(0, 4000);
  });
}

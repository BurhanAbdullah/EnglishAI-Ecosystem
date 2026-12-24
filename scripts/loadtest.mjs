// Full-journey load test. N learners at once, each: open the tutor, set up a profile, take the level check,
// practise with realistic thinking time, open the dashboard and ask the coach. Meanwhile SIGNUPS new people
// sign up and log in for real (password hashing included).
// Usage: DATABASE_URL=... node scripts/loadtest.mjs http://localhost:3000 10000 180 1000
import http from 'node:http';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';

const [base = 'http://localhost:3000', users = '10000', seconds = '180', signups = '1000'] = process.argv.slice(2);
const N = Number(users), DURATION = Number(seconds) * 1000, SIGNUPS = Number(signups), url = new URL(base);
const agent = new http.Agent({ keepAlive: true, maxSockets: Infinity });
const stats = {};
function req(kind, method, path, body, cookie) {
  return new Promise(resolve => {
    const data = body ? JSON.stringify(body) : null, t = performance.now();
    const r = http.request({ host: url.hostname, port: url.port, path, method, agent, headers: { ...(data ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {}), ...(cookie ? { cookie } : {}), 'accept-encoding': 'br' } }, res => {
      const chunks = []; res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const ms = performance.now() - t, s = (stats[kind] ??= { n: 0, fail: 0, lat: [] });
        s.n++; s.lat.push(ms); if (res.statusCode >= 400) s.fail++;
        let json = null; if (!res.headers['content-encoding']) { try { json = JSON.parse(Buffer.concat(chunks).toString()); } catch {} }
        resolve({ status: res.statusCode, json, cookie: res.headers['set-cookie']?.[0]?.split(';')[0] });
      });
    });
    r.on('error', () => { const s = (stats[kind] ??= { n: 0, fail: 0, lat: [] }); s.n++; s.fail++; resolve({ status: 0 }); });
    r.setTimeout(60000, () => r.destroy());
    if (data) r.write(data); r.end();
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const think = (a, b) => sleep(a + Math.random() * (b - a));

// Existing learners are created straight in the database: password hashing for 10,000 people
// in one minute isn't realistic traffic. New sign-ups below go through the real flow.
const tag = Date.now().toString(36), cookies = [];
{
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL }); await client.connect();
  for (let i = 0; i < N; i += 1000) {
    const ids = [], emails = [], hashes = [];
    for (let j = i; j < Math.min(N, i + 1000); j++) { const t = randomBytes(32).toString('base64url'); ids.push(randomUUID()); emails.push(`lt-${tag}-${j}@load.test`); hashes.push(createHash('sha256').update(t).digest('hex')); cookies.push(`modern_english_session=${t}`); }
    await client.query(`INSERT INTO "User" ("id","email","name") SELECT u, e, 'Load test' FROM unnest($1::text[], $2::text[]) AS x(u, e)`, [ids, emails]);
    await client.query(`INSERT INTO "Session" ("tokenHash","userId","expiresAt") SELECT h, u, now() + interval '1 day' FROM unnest($1::text[], $2::text[]) AS x(h, u)`, [hashes, ids]);
  }
  await client.end();
}
console.log(`${N} learners ready. Running for ${seconds}s with ${SIGNUPS} real sign-ups…`);
const end = Date.now() + DURATION, start = Date.now();
const FOCUS = ['everyday', 'work', 'travel', 'exams', 'study'];
let finishedPlacement = 0, practiceAnswers = 0;

async function answerFor(item) { return item.type === 'choice' ? String(Math.floor(Math.random() * item.options.length)) : item.type === 'text' ? 'I went home' : item.say; }

async function learner(cookie, i) {
  await sleep(Math.random() * 20000); // people arrive over 20 seconds
  await req('page', 'GET', '/learner.html', null, cookie);
  await req('me', 'GET', '/api/me', null, cookie);
  await req('load', 'GET', '/api/learner', null, cookie);
  const profile = { name: `Learner ${i}`, firstLanguage: 'Hindi', level: ['A2', 'B1', 'B2'][i % 3], skill: 'grammar', goal: '', focus: FOCUS[i % 5], dailyGoal: 20, placed: false };
  await think(4000, 10000);
  await req('profile', 'PUT', '/api/learner', profile, cookie);
  const seen = [];
  for (let k = 0; k < 10 && Date.now() < end; k++) {
    const n = await req('next', 'POST', '/api/practice/next', { placement: k, exclude: seen, speech: false, audio: true }, cookie);
    if (!n.json?.item) break; seen.push(n.json.item.id);
    await think(3000, 9000);
    await req('answer', 'POST', '/api/practice/answer', { ticket: n.json.ticket, answer: await answerFor(n.json.item) }, cookie);
  }
  if (Date.now() >= end) return;
  await req('profile', 'PUT', '/api/learner', { ...profile, placed: true }, cookie);
  finishedPlacement++;
  const dash = await req('load', 'GET', '/api/learner', null, cookie);
  const skill = dash.json?.summary?.next?.skill ?? 'grammar';
  const ex = [];
  let asked = false;
  while (Date.now() < end) {
    const n = await req('next', 'POST', '/api/practice/next', { skill, exclude: ex.slice(-30), speech: false, audio: true }, cookie);
    if (!n.json?.item) { ex.length = 0; continue; }
    ex.push(n.json.item.id);
    await think(5000, 15000);
    if (Date.now() >= end) break;
    await req('answer', 'POST', '/api/practice/answer', { ticket: n.json.ticket, answer: await answerFor(n.json.item) }, cookie);
    practiceAnswers++;
    if (!asked && Math.random() < 0.15) { asked = true; await req('coach', 'POST', '/api/coach', { level: 'B1', skill, turns: [{ role: 'user', content: 'She don’t like coffee' }] }, cookie); }
  }
}
async function newcomer(i) {
  await sleep(Math.random() * (DURATION - 20000));
  const email = `new-${tag}-${i}@load.test`;
  const s = await req('signup', 'POST', '/api/auth/signup', { email, password: 'load-test-password', name: `New ${i}` });
  await think(1000, 5000);
  await req('logout', 'POST', '/api/auth/logout', null, s.cookie);
  await req('login', 'POST', '/api/auth/login', { email, password: 'load-test-password' });
}
await Promise.all([...cookies.map(learner), ...Array.from({ length: SIGNUPS }, (_, i) => newcomer(i))]);
const secs = (Date.now() - start) / 1000;
const out = { learners: N, seconds: Math.round(secs), finishedPlacement, practiceAnswers, total: 0, failed: 0, steps: {} };
for (const [k, s] of Object.entries(stats)) {
  s.lat.sort((a, b) => a - b); const p = q => Math.round(s.lat[Math.floor(s.lat.length * q)] ?? 0);
  out.steps[k] = { n: s.n, failed: s.fail, p50: p(0.5), p95: p(0.95), p99: p(0.99) };
  out.total += s.n; out.failed += s.fail;
}
out.perSecond = Math.round(out.total / secs);
console.log(JSON.stringify(out, null, 1));
process.exit(0);

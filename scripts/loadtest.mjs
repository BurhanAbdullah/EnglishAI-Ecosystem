// Simulates N learners at once, each logged in, loading the tutor and answering questions.
// Usage: node scripts/loadtest.mjs http://localhost:3000 10000 60
import http from 'node:http';
const [base = 'http://localhost:3000', users = '10000', seconds = '60'] = process.argv.slice(2);
const N = Number(users), DURATION = Number(seconds) * 1000, url = new URL(base);
const agent = new http.Agent({ keepAlive: true, maxSockets: Infinity });
function req(method, path, body, cookie) {
  return new Promise(resolve => {
    const data = body ? JSON.stringify(body) : null, t = performance.now();
    const r = http.request({ host: url.hostname, port: url.port, path, method, agent, headers: { ...(data ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {}), ...(cookie ? { cookie } : {}), 'accept-encoding': 'br' } }, res => {
      res.resume(); res.on('end', () => resolve({ status: res.statusCode, ms: performance.now() - t, cookie: res.headers['set-cookie']?.[0]?.split(';')[0] }));
    });
    r.on('error', () => resolve({ status: 0, ms: performance.now() - t })); r.setTimeout(30000, () => r.destroy());
    if (data) r.write(data); r.end();
  });
}
const lat = [], codes = {}; let done = 0;
const note = r => { lat.push(r.ms); codes[r.status] = (codes[r.status] || 0) + 1; done++; };
const ITEMS = ['g-b1-1', 'g-b1-2', 'v-b1-1', 'r-b1-2', 'wr-b1-2', 's-b1-1', 'l-b1-1'];
// Accounts are created straight in the database: signing up 10,000 people in the same minute
// isn't realistic traffic, and password hashing would dominate the test.
const tag = Date.now().toString(36), cookies = [];
{
  const { createHash, randomBytes, randomUUID } = await import('node:crypto');
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL }); await client.connect();
  console.log(`Creating ${N} test learners…`);
  for (let i = 0; i < N; i += 1000) {
    const ids = [], emails = [], hashes = [];
    for (let j = i; j < Math.min(N, i + 1000); j++) { const t = randomBytes(32).toString('base64url'); ids.push(randomUUID()); emails.push(`lt-${tag}-${j}@load.test`); hashes.push(createHash('sha256').update(t).digest('hex')); cookies.push(`modern_english_session=${t}`); }
    await client.query('INSERT INTO "User" ("id","email","name") SELECT u, e, \'Load test\' FROM unnest($1::text[], $2::text[]) AS x(u, e)', [ids, emails]);
    await client.query(`INSERT INTO "Session" ("tokenHash","userId","expiresAt") SELECT h, u, now() + interval '1 day' FROM unnest($1::text[], $2::text[]) AS x(h, u)`, [hashes, ids]);
  }
  await client.end();
}
console.log(`${cookies.length} signed in. Running ${N} concurrent learners for ${seconds}s…`);
lat.length = 0; for (const k in codes) delete codes[k]; done = 0;
const end = Date.now() + DURATION, start = Date.now();
await Promise.all(cookies.map(async (cookie, i) => {
  await new Promise(r => setTimeout(r, Math.random() * 5000));
  note(await req('GET', '/learner.html', null, cookie));
  note(await req('PUT', '/api/learner', { name: `Load ${i}`, level: 'B1', skill: 'grammar', goal: '' }, cookie));
  note(await req('GET', '/api/learner', null, cookie));
  let n = 0;
  while (Date.now() < end) {
    // A real learner reads and answers about every 5–15 seconds.
    await new Promise(r => setTimeout(r, 5000 + Math.random() * 10000));
    if (Date.now() >= end) break;
    note(await req('POST', '/api/attempts', { attempts: [{ id: `${tag}${i}x${n++}`, itemId: ITEMS[n % ITEMS.length], answer: '0', at: Date.now() }] }, cookie));
  }
}));
lat.sort((a, b) => a - b);
const p = q => lat[Math.floor(lat.length * q)]?.toFixed(0);
const secs = (Date.now() - start) / 1000;
console.log(JSON.stringify({ learners: cookies.length, requests: done, perSecond: Math.round(done / secs), status: codes, p50ms: p(0.5), p95ms: p(0.95), p99ms: p(0.99), maxms: lat.at(-1)?.toFixed(0) }));
process.exit(0);

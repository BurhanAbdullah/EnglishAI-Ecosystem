/*
 * Trains the neural knowledge-tracing model in learning/neural.ts and writes learning/neural-weights.ts.
 *   npx tsx scripts/train-model.ts            simulated learners (item-response theory with learning and memory)
 *   npx tsx scripts/train-model.ts --from-db  real answers from DATABASE_URL, mixed with simulated ones
 * Rebuild afterwards: npm run build
 */
import { writeFileSync } from 'node:fs';
import { BANK } from '../learning/bank.js';
import { applyAttempt, emptyState } from '../learning/engine.js';
import { features, forward, type Net } from '../learning/neural.js';
import { LEVELS, SKILLS, type Item, type LearnerState, type Level } from '../learning/types.js';

let seed = 1234567;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
const offset = new Map(BANK.map(i => [i.id, gauss() * 0.4])); // items vary in difficulty within a level
type Row = [number[], number];

function simulate(learners: number): Row[] {
  const rows: Row[] = [];
  for (let l = 0; l < learners; l++) {
    const theta: Record<string, number> = {}; const base = rand() * 5.5 - 0.3;
    for (const s of SKILLS) theta[s] = base + gauss() * 0.6;
    const start = LEVELS[Math.max(0, Math.min(5, Math.round(base + gauss() * 1.2)))] as Level; // self-reported, often wrong
    let state: LearnerState = emptyState(), now = Date.UTC(2026, 0, 1);
    const n = 20 + Math.floor(rand() * 120);
    for (let k = 0; k < n; k++) {
      const pool = BANK.filter(i => i.skill === SKILLS[k % 3 === 0 ? Math.floor(rand() * 6) : l % 6]);
      const item = pool[Math.floor(rand() * pool.length)] as Item;
      const b = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].indexOf(item.level) + offset.get(item.id)!;
      const rec = state.items[item.id];
      const memory = rec ? 0.6 * (rec[3] / rec[2]) * Math.exp(-((now / 60000) - (rec[1] - 1440)) / 20000) : 0;
      const guess = item.type === 'choice' ? 1 / item.options.length : 0.02;
      const p = Math.min(0.98, guess + (1 - guess) * (1 / (1 + Math.exp(-1.7 * (theta[item.skill]! - b + memory)))) - 0.03);
      const right = rand() < p;
      rows.push([features(state, item, start, now), right ? 1 : 0]);
      const answer = item.type === 'choice' ? (right ? '0' : '1') : right ? (item.type === 'text' ? item.accept[0]! : item.say) : 'x';
      state = applyAttempt(state, { id: `${l}-${k}`, itemId: item.id, answer, at: now }, start)!.state;
      theta[item.skill]! += 0.004; // practice helps a little
      now += (rand() < 0.1 ? 86400e3 * (1 + rand() * 5) : 30e3 + rand() * 60e3);
    }
  }
  return rows;
}

async function fromDb(): Promise<Row[]> {
  const { db } = await import('../server/db.js');
  const { rows } = await db().query(`SELECT a."userId", a."itemId", a."correct", a."answeredAt", p."level" FROM "Attempt" a JOIN "LearnerProfile" p ON p."userId" = a."userId" ORDER BY a."userId", a."answeredAt"`);
  const out: Row[] = []; let user = '', state = emptyState();
  const items = new Map(BANK.map(i => [i.id, i]));
  for (const r of rows) {
    if (r.userId !== user) { user = r.userId; state = emptyState(); }
    const item = items.get(r.itemId); if (!item) continue;
    const at = new Date(r.answeredAt).getTime(), level = (r.level ?? 'B1') as Level;
    out.push([features(state, item, level, at), r.correct ? 1 : 0]);
    const answer = item.type === 'choice' ? (r.correct ? '0' : '1') : r.correct ? (item.type === 'text' ? item.accept[0]! : item.say) : 'x';
    state = applyAttempt(state, { id: '', itemId: item.id, answer, at }, level)!.state;
  }
  await db().end();
  return out;
}

function init(): Net {
  const m = (r: number, c: number) => Array.from({ length: r }, () => Array.from({ length: c }, () => gauss() * Math.sqrt(1 / c)));
  return { w1: m(24, 16), b1: new Array(24).fill(0), w2: m(12, 24), b2: new Array(12).fill(0), w3: m(1, 12)[0]!, b3: 0 };
}

function train(data: Row[], epochs: number): Net {
  const net = init();
  const params = [net.w1.flat(), net.b1, net.w2.flat(), net.b2, net.w3, [net.b3]];
  const sizes = params.map(p => p.length), total = sizes.reduce((a, b) => a + b);
  const m = new Float64Array(total), v = new Float64Array(total); let t = 0;
  const lr = 0.003, batch = 64;
  for (let e = 0; e < epochs; e++) {
    for (let i = data.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [data[i], data[j]] = [data[j]!, data[i]!]; }
    for (let s = 0; s < data.length; s += batch) {
      const g = new Float64Array(total);
      for (const [x, y] of data.slice(s, s + batch)) {
        const { h1, h2, p } = forward(net, x);
        const dz = p - y; let o = 0;
        // gradients laid out in the same order as `params`
        const d2 = h2.map((h, i) => dz * net.w3[i]! * (1 - h * h));
        const d1 = h1.map((h, i) => d2.reduce((a, d, k) => a + d * net.w2[k]![i]!, 0) * (1 - h * h));
        for (let i = 0; i < 24; i++) for (let j = 0; j < 16; j++) g[o++]! += d1[i]! * x[j]!;
        for (let i = 0; i < 24; i++) g[o++]! += d1[i]!;
        for (let i = 0; i < 12; i++) for (let j = 0; j < 24; j++) g[o++]! += d2[i]! * h1[j]!;
        for (let i = 0; i < 12; i++) g[o++]! += d2[i]!;
        for (let i = 0; i < 12; i++) g[o++]! += dz * h2[i]!;
        g[o]! += dz;
      }
      t++; let o = 0;
      const step = (value: number) => { const gr = g[o]! / batch; m[o] = 0.9 * m[o]! + 0.1 * gr; v[o] = 0.999 * v[o]! + 0.001 * gr * gr; const out = value - lr * (m[o]! / (1 - 0.9 ** t)) / (Math.sqrt(v[o]! / (1 - 0.999 ** t)) + 1e-8); o++; return out; };
      for (const row of net.w1) for (let j = 0; j < row.length; j++) row[j] = step(row[j]!);
      for (let j = 0; j < 24; j++) net.b1[j] = step(net.b1[j]!);
      for (const row of net.w2) for (let j = 0; j < row.length; j++) row[j] = step(row[j]!);
      for (let j = 0; j < 12; j++) net.b2[j] = step(net.b2[j]!);
      for (let j = 0; j < 12; j++) net.w3[j] = step(net.w3[j]!);
      net.b3 = step(net.b3);
    }
  }
  return net;
}

function evaluate(net: Net, data: Row[]) {
  let loss = 0, right = 0;
  for (const [x, y] of data) { const p = Math.min(1 - 1e-7, Math.max(1e-7, forward(net, x).p)); loss -= y * Math.log(p) + (1 - y) * Math.log(1 - p); if ((p > 0.5 ? 1 : 0) === y) right++; }
  const base = data.reduce((a, [, y]) => a + y, 0) / data.length;
  const baseLoss = -(base * Math.log(base) + (1 - base) * Math.log(1 - base));
  return { logLoss: +(loss / data.length).toFixed(4), accuracy: +(right / data.length).toFixed(4), baselineLogLoss: +baseLoss.toFixed(4) };
}

if (process.argv.includes('--cv')) {
  // k-fold cross-validation: train on k-1 folds, score the held-out fold, repeat.
  const all = simulate(1200), k = 5, size = Math.floor(all.length / k), folds = [];
  for (let f = 0; f < k; f++) {
    const test = all.slice(f * size, (f + 1) * size), train_ = [...all.slice(0, f * size), ...all.slice((f + 1) * size)];
    folds.push(evaluate(train(train_, 3), test));
    console.log(`fold ${f + 1}:`, folds.at(-1));
  }
  const mean = (key: 'logLoss' | 'accuracy') => +(folds.reduce((a, r) => a + r[key], 0) / k).toFixed(4);
  const sd = (key: 'logLoss' | 'accuracy') => { const m = mean(key); return +Math.sqrt(folds.reduce((a, r) => a + (r[key] - m) ** 2, 0) / k).toFixed(4); };
  console.log('5-fold mean:', { accuracy: mean('accuracy'), accuracySd: sd('accuracy'), logLoss: mean('logLoss'), logLossSd: sd('logLoss'), baselineLogLoss: folds[0]!.baselineLogLoss });
  process.exit(0);
}
const data = [...simulate(2500), ...(process.argv.includes('--from-db') ? await fromDb() : [])];
const split = Math.floor(data.length * 0.9);
for (let i = data.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [data[i], data[j]] = [data[j]!, data[i]!]; }
const trainSet = data.slice(0, split), test = data.slice(split);
console.log(`Training on ${trainSet.length} answers, testing on ${test.length}…`);
const net = train(trainSet, 6);
const report = evaluate(net, test);
console.log('Held-out result:', report);
const r = (n: number) => Math.round(n * 1e5) / 1e5;
writeFileSync(new URL('../learning/neural-weights.ts', import.meta.url), `// Generated by scripts/train-model.ts on ${new Date().toISOString().slice(0, 10)}. Held-out: ${JSON.stringify(report)}\nimport type { Net } from './neural.js';\nexport const WEIGHTS: Net = ${JSON.stringify({ w1: net.w1.map(a => a.map(r)), b1: net.b1.map(r), w2: net.w2.map(a => a.map(r)), b2: net.b2.map(r), w3: net.w3.map(r), b3: r(net.b3) })};\n`);
console.log('Wrote learning/neural-weights.ts');

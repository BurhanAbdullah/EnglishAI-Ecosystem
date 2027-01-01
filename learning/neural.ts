import { WEIGHTS } from './neural-weights.js';
import type { Item, LearnerState, Level } from './types.js';

/*
 * Neural knowledge-tracing model: a small feed-forward network (16 inputs → 24 tanh → 12 tanh → 1 sigmoid)
 * that predicts the chance a learner answers a given item correctly, from their level estimate, recent
 * performance and review history. The tutor uses it to choose items at the right level of challenge.
 * Weights come from scripts/train-model.ts (synthetic learners, or real answers with --from-db).
 */
export const FEATURES = 16;
const LEVEL_INDEX: Record<Level, number> = { A1: 0, A2: 1, B1: 2, B2: 3, C1: 4, C2: 5 };

export function features(state: LearnerState, item: Item, startLevel: Level, now: number): number[] {
  const s = state.skills[item.skill];
  const ability = s?.ability ?? LEVEL_INDEX[startLevel];
  const lvl = LEVEL_INDEX[item.level];
  const rec = state.items[item.id];
  const minute = Math.floor(now / 60000);
  return [
    ability / 5, lvl / 5, (lvl - ability) / 5,
    s?.mastery ?? 0.5, s?.recentAccuracy ?? 0.5, s?.confidence ?? 0.5,
    Math.min(3, s?.consecutiveErrors ?? 0) / 3, Math.log1p(s?.attempts ?? 0) / 5,
    rec ? 1 : 0, rec ? rec[0] / 5 : 0, rec ? rec[3] / rec[2] : 0.5, rec && minute >= rec[1] ? 1 : 0,
    item.type === 'choice' ? 1 : 0, item.type === 'text' ? 1 : 0, item.type === 'speak' ? 1 : 0,
    item.type === 'choice' ? 1 / item.options.length : 0,
  ];
}

export interface Net { w1: number[][]; b1: number[]; w2: number[][]; b2: number[]; w3: number[]; b3: number }

export function forward(net: Net, x: number[]): { h1: number[]; h2: number[]; p: number } {
  const h1 = net.w1.map((row, i) => Math.tanh(row.reduce((a, w, j) => a + w * x[j]!, net.b1[i]!)));
  const h2 = net.w2.map((row, i) => Math.tanh(row.reduce((a, w, j) => a + w * h1[j]!, net.b2[i]!)));
  const z = net.w3.reduce((a, w, j) => a + w * h2[j]!, net.b3);
  return { h1, h2, p: 1 / (1 + Math.exp(-z)) };
}

/*
 * Personal layer: the shared network gives an estimate for a typical learner, and two offsets on its
 * log-odds (one overall, one per skill) are learned from this learner's own answers, on their device.
 */
const base = (state: LearnerState, item: Item, startLevel: Level, now: number): number =>
  forward(WEIGHTS, features(state, item, startLevel, now)).p;
const adjust = (p: number, offset: number): number => 1 / (1 + Math.exp(-(Math.log(p / (1 - p)) + offset)));

export const predict = (state: LearnerState, item: Item, startLevel: Level, now: number): number =>
  adjust(base(state, item, startLevel, now), (state.personal?.all ?? 0) + (state.personal?.[item.skill] ?? 0));

/** One step of online logistic regression, with a little decay so old habits fade. */
export function personalise(state: LearnerState, item: Item, startLevel: Level, now: number, correct: boolean): NonNullable<LearnerState['personal']> {
  const error = (correct ? 1 : 0) - predict(state, item, startLevel, now);
  const step = (value = 0, rate: number) => Math.round(Math.max(-2.5, Math.min(2.5, value * 0.99 + rate * error)) * 1000) / 1000;
  return { ...state.personal, all: step(state.personal?.all, 0.12), [item.skill]: step(state.personal?.[item.skill], 0.2) };
}

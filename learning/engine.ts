import { updateSkillState } from '../tutor/mastery.js';
import { chooseTutorDecision } from '../tutor/adaptation-policy.js';
import type { TutorDecision } from '../tutor/types.js';
import { BANK, ITEMS } from './bank.js';
import { personalise, predict } from './neural.js';
import { TOPICS } from './topics.js';
import { LEVELS, SKILLS, type AttemptInput, type Feedback, type Focus, type Item, type LearnerSkill, type LearnerState, type Level, type Profile, type PublicItem, type ReviewRecord, type Skill, type Summary } from './types.js';

const DAY = 1440;
/** Minutes until the next review, by box. A wrong answer returns to box 0. */
const REVIEW_MINUTES = [10, DAY, 3 * DAY, 7 * DAY, 21 * DAY, 60 * DAY] as const;
const MAX_DAYS = 120;

export const emptyState = (): LearnerState => ({ v: 1, skills: {}, items: {}, days: [], answered: 0, correct: 0 });
export const levelIndex = (level: Level): number => LEVELS.indexOf(level);
export const levelName = (ability: number): Level => LEVELS[Math.max(0, Math.min(5, Math.round(ability)))]!;

/** Compare answers by words, ignoring case, punctuation and apostrophe style. */
export const normalize = (value: string): string =>
  value.toLowerCase().replace(/[’‘`´]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim();

/** Write short forms out in full so "they're" and "they are" compare as equal. ("'s" and "'d" are ambiguous and left alone.) */
export const expand = (value: string): string =>
  normalize(value).replace(/\bcan't\b|\bcan not\b/g, 'cannot').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not')
    .replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will').replace(/\bi'm\b/g, 'i am');

/** Share of the target's words that the learner said, in order (0–1). */
export function speechMatch(target: string, heard: string): number {
  const a = normalize(target).split(' ');
  const b = normalize(heard).split(' ').slice(0, 200);
  let row = new Array<number>(b.length + 1).fill(0);
  for (const word of a) {
    const next = [0];
    for (let j = 1; j <= b.length; j++) next[j] = word === b[j - 1] ? row[j - 1]! + 1 : Math.max(row[j]!, next[j - 1]!);
    row = next;
  }
  return row[b.length]! / a.length;
}

export function grade(item: Item, answer: string): boolean {
  switch (item.type) {
    case 'choice': return answer === '0';
    case 'text': { const given = expand(answer); return item.accept.some(ok => expand(ok) === given); }
    case 'speak': return speechMatch(item.say, answer) >= 0.8;
  }
}

export const correctAnswer = (item: Item): string =>
  item.type === 'choice' ? item.options[0]! : item.type === 'text' ? item.accept[0]! : item.say;

/** Apply one graded answer. Pure: returns a new state, so browser and server always agree. */
export function applyAttempt(state: LearnerState, attempt: AttemptInput, startLevel: Level = 'B1'): { state: LearnerState; correct: boolean } | null {
  const item = ITEMS.get(attempt.itemId);
  if (!item) return null;
  const correct = grade(item, attempt.answer);
  const itemLevel = levelIndex(item.level);
  const previous = state.skills[item.skill];
  const base = updateSkillState(previous, {
    learnerId: '', skill: item.skill, correct, difficulty: itemLevel / 5, timestamp: new Date(attempt.at).toISOString(),
  });
  // Elo-style estimate: a surprising result moves it more, and early answers count for more.
  const ability = previous?.ability ?? levelIndex(startLevel);
  const expected = 1 / (1 + 10 ** ((itemLevel - ability - 0.5) / 2));
  const step = Math.max(0.25, 1.1 / Math.sqrt(1 + (previous?.attempts ?? 0) / 2));
  const skill: LearnerSkill = {
    ...base,
    mastery: round(base.mastery), confidence: round(base.confidence), recentAccuracy: round(base.recentAccuracy),
    ability: round(Math.max(0, Math.min(5, ability + step * ((correct ? 1 : 0) - expected)))),
  };

  const minute = Math.floor(attempt.at / 60000);
  const [box, due, seen, right] = state.items[item.id] ?? [0, 0, 0, 0];
  // Repeating an item before it is due doesn't count as remembering it for longer.
  const nextBox = !correct ? 0 : seen > 0 && minute < due ? box : Math.min(REVIEW_MINUTES.length - 1, box + 1);
  const record: ReviewRecord = [nextBox, minute + REVIEW_MINUTES[nextBox]!, seen + 1, right + (correct ? 1 : 0)];

  const day = new Date(attempt.at).toISOString().slice(0, 10);
  const days = state.days.includes(day) ? state.days : [...state.days, day].sort().slice(-MAX_DAYS);
  const daily: [string, number] = state.daily?.[0] === day ? [day, state.daily[1] + 1] : [day, 1];
  const personal = personalise(state, item, startLevel, attempt.at, correct);
  return {
    correct,
    state: {
      personal,
      v: 1, skills: { ...state.skills, [item.skill]: skill }, items: { ...state.items, [item.id]: record },
      days, daily, answered: state.answered + 1, correct: state.correct + (correct ? 1 : 0),
    },
  };
}

const round = (n: number) => Math.round(n * 1000) / 1000;

export interface PickOptions { skill: Skill; level: Level; now: number; /** Overrides the success chance aimed for (0.5 in the placement test). */ target?: number; exclude?: ReadonlySet<string>; allowSpeak?: boolean; allowAudio?: boolean; random?: () => number; /** Practise one level only, unanswered questions first. */ only?: Level }

/** Success chance the tutor aims for, by teaching move: easier to rebuild, harder to stretch. */
export const TARGET: Record<string, number> = { teach: 0.85, practice: 0.72, review: 0.75, 'increase-difficulty': 0.55, assess: 0.5, diagnose: 0.5 };

/**
 * Choose the next item. The neural model predicts the learner's chance of answering each candidate;
 * the tutor picks the one closest to its target challenge, with overdue reviews first.
 */
export function pickItem(state: LearnerState, o: PickOptions): (Item & { predicted: number }) | null {
  const random = o.random ?? Math.random;
  const minute = Math.floor(o.now / 60000);
  const target = o.target ?? TARGET[decide(state, o.skill).action] ?? 0.7;
  let best: Item | null = null, bestP = 0, bestScore = Infinity;
  for (const item of BANK) {
    if (item.skill !== o.skill || o.exclude?.has(item.id) || (o.only && item.level !== o.only)) continue;
    if (item.type === 'speak' && !o.allowSpeak) continue;
    if (item.audio && o.allowAudio === false) continue;
    const p = predict(state, item, o.level, o.now);
    const record = state.items[item.id];
    let score = Math.abs(p - target) * 4 + random() * 0.35;
    if (record) score += minute >= record[1] ? (record[0] === 0 ? -1.5 : -0.5) : 3 + record[0];
    if (o.only && record && record[3] > 0) score += 10;
    if (score < bestScore) { bestScore = score; best = item; bestP = p; }
  }
  return best ? { ...best, predicted: Math.round(bestP * 100) / 100 } : null;
}

export function decide(state: LearnerState, skill: Skill): TutorDecision {
  const current = state.skills[skill];
  // With no evidence yet the right move is to find the level, not to reteach.
  return chooseTutorDecision({ learnerId: '', skill, intent: current ? 'learn' : 'assess' }, current);
}

export function dueCount(state: LearnerState, now: number): number {
  const minute = Math.floor(now / 60000);
  return Object.values(state.items).filter(r => minute >= r[1]).length;
}

/** Consecutive days of practice ending today or yesterday. */
export function streak(state: LearnerState, now: number): number {
  const days = new Set(state.days);
  const date = new Date(now);
  const key = () => date.toISOString().slice(0, 10);
  if (!days.has(key())) date.setUTCDate(date.getUTCDate() - 1);
  let count = 0;
  while (days.has(key())) { count++; date.setUTCDate(date.getUTCDate() - 1); }
  return count;
}

/** The practised skill with the lowest mastery, or the learner's chosen one. */
export function weakestSkill(state: LearnerState, fallback: Skill): Skill {
  const seen = SKILLS.filter(s => (state.skills[s]?.attempts ?? 0) >= 3);
  return seen.length ? seen.reduce((a, b) => (state.skills[b]!.mastery < state.skills[a]!.mastery ? b : a)) : fallback;
}

/** How much each focus favours each skill when recommending what to practise next. */
export const FOCUS_WEIGHTS: Record<Focus, Partial<Record<Skill, number>>> = {
  everyday: { speaking: 1.3, listening: 1.3, vocabulary: 1.15 },
  work: { writing: 1.35, speaking: 1.25, vocabulary: 1.15 },
  travel: { speaking: 1.45, listening: 1.35, vocabulary: 1.1 },
  exams: { reading: 1.3, writing: 1.3, listening: 1.25, grammar: 1.15 },
  study: { reading: 1.35, writing: 1.25, vocabulary: 1.2 },
};

/** Next skill to practise: the weakest, weighted towards the learner's focus. */
export function recommend(state: LearnerState, profile: Pick<Profile, 'skill' | 'focus'>, allowSpeak = true): Skill {
  const weights = FOCUS_WEIGHTS[profile.focus] ?? {};
  let best: Skill = profile.skill, bestScore = -Infinity;
  for (const skill of SKILLS) {
    if (skill === 'speaking' && !allowSpeak) continue;
    const s = state.skills[skill];
    const need = s ? 1 - s.mastery : 0.55;                 // unseen skills are worth trying
    const score = need * (weights[skill] ?? 1) + (skill === profile.skill ? 0.05 : 0);
    if (score > bestScore) { bestScore = score; best = skill; }
  }
  return best;
}

/** Placement test: two questions per skill, aimed at a 50% chance so each answer says the most. */
export const PLACEMENT_SKILLS: readonly Skill[] = ['grammar', 'vocabulary', 'reading', 'listening', 'writing', 'speaking'];
export const placementSkill = (index: number, allowSpeak: boolean, allowAudio: boolean): Skill | null => {
  const list = PLACEMENT_SKILLS.filter(s => (s !== 'speaking' || allowSpeak) && (s !== 'listening' || allowAudio));
  return index < list.length * 2 ? list[index % list.length]! : null;
};

export function summarize(state: LearnerState, profile: Profile, now: number): Summary {
  const today = new Date(now).toISOString().slice(0, 10);
  const skills: Summary['skills'] = {};
  for (const skill of SKILLS) {
    const s = state.skills[skill];
    if (s) skills[skill] = { level: levelName(s.ability), mastery: s.mastery, attempts: s.attempts };
  }
  const next = recommend(state, profile);
  return {
    answered: state.answered, correct: state.correct, streak: streak(state, now), due: dueCount(state, now),
    today: state.daily?.[0] === today ? state.daily[1] : 0, dailyGoal: profile.dailyGoal, placed: profile.placed,
    skills, levels: levelProgress(state), next: { skill: next, action: decide(state, next).action },
  };
}

/** For each level, how many of its questions have been answered correctly at least once. */
export function levelProgress(state: LearnerState): Summary['levels'] {
  const out = Object.fromEntries(LEVELS.map(l => [l, { done: 0, total: 0, skills: {} }])) as Summary['levels'];
  for (const item of BANK) {
    const level = out[item.level], skill = (level.skills[item.skill] ??= { done: 0, total: 0 });
    const done = (state.items[item.id]?.[3] ?? 0) > 0 ? 1 : 0;
    level.total++; level.done += done; skill.total++; skill.done += done;
  }
  return out;
}

/** Strip answers before an item leaves the server. `order` is the display order of choice options. */
export function publicItem(item: Item, order: number[]): PublicItem {
  return {
    id: item.id, skill: item.skill, level: item.level, type: item.type, prompt: item.prompt,
    ...(item.passage ? { passage: item.passage } : {}), ...(item.audio ? { audio: item.audio } : {}),
    ...(item.type === 'speak' ? { say: item.say } : {}),
    ...(item.type === 'choice' ? { options: order.map(i => item.options[i]!) } : {}),
  };
}

export function feedback(item: Item, correct: boolean): Feedback {
  const t = item.topic ? TOPICS[item.topic] : undefined;
  return {
    correct, answer: correctAnswer(item), explain: item.explain, ...(item.audio ? { audio: item.audio } : {}),
    ...(t ? { topic: { title: t.title, rule: t.rule, form: t.form, examples: t.examples, watchOut: t.watchOut } } : {}),
  };
}

export const shuffled = (n: number, random: () => number = Math.random): number[] => {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
};

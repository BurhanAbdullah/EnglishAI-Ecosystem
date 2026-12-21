import type { SkillState } from '../tutor/types.js';

export const SKILLS = ['grammar', 'vocabulary', 'reading', 'writing', 'speaking', 'listening'] as const;
export type Skill = (typeof SKILLS)[number];
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Level = (typeof LEVELS)[number];

interface BaseItem {
  id: string;
  skill: Skill;
  level: Level;
  /** Key into TOPICS when a fuller explanation exists. */
  topic?: string;
  prompt: string;
  /** Text the learner reads before answering. */
  passage?: string;
  /** Text spoken aloud by the browser; shown only after answering. */
  audio?: string;
  explain: string;
}
/** `options[0]` is always the correct answer. The interface shuffles the order it shows. */
export interface ChoiceItem extends BaseItem { type: 'choice'; options: string[] }
export interface TextItem extends BaseItem { type: 'text'; accept: string[] }
export interface SpeakItem extends BaseItem { type: 'speak'; say: string }
export type Item = ChoiceItem | TextItem | SpeakItem;

/** Spaced-review record: [box, dueEpochMinutes, timesSeen, timesCorrect]. */
export type ReviewRecord = [number, number, number, number];

export interface LearnerSkill extends SkillState {
  /** Position on the A1–C2 scale as a number from 0 (A1) to 5 (C2). */
  ability: number;
}

export interface LearnerState {
  v: 1;
  skills: Partial<Record<Skill, LearnerSkill>>;
  items: Record<string, ReviewRecord>;
  /** UTC dates (YYYY-MM-DD) with at least one answer, newest last. */
  days: string[];
  answered: number;
  correct: number;
}

export interface AttemptInput {
  id: string;
  itemId: string;
  answer: string;
  at: number;
}

export interface Profile {
  name: string;
  firstLanguage: string;
  level: Level;
  skill: Skill;
  goal: string;
}

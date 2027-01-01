import { describe, expect, it } from 'vitest';
import { applyAttempt, BANK, checkGrammar, coach, correctAnswer, dueCount, emptyState, grade, ITEMS, LEVELS, levelIndex, levelProgress, pickItem, predict, SKILLS, speechMatch, streak, TOPICS, type Level, type LearnerState } from '../learning/index.js';

const T0 = Date.UTC(2026, 11, 1, 10);
let n = 0;
const attempt = (itemId: string, answer: string, at = T0) => ({ id: `a${n++}`, itemId, answer, at });

describe('question bank', () => {
  it('has seven items for every skill and level, with unique ids', () => {
    expect(ITEMS.size).toBe(BANK.length);
    for (const s of SKILLS) for (const l of LEVELS) expect(BANK.filter(i => i.skill === s && i.level === l).length, `${s} ${l}`).toBeGreaterThanOrEqual(7);
  });
  it('is well formed', () => {
    for (const item of BANK) {
      if (item.topic) expect(TOPICS[item.topic], `${item.id} topic`).toBeDefined();
      if (item.skill === 'listening') expect(item.audio, item.id).toBeTruthy();
      if (item.skill === 'reading') expect(item.passage, item.id).toBeTruthy();
      if (item.type === 'choice') { expect(item.options.length).toBeGreaterThanOrEqual(3); expect(new Set(item.options).size).toBe(item.options.length); }
      expect(grade(item, item.type === 'choice' ? '0' : correctAnswer(item)), item.id).toBe(true);
      expect(grade(item, item.type === 'choice' ? '1' : 'something else'), item.id).toBe(false);
    }
  });
});

describe('grading', () => {
  it('ignores case, punctuation and apostrophe style', () => {
    const item = ITEMS.get('wr-a1-4')!;
    for (const a of ['i’m a student', "I'm a student.", '  I AM A STUDENT  ']) expect(grade(item, a)).toBe(true);
    expect(grade(item, 'I am student')).toBe(false);
  });
  it('scores speech by words in order', () => {
    expect(speechMatch('I live here', 'I live here')).toBe(1);
    expect(speechMatch('I live here', 'here live I')).toBeLessThan(0.5);
    expect(speechMatch('I live here', '')).toBe(0);
  });
});

describe('learner state', () => {
  it('rejects unknown items and does not mutate its input', () => {
    const s = emptyState();
    expect(applyAttempt(s, attempt('nope', '0'))).toBeNull();
    applyAttempt(s, attempt('g-b1-1', '0'));
    expect(s).toEqual(emptyState());
  });
  it('brings a wrong answer back after ten minutes and a right one after a day', () => {
    const wrong = applyAttempt(emptyState(), attempt('g-b1-1', '1'))!.state;
    expect(dueCount(wrong, T0 + 9 * 60e3)).toBe(0);
    expect(dueCount(wrong, T0 + 11 * 60e3)).toBe(1);
    const right = applyAttempt(emptyState(), attempt('g-b1-1', '0'))!.state;
    expect(dueCount(right, T0 + 23 * 3600e3)).toBe(0);
    expect(dueCount(right, T0 + 25 * 3600e3)).toBe(1);
  });
  it('does not advance the review box when an item is repeated early', () => {
    let s = applyAttempt(emptyState(), attempt('g-b1-1', '0'))!.state;
    const box = s.items['g-b1-1']![0];
    s = applyAttempt(s, attempt('g-b1-1', '0', T0 + 60e3))!.state;
    expect(s.items['g-b1-1']![0]).toBe(box);
  });
  it('counts a streak that ended yesterday but not one that ended earlier', () => {
    const s = { ...emptyState(), days: ['2026-11-28', '2026-11-29', '2026-11-30'] };
    expect(streak(s, T0)).toBe(3);
    expect(streak(s, T0 + 2 * 86400e3)).toBe(0);
  });
});

describe('adaptation', () => {
  function simulate(trueLevel: number, start: Level, answers: number): LearnerState {
    let seed = 42; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let state = emptyState(); let at = T0;
    for (let i = 0; i < answers; i++) {
      const item = pickItem(state, { skill: 'grammar', level: start, now: at, random })!;
      const right = levelIndex(item.level) <= trueLevel;
      state = applyAttempt(state, attempt(item.id, right ? '0' : '1', at), start)!.state;
      at += 45e3;
    }
    return state;
  }
  it('moves up for a learner stronger than they said, and down for a weaker one', () => {
    expect(simulate(4, 'A2', 12).skills.grammar!.ability).toBeGreaterThan(3);
    expect(simulate(0, 'B2', 12).skills.grammar!.ability).toBeLessThan(1.8);
  });
  it('never repeats an item inside one set and skips speaking items unless supported', () => {
    const exclude = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const item = pickItem(emptyState(), { skill: 'speaking', level: 'B1', now: T0, exclude })!;
      expect(item.type).not.toBe('speak'); expect(exclude.has(item.id)).toBe(false); exclude.add(item.id);
    }
    expect(pickItem(emptyState(), { skill: 'speaking', level: 'B1', now: T0, exclude })).toBeNull();
  });
});

describe('grammar check', () => {
  const wrong: Array<[string, string]> = [
    ['I has a car', 'I have'], ['She go to school every day', 'She goes'], ['He don’t like tea', 'He doesn’t'], ['They was late', 'They were'],
    ['I didn’t went home', 'go'], ['Did you saw it?', 'see'], ['I have went there', 'gone'], ['Yesterday I go to the market', 'went'],
    ['I have seen him yesterday', 'past simple'], ['I live here since 2020', 'have lived'], ['This is more better', 'better'], ['He can to swim', 'can'],
    ['You should of told me', 'should have'], ['I am agree with you', 'I agree'], ['She gave me an advice', 'some advice'], ['I need more informations', 'information'],
    ['There are much people', 'many people'], ['I ate a apple', 'an apple'], ['He studies at an university', 'a university'], ['I am student', 'a student'],
    ['It depends of the weather', 'depend on'], ['She is good in maths', 'good at'], ['He is married with Ana', 'married to'], ['We discussed it. Let’s discuss about it', 'discuss'],
    ['I enjoy to read', '-ing'], ['I look forward to meet you', 'meeting'], ['If I will have time, I will call', 'if I'], ['It was happened last week', 'happened'],
    ['Can you explain me this?', 'explain to me'], ['I did a mistake', 'made a mistake'], ['Everyone are here', 'is'], ['There is many books', 'there are many'], ['I went to the the shop', 'the'],
  ];
  it.each(wrong)('flags “%s”', (text, expected) => {
    expect(checkGrammar(text).map(i => i.suggestion).join(' | ').toLowerCase()).toContain(expected.toLowerCase());
  });
  const right = [
    'I have a car and she has a bike.', 'She goes to school every day.', 'Does he like tea?', 'Did she go home?', 'They were late because the bus was slow.', 'Let him go home.',
    'I saw her go into the shop.', 'You and he have the same name.', 'I have seen him twice.', 'I have lived here since 2020.', 'This is much better.', 'She can swim, and I can too.',
    'You should have told me, of course.', 'I agree with you.', 'She works at an information desk.', 'He studies at a university for an hour.', 'I want to go.', 'I look forward to meeting you.',
    'They are married with two children.', 'It must of course be checked.', 'If it rains, I will stay.', 'He had had enough.', 'I suggest that she go now.', 'It made it work.', 'They insisted that he have a lawyer.',
    'There is some milk.', 'Everyone has been kind.', 'The accident happened yesterday.', 'I think that that is fine.', 'Would he like some tea?', 'My friends and I are ready.', 'What she and I are doing is new.', 'I hope it works.', 'Why does it do that?', 'What did he do?', 'Make it work again.', 'I will need to think about it.', 'How will it work?',
  ];
  it.each(right)('accepts “%s”', text => { expect(checkGrammar(text)).toEqual([]); });
});

describe('coach', () => {
  it('explains topics, defines words and checks sentences', () => {
    expect(coach('Explain the present perfect')).toMatchObject({ kind: 'topic', topicId: 'present-perfect' });
    expect(coach('when do I use since or for?')).toMatchObject({ kind: 'topic', topicId: 'present-perfect' });
    expect(coach('what does reliable mean?')).toMatchObject({ kind: 'word', word: 'reliable' });
    expect(coach('mitigated')).toMatchObject({ kind: 'word', word: 'mitigate' });
    expect(coach('She have a dog')).toMatchObject({ kind: 'corrections' });
    expect(coach('Is this right: “He don’t know”?')).toMatchObject({ kind: 'corrections' });
  });
  it('admits when it cannot help', () => {
    expect(coach('what is the capital of France?').text).toContain('don’t have an answer');
    expect(coach('what does constructor mean?').text).toContain('don’t have an answer');
    expect(coach('').kind).toBe('text');
  });
});

describe('neural model', () => {
  it('predicts higher success on easier items and for stronger learners', async () => {
    const { predict } = await import('../learning/index.js');
    const easy = ITEMS.get('g-a1-1')!, hard = ITEMS.get('g-c2-1')!;
    const s = emptyState();
    expect(predict(s, easy, 'B1', T0)).toBeGreaterThan(predict(s, hard, 'B1', T0) + 0.2);
    expect(predict(s, hard, 'C2', T0)).toBeGreaterThan(predict(s, hard, 'A1', T0) + 0.2);
  });
});

describe('personalisation and placement', () => {
  it('never sends answers to the browser', async () => {
    const { publicItem, BANK } = await import('../learning/index.js');
    for (const item of BANK) {
      const pub = JSON.stringify(publicItem(item, item.type === 'choice' ? [2, 0, 1, 3].slice(0, item.options.length) : []));
      expect(pub).not.toContain('"accept"'); expect(pub).not.toContain('"explain"'); expect(pub).not.toContain('"topic"');
      if (item.type === 'choice') expect(publicItem(item, [1, 2, 0]).options![0]).not.toBe(item.options[0]);
    }
  });
  it('recommends skills that match the learner’s focus', async () => {
    const { recommend } = await import('../learning/index.js');
    expect(recommend(emptyState(), { skill: 'grammar', focus: 'travel' })).toBe('speaking');
    expect(recommend(emptyState(), { skill: 'grammar', focus: 'travel' }, false)).toBe('listening');
    expect(['reading', 'writing']).toContain(recommend(emptyState(), { skill: 'grammar', focus: 'exams' }));
  });
  it('runs a 12-question placement across skills and counts today’s answers', async () => {
    const { placementSkill, summarize } = await import('../learning/index.js');
    const skills = Array.from({ length: 13 }, (_, i) => placementSkill(i, true, true));
    expect(skills.slice(0, 12).every(Boolean)).toBe(true); expect(skills[12]).toBeNull();
    expect(new Set(skills.filter(Boolean)).size).toBe(6);
    expect(placementSkill(10, false, false)).toBeNull();
    let s = emptyState();
    for (let i = 0; i < 3; i++) s = applyAttempt(s, attempt('g-b1-1', '0', T0 + i * 1000))!.state;
    const sum = summarize(s, { name: 'A', firstLanguage: '', level: 'B1', skill: 'grammar', goal: '', focus: 'work', dailyGoal: 20, placed: true }, T0 + 5000);
    expect(sum.today).toBe(3); expect(sum.skills.grammar?.level).toBeDefined();
  });
});

describe('contractions and levels', () => {
  it('accepts short and long forms as the same answer', () => {
    const item = { id: 'x', skill: 'writing' as const, level: 'A1' as const, prompt: '', explain: '', type: 'text' as const, accept: ['They are happy'] };
    expect(grade(item, "They're happy")).toBe(true);
    expect(grade({ ...item, accept: ["She can't have left"] }, 'She cannot have left')).toBe(true);
    expect(grade(item, 'They were happy')).toBe(false);
  });
  it('stays on one level when asked and counts progress to 100%', () => {
    let s = emptyState();
    for (const item of BANK.filter(i => i.level === 'C2' && i.skill === 'grammar')) {
      expect(pickItem(s, { skill: 'grammar', level: 'A1', only: 'C2', now: T0 })!.level).toBe('C2');
      s = applyAttempt(s, attempt(item.id, item.type === 'choice' ? '0' : correctAnswer(item)))!.state;
    }
    expect(levelProgress(s).C2.skills.grammar).toEqual({ done: 7, total: 7 });
    expect(levelProgress(s).A1.done).toBe(0);
  });
});

describe('personal model', () => {
  it('learns from a learner’s own answers and predicts closer to how they really do', () => {
    const items = BANK.filter(i => i.skill === 'grammar' && i.level === 'C2');
    let s = emptyState();
    const before = predict(s, items[0]!, 'A1', T0);
    for (const item of items) s = applyAttempt(s, attempt(item.id, item.type === 'choice' ? '0' : correctAnswer(item)), 'A1')!.state;
    expect(s.personal!.all).toBeGreaterThan(0);
    expect(s.personal!.grammar).toBeGreaterThan(0);
    expect(predict(s, items[0]!, 'A1', T0)).toBeGreaterThan(before);
  });
});

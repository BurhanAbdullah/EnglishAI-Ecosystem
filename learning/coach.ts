import { checkGrammar, type GrammarIssue } from './grammar-check.js';
import { LEXICON, type Word } from './lexicon.js';
import { TOPICS, type Topic } from './topics.js';

export type CoachReply =
  | { kind: 'topic'; text: string; topic: Topic; topicId: string }
  | { kind: 'word'; text: string; word: string; entry: Word }
  | { kind: 'corrections'; text: string; issues: GrammarIssue[] }
  | { kind: 'text'; text: string };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const topicPatterns = Object.entries(TOPICS)
  .flatMap(([id, topic]) => topic.aliases.map(alias => ({ id, alias, re: new RegExp(`\\b${escape(alias)}\\b`) })))
  .sort((a, b) => b.alias.length - a.alias.length);

function findWord(candidate: string): string | null {
  const word = candidate.toLowerCase();
  for (const form of [word, word.replace(/s$/, ''), word.replace(/d$/, ''), word.replace(/ed$/, ''), word.replace(/ing$/, ''), word.replace(/ing$/, 'e'), word.replace(/z(e[ds]?|ing)$/, 's$1')]) {
    if (Object.hasOwn(LEXICON, form)) return form;
  }
  return null;
}

/**
 * Built-in coach: explains a grammar topic, defines a word, or checks a sentence.
 * It recognises fixed patterns and says so when it can't help. It is not a language model.
 */
export function coach(message: string): CoachReply {
  const text = message.trim().slice(0, 2000);
  const lower = text.toLowerCase().replace(/[’‘]/g, "'");
  const asksMeaning = lower.match(/(?:what does|what's|what is|define|meaning of|explain(?: the word)?|use)\s+(?:the (?:word|meaning of)\s+)?["“”']?([a-z-]+)["“”']?(?:\s+mean)?/);
  const quoted = text.match(/["“]([^"”]{3,})["”]/);
  const isQuestionAboutEnglish = /\b(explain|what|when|how|why|difference|use|rule|help|teach|grammar|meaning|define|tell me|practi[cs]e)\b/.test(lower);

  if (quoted && quoted[1]!.includes(' ')) return correct(quoted[1]!);

  if (isQuestionAboutEnglish || lower.split(/\s+/).length <= 4) {
    const hit = topicPatterns.find(p => p.re.test(lower));
    if (hit) {
      const topic = TOPICS[hit.id]!;
      return { kind: 'topic', topicId: hit.id, topic, text: topic.rule };
    }
    const single = /^[a-z-]+\??$/.test(lower) ? lower.replace('?', '') : null;
    for (const candidate of [quoted?.[1], asksMeaning?.[1], single]) {
      const word = candidate ? findWord(candidate) : null;
      if (word) return { kind: 'word', word, entry: LEXICON[word]!, text: `${word}: ${LEXICON[word]!.meaning}` };
    }
  }

  if (text.split(/\s+/).length >= 3) {
    const result = correct(text);
    if (result.kind === 'corrections' || !isQuestionAboutEnglish) return result;
  }
  return { kind: 'text', text: 'I don’t have an answer for that one. I can explain a grammar topic (“explain the present perfect”), define a word (“what does reliable mean?”), or check a sentence you paste here.' };
}

function correct(sentence: string): CoachReply {
  const issues = checkGrammar(sentence);
  if (issues.length) return { kind: 'corrections', issues, text: issues.length === 1 ? 'One thing to fix:' : `${issues.length} things to fix:` };
  return { kind: 'text', text: 'I didn’t spot any of the common mistakes I check for. I only know a set of frequent errors, so ask a teacher if something still feels wrong.' };
}

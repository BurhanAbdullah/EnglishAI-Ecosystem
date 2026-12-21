export interface GrammarIssue { found: string; suggestion: string; why: string; topic?: string }

interface Rule { re: RegExp; fix: (...groups: string[]) => string; why: string; topic?: string }

/*
 * High-precision patterns for common learner errors. A missed mistake is better than
 * "correcting" good English, so each pattern needs a correct sentence that must not
 * match in tests/learning.test.ts.
 */
const PARTICIPLE: Record<string, string> = { went: 'gone', saw: 'seen', did: 'done', ate: 'eaten', wrote: 'written', took: 'taken', gave: 'given', drank: 'drunk', broke: 'broken', forgot: 'forgotten', knew: 'known', spoke: 'spoken', drove: 'driven', chose: 'chosen', began: 'begun', came: 'come' };
const BASE: Record<string, string> = { went: 'go', saw: 'see', ate: 'eat', wrote: 'write', took: 'take', gave: 'give', came: 'come', bought: 'buy', knew: 'know', said: 'say', got: 'get', had: 'have', made: 'make', found: 'find', told: 'tell', thought: 'think', spoke: 'speak', forgot: 'forget', broke: 'break', left: 'leave', wanted: 'want', liked: 'like', worked: 'work', played: 'play', finished: 'finish' };
const THIRD: Record<string, string> = { go: 'goes', do: 'does', have: 'has', like: 'likes', want: 'wants', need: 'needs', work: 'works', live: 'lives', know: 'knows', think: 'thinks', speak: 'speaks', play: 'plays', study: 'studies', eat: 'eats', drink: 'drinks' };
const PAST: Record<string, string> = { go: 'went', see: 'saw', eat: 'ate', buy: 'bought', meet: 'met', come: 'came', make: 'made', take: 'took', have: 'had', visit: 'visited', watch: 'watched', play: 'played', work: 'worked' };
const keys = (o: Record<string, string>) => Object.keys(o).join('|');
const low = (s: string | undefined) => (s ?? '').toLowerCase();

const RULES: Rule[] = [
  { re: /(?<!\b(?:and|or|letter|word|vowel) )\bI (has|is|are)\b/gi, fix: v => `I ${low(v) === 'has' ? 'have' : 'am'}`, why: '“I” takes “have” and “am”.', topic: 'agreement' },
  { re: /(?<!\b(?:and|did|does|do|let|make|makes|made|can|could|will|would|should|must|may|might|if|that|than|see|saw|help|helps|hear|heard|watch|watched)\s)(?<!\band \w+ )\b(he|she|it) (have|do|go|like|want|need|work|live|know|think|speak|play|study|eat|drink)\b/gi, fix: (s, v) => `${s} ${THIRD[low(v)]}`, why: 'In the present simple, he/she/it takes -s.', topic: 'present-simple' },
  { re: /(?<!\band )\b(he|she|it) don[’']?t\b/gi, fix: s => `${s} doesn’t`, why: 'Use “doesn’t” with he, she and it.', topic: 'present-simple' },
  { re: /\b(they|we|you) (was|is|has)\b/gi, fix: (s, v) => `${s} ${{ was: 'were', is: 'are', has: 'have' }[low(v)]}`, why: 'Plural subjects and “you” take were/are/have.', topic: 'agreement' },
  { re: new RegExp(`\\b(did not|didn[’']?t) (${keys(BASE)})\\b`, 'gi'), fix: (a, v) => `${a} ${BASE[low(v)]}`, why: 'After “did not”, use the base form of the verb.', topic: 'past-simple' },
  { re: new RegExp(`\\bdid (you|he|she|they|we|it) (${keys(BASE)})\\b`, 'gi'), fix: (s, v) => `did ${s} ${BASE[low(v)]}`, why: 'After “did”, use the base form of the verb.', topic: 'past-simple' },
  { re: new RegExp(`\\b(have|has|had) (${Object.keys(PARTICIPLE).join('|')})\\b`, 'gi'), fix: (h, v) => `${h} ${PARTICIPLE[low(v)]}`, why: 'After have/has/had, use the past participle.', topic: 'present-perfect' },
  { re: new RegExp(`\\byesterday,? (I|we|they|he|she) (${keys(PAST)})\\b`, 'gi'), fix: (s, v) => `yesterday ${s} ${PAST[low(v)]}`, why: '“Yesterday” is a finished time, so use the past simple.', topic: 'past-simple' },
  { re: /\b(I|we|they|you|he|she) (?:have|has) (?:been |gone |seen |finished |visited |bought |met |done )[^.!?;]*?\b(yesterday|last (?:night|week|month|year)|\w+ (?:days?|weeks?|months?|years?) ago)\b/gi, fix: (_s, t) => `past simple + “${t}”`, why: 'A finished time goes with the past simple, not the present perfect.', topic: 'present-perfect' },
  { re: /\b(I|we|they|he|she) (?:am |are |is )?(live|lives|living|work|works|working|study|studying) (here|there|in \w+|at \w+) since\b/gi, fix: (s, v, p) => `${s} ${/^(he|she)$/i.test(s) ? 'has' : 'have'} ${{ live: 'lived', work: 'worked', stud: 'studied' }[low(v).slice(0, 4)] ?? ({ livi: 'lived' } as Record<string, string>)[low(v).slice(0, 4)] ?? v} ${p} since`, why: '“Since” needs the present perfect for something still true now.', topic: 'present-perfect' },
  { re: /\bmore (better|worse|easier|bigger|smaller|faster|cheaper|older|younger|higher|happier|taller)\b/gi, fix: a => a, why: 'The -er ending already means “more”.', topic: 'comparatives' },
  { re: /\bmost (best|worst|easiest|biggest|fastest|cheapest|oldest|happiest|tallest)\b/gi, fix: a => a, why: 'The -est ending already means “most”.', topic: 'comparatives' },
  { re: /\b(can|could|should|must|will|would|may|might) to (?=\w)/gi, fix: m => `${m} `, why: 'Modal verbs are followed by the base verb without “to”.', topic: 'modals' },
  { re: /\b(could|should|would|must|might) of\b(?! course)/gi, fix: m => `${m} have`, why: 'It sounds like “of”, but the word is “have”.', topic: 'modals' },
  { re: /\b(I|we|they|you|he|she) (am|is|are) agree\b/gi, fix: s => `${s} ${/^(he|she)$/i.test(s) ? 'agrees' : 'agree'}`, why: '“Agree” is a verb, so it doesn’t need “be”.', topic: 'be' },
  { re: /\b(am|is|are|was|were) (knowing|wanting|believing|understanding|needing) (?=\w)/gi, fix: (_b, v) => `the simple form of “${low(v).replace(/ing$/, '').replace(/^believ$/, 'believe')}” `, why: 'State verbs rarely take -ing.', topic: 'present-continuous' },
  { re: /\b(an?) (advice|information|furniture|homework|luggage|equipment|news)\b(?! (?:\w+(?:er|ing|or|ion)|desk|agency|channel|story|report|item|shop|rack|club|assignment)\b)/gi, fix: (_a, n) => `some ${n}`, why: 'This noun is uncountable, so it takes “some”, not “a/an”.', topic: 'countable' },
  { re: /\b(informations|advices|furnitures|homeworks|equipments|luggages|childrens|peoples are)\b/gi, fix: n => ({ informations: 'information', furnitures: 'furniture', homeworks: 'homework', equipments: 'equipment', luggages: 'luggage', advices: 'advice', childrens: 'children', 'peoples are': 'people are' })[low(n)] ?? n, why: 'This noun doesn’t take a plural -s here.', topic: 'countable' },
  { re: /\bmuch (people|friends|books|things|questions|problems|days|times|students|words|mistakes)\b/gi, fix: n => `many ${n}`, why: 'Use “many” with countable plurals.', topic: 'countable' },
  { re: /\ba (apple|egg|hour|umbrella|idea|example|orange|elephant|interesting|important|honest|easy|old|English|American|Indian)\b/g, fix: n => `an ${n}`, why: 'Use “an” before a vowel sound.', topic: 'articles' },
  { re: /\ban (university|European|useful|book|car|house|dog|cat|year|new|good|bad|big|small|one)\b/g, fix: n => `a ${n}`, why: 'Use “a” before a consonant sound.', topic: 'articles' },
  { re: /\b(I[’']m|I am|he is|she is|he[’']s|she[’']s) (student|teacher|doctor|engineer|nurse|lawyer|driver|manager|developer)\b/gi, fix: (s, j) => `${s} ${/^[aeiou]/i.test(j) ? 'an' : 'a'} ${j}`, why: 'Use “a” or “an” before a job or role.', topic: 'articles' },
  { re: /\bdepends? (of|from)\b/gi, fix: () => 'depend on', why: 'The verb “depend” takes “on”.', topic: 'prepositions' },
  { re: /\b(interested|interest) (for|on|about) /gi, fix: () => 'interested in ', why: '“Interested” takes “in”.', topic: 'prepositions' },
  { re: /\bgood in (english|maths?|cooking|sports?|languages|writing|speaking|grammar|tennis|football|cricket)\b/gi, fix: n => `good at ${n}`, why: 'We say “good at” a skill or subject.', topic: 'prepositions' },
  { re: /\bmarried with\b(?! (?:\w+ )?(?:children|kids|a child))/gi, fix: () => 'married to', why: '“Married” takes “to”.', topic: 'prepositions' },
  { re: /\bdiscuss about\b/gi, fix: () => 'discuss', why: '“Discuss” takes its object directly.', topic: 'prepositions' },
  { re: /\b(enjoy|avoid|finish|suggest|deny|mind) to (\w+)\b/gi, fix: (v, x) => `${v} + “${x}” in the -ing form`, why: 'This verb is followed by -ing.', topic: 'gerunds' },
  { re: /\blook(ing)? forward to (see|meet|hear|work|visit|receive)\b/gi, fix: (i, v) => `look${i ?? ''} forward to ${{ see: 'seeing', meet: 'meeting', hear: 'hearing', work: 'working', visit: 'visiting', receive: 'receiving' }[low(v)]}`, why: 'Here “to” is a preposition, so use -ing.', topic: 'gerunds' },
  { re: /\b(want|decided|hope|plan|need|would like|[’']d like) (going|seeing|buying|learning|speaking|doing|working)\b/gi, fix: (a, v) => `${a} to ${low(v).replace(/ing$/, '')}`, why: 'This verb is followed by to + verb.', topic: 'gerunds' },
  { re: /\bif (I|you|he|she|we|they) (?:will|would) (have|go|be|see|know|get|come|find|need)\b(?! (?:so )?kind)/gi, fix: (s, v) => `if ${s} + present or past of “${v}”`, why: 'Keep “will” and “would” out of the if-part.', topic: 'conditionals' },
  { re: /\b(was|were|is) (happened|occurred|died|arrived)\b/gi, fix: (b, v) => low(b) === 'is' ? `has ${v}` : v, why: 'This verb has no object, so it can’t be passive.', topic: 'passive' },
  { re: /\bexplain me\b/gi, fix: () => 'explain to me', why: 'We explain something to someone.', topic: 'prepositions' },
  { re: /\b(do|did|does|doing) a (mistake|decision|appointment)\b/gi, fix: (v, n) => `${({ do: 'make', did: 'made', does: 'makes', doing: 'making' })[low(v)]} a ${n}`, why: `The usual verb with this noun is “make”.` },
  { re: /\bevery (days|weeks|months|years|persons|students|people)\b/gi, fix: n => `every ${({ people: 'person' } as Record<string, string>)[low(n)] ?? low(n).slice(0, -1)}`, why: '“Every” takes a singular noun.', topic: 'agreement' },
  { re: /\b(everyone|everybody|someone|nobody|everything) (are|were|have)\b(?! been)/gi, fix: (s, v) => `${s} ${{ are: 'is', were: 'was', have: 'has' }[low(v)]}`, why: 'These words are grammatically singular.', topic: 'agreement' },
  { re: /\b(there is) (many|several|two|three|four|five|some \w+s)\b/gi, fix: (_t, n) => `there are ${n}`, why: 'Use “there are” with a plural.', topic: 'agreement' },
  { re: /\b(\w+) \1\b(?<!\b(?:had had|that that|very very|really really|no no|bye bye|ha ha|so so|is is))/gi, fix: a => a, why: 'The word is repeated.' },
];

export function checkGrammar(text: string, limit = 5): GrammarIssue[] {
  const issues: Array<GrammarIssue & { index: number; end: number }> = [];
  // Learners' input uses both straight and curly apostrophes; the rules accept either.
  const clean = text.slice(0, 2000).replace(/\s+/g, ' ');
  for (const rule of RULES) {
    for (const match of clean.matchAll(rule.re)) {
      const index = match.index;
      const end = index + match[0].length;
      if (issues.some(i => index < i.end && end > i.index)) continue;
      issues.push({ index, end, found: match[0].trim(), suggestion: rule.fix(...match.slice(1)).trim(), why: rule.why, ...(rule.topic ? { topic: rule.topic } : {}) });
    }
  }
  return issues.sort((a, b) => a.index - b.index).slice(0, limit).map(({ index: _i, end: _e, ...issue }) => issue);
}

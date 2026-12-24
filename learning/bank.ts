import type { Item, Level, Skill } from './types.js';
import { EXTRA } from './bank-extra.js';

/*
 * Practice bank. Rules for editing:
 *  - Item ids come from skill + level + position, and learners' history refers to them.
 *    Append new items to the end of a level's list. Never reorder or delete.
 *  - In choice items the FIRST option is the correct one; the interface shuffles them.
 */
type C = { q: string; o: string[]; e: string; t?: string; p?: string; a?: string };
type T = { q: string; ok: string[]; e: string; t?: string; p?: string; a?: string };
type S = { q: string; say: string; e: string };
type Raw = C | T | S;

const grammar: Record<Level, Raw[]> = {
  A1: [
    { q: 'She ___ a teacher.', o: ['is', 'are', 'am'], e: 'Use “is” with he, she and it.', t: 'be' },
    { q: 'I have ___ apple in my bag.', o: ['an', 'a', 'two'], e: 'Use “an” before a vowel sound.', t: 'articles' },
    { q: 'He ___ coffee every morning.', o: ['drinks', 'drink', 'drinking'], e: 'In the present simple, he/she/it takes -s.', t: 'present-simple' },
    { q: '___ you like football?', o: ['Do', 'Does', 'Are'], e: 'Make present simple questions with do/does. “You” takes “do”.', t: 'present-simple' },
  ],
  A2: [
    { q: 'We ___ to the cinema last night.', o: ['went', 'go', 'have gone'], e: '“Last night” is a finished time, so use the past simple.', t: 'past-simple' },
    { q: 'This book is ___ than that one.', o: ['more interesting', 'most interesting', 'interestinger'], e: 'Long adjectives form the comparative with “more”.', t: 'comparatives' },
    { q: 'Look! It ___.', o: ['is raining', 'rains', 'rain'], e: 'Use the present continuous for something happening now.', t: 'present-continuous' },
    { q: 'There isn’t ___ milk in the fridge.', o: ['any', 'some', 'many'], e: 'Use “any” in negatives. “Many” goes with countable plurals.', t: 'countable' },
  ],
  B1: [
    { q: 'She ___ here since 2022.', o: ['has worked', 'works', 'is working'], e: '“Since” links the past to now, so use the present perfect.', t: 'present-perfect' },
    { q: 'If it rains tomorrow, we ___ at home.', o: ['will stay', 'would stay', 'stayed'], e: 'A real future condition: if + present, will + verb.', t: 'conditionals' },
    { q: 'I ___ dinner when the phone rang.', o: ['was cooking', 'cooked', 'have cooked'], e: 'The longer action in progress takes the past continuous.', t: 'past-continuous' },
    { q: 'The bridge ___ in 1890.', o: ['was built', 'built', 'has built'], e: 'The bridge received the action, so use the passive.', t: 'passive' },
  ],
  B2: [
    { q: 'If I had known, I ___ you.', o: ['would have told', 'would tell', 'will have told'], e: 'An unreal past: if + past perfect, would have + past participle.', t: 'conditionals' },
    { q: 'By next June, she ___ her degree.', o: ['will have finished', 'has finished', 'had finished'], e: '“By” + a future time points to the future perfect.', t: 'future' },
    { q: 'He denied ___ the window.', o: ['breaking', 'to break', 'break'], e: '“Deny” is followed by the -ing form.', t: 'gerunds' },
    { q: 'She asked me where ___.', o: ['I lived', 'did I live', 'do I live'], e: 'Reported questions use statement word order.', t: 'reported-speech' },
  ],
  C1: [
    { q: 'Not only ___ late, but he also forgot the documents.', o: ['did he arrive', 'he arrived', 'he did arrive'], e: 'A negative adverbial at the front triggers inversion.', t: 'inversion' },
    { q: 'I’d rather you ___ smoke in here.', o: ['didn’t', 'don’t', 'won’t'], e: '“Would rather” + a different subject takes a past form.', t: 'subjunctive' },
    { q: 'The committee recommended that the policy ___ revised.', o: ['be', 'is', 'was being'], e: 'After “recommend that”, formal English uses the base form.', t: 'subjunctive' },
    { q: 'She must ___ the message; she hasn’t replied.', o: ['have missed', 'miss', 'had missed'], e: 'Must + have + past participle: a deduction about the past.', t: 'modals' },
  ],
  C2: [
    { q: 'Little ___ that the decision would change everything.', o: ['did they realise', 'they realised', 'they did realise'], e: '“Little” at the front is negative in meaning and triggers inversion.', t: 'inversion' },
    { q: '___ for your help, I would have failed.', o: ['Had it not been', 'If it was not', 'Were it not being'], e: '“Had it not been for” is the inverted form of “if it had not been for”.', t: 'conditionals' },
    { q: 'What the report fails to mention ___ the cost.', o: ['is', 'are', 'being'], e: 'A “what” clause used as the subject here takes a singular verb.', t: 'cleft' },
    { q: 'Try ___ I might, I couldn’t open the jar.', o: ['as', 'however', 'although'], e: '“Try as I might” means “however hard I tried”.' },
  ],
};

const vocabulary: Record<Level, Raw[]> = {
  A1: [
    { q: 'Which word is a colour?', o: ['green', 'chair', 'happy'], e: 'Green is a colour.' },
    { q: 'You sleep in a ___.', o: ['bed', 'bath', 'bus'], e: 'A bed is for sleeping.' },
    { q: 'What is the opposite of “hot”?', o: ['cold', 'warm', 'old'], e: 'Hot and cold are opposites.' },
    { q: 'My mother’s brother is my ___.', o: ['uncle', 'cousin', 'nephew'], e: 'Your parent’s brother is your uncle.' },
  ],
  A2: [
    { q: 'Can you ___ me your pen for a minute?', o: ['lend', 'borrow', 'owe'], e: 'You lend something to someone. They borrow it from you.' },
    { q: 'I need to ___ an appointment with the dentist.', o: ['make', 'do', 'build'], e: 'The collocation is “make an appointment”.' },
    { q: 'What is the closest meaning of “tiny”?', o: ['very small', 'very loud', 'very old'], e: 'Tiny means very small.' },
    { q: 'The train was ___, so we waited for an hour.', o: ['delayed', 'early', 'empty'], e: 'Delayed means later than planned.' },
  ],
  B1: [
    { q: 'What does “reliable” mean?', o: ['able to be trusted', 'easily broken', 'very expensive'], e: 'A reliable person or thing does what you expect.' },
    { q: 'They had to ___ off the match because of the snow.', o: ['call', 'turn', 'take'], e: '“Call off” means cancel.' },
    { q: 'She ___ a decision after a long discussion.', o: ['made', 'did', 'had'], e: 'The collocation is “make a decision”.' },
    { q: 'What is the closest meaning of “gradually”?', o: ['slowly, over time', 'all at once', 'very rarely'], e: 'Gradually describes change in small steps.' },
  ],
  B2: [
    { q: 'What is the closest meaning of “substantial”?', o: ['large or important', 'hidden', 'uncertain'], e: 'Substantial means large in size, value or importance.' },
    { q: 'The evidence was ___ enough to convince the jury.', o: ['compelling', 'compulsory', 'complimentary'], e: 'Compelling evidence strongly persuades people.' },
    { q: 'New filters helped to ___ the effects of the pollution.', o: ['mitigate', 'meditate', 'migrate'], e: 'To mitigate is to make something less severe.' },
    { q: 'What does “to take something for granted” mean?', o: ['to fail to appreciate it', 'to steal it', 'to pay for it'], e: 'You stop noticing its value because you expect it to be there.' },
  ],
  C1: [
    { q: 'What is the closest meaning of “ubiquitous”?', o: ['found everywhere', 'extremely rare', 'out of date'], e: 'Something ubiquitous seems to be everywhere.' },
    { q: 'Her explanation was so ___ that everyone understood at once.', o: ['lucid', 'convoluted', 'tentative'], e: 'Lucid means clear and easy to understand.' },
    { q: 'The two accounts are ___: they cannot both be true.', o: ['contradictory', 'complementary', 'comparable'], e: 'Contradictory statements conflict with each other.' },
    { q: 'To “exacerbate” a problem is to ___.', o: ['make it worse', 'solve it', 'ignore it'], e: 'Exacerbate means to make a bad situation worse.' },
  ],
  C2: [
    { q: 'A “perfunctory” apology is ___.', o: ['given without real care', 'long and emotional', 'offered in writing'], e: 'Perfunctory means done as a routine, with little interest.' },
    { q: 'What is the closest meaning of “to equivocate”?', o: ['to avoid giving a clear answer', 'to treat people equally', 'to argue loudly'], e: 'Someone who equivocates uses vague language on purpose.' },
    { q: 'His ___ remarks offended nobody, because nobody understood them.', o: ['abstruse', 'trenchant', 'blunt'], e: 'Abstruse means difficult to understand.' },
    { q: 'An “inveterate” traveller is someone who ___.', o: ['has the long-standing habit of travelling', 'dislikes travelling', 'travels only for work'], e: 'Inveterate describes a habit that is firmly established.' },
  ],
};

const reading: Record<Level, Raw[]> = {
  A1: [
    { p: 'Tom lives in London. He has a small dog. Every day he walks the dog in the park.', q: 'Where does Tom walk his dog?', o: ['In the park', 'At the beach', 'At school'], e: 'The last sentence says “in the park”.' },
    { p: 'The shop opens at 9 a.m. and closes at 5 p.m. It is closed on Sunday.', q: 'When can you visit the shop?', o: ['On Monday at 10 a.m.', 'On Sunday at 10 a.m.', 'On Monday at 7 p.m.'], e: 'It is open from 9 to 5, but not on Sunday.' },
    { p: 'Anna likes tea, but she does not like coffee. Her brother likes coffee.', q: 'Who likes coffee?', o: ['Anna’s brother', 'Anna', 'Anna and her brother'], e: 'Anna does not like coffee. Her brother does.' },
    { p: 'It is cold today. Please bring your coat and hat.', q: 'Why do you need a coat?', o: ['Because it is cold', 'Because it is dark', 'Because it is sunny'], e: 'The first sentence gives the reason.' },
  ],
  A2: [
    { p: 'We are sorry, but the swimming pool is closed this week for repairs. It will open again next Monday.', q: 'Why is the pool closed?', o: ['It is being repaired.', 'It is too cold.', 'It is a holiday.'], e: '“For repairs” gives the reason.' },
    { p: 'Maria wanted to take the bus, but she missed it. She didn’t have enough money for a taxi, so she walked to work.', q: 'How did Maria get to work?', o: ['On foot', 'By bus', 'By taxi'], e: 'She missed the bus, could not pay for a taxi, and walked.' },
    { p: 'Hi Sam, I can’t meet you at six because I’m working late. Is seven OK? Ben', q: 'What does Ben want to do?', o: ['Meet later', 'Cancel the meeting', 'Meet at work'], e: 'He suggests seven instead of six.' },
    { p: 'Children under 12 must be with an adult. Tickets are free for children under 5.', q: 'Who does not need to pay?', o: ['A four-year-old', 'A ten-year-old', 'An adult with a child'], e: 'Only children under 5 enter free.' },
  ],
  B1: [
    { p: 'Although the hotel was some distance from the centre, its quiet garden and friendly staff made up for the longer journey.', q: 'What does the writer think of the hotel?', o: ['It was worth the distance.', 'It was too far away.', 'It was noisy but friendly.'], e: '“Made up for” means the good points balanced the bad one.' },
    { p: 'The new policy was introduced gradually, starting with two schools in March and reaching all forty by December.', q: 'How was the policy introduced?', o: ['In stages', 'In every school at once', 'Only in two schools'], e: 'It started with two schools and grew to forty.' },
    { p: 'Many people believe that cold weather causes colds. In fact, colds are caused by viruses, which spread more easily when people stay indoors together.', q: 'Why are colds more common in cold weather, according to the text?', o: ['People spend more time together indoors.', 'Low temperatures create viruses.', 'People wear the wrong clothes.'], e: 'The text links the spread of viruses to people staying indoors together.' },
    { p: 'Entries must reach us by 30 April. Late entries will not be considered, whatever the reason.', q: 'What happens to an entry that arrives on 2 May?', o: ['It is rejected.', 'It is accepted if there is a good reason.', 'It is kept for next year.'], e: '“Whatever the reason” means there are no exceptions.' },
  ],
  B2: [
    { p: 'The study found that people who slept less than six hours a night made more errors. However, as the authors point out, stress may explain both the short sleep and the mistakes.', q: 'What do the authors warn about?', o: ['Another factor could be responsible.', 'The participants slept too much.', 'Errors cause poor sleep.'], e: 'Stress could cause both, so the link does not prove that short sleep causes errors.' },
    { p: 'Critics praised the film’s photography, while saying rather less about its plot.', q: 'What is implied about the plot?', o: ['It was not very impressive.', 'It was the best part of the film.', 'It was based on a true story.'], e: 'Saying “rather less” hints politely that the plot was weak.' },
    { p: 'The company insists that the job cuts are unrelated to last month’s merger. Few of its employees seem convinced.', q: 'What do most employees appear to believe?', o: ['The merger led to the job cuts.', 'The merger will be cancelled.', 'No jobs will be cut.'], e: 'Few are convinced by the denial, so most suspect a link.' },
    { p: 'Remote work has clear benefits, but it is no cure-all. Teams that communicated badly in the office tend to communicate badly online.', q: 'What is the writer’s main point?', o: ['Remote work does not fix existing problems.', 'Remote work should be stopped.', 'Offices improve communication.'], e: '“No cure-all” means it does not solve everything.' },
  ],
  C1: [
    { p: 'Far from settling the debate, the new findings have merely shifted its terms: the question is no longer whether the effect exists, but how much it matters.', q: 'What have the findings done?', o: ['Changed what people disagree about', 'Ended the disagreement', 'Shown that the effect does not exist'], e: 'The effect is now accepted, but its importance is disputed.' },
    { p: 'The minister’s statement was notable chiefly for what it omitted.', q: 'What does the writer suggest?', o: ['The minister avoided something important.', 'The statement was admirably short.', 'The statement was full of errors.'], e: 'Attention is drawn to what was left out.' },
    { p: 'To call the reform a failure would be premature; to call it a success would be generous.', q: 'What is the writer’s view of the reform so far?', o: ['Doubtful, but undecided', 'Strongly positive', 'Completely negative'], e: 'It is too early to condemn it, yet praise is not deserved either.' },
    { p: 'Her early novels wear their influences openly; in the later work, those same influences have been so thoroughly absorbed that they are felt rather than seen.', q: 'How did her later novels change?', o: ['Their influences became less obvious.', 'They had no influences.', 'They copied other writers more directly.'], e: '“Felt rather than seen” means the influences are present but subtle.' },
  ],
  C2: [
    { p: 'That the theory has survived so long is a tribute less to its explanatory power than to the reluctance of its adherents to test it.', q: 'Why has the theory survived, in the writer’s view?', o: ['Its supporters avoid putting it to the test.', 'It explains the facts very well.', 'Its critics have lost interest.'], e: '“Less to A than to B” makes B, the reluctance to test it, the main reason.' },
    { p: 'The biography is scrupulous to a fault: no laundry list goes unquoted, and the man himself is rarely glimpsed behind the documents.', q: 'What is the criticism?', o: ['The detail hides the person.', 'The research is careless.', 'The book is too short.'], e: '“To a fault” means the careful detail has become a weakness.' },
    { p: 'One hesitates to accuse the author of irony, if only because the alternative is so much worse.', q: 'What does the writer imply about the author?', o: ['The author may have been foolishly serious.', 'The author is famous for jokes.', 'The author has been accused unfairly.'], e: 'If the text is not ironic, the author meant it seriously, which would be worse.' },
    { p: 'The treaty’s ambiguity, so often lamented by lawyers, was precisely what permitted both sides to sign it.', q: 'What was the effect of the ambiguity?', o: ['It made agreement possible.', 'It stopped either side from signing.', 'It was corrected by lawyers.'], e: 'The vagueness let each side accept the text.' },
  ],
};

const writing: Record<Level, Raw[]> = {
  A1: [
    { q: 'Which sentence is correct?', o: ['My name is Ali.', 'my name is ali', 'My name Is Ali'], e: 'Start sentences and names with a capital letter, and finish with a full stop.' },
    { q: 'Correct the mistake: “She have a car.”', ok: ['She has a car'], e: 'She takes “has”.', t: 'agreement' },
    { q: 'Put the words in order to make a statement: is / this / house / my', ok: ['This is my house'], e: 'Statement order is subject + verb + the rest.' },
    { q: 'Correct the mistake: “I am student.”', ok: ['I am a student', "I'm a student"], e: 'Use “a” or “an” before a job or role.', t: 'articles' },
  ],
  A2: [
    { q: 'Join the sentences with “because”: “I was tired. I went to bed.” Start with “I went”.', ok: ['I went to bed because I was tired'], e: '“Because” comes before the reason.' },
    { q: 'Correct the mistake: “Yesterday I go to the market.”', ok: ['Yesterday I went to the market', 'I went to the market yesterday'], e: '“Yesterday” needs the past simple.', t: 'past-simple' },
    { q: 'Which is the best way to end an email to a friend?', o: ['See you soon,', 'Yours faithfully,', 'To whom it may concern,'], e: '“Yours faithfully” is very formal, and “To whom it may concern” opens a letter.' },
    { q: 'Which sentence uses commas correctly?', o: ['I bought eggs, milk and bread.', 'I, bought eggs milk, and bread.', 'I bought, eggs milk and bread.'], e: 'Commas separate the items in a list.' },
  ],
  B1: [
    { q: 'Correct the mistake: “He has finished his work yesterday.”', ok: ['He finished his work yesterday', 'Yesterday he finished his work'], e: 'A finished time such as “yesterday” takes the past simple.', t: 'present-perfect' },
    { q: 'Which word best introduces a contrast? “The flat is small. ___, it is very comfortable.”', o: ['However', 'Therefore', 'Moreover'], e: '“However” signals a contrast.' },
    { q: 'Rewrite using “unless”: “If you don’t hurry, you will be late.” Start with “Unless”.', ok: ['Unless you hurry, you will be late', "Unless you hurry, you'll be late"], e: '“Unless” means “if … not”, so the verb is positive.', t: 'conditionals' },
    { q: 'Which opening suits a formal email to someone you don’t know?', o: ['Dear Sir or Madam,', 'Hey there!', 'What’s up?'], e: 'The other two are informal.' },
  ],
  B2: [
    { q: 'Make this concise: “Due to the fact that the results were unclear, we repeated the test.” Start with “Because”.', ok: ['Because the results were unclear, we repeated the test'], e: '“Because” replaces five words without losing meaning.' },
    { q: 'Rewrite in the passive: “They cancelled the concert.”', ok: ['The concert was cancelled', 'The concert was canceled', 'The concert was cancelled by them'], e: 'Object + was/were + past participle.', t: 'passive' },
    { q: 'Which sentence suits an academic essay?', o: ['The findings suggest a link between the two variables.', 'The findings are super interesting, you know.', 'I guess the two things are sort of linked.'], e: 'Academic style is precise, neutral and careful.' },
    { q: 'Which sentence is punctuated correctly?', o: ['The test failed; we tried again.', 'The test failed, we tried again.', 'The test failed we tried again.'], e: 'Two full sentences need a full stop, a semicolon or a linking word.' },
  ],
  C1: [
    { q: 'Which sentence hedges the claim appropriately?', o: ['These results may indicate a wider trend.', 'These results prove everything.', 'These results are obviously a trend.'], e: '“May indicate” matches the strength of the claim to the evidence.' },
    { q: 'Rewrite with inversion: “I have never seen such a mess.” Start with “Never”.', ok: ['Never have I seen such a mess'], e: 'Never + auxiliary + subject + verb.', t: 'inversion' },
    { q: 'Which sentence has parallel structure?', o: ['The job involves planning, writing and presenting.', 'The job involves planning, to write and presentations.', 'The job involves to plan, writing and you present.'], e: 'Items in a list should share one grammatical form.' },
    { q: 'Which sentence avoids a dangling modifier?', o: ['Walking home, I was caught in the rain.', 'Walking home, the rain caught me.', 'Walking home, my umbrella broke.'], e: 'The person who is walking must be the subject of the main clause.' },
  ],
  C2: [
    { q: 'Rewrite with “Were”: “If I were in charge, I would refuse.” Start with “Were I”.', ok: ['Were I in charge, I would refuse', "Were I in charge, I'd refuse"], e: 'Formal conditionals can drop “if” and invert the subject and verb.', t: 'conditionals' },
    { q: 'Which revision best removes the nominalisations? “The implementation of the plan was carried out by the team.”', o: ['The team implemented the plan.', 'Implementation of the plan was done by the team.', 'The carrying out of the plan was by the team.'], e: 'A strong verb replaces the noun and the empty verb.' },
    { q: 'Which sentence uses “whom” correctly?', o: ['The candidate whom we interviewed was excellent.', 'The candidate whom arrived first was excellent.', 'Whom is the best candidate?'], e: '“Whom” is an object: we interviewed whom.', t: 'relative-clauses' },
    { q: 'Which sentence keeps a neutral academic stance?', o: ['Opponents contend that the measure is costly.', 'Opponents whine that the measure is costly.', 'Opponents rightly see that the measure is costly.'], e: '“Contend” reports the view without judging it.' },
  ],
};

const speaking: Record<Level, Raw[]> = {
  A1: [
    { q: 'Someone says, “Nice to meet you.” What do you say?', o: ['Nice to meet you too.', 'You’re welcome.', 'I’m fine, goodbye.'], e: 'Repeat the greeting with “too”.' },
    { q: 'You want some water in a café. What do you say?', o: ['Can I have some water, please?', 'Give water.', 'You have water me?'], e: '“Can I have …, please?” is simple and polite.' },
    { q: 'Say this sentence aloud.', say: 'Hello, my name is Sam and I live in a small town.', e: 'Join the words smoothly: “name is” sounds like “name-iz”.' },
    { q: 'You did not hear someone. What do you say?', o: ['Sorry, can you say that again?', 'No.', 'Stop talking.'], e: 'This asks for repetition politely.' },
  ],
  A2: [
    { q: 'A friend says, “I passed my exam!” What do you say?', o: ['Congratulations!', 'What a pity!', 'Never mind.'], e: 'Congratulations is for good news.' },
    { q: 'How do you politely say no to an invitation?', o: ['I’d love to, but I’m busy that day.', 'No, I don’t want.', 'It sounds boring.'], e: 'Show interest first, then give a short reason.' },
    { q: 'Say this sentence aloud.', say: 'Could you tell me how to get to the train station?', e: 'Let your voice fall gently at the end of this longer question.' },
    { q: 'You want to ask about price. What do you say?', o: ['How much does this cost?', 'How many is this?', 'What price has?'], e: 'Use “how much” for prices.' },
  ],
  B1: [
    { q: 'Which is a polite way to ask for clarification?', o: ['Could you explain what you mean by that?', 'What?', 'That makes no sense.'], e: '“Could you …” softens the request.' },
    { q: 'You want to make a suggestion. What do you say?', o: ['How about meeting on Friday?', 'How about to meet on Friday?', 'You meet on Friday.'], e: '“How about” is followed by -ing.', t: 'gerunds' },
    { q: 'Say this sentence aloud.', say: 'I have been learning English for three years, and I really enjoy it.', e: 'Stress the content words: learning, English, three, years, really, enjoy.' },
    { q: 'How can you politely interrupt?', o: ['Sorry to interrupt, but may I add something?', 'Stop for a second.', 'Let me talk now.'], e: 'Apologise briefly, then ask permission.' },
  ],
  B2: [
    { q: 'Which is best for disagreeing in a meeting?', o: ['I see your point; however, I have a different view.', 'You’re wrong.', 'That’s nonsense.'], e: 'Acknowledge the other view before giving yours.' },
    { q: 'You need time to think in an interview. What do you say?', o: ['That’s a good question. Let me think for a moment.', 'I don’t know, next question.', 'Why are you asking that?'], e: 'This buys time and sounds confident.' },
    { q: 'Say this sentence aloud.', say: 'Although the project took longer than expected, the results were worth the effort.', e: 'Pause briefly after “expected” to mark the end of the first clause.' },
    { q: 'Which phrase introduces an example?', o: ['To give you an idea, …', 'On the contrary, …', 'All in all, …'], e: '“On the contrary” contrasts, and “all in all” concludes.' },
  ],
  C1: [
    { q: 'Which is the most tactful way to criticise a colleague’s draft?', o: ['I wonder whether the opening could be a little clearer.', 'The opening is bad.', 'Nobody will understand this.'], e: '“I wonder whether” and “a little” soften the criticism.' },
    { q: 'A discussion has drifted off topic. What do you say?', o: ['If I could bring us back to the main question …', 'You are all off topic.', 'This is pointless.'], e: 'It redirects the group without blaming anyone.' },
    { q: 'Say this sentence aloud.', say: 'What surprised me most was not the cost itself but how quickly it had increased.', e: 'Stress the contrast: “not the COST itself but how QUICKLY”.' },
    { q: 'Which phrase concedes a point?', o: ['Admittedly, the cost is high.', 'Consequently, the cost is high.', 'Likewise, the cost is high.'], e: '“Admittedly” accepts a point that weakens your argument.' },
  ],
  C2: [
    { q: '“With all due respect, …” usually introduces ___.', o: ['a disagreement', 'a compliment', 'a summary'], e: 'It is a formal signal that disagreement is coming.' },
    { q: 'A speaker says, “That’s certainly one way of looking at it.” What is usually meant?', o: ['They are not convinced.', 'They fully agree.', 'They did not hear.'], e: 'The phrase is often a polite way to show doubt.' },
    { q: 'Say this sentence aloud.', say: 'Had we anticipated the consequences, we would scarcely have proceeded so hastily.', e: 'Keep the weak forms light: “would have” becomes “would’ve”.' },
    { q: 'Which response sidesteps a question most diplomatically?', o: ['I’d prefer not to speculate on that at this stage.', 'No comment, go away.', 'I forgot.'], e: 'It declines clearly while staying courteous.' },
  ],
};

const listening: Record<Level, Raw[]> = {
  A1: [
    { a: 'The bus leaves at half past eight.', q: 'What time does the bus leave?', o: ['8:30', '8:15', '7:30'], e: '“Half past eight” is 8:30.' },
    { a: 'I have two sisters and one brother.', q: 'How many sisters does the speaker have?', o: ['Two', 'One', 'Three'], e: 'The speaker says “two sisters”.' },
    { a: 'My phone is on the table.', q: 'Listen and type the sentence.', ok: ['My phone is on the table'], e: 'Notice how “is on” runs together.' },
    { a: 'It is sunny today, but it was rainy yesterday.', q: 'What is the weather like today?', o: ['Sunny', 'Rainy', 'Snowy'], e: 'Rain was yesterday.' },
  ],
  A2: [
    { a: 'Turn left at the bank. The library is opposite the post office.', q: 'Where is the library?', o: ['Opposite the post office', 'Next to the bank', 'Behind the post office'], e: '“Opposite” means facing it, on the other side.' },
    { a: 'She usually gets up at seven o’clock.', q: 'Listen and type the sentence. Write the number as a word.', ok: ["She usually gets up at seven o'clock", 'She usually gets up at seven oclock', 'She usually gets up at 7 o\'clock'], e: '“Gets up at” is spoken as one smooth group.' },
    { a: 'I wanted the blue shirt, but they only had it in green, so I didn’t buy anything.', q: 'What did the speaker buy?', o: ['Nothing', 'A blue shirt', 'A green shirt'], e: '“I didn’t buy anything” is the key phrase.' },
    { a: 'The film starts at quarter to nine, so let’s meet at eight.', q: 'What time does the film start?', o: ['8:45', '9:15', '8:00'], e: '“Quarter to nine” is 8:45.' },
  ],
  B1: [
    { a: 'I’ll get back to you as soon as I’ve spoken to my manager.', q: 'What will the speaker do?', o: ['Contact you later', 'Leave the company', 'Return your book'], e: '“Get back to you” means reply later.' },
    { a: 'We were going to drive, but the car broke down, so we ended up taking the train.', q: 'How did they travel?', o: ['By train', 'By car', 'They stayed at home'], e: '“Ended up” introduces what finally happened.' },
    { a: 'I should have called you earlier.', q: 'Listen and type the sentence.', ok: ['I should have called you earlier', "I should've called you earlier"], e: '“Should have” sounds like “should-uv” in fast speech.' },
    { a: 'Let me think it over and let you know on Monday.', q: 'What has the speaker decided?', o: ['Nothing yet', 'To accept', 'To refuse'], e: '“Think it over” means consider it before deciding.' },
  ],
  B2: [
    { a: 'It’s not that I dislike the idea. I just don’t think we can afford it.', q: 'What is the speaker’s objection?', o: ['The cost', 'The idea itself', 'The timing'], e: 'The second sentence gives the real reason.' },
    { a: 'You could have told me the meeting was cancelled before I drove all the way here.', q: 'How does the speaker feel?', o: ['Annoyed', 'Grateful', 'Excited'], e: '“You could have told me” is a complaint here.' },
    { a: 'They might not have received the invitation.', q: 'Listen and type the sentence.', ok: ['They might not have received the invitation', "They mightn't have received the invitation"], e: '“Might not have” is often reduced to “might-not-uv”.' },
    { a: 'Sales fell in spring, recovered over the summer, and have held steady since.', q: 'What has happened since the summer?', o: ['Sales have stayed about the same.', 'Sales have fallen.', 'Sales have risen sharply.'], e: '“Held steady” means did not change much.' },
  ],
  C1: [
    { a: 'I wouldn’t go so far as to call it a disaster, but I’m in no hurry to repeat it.', q: 'What did the speaker think of the experience?', o: ['It went rather badly.', 'It was excellent.', 'It was a complete disaster.'], e: 'The speaker stops short of “disaster” but clearly disliked it.' },
    { a: 'The proposal is sound in principle. My concern is whether it will survive contact with reality.', q: 'What does the speaker doubt?', o: ['Whether it will work in practice', 'Whether the theory is right', 'Whether anyone wrote it down'], e: '“Sound in principle” accepts the theory. The worry is about practice.' },
    { a: 'Hardly had we arrived when it began to rain.', q: 'Listen and type the sentence.', ok: ['Hardly had we arrived when it began to rain'], e: '“Hardly had we” is an inverted form.', t: 'inversion' },
    { a: 'She’s nothing if not persistent.', q: 'What does the speaker mean?', o: ['She is very persistent.', 'She is not persistent.', 'She has nothing.'], e: '“Nothing if not X” means “extremely X”.' },
  ],
  C2: [
    { a: 'He was economical with the truth, shall we say.', q: 'What does the speaker mean?', o: ['He was not fully honest.', 'He spoke briefly and clearly.', 'He was careful with money.'], e: '“Economical with the truth” is an ironic way to say someone misled people.' },
    { a: 'I can’t say I was bowled over, though I gather I’m in the minority.', q: 'What do we learn?', o: ['Most people were more impressed than the speaker.', 'The speaker loved it.', 'Nobody enjoyed it.'], e: 'Not “bowled over” means unimpressed. Being in the minority means others liked it.' },
    { a: 'Were it up to me, we would have left hours ago.', q: 'Listen and type the sentence.', ok: ['Were it up to me, we would have left hours ago', "Were it up to me, we'd have left hours ago"], e: '“Were it up to me” means “if it were up to me”.', t: 'conditionals' },
    { a: 'The minister stopped short of ruling it out.', q: 'What did the minister do?', o: ['Left the possibility open', 'Rejected the idea completely', 'Promised to do it'], e: '“Stop short of” means not going as far as doing something.' },
  ],
};

const source: Record<Skill, Record<Level, Raw[]>> = { grammar, vocabulary, reading, writing, speaking, listening };

function expand(): Item[] {
  const out: Item[] = [];
  for (const [skill, byLevel] of Object.entries(source) as Array<[Skill, Record<Level, Raw[]>]>) {
    for (const [level, list] of Object.entries(byLevel) as Array<[Level, Raw[]]>) {
      [...list, ...(EXTRA[skill][level] as Raw[])].forEach((raw, index) => {
        const base = {
          id: `${skill[0]}${skill === 'writing' ? 'r' : ''}-${level.toLowerCase()}-${index + 1}`,
          skill, level, prompt: raw.q, explain: raw.e,
          ...('t' in raw && raw.t ? { topic: raw.t } : {}),
          ...('p' in raw && raw.p ? { passage: raw.p } : {}),
          ...('a' in raw && raw.a ? { audio: raw.a } : {}),
        };
        if ('o' in raw) out.push({ ...base, type: 'choice', options: raw.o });
        else if ('ok' in raw) out.push({ ...base, type: 'text', accept: raw.ok });
        else out.push({ ...base, type: 'speak', say: raw.say });
      });
    }
  }
  return out;
}

export const BANK: readonly Item[] = expand();
export const ITEMS: ReadonlyMap<string, Item> = new Map(BANK.map(item => [item.id, item]));

/* Second set of practice items. Same rules as bank.ts: append only; the first option is correct. */
type C = { q: string; o: string[]; e: string; t?: string; p?: string; a?: string };
type T = { q: string; ok: string[]; e: string; t?: string; p?: string; a?: string };
type S = { q: string; say: string; e: string };
export type Raw = C | T | S;
type ByLevel = Record<'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2', Raw[]>;

export const EXTRA: Record<'grammar' | 'vocabulary' | 'reading' | 'writing' | 'speaking' | 'listening', ByLevel> = {
  grammar: {
    A1: [
      { q: 'They ___ my friends.', o: ['are', 'is', 'am'], e: 'Use “are” with they.', t: 'be' },
      { q: 'The keys are ___ the table.', o: ['on', 'at', 'of'], e: 'Use “on” for a surface.', t: 'prepositions' },
      { q: 'She ___ not like fish.', o: ['does', 'do', 'is'], e: 'Make the present simple negative with does not for he/she/it.', t: 'present-simple' },
    ],
    A2: [
      { q: 'Did you ___ the film?', o: ['enjoy', 'enjoyed', 'enjoying'], e: 'After “did”, use the base verb.', t: 'past-simple' },
      { q: 'How ___ sugar do you want?', o: ['much', 'many', 'few'], e: 'Sugar is uncountable, so use “much”.', t: 'countable' },
      { q: 'This is the ___ day of my life!', o: ['best', 'better', 'most good'], e: 'The superlative of “good” is “best”.', t: 'comparatives' },
    ],
    B1: [
      { q: 'You ___ wear a seatbelt. It’s the law.', o: ['have to', 'don’t have to', 'might'], e: '“Have to” expresses a rule or obligation.', t: 'modals' },
      { q: 'I’m used to ___ up early.', o: ['getting', 'get', 'got'], e: '“Be used to” is followed by -ing.', t: 'gerunds' },
      { q: 'The man ___ car was stolen called the police.', o: ['whose', 'who', 'which'], e: '“Whose” shows possession.', t: 'relative-clauses' },
    ],
    B2: [
      { q: 'When I arrived, the meeting ___.', o: ['had already started', 'already started', 'has already started'], e: 'The meeting started before I arrived: past perfect.', t: 'past-perfect' },
      { q: 'I wish I ___ more time to travel.', o: ['had', 'have', 'will have'], e: 'Use a past form after “wish” for the present.', t: 'subjunctive' },
      { q: 'The report ___ by Friday.', o: ['must be finished', 'must finish', 'must be finishing'], e: 'The report receives the action, so use a passive modal.', t: 'passive' },
    ],
    C1: [
      { q: 'Only when the results came in ___ the scale of the problem.', o: ['did we understand', 'we understood', 'we did understand'], e: '“Only when” at the front triggers inversion in the main clause.', t: 'inversion' },
      { q: 'It’s high time we ___ a decision.', o: ['made', 'make', 'will make'], e: '“It’s high time” is followed by a past form.', t: 'subjunctive' },
      { q: 'Had I known about the strike, I ___ a different route.', o: ['would have taken', 'would take', 'had taken'], e: 'An inverted third conditional: had + subject + past participle, would have done.', t: 'conditionals' },
    ],
    C2: [
      { q: 'So ___ the storm that the flights were cancelled.', o: ['severe was', 'severe it was', 'was severe'], e: '“So + adjective” at the front triggers inversion.', t: 'inversion' },
      { q: 'It was not until midnight ___ the guests left.', o: ['that', 'when', 'which'], e: 'The cleft “It was not until … that …” emphasises the time.', t: 'cleft' },
      { q: 'Should you ___ any difficulty, please contact us.', o: ['encounter', 'encountered', 'to encounter'], e: '“Should you” replaces “if you” and takes the base verb.', t: 'conditionals' },
    ],
  },
  vocabulary: {
    A1: [
      { q: 'You read a ___.', o: ['book', 'chair', 'apple'], e: 'You read a book.' },
      { q: 'Which word is a day of the week?', o: ['Tuesday', 'July', 'Winter'], e: 'Tuesday is a day. July is a month and winter is a season.' },
      { q: 'What is the opposite of “big”?', o: ['small', 'tall', 'long'], e: 'Big and small are opposites.' },
    ],
    A2: [
      { q: 'Please ___ off your shoes before you come in.', o: ['take', 'put', 'make'], e: '“Take off” means remove clothes or shoes.' },
      { q: 'What is the closest meaning of “angry”?', o: ['very annoyed', 'very tired', 'very hungry'], e: 'Angry means strongly annoyed.' },
      { q: 'I’m going to ___ a photo of the beach.', o: ['take', 'do', 'make'], e: 'The collocation is “take a photo”.' },
    ],
    B1: [
      { q: 'Prices have ___ by ten percent this year.', o: ['risen', 'raised', 'grown up'], e: '“Rise” has no object. “Raise” needs one: they raised prices.' },
      { q: 'What does “look forward to” mean?', o: ['to feel happy about something coming', 'to look in front of you', 'to remember something'], e: 'You look forward to something you expect to enjoy.' },
      { q: 'He ___ his keys and couldn’t get into the house.', o: ['lost', 'missed', 'forgot about'], e: 'You lose an object you can’t find. You miss a bus or a person.' },
    ],
    B2: [
      { q: 'What is the closest meaning of “reluctant”?', o: ['unwilling', 'unable', 'unaware'], e: 'Reluctant means not wanting to do something.' },
      { q: 'The government plans to ___ a new tax on sugar.', o: ['impose', 'expose', 'propose to'], e: 'Authorities impose a tax or rule.' },
      { q: 'What does it mean to “come up with” an idea?', o: ['to think of it', 'to reject it', 'to copy it'], e: '“Come up with” means produce or suggest.' },
    ],
    C1: [
      { q: 'What is the closest meaning of “meticulous”?', o: ['very careful with details', 'very quick', 'very generous'], e: 'Meticulous work pays attention to every detail.' },
      { q: 'The new evidence ___ doubt on his story.', o: ['casts', 'throws up', 'makes'], e: 'The collocation is “cast doubt on”.' },
      { q: 'A “contentious” issue is one that ___.', o: ['causes disagreement', 'everyone accepts', 'is easily solved'], e: 'Contentious means likely to cause argument.' },
    ],
    C2: [
      { q: 'What is the closest meaning of “ephemeral”?', o: ['lasting a very short time', 'very large', 'hard to describe'], e: 'Ephemeral things are short-lived.' },
      { q: 'His “magnanimous” response surprised his rivals. It was ___.', o: ['generous and forgiving', 'angry and bitter', 'long and detailed'], e: 'Magnanimous means generous, especially towards a rival.' },
      { q: 'To “obfuscate” is to ___.', o: ['make something deliberately unclear', 'explain something simply', 'delay a decision'], e: 'Obfuscation hides meaning on purpose.' },
    ],
  },
  reading: {
    A1: [
      { p: 'My name is Lina. I am ten. I have a cat called Max. Max is black and white.', q: 'What colour is Max?', o: ['Black and white', 'Brown', 'Grey'], e: 'The last sentence gives the colour.' },
      { p: 'The library is open from Monday to Friday. You can borrow three books at a time.', q: 'How many books can you borrow at a time?', o: ['Three', 'Five', 'One'], e: '“Three books at a time.”' },
      { p: 'Ali gets up at seven. He has breakfast and goes to work by bus.', q: 'How does Ali go to work?', o: ['By bus', 'By car', 'On foot'], e: 'He “goes to work by bus”.' },
    ],
    A2: [
      { p: 'Dear Mia, thank you for the lovely flowers. They made my week in hospital much brighter. I go home on Friday. Love, Gran', q: 'Where is Gran now?', o: ['In hospital', 'At home', 'In a flower shop'], e: 'She is in hospital and goes home on Friday.' },
      { p: 'Free entry for students on Wednesdays. Please show your student card at the door.', q: 'What must students do to enter free?', o: ['Show a student card on a Wednesday', 'Pay at the door', 'Come on any day'], e: 'The offer is Wednesdays only, with a card.' },
      { p: 'The weather will be sunny in the morning, but heavy rain is expected after 3 p.m.', q: 'When should you take an umbrella?', o: ['In the afternoon', 'In the morning', 'Not today'], e: 'Rain is expected after 3 p.m.' },
    ],
    B1: [
      { p: 'I had planned to study medicine, but after volunteering at an animal shelter, I realised my real passion was caring for animals. I’m now training to be a vet.', q: 'Why did the writer change plans?', o: ['Volunteering showed a new interest.', 'Medicine was too expensive.', 'The writer failed an exam.'], e: 'The volunteering experience revealed a passion for animals.' },
      { p: 'Customers who order before noon will receive their parcel the next working day. Orders placed on Friday afternoon arrive on Tuesday.', q: 'You order on Friday morning. When will it arrive?', o: ['Monday', 'Tuesday', 'Saturday'], e: 'Before noon means the next working day, which is Monday.' },
      { p: 'Despite its small size, the village attracts thousands of tourists every summer, mainly because of its well-preserved castle.', q: 'Why do tourists visit the village?', o: ['To see the castle', 'Because it is large', 'For its beaches'], e: '“Mainly because of its well-preserved castle.”' },
    ],
    B2: [
      { p: 'The app promises to teach a language in ten minutes a day. While regular practice certainly helps, experts caution that fluency requires far more time than the marketing suggests.', q: 'What do experts think of the app’s promise?', o: ['It is exaggerated.', 'It is accurate.', 'It is dangerous.'], e: 'Fluency takes “far more time than the marketing suggests”.' },
      { p: 'Although the museum’s new wing has drawn praise for its design, some visitors complain that the signage makes it surprisingly easy to get lost.', q: 'What is the problem with the new wing?', o: ['Finding your way is hard.', 'It looks ugly.', 'It is too small.'], e: 'The signs make it easy to get lost.' },
      { p: 'The council has postponed, rather than cancelled, the festival, citing safety concerns about the forecast storm.', q: 'What has happened to the festival?', o: ['It will happen later.', 'It will never happen.', 'It is happening as planned.'], e: '“Postponed, rather than cancelled” means delayed.' },
    ],
    C1: [
      { p: 'The author’s optimism, though infectious, occasionally outruns her evidence; several of her bolder predictions rest on a single, rather small study.', q: 'What is the reviewer’s main reservation?', o: ['Some claims are poorly supported.', 'The author is too negative.', 'The book is badly written.'], e: 'Her optimism “outruns her evidence”.' },
      { p: 'Productivity gains from the new software proved real but modest, and were largely offset by the time staff spent learning to use it.', q: 'What was the overall effect of the software?', o: ['Little net benefit', 'A large improvement', 'A clear loss'], e: 'Small gains were cancelled out by training time.' },
      { p: 'What began as a minor procedural dispute has, through a series of miscalculations on both sides, escalated into a full-blown crisis.', q: 'How did the crisis develop?', o: ['Mistakes made a small problem bigger.', 'It started as a major dispute.', 'One side deliberately caused it.'], e: 'Miscalculations on both sides escalated a minor dispute.' },
    ],
    C2: [
      { p: 'The committee’s report is, in effect, an exercise in deferral: every hard question is acknowledged, carefully framed, and then referred to some future body.', q: 'What does the writer suggest about the report?', o: ['It avoids making decisions.', 'It solves the main problems.', 'It ignores the hard questions.'], e: 'It acknowledges questions but defers them.' },
      { p: 'Her prose is so unobtrusive that one is apt to overlook the considerable art that goes into making it so.', q: 'What is the writer’s view of her style?', o: ['Its simplicity hides real skill.', 'It is careless and plain.', 'It draws too much attention to itself.'], e: 'Making it unobtrusive takes “considerable art”.' },
      { p: 'The policy was less a solution than a postponement of the problem, and an expensive one at that.', q: 'How does the writer judge the policy?', o: ['A costly delay', 'A cheap solution', 'An effective fix'], e: '“Less a solution than a postponement”, and expensive.' },
    ],
  },
  writing: {
    A1: [
      { q: 'Correct the mistake: “They is happy.”', ok: ['They are happy'], e: '“They” takes “are”.', t: 'be' },
      { q: 'Which sentence is a question?', o: ['Where do you live?', 'I live in Delhi.', 'Live in Delhi.'], e: 'A question uses a question word and ends with a question mark.' },
      { q: 'Correct the mistake: “I have two brother.”', ok: ['I have two brothers'], e: 'Use a plural noun after two.' },
    ],
    A2: [
      { q: 'Correct the mistake: “She can sings well.”', ok: ['She can sing well'], e: 'After “can”, use the base verb.', t: 'modals' },
      { q: 'Join with “but”: “I like tea. I don’t like coffee.” Start with “I like tea”.', ok: ["I like tea, but I don't like coffee", 'I like tea but I do not like coffee', "I like tea but I don't like coffee", 'I like tea, but I do not like coffee'], e: '“But” joins two contrasting ideas.' },
      { q: 'Which is the best subject line for an email asking for a day off?', o: ['Request for leave on 12 May', 'Hello!!!', 'Important stuff'], e: 'A good subject line says clearly what the email is about.' },
    ],
    B1: [
      { q: 'Correct the mistake: “I am living here since five years.”', ok: ['I have been living here for five years', 'I have lived here for five years', "I've lived here for five years", "I've been living here for five years"], e: 'Use the present perfect with “for” and a length of time.', t: 'present-perfect' },
      { q: 'Which linking word adds a reason? “I stayed at home ___ I was ill.”', o: ['because', 'although', 'so that'], e: '“Because” gives a reason.' },
      { q: 'Which sentence is more polite for a work email?', o: ['Could you send me the file, please?', 'Send me the file.', 'I want the file now.'], e: '“Could you …, please?” is polite.' },
    ],
    B2: [
      { q: 'Rewrite in reported speech: She said, “I am tired.” Start with “She said that”.', ok: ['She said that she was tired'], e: 'In reported speech the tense moves back: am → was.', t: 'reported-speech' },
      { q: 'Which sentence best opens a discursive essay?', o: ['Opinions are divided on whether homework benefits young children.', 'Homework is bad and I hate it.', 'In this essay I will write some things.'], e: 'A good opening introduces the debate neutrally.' },
      { q: 'Correct the mistake: “Despite of the rain, we went out.”', ok: ['Despite the rain, we went out', 'In spite of the rain, we went out'], e: 'Say “despite” or “in spite of”, never “despite of”.' },
    ],
    C1: [
      { q: 'Which sentence uses a cleft for emphasis?', o: ['What surprised me most was his honesty.', 'His honesty surprised me most.', 'He was honest and surprising.'], e: '“What … was …” is a cleft sentence.', t: 'cleft' },
      { q: 'Rewrite with “Not only”: “He lost his job and he lost his home.” Start with “Not only did”.', ok: ['Not only did he lose his job, but he also lost his home', 'Not only did he lose his job but he also lost his home', 'Not only did he lose his job, he also lost his home', 'Not only did he lose his job, but he lost his home too'], e: '“Not only” at the front needs inversion: did + subject + base verb.', t: 'inversion' },
      { q: 'Which is the most concise version?', o: ['We must decide now.', 'It is essential that a decision be made by us at this point in time.', 'At this moment in time we must make a decision now.'], e: 'Remove empty phrases such as “at this point in time”.' },
    ],
    C2: [
      { q: 'Which sentence uses a semicolon correctly?', o: ['The data were clear; the conclusion was not.', 'The data were clear; and the conclusion was not.', 'The data; were clear, the conclusion was not.'], e: 'A semicolon joins two closely related independent clauses.' },
      { q: 'Rewrite with “No sooner”: “As soon as we sat down, the lights went out.” Start with “No sooner had”.', ok: ['No sooner had we sat down than the lights went out'], e: '“No sooner had … than …” with inversion.', t: 'inversion' },
      { q: 'Which word best fits a formal register? “The findings ___ the earlier hypothesis.”', o: ['corroborate', 'back up big time', 'kind of support'], e: '“Corroborate” is precise and formal.' },
    ],
  },
  speaking: {
    A1: [
      { q: 'Someone says “Thank you!” What do you say?', o: ['You’re welcome.', 'Yes, please.', 'Excuse me.'], e: '“You’re welcome” answers “thank you”.' },
      { q: 'Say this sentence aloud.', say: 'I like to read books in the evening.', e: 'Stress the important words: like, read, books, evening.' },
      { q: 'How do you ask someone’s name?', o: ['What’s your name?', 'Who name you?', 'What name is?'], e: '“What’s your name?” is the usual question.' },
    ],
    A2: [
      { q: 'You are late for a meeting. What do you say?', o: ['Sorry I’m late.', 'I am lately.', 'Late, sorry me.'], e: '“Sorry I’m late” is the natural apology.' },
      { q: 'Say this sentence aloud.', say: 'We usually go shopping on Saturday afternoon.', e: 'Join “go shopping” smoothly and stress SATurday.' },
      { q: 'Someone asks, “How was your weekend?” What do you say?', o: ['It was great, thanks. I went hiking.', 'Yes, I do.', 'I’m fine, and you?'], e: 'Answer the question, then add a detail.' },
    ],
    B1: [
      { q: 'How do you give your opinion politely?', o: ['In my opinion, we should wait.', 'My opinion is you wrong.', 'Wait, I say.'], e: '“In my opinion” introduces a view clearly.' },
      { q: 'Say this sentence aloud.', say: 'If I had more free time, I would learn to play the guitar.', e: 'Contract naturally: “I would” often becomes “I’d”.' },
      { q: 'A friend tells you their bad news. What do you say?', o: ['I’m so sorry to hear that.', 'Congratulations!', 'That’s not my problem.'], e: '“I’m sorry to hear that” shows sympathy.' },
    ],
    B2: [
      { q: 'How do you check you have understood?', o: ['So what you’re saying is that the deadline has moved?', 'You said what?', 'Repeat.'], e: 'Paraphrasing checks understanding politely.' },
      { q: 'Say this sentence aloud.', say: 'It’s not that I disagree; I just think we need more information first.', e: 'Stress “not” and “more information” to make the contrast clear.' },
      { q: 'How can you end a phone call politely?', o: ['Thanks for calling. I’ll speak to you soon.', 'Bye, go now.', 'Finish.'], e: 'Thank the caller and signal the end.' },
    ],
    C1: [
      { q: 'Which phrase helps you speculate cautiously?', o: ['It could well be that sales will pick up.', 'Sales will pick up, for sure.', 'Sales up, maybe.'], e: '“It could well be that” expresses a likely but uncertain possibility.' },
      { q: 'Say this sentence aloud.', say: 'Contrary to what many people assume, the problem isn’t a lack of money but a lack of planning.', e: 'Stress the contrast: not MONEY but PLANNING.' },
      { q: 'How do you summarise a long discussion?', o: ['To sum up, we’ve agreed on three main points.', 'So, yeah, whatever.', 'Many things were said.'], e: '“To sum up” signals a summary.' },
    ],
    C2: [
      { q: 'Which response best shows polite scepticism?', o: ['I’d need to see the figures before I’m convinced.', 'That’s rubbish.', 'Fine, whatever you say.'], e: 'It doubts the claim while staying open.' },
      { q: 'Say this sentence aloud.', say: 'Notwithstanding the obvious risks, the board decided to press ahead with the merger.', e: 'Pause after “risks” and keep “press ahead” linked.' },
      { q: '“I take your point, but …” is used to ___.', o: ['acknowledge a view before disagreeing', 'agree completely', 'change the subject'], e: 'It accepts the point, then adds a counter-argument.' },
    ],
  },
  listening: {
    A1: [
      { a: 'The shop closes at six o’clock.', q: 'What time does the shop close?', o: ['6:00', '7:00', '5:00'], e: '“Six o’clock” is 6:00.' },
      { a: 'I like apples, but I don’t like bananas.', q: 'What does the speaker not like?', o: ['Bananas', 'Apples', 'Oranges'], e: '“I don’t like bananas.”' },
      { a: 'Please open the window.', q: 'Listen and type the sentence.', ok: ['Please open the window'], e: 'Notice how “open the” links together.' },
    ],
    A2: [
      { a: 'Can I have a large coffee and a small orange juice, please?', q: 'What size is the coffee?', o: ['Large', 'Small', 'Medium'], e: 'A large coffee and a small juice.' },
      { a: 'My flight was cancelled, so I’m staying another night.', q: 'Why is the speaker staying longer?', o: ['The flight was cancelled.', 'They missed the flight.', 'They want a holiday.'], e: '“My flight was cancelled.”' },
      { a: 'We are meeting outside the station.', q: 'Listen and type the sentence.', ok: ['We are meeting outside the station', "We're meeting outside the station"], e: '“We are” is often “we’re” in speech.' },
    ],
    B1: [
      { a: 'I’d rather stay in tonight. I’m exhausted after the week I’ve had.', q: 'Why doesn’t the speaker want to go out?', o: ['They are very tired.', 'They have no money.', 'They are ill.'], e: '“Exhausted” means very tired.' },
      { a: 'The museum is free, but you have to book a time slot online.', q: 'What do visitors need to do?', o: ['Book online', 'Pay at the door', 'Nothing'], e: 'It is free but needs online booking.' },
      { a: 'It turned out to be much easier than I expected.', q: 'Listen and type the sentence.', ok: ['It turned out to be much easier than I expected'], e: '“Turned out to be” runs together in fast speech.' },
    ],
    B2: [
      { a: 'I’m not against the plan as such; I just think the timing is wrong.', q: 'What is the speaker’s concern?', o: ['When it happens', 'The plan itself', 'The cost'], e: '“The timing is wrong.”' },
      { a: 'Had it not been for the satnav, we’d still be driving around in circles.', q: 'What helped the speaker?', o: ['The satnav', 'A map', 'A passer-by'], e: 'Without the satnav they would still be lost.' },
      { a: 'She can’t have left yet; her coat is still here.', q: 'Listen and type the sentence.', ok: ["She can't have left yet; her coat is still here", "She can't have left yet, her coat is still here", 'She cannot have left yet; her coat is still here', "She can't have left yet. Her coat is still here"], e: '“Can’t have” is a deduction about the past.', t: 'modals' },
    ],
    C1: [
      { a: 'Frankly, the presentation raised more questions than it answered.', q: 'What does the speaker think of the presentation?', o: ['It was unclear or incomplete.', 'It was excellent.', 'It was too short.'], e: 'It left more questions than answers.' },
      { a: 'I’m all for innovation, but not at the expense of reliability.', q: 'What does the speaker value more?', o: ['Reliability', 'Innovation', 'Speed'], e: 'Innovation is fine only if reliability is kept.' },
      { a: 'Under no circumstances should the door be left unlocked.', q: 'Listen and type the sentence.', ok: ['Under no circumstances should the door be left unlocked'], e: '“Under no circumstances” triggers inversion.', t: 'inversion' },
    ],
    C2: [
      { a: 'To say the launch was a success would be stretching it somewhat.', q: 'What does the speaker mean?', o: ['The launch was not really a success.', 'The launch was a great success.', 'The launch was delayed.'], e: '“Stretching it” means exaggerating.' },
      { a: 'Far be it from me to criticise, but the figures don’t quite add up.', q: 'What is the speaker doing?', o: ['Politely criticising', 'Praising the figures', 'Refusing to comment'], e: '“Far be it from me” introduces criticism while appearing reluctant.' },
      { a: 'Little did they know what lay ahead.', q: 'Listen and type the sentence.', ok: ['Little did they know what lay ahead'], e: '“Little did they know” is an inverted form.', t: 'inversion' },
    ],
  },
};

/* Adaptive tutor: practice sets for six skills plus a coach. Uses MEEngine (built from learning/). */
(() => {
  const E = window.MEEngine, { esc } = window.ME;
  const $ = id => document.getElementById(id);
  const SET_SIZE = 10;
  const SKILL_LABEL = { grammar: 'Grammar', vocabulary: 'Vocabulary', reading: 'Reading', writing: 'Writing', speaking: 'Speaking', listening: 'Listening' };
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canSpeak = 'speechSynthesis' in window;
  let session, profile, state, skill, set = null, current = null, order = [], answered = false, turns = [];

  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/-/g, '').slice(0, 24);
  function shuffle(n) { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function say(text) { if (!canSpeak) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-GB'; u.rate = 0.92; speechSynthesis.speak(u); }

  // ---------- Setup ----------
  async function start() {
    session = await ME.requireLearner();
    let data;
    try { data = await ME.learner.load(); }
    catch (e) { $('loading').textContent = e.message; return; }
    profile = data.profile; state = data.state || E.emptyState();
    $('loading').hidden = true;
    if (session.mode === 'device') $('deviceNote').hidden = false;
    if (!profile) return showSetup();
    skill = new URLSearchParams(location.search).get('skill') || profile.skill;
    if (!E.SKILLS.includes(skill)) skill = profile.skill;
    showPractice();
  }

  function showSetup() {
    $('setup').hidden = false; $('practice').hidden = true;
    const f = $('setupForm');
    if (session.user?.name) f.name.value = session.user.name;
    f.onsubmit = async e => {
      e.preventDefault();
      const p = Object.fromEntries(new FormData(f));
      p.name = p.name.trim(); p.goal = p.goal.trim(); p.firstLanguage = p.firstLanguage.trim();
      try { await ME.learner.saveProfile(p); } catch (err) { $('setupMsg').textContent = err.message; $('setupMsg').hidden = false; return; }
      profile = p; skill = p.skill; $('setup').hidden = true; showPractice();
    };
  }

  // ---------- Practice ----------
  function showPractice() {
    $('practice').hidden = false; $('setup').hidden = true;
    $('hello').textContent = `Hi ${profile.name.split(' ')[0]}.`;
    $('skillTabs').innerHTML = E.SKILLS.map(s => `<button class="tab" type="button" data-skill="${s}" aria-pressed="${s === skill}">${SKILL_LABEL[s]}</button>`).join('');
    $('skillTabs').onclick = e => { const b = e.target.closest('[data-skill]'); if (b) { skill = b.dataset.skill; history.replaceState(null, '', `?skill=${skill}`); showPractice(); } };
    setupCoach();
    newSet();
  }

  function newSet() { set = { n: 0, right: 0, seen: new Set(), missed: [] }; $('summary').hidden = true; $('card').hidden = false; next(); }

  function levelFor() { const s = state.skills[skill]; return s ? E.levelName(s.ability) : profile.level; }

  function next() {
    if (set.n >= SET_SIZE) return summary();
    current = E.pickItem(state, { skill, level: profile.level, now: Date.now(), exclude: set.seen, allowSpeak: Boolean(Recognition), allowAudio: canSpeak });
    if (!current) return summary();
    set.seen.add(current.id);
    answered = false;
    const decision = E.decide(state, skill);
    $('qMeta').innerHTML = `<span>${SKILL_LABEL[skill]} · ${current.level}</span><span>${set.n + 1} / ${SET_SIZE}</span>`;
    $('qBar').style.width = `${(set.n / SET_SIZE) * 100}%`;
    $('levelPill').textContent = `Your ${SKILL_LABEL[skill].toLowerCase()} level: ${levelFor()}`;
    $('predict').textContent = `Neural model: ${Math.round(current.predicted * 100)}% chance you get this right`;
    $('modeNote').textContent = { teach: 'Building foundations: easier questions with explanations.', practice: 'Targeted practice at your level.', review: 'Reviewing to make it stick.', 'increase-difficulty': 'You’re doing well, so questions are getting harder.', assess: 'Finding your level: answer as best you can.' }[decision.action] || '';
    let html = '';
    if (current.passage) html += `<div class="passage">${esc(current.passage)}</div>`;
    if (current.audio) html += `<p><button class="btn audio-btn" type="button" id="play">▶ Play audio</button> <button class="linkish" type="button" id="slow">play slowly</button></p>`;
    html += `<div class="prompt">${esc(current.prompt)}</div>`;
    if (current.type === 'choice') {
      order = shuffle(current.options.length);
      html += `<div class="options">${order.map((o, i) => `<button class="option" type="button" data-o="${o}"><kbd>${i + 1}</kbd><span>${esc(current.options[o])}</span></button>`).join('')}</div>`;
    } else if (current.type === 'text') {
      html += `<form class="answer-row" id="textForm"><input id="textAnswer" autocomplete="off" autocapitalize="sentences" spellcheck="false" aria-label="Your answer" placeholder="Type your answer" maxlength="400" required><button class="btn primary" type="submit">Check</button></form>`;
    } else {
      html += `<div class="passage" style="font-size:20px">${esc(current.say)}</div><p class="btn-row"><button class="btn" type="button" id="hear">▶ Hear it</button><button class="btn primary" type="button" id="mic">🎤 Speak now</button></p><p id="heard" class="muted-sm"></p>`;
    }
    html += `<div id="fb"></div>`;
    $('card').innerHTML = html;
    if (current.audio) { const a = current.audio; $('play').onclick = () => say(a); $('slow').onclick = () => { if (!canSpeak) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(a); u.lang = 'en-GB'; u.rate = 0.65; speechSynthesis.speak(u); }; setTimeout(() => say(a), 300); }
    if (current.type === 'choice') $('card').querySelectorAll('.option').forEach(b => b.onclick = () => submit(b.dataset.o, b));
    if (current.type === 'text') { $('textForm').onsubmit = e => { e.preventDefault(); submit($('textAnswer').value); }; $('textAnswer').focus(); }
    if (current.type === 'speak') { $('hear').onclick = () => say(current.say); $('mic').onclick = listen; }
  }

  function listen() {
    const r = new Recognition(); r.lang = 'en-US'; r.interimResults = false; r.maxAlternatives = 3;
    $('mic').disabled = true; $('mic').textContent = '🎤 Listening…';
    r.onresult = e => { const alts = [...e.results[0]].map(x => x.transcript); const best = alts.sort((a, b) => E.speechMatch(current.say, b) - E.speechMatch(current.say, a))[0]; $('heard').textContent = `I heard: “${best}”`; submit(best); };
    r.onerror = e => { $('heard').textContent = e.error === 'not-allowed' ? 'Microphone access is blocked. Allow it in your browser settings, or skip this one.' : 'I didn’t catch that. Try again.'; };
    r.onend = () => { if (!answered) { $('mic').disabled = false; $('mic').textContent = '🎤 Speak now'; } };
    r.start();
  }

  async function submit(answer, button) {
    if (answered) return;
    answered = true;
    const attempt = { id: newId(), itemId: current.id, answer: String(answer).slice(0, 500), at: Date.now() };
    const result = E.applyAttempt(state, attempt, profile.level);
    state = result.state;
    set.n++; if (result.correct) set.right++; else set.missed.push(current);
    if (current.type === 'choice') $('card').querySelectorAll('.option').forEach(b => { b.disabled = true; if (b.dataset.o === '0') b.classList.add('right'); else if (b === button) b.classList.add('wrong'); });
    if (current.type === 'text') { $('textAnswer').disabled = true; $('textForm').querySelector('button').disabled = true; }
    if (current.type === 'speak') $('mic').disabled = true;
    const right = E.correctAnswer(current);
    const topic = current.topic && E.TOPICS[current.topic];
    let html = `<div class="feedback-box ${result.correct ? 'good' : 'bad'}"><b>${result.correct ? pick(['Correct!', 'Well done!', 'Yes, that’s right.', 'Nice work.']) : current.type === 'speak' ? 'Not quite. Listen and try the next one.' : 'Not quite.'}</b>`;
    if (!result.correct && current.type !== 'choice') html += `<div>Answer: <strong>${esc(right)}</strong></div>`;
    if (current.audio && current.type === 'choice') html += `<div>You heard: “${esc(current.audio)}”</div>`;
    html += `<div>${esc(current.explain)}</div>`;
    if (topic) html += `<button class="linkish" type="button" id="moreBtn">Explain ${esc(topic.title.toLowerCase())}</button><div id="more" class="more" hidden>${topicHtml(topic)}</div>`;
    if (!result.correct && session.features?.llm) html += ` <button class="linkish" type="button" id="askWhy">Ask the coach why</button>`;
    html += `</div><div class="btn-row"><button class="btn primary" type="button" id="nextBtn">${set.n >= SET_SIZE ? 'See results →' : 'Next question →'}</button></div>`;
    $('fb').innerHTML = html;
    $('qBar').style.width = `${(set.n / SET_SIZE) * 100}%`;
    if (topic) $('moreBtn').onclick = () => { $('more').hidden = !$('more').hidden; };
    if ($('askWhy')) $('askWhy').onclick = () => askCoach(`I answered “${current.type === 'choice' ? current.options[Number(answer)] : answer}” to “${current.prompt}”. The answer was “${right}”. Why is mine wrong?`);
    $('nextBtn').onclick = next; $('nextBtn').focus({ preventScroll: true });
    $('fb').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const synced = await ME.learner.record(attempt, state);
    if (synced) state = synced;
    renderSide();
  }
  const pick = a => a[Math.floor(Math.random() * a.length)];

  function summary() {
    $('card').hidden = true; $('summary').hidden = false;
    const pct = set.n ? Math.round((set.right / set.n) * 100) : 0;
    const due = E.dueCount(state, Date.now());
    const weak = E.weakestSkill(state, profile.skill);
    $('summary').innerHTML = `<div class="summary-score">${set.right}/${set.n}</div><h2>${pct >= 80 ? 'Excellent work.' : pct >= 50 ? 'Good progress.' : 'Good effort. This is how learning works.'}</h2>
      <p class="lead">Your ${SKILL_LABEL[skill].toLowerCase()} level is now estimated at <strong>${levelFor()}</strong>. ${set.missed.length ? `Questions you missed will come back in about 10 minutes so you can fix them.` : 'Everything you answered will come back for review in a few days.'}</p>
      ${set.missed.length ? `<h3 style="font-size:18px">To review</h3><ul>${set.missed.map(m => `<li><strong>${esc(m.prompt)}</strong> — ${esc(E.correctAnswer(m))}</li>`).join('')}</ul>` : ''}
      <div class="btn-row"><button class="btn primary" type="button" id="again">Another ${SKILL_LABEL[skill].toLowerCase()} set →</button>${weak !== skill ? `<a class="btn" href="?skill=${weak}">Practise ${SKILL_LABEL[weak].toLowerCase()} (your weakest)</a>` : ''}<a class="btn" href="dashboard.html">Dashboard</a></div>
      ${due ? `<p class="muted-sm">${due} item${due > 1 ? 's are' : ' is'} due for review across your skills.</p>` : ''}`;
    $('again').onclick = newSet;
    $('qBar').style.width = '100%';
  }

  function renderSide() {
    const s = state.skills[skill];
    $('sideStats').innerHTML = `<div class="skill-row"><span>Answered</span><span></span><b>${state.answered}</b></div><div class="skill-row"><span>Accuracy</span><span></span><b>${state.answered ? Math.round(state.correct / state.answered * 100) : 0}%</b></div><div class="skill-row"><span>Day streak</span><span></span><b>${E.streak(state, Date.now())}</b></div>` +
      (s ? `<div class="skill-row"><span>Mastery</span><div class="meter"><span style="width:${Math.round(s.mastery * 100)}%"></span></div><b>${Math.round(s.mastery * 100)}%</b></div>` : '');
  }

  // ---------- Coach ----------
  function topicHtml(t) { return `<h4>${esc(t.title)}</h4><div>${esc(t.rule)}</div><div class="tag" style="margin-top:6px">Form</div><div>${esc(t.form)}</div><ul>${t.examples.map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="tag" style="margin-top:6px">Watch out</div><div>${esc(t.watchOut)}</div>`; }
  function setupCoach() {
    renderSide();
    if ($('chat').dataset.ready) return;
    $('chat').dataset.ready = '1';
    $('coachMode').textContent = session.features?.llm ? 'AI coach · answers anything about English' : 'Built-in coach · grammar topics, word meanings and sentence checks';
    bubble('coach', session.features?.llm ? `Hi ${profile.name.split(' ')[0]}! Ask me anything about English, or paste a sentence and I’ll check it.` : 'Ask me to explain a grammar topic, ask what a word means, or paste a sentence for me to check.');
    $('chips').innerHTML = ['Explain the present perfect', 'When do I use “a” or “the”?', 'Check: “She don’t like coffee.”', 'What does “reliable” mean?'].map(c => `<button class="chip" type="button">${esc(c)}</button>`).join('');
    $('chips').onclick = e => { const c = e.target.closest('.chip'); if (c) askCoach(c.textContent.replace(/^Check: /, '')); };
    $('chatForm').onsubmit = e => { e.preventDefault(); const t = $('chatInput').value.trim(); if (t) { $('chatInput').value = ''; askCoach(t); } };
    $('chatInput').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('chatForm').requestSubmit(); } });
  }
  function bubble(who, html, raw = false) { const d = document.createElement('div'); d.className = `bubble ${who}`; if (raw) d.innerHTML = html; else d.textContent = html; $('chat').appendChild(d); $('chat').scrollTop = $('chat').scrollHeight; return d; }
  function builtIn(text) {
    const r = E.coach(text);
    if (r.kind === 'topic') return topicHtml(r.topic);
    if (r.kind === 'word') return `<h4>${esc(r.word)} <span class="tag">${esc(r.entry.pos)} · ${r.entry.level}</span></h4><div>${esc(r.entry.meaning)}</div><div style="margin-top:6px"><em>${esc(r.entry.example)}</em></div>${r.entry.pairs.length ? `<div class="tag" style="margin-top:6px">Common pairs</div><div>${r.entry.pairs.map(esc).join(' · ')}</div>` : ''}`;
    if (r.kind === 'corrections') return `<div>${esc(r.text)}</div><ul>${r.issues.map(i => `<li><s>${esc(i.found)}</s> → <strong>${esc(i.suggestion)}</strong><br><span class="muted-sm">${esc(i.why)}</span></li>`).join('')}</ul>`;
    return esc(r.text);
  }
  async function askCoach(text) {
    bubble('me', text);
    if (!session.features?.llm) { bubble('coach', builtIn(text), true); return; }
    turns.push({ role: 'user', content: text });
    turns = turns.slice(-10);
    const b = bubble('coach', 'Thinking…');
    try {
      const r = await ME.api('/api/coach', { method: 'POST', body: { level: levelFor(), skill, turns } });
      b.textContent = r.text; turns.push({ role: 'assistant', content: r.text });
    } catch (e) {
      turns.pop();
      b.innerHTML = `${builtIn(text)}<div class="muted-sm" style="margin-top:6px">${esc(e.message)} This answer is from the built-in coach.</div>`;
    }
  }

  document.addEventListener('keydown', e => {
    if (!current || $('card').hidden || e.target.closest('input,textarea')) return;
    if (!answered && current.type === 'choice' && /^[1-9]$/.test(e.key)) $('card').querySelectorAll('.option')[Number(e.key) - 1]?.click();
    else if (answered && e.key === 'Enter') $('nextBtn')?.click();
  });
  document.addEventListener('DOMContentLoaded', start);
})();

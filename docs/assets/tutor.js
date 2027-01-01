/* Adaptive tutor: placement test, practice sets for six skills, and the coach. */
(() => {
  const { esc } = window.ME;
  const $ = id => document.getElementById(id);
  const SET_SIZE = 10, G = window.MEGame;
  const L = { grammar: 'Grammar', vocabulary: 'Vocabulary', reading: 'Reading', writing: 'Writing', speaking: 'Speaking', listening: 'Listening' };
  const MODE = { teach: 'Rebuilding foundations: easier questions with explanations.', practice: 'Targeted practice at your level.', review: 'Reviewing to make it stick.', 'increase-difficulty': 'You’re doing well, so questions are getting harder.', assess: 'Finding your level: answer as best you can.' };
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canSpeak = 'speechSynthesis' in window;
  const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  let session, B, only = null, profile, summary, skill, set = null, q = null, answered = false, turns = [], placement = null;

  const say = (text, rate) => window.MEVoice.say(text, rate);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const levelFor = s => summary?.skills?.[s]?.level || profile.level;
  const fail = e => { $('card').innerHTML = `<p class="msg err">${esc(e.message)}</p><div class="btn-row"><button class="btn" type="button" id="retry">Try again</button></div>`; $('retry').onclick = () => location.reload(); };

  async function start() {
    session = await ME.requireLearner();
    try { B = await ME.learner.backend(); ({ profile, summary } = await B.load()); }
    catch (e) { $('loading').textContent = e.message; return; }
    $('loading').hidden = true;
    if (B.mode === 'device') $('deviceNote').hidden = false;
    if (!profile) return showSetup();
    if (!profile.placed) return startPlacement();
    const asked = new URLSearchParams(location.search).get('skill');
    skill = L[asked] ? asked : summary?.next?.skill || profile.skill;
    const level = new URLSearchParams(location.search).get('level');
    only = LEVELS.includes(level) ? level : null;
    showPractice();
  }

  // ---------- Setup ----------
  function showSetup() {
    $('setup').hidden = false; $('practice').hidden = true;
    const f = $('setupForm');
    if (session.user?.name) f.name.value = session.user.name;
    f.onsubmit = async e => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      const p = { name: v.name.trim(), firstLanguage: v.firstLanguage.trim(), level: v.level, skill: v.skill, goal: v.goal.trim(), focus: v.focus, dailyGoal: Number(v.dailyGoal), placed: false };
      try { await B.saveProfile(p); } catch (err) { $('setupMsg').textContent = err.message; $('setupMsg').hidden = false; return; }
      profile = p; $('setup').hidden = true; startPlacement();
    };
  }

  // ---------- Placement ----------
  function startPlacement() {
    placement = { i: 0, right: 0, seen: [], total: 2 * (4 + (Recognition ? 1 : 0) + (canSpeak ? 1 : 0)) };
    $('practice').hidden = false;
    $('hello').textContent = 'Level check.';
    $('levelPill').textContent = `${placement.total} questions · about 3 minutes`;
    $('modeNote').textContent = 'Each answer tunes the next question. Don’t worry about mistakes: this finds where to start.';
    $('skillTabs').innerHTML = '<button class="tab" type="button" id="skipPlacement">Skip and start practising</button>';
    $('skipPlacement').onclick = finishPlacement;
    setupCoach();
    nextQuestion();
  }
  async function finishPlacement() {
    profile = { ...profile, placed: true };
    try { await B.saveProfile(profile); ({ summary } = await B.load()); } catch (e) { return fail(e); }
    const rows = Object.entries(summary.skills || {}).map(([k, v]) => `<div class="skill-row"><span>${L[k]}</span><div class="meter"><span style="width:${Math.round(v.mastery * 100)}%"></span></div><b>${v.level}</b></div>`).join('');
    placement = null;
    $('card').hidden = true; $('summary').hidden = false;
    $('summary').innerHTML = `<h2>Your starting levels</h2>${rows || '<p>You skipped the check. Your levels will settle as you practise.</p>'}
      <p class="lead">Recommended first: <strong>${L[summary.next.skill]}</strong>, chosen from your levels and your focus.</p>
      <div class="btn-row"><a class="btn primary" href="map.html">Open your level map →</a><a class="btn" href="?skill=${summary.next.skill}">Start ${L[summary.next.skill].toLowerCase()} →</a></div>`;
    $('qBar').style.width = '100%';
  }

  // ---------- Practice ----------
  function showPractice() {
    $('practice').hidden = false; $('setup').hidden = true;
    $('hello').textContent = `Hi ${profile.name.split(' ')[0]}.`;
    $('skillTabs').innerHTML = Object.keys(L).map(s => `<button class="tab" type="button" data-skill="${s}" aria-pressed="${s === skill}">${L[s]}${s === summary?.next?.skill ? ' ★' : ''}</button>`).join('');
    $('skillTabs').onclick = e => { const b = e.target.closest('[data-skill]'); if (b) { skill = b.dataset.skill; history.replaceState(null, '', `?skill=${skill}${only ? `&level=${only}` : ''}`); showPractice(); } };
    setupCoach();
    const size = only ? summary?.levels?.[only]?.skills?.[skill]?.total || SET_SIZE : SET_SIZE;
    set = { n: 0, right: 0, seen: [], missed: [], size, combo: 0, stars: G.stars(only && summary?.levels?.[only]?.skills?.[skill]) };
    $('summary').hidden = true; $('card').hidden = false;
    nextQuestion();
  }

  async function nextQuestion() {
    const inPlacement = Boolean(placement);
    const done = inPlacement ? false : set.n >= set.size;
    if (done) return setSummary();
    $('card').innerHTML = '<p class="muted-sm">Loading…</p>';
    try {
      q = await B.next(inPlacement ? { placement: placement.i, exclude: placement.seen, speech: Boolean(Recognition), audio: canSpeak } : { skill, ...(only ? { level: only } : {}), exclude: set.seen, speech: Boolean(Recognition), audio: canSpeak });
    } catch (e) { return fail(e); }
    if (!q.item) return inPlacement ? finishPlacement() : setSummary();
    const it = q.item;
    (inPlacement ? placement.seen : set.seen).push(it.id);
    answered = false;
    const total = inPlacement ? placement.total : set.size, n = inPlacement ? placement.i : set.n;
    $('qMeta').innerHTML = `<span>${L[it.skill]} · ${it.level}</span><span>${n + 1} / ${total}</span>`;
    $('qBar').style.width = `${(n / total) * 100}%`;
    if (!inPlacement) {
      $('levelPill').textContent = only ? `Practising ${only} ${L[skill].toLowerCase()}` : `Your ${L[skill].toLowerCase()} level: ${levelFor(skill)}`;
      $('modeNote').textContent = summary?.skills?.[skill] ? '' : MODE.assess;
    }
    $('predict').textContent = typeof q.predicted === 'number' ? `Neural model: ${Math.round(q.predicted * 100)}% chance you get this right` : '';
    let html = '';
    if (it.passage) html += `<div class="passage">${esc(it.passage)}</div>`;
    if (it.audio) html += `<p><button class="btn audio-btn" type="button" id="play">▶ Play audio</button> <button class="linkish" type="button" id="slow">play slowly</button></p>`;
    html += `<div class="prompt">${esc(it.prompt)}</div>`;
    if (it.type === 'choice') html += `<div class="options">${it.options.map((o, i) => `<button class="option" type="button" data-o="${i}"><kbd>${i + 1}</kbd><span>${esc(o)}</span></button>`).join('')}</div>`;
    else if (it.type === 'text') html += `<form class="answer-row" id="textForm"><input id="textAnswer" autocomplete="off" autocapitalize="sentences" spellcheck="false" aria-label="Your answer" placeholder="Type your answer" maxlength="400" required><button class="btn primary" type="submit">Check</button></form>`;
    else html += `<div class="passage" style="font-size:20px">${esc(it.say)}</div><p class="btn-row"><button class="btn" type="button" id="hear">▶ Hear it</button><button class="btn primary" type="button" id="mic">🎤 Speak now</button></p><p id="heard" class="muted-sm"></p>`;
    html += '<div id="fb"></div>';
    $('card').innerHTML = html;
    if (it.audio) { $('play').onclick = () => say(it.audio); $('slow').onclick = () => say(it.audio, 0.65); setTimeout(() => say(it.audio), 300); }
    if (it.type === 'choice') $('card').querySelectorAll('.option').forEach(b => b.onclick = () => submit(b.dataset.o, b));
    if (it.type === 'text') { $('textForm').onsubmit = e => { e.preventDefault(); submit($('textAnswer').value); }; $('textAnswer').focus(); }
    if (it.type === 'speak') { $('hear').onclick = () => say(it.say); $('mic').onclick = listen; }
  }

  function listen() {
    const r = new Recognition(); r.lang = window.MEVoice.accent(); r.interimResults = false; r.maxAlternatives = 1;
    $('mic').disabled = true; $('mic').textContent = '🎤 Listening…';
    r.onresult = e => { const heard = e.results[0][0].transcript; $('heard').textContent = `I heard: “${heard}”`; submit(heard); };
    r.onerror = e => { $('heard').textContent = e.error === 'not-allowed' ? 'Microphone access is blocked. Allow it in your browser settings, or skip this one.' : 'I didn’t catch that. Try again.'; };
    r.onend = () => { if (!answered) { $('mic').disabled = false; $('mic').textContent = '🎤 Speak now'; } };
    r.start();
  }

  async function submit(answer, button) {
    if (answered) return;
    answered = true;
    const it = q.item;
    $('card').querySelectorAll('button, input').forEach(el => { if (el.id !== 'play' && el.id !== 'slow' && el.id !== 'hear') el.disabled = true; });
    let r;
    try { r = await B.answer(q, answer); } catch (e) { answered = false; $('card').querySelectorAll('button, input').forEach(el => { el.disabled = false; }); $('fb').innerHTML = `<p class="msg err">${esc(e.message)}</p>`; return; }
    summary = r.summary || summary;
    if (it.type === 'choice') $('card').querySelectorAll('.option').forEach(b => { if (b.querySelector('span').textContent === r.answer) b.classList.add('right'); else if (b === button) b.classList.add('wrong'); });
    if (placement) { placement.i++; if (r.correct) placement.right++; }
    else { set.n++; if (r.correct) set.right++; else set.missed.push({ prompt: it.prompt, answer: r.answer }); }
    if (!placement) set.combo = r.correct ? set.combo + 1 : 0;
    if (r.correct) G.right(placement ? 1 : set.combo); else G.wrong();
    const combo = placement ? 0 : set.combo;
    if (combo && combo % 5 === 0) G.confetti();
    let html = `${r.correct ? `<div class="combo">+10 points${combo >= 3 ? ` · 🔥 ${combo} in a row!` : ''}</div>` : ''}<div class="feedback-box ${r.correct ? 'good' : 'bad'}"><b>${r.correct ? pick(['Correct!', 'Well done!', 'Yes, that’s right.', 'Nice work.']) : it.type === 'speak' ? 'Not quite. Listen and try the next one.' : 'Not quite.'}</b>`;
    if (!r.correct && it.type !== 'choice') html += `<div>Answer: <strong>${esc(r.answer)}</strong></div>`;
    if (r.audio && it.type === 'choice') html += `<div>You heard: “${esc(r.audio)}”</div>`;
    html += `<div>${esc(r.explain)}</div>`;
    if (r.topic) html += `<button class="linkish" type="button" id="moreBtn">Explain ${esc(r.topic.title.toLowerCase())}</button><div id="more" class="more" hidden>${topicHtml(r.topic)}</div>`;
    if (!r.correct && session.features?.llm) html += ` <button class="linkish" type="button" id="askWhy">Ask the coach why</button>`;
    const last = placement ? placement.i >= placement.total : set.n >= set.size;
    html += `</div><div class="btn-row"><button class="btn primary" type="button" id="nextBtn">${last ? 'See results →' : 'Next question →'}</button></div>`;
    $('fb').innerHTML = html;
    if (r.topic) $('moreBtn').onclick = () => { $('more').hidden = !$('more').hidden; };
    if ($('askWhy')) $('askWhy').onclick = () => askCoach(`I answered “${it.type === 'choice' ? it.options[Number(answer)] : answer}” to “${it.prompt}”. The answer was “${r.answer}”. Why is mine wrong?`);
    $('nextBtn').onclick = () => (placement && placement.i >= placement.total ? finishPlacement() : nextQuestion());
    $('nextBtn').focus({ preventScroll: true });
    $('fb').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    renderSide();
  }

  function setSummary() {
    $('card').hidden = true; $('summary').hidden = false;
    const pct = set.n ? Math.round((set.right / set.n) * 100) : 0;
    const next = summary?.next?.skill;
    let reward = '', onward = '';
    if (only && summary?.levels) {
      const all = G.stages(summary, profile.level), here = all.find(x => x.level === only && x.skill === skill), after = here && all[here.number];
      reward = `<div class="big-stars" aria-label="${here.stars} of 3 stars">${'★'.repeat(here.stars)}<i>${'★'.repeat(3 - here.stars)}</i></div>`;
      if (here.stars > set.stars || pct === 100) G.win();
      onward = (here.stars && after?.open ? `<a class="btn primary" href="?skill=${after.skill}&level=${after.level}">Next stage →</a>` : '') + '<a class="btn" href="map.html">Map</a>';
    } else if (pct >= 80) G.win();
    $('summary').innerHTML = `${reward}<div class="summary-score">${set.right}/${set.n}</div><h2>${pct >= 80 ? 'Excellent work.' : pct >= 50 ? 'Good progress.' : 'Good effort. This is how learning works.'}</h2>
      <p class="lead">Your ${L[skill].toLowerCase()} level is now <strong>${levelFor(skill)}</strong>. ${set.missed.length ? 'Questions you missed come back in about 10 minutes so you can fix them.' : 'Everything here will come back for review in a few days.'}</p>
      ${set.missed.length ? `<h3 style="font-size:18px">To review</h3><ul>${set.missed.map(m => `<li><strong>${esc(m.prompt)}</strong> — ${esc(m.answer)}</li>`).join('')}</ul>` : ''}
      <div class="btn-row">${onward}<button class="btn${onward.includes('primary') ? '' : ' primary'}" type="button" id="again">Another ${L[skill].toLowerCase()} set →</button>${next && next !== skill ? `<a class="btn" href="?skill=${next}">Next up: ${L[next].toLowerCase()} ★</a>` : ''}${only ? `<a class="btn" href="?skill=${skill}">Back to adaptive practice</a>` : ''}<a class="btn" href="dashboard.html">Dashboard</a></div>`;
    $('again').onclick = showPractice;
    $('qBar').style.width = '100%';
  }

  function renderSide() {
    if (!summary) return;
    const s = summary.skills?.[skill], goal = summary.dailyGoal || 20, today = Math.min(summary.today, goal);
    $('sideStats').innerHTML = `<div class="skill-row"><span>Today</span><div class="meter"><span style="width:${Math.round(today / goal * 100)}%"></span></div><b>${summary.today}/${goal}</b></div>
      <div class="skill-row"><span>Day streak</span><span></span><b>${summary.streak}</b></div>
      <div class="skill-row"><span>Accuracy</span><span></span><b>${summary.answered ? Math.round(summary.correct / summary.answered * 100) : 0}%</b></div>` +
      (s ? `<div class="skill-row"><span>Mastery</span><div class="meter"><span style="width:${Math.round(s.mastery * 100)}%"></span></div><b>${Math.round(s.mastery * 100)}%</b></div>` : '') +
      (summary.today === goal && !renderSide.cheered ? (renderSide.cheered = true, '<p class="msg ok">🎉 Daily goal reached!</p>') : '');
  }

  // ---------- Coach ----------
  function topicHtml(t) { return `<h4>${esc(t.title)}</h4><div>${esc(t.rule)}</div><div class="tag" style="margin-top:6px">Form</div><div>${esc(t.form)}</div><ul>${t.examples.map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="tag" style="margin-top:6px">Watch out</div><div>${esc(t.watchOut)}</div>`; }
  function builtInHtml(r) {
    if (r.kind === 'topic') return topicHtml(r.topic);
    if (r.kind === 'word') return `<h4>${esc(r.word)} <span class="tag">${esc(r.entry.pos)} · ${r.entry.level}</span></h4><div>${esc(r.entry.meaning)}</div><div style="margin-top:6px"><em>${esc(r.entry.example)}</em></div>${r.entry.pairs.length ? `<div class="tag" style="margin-top:6px">Common pairs</div><div>${r.entry.pairs.map(esc).join(' · ')}</div>` : ''}`;
    if (r.kind === 'corrections') return `<div>${esc(r.text)}</div><ul>${r.issues.map(i => `<li><s>${esc(i.found)}</s> → <strong>${esc(i.suggestion)}</strong><br><span class="muted-sm">${esc(i.why)}</span></li>`).join('')}</ul>`;
    return esc(r.text);
  }
  function setupCoach() {
    renderSide();
    const sound = $('soundBtn'), label = () => { sound.textContent = G.soundOn() ? '🔊 Sound on' : '🔇 Sound off'; };
    label(); sound.onclick = () => { G.setSound(!G.soundOn()); label(); };
    if ($('chat').dataset.ready) return;
    $('chat').dataset.ready = '1';
    $('coachMode').textContent = session.features?.llm ? 'AI coach · answers anything about English' : 'Built-in coach · grammar topics, word meanings and sentence checks';
    bubble('coach', session.features?.llm ? `Hi ${profile.name.split(' ')[0]}! Ask me anything about English, or paste a sentence and I’ll check it.` : 'Ask me to explain a grammar topic, ask what a word means, or paste a sentence for me to check.');
    $('chips').innerHTML = ['Explain the present perfect', 'When do I use “a” or “the”?', 'Check: “She don’t like coffee.”', 'What does “reliable” mean?'].map(c => `<button class="chip" type="button">${esc(c)}</button>`).join('');
    $('chips').onclick = e => { const c = e.target.closest('.chip'); if (c) askCoach(c.textContent.replace(/^Check: /, '')); };
    $('chatForm').onsubmit = e => { e.preventDefault(); const t = $('chatInput').value.trim(); if (t) { $('chatInput').value = ''; askCoach(t); } };
    $('chatInput').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('chatForm').requestSubmit(); } });
  }
  function bubble(who, content, raw = false) { const d = document.createElement('div'); d.className = `bubble ${who}`; if (raw) d.innerHTML = content; else d.textContent = content; $('chat').appendChild(d); $('chat').scrollTop = $('chat').scrollHeight; return d; }
  async function askCoach(text) {
    bubble('me', text);
    turns.push({ role: 'user', content: text }); turns = turns.slice(-10);
    const b = bubble('coach', 'Thinking…');
    try {
      const r = await B.coach({ level: levelFor(skill || profile.skill), skill: skill || profile.skill, focus: profile.focus, turns });
      if (r.text) { b.textContent = r.text; turns.push({ role: 'assistant', content: r.text }); }
      else { b.innerHTML = builtInHtml(r.builtIn) + (r.note ? `<div class="muted-sm" style="margin-top:6px">${esc(r.note)} This answer is from the built-in coach.</div>` : ''); turns.pop(); }
    } catch (e) { turns.pop(); b.textContent = e.message; }
  }

  document.addEventListener('keydown', e => {
    if (!q?.item || $('card').hidden || e.target.closest('input,textarea')) return;
    if (!answered && q.item.type === 'choice' && /^[1-9]$/.test(e.key)) $('card').querySelectorAll('.option')[Number(e.key) - 1]?.click();
    else if (answered && e.key === 'Enter') $('nextBtn')?.click();
  });
  document.addEventListener('DOMContentLoaded', start);
})();

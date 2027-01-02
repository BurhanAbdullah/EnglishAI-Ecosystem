/* Beat the AI: the learner and the neural model both forecast each answer, and the closer forecast wins.
   Forecasts are saved on the device as [learner, model, correct (0 or 1), time]. */
(() => {
  const $ = id => document.getElementById(id);
  const ROUNDS = 10, SKILLS = ['grammar', 'vocabulary', 'reading', 'writing', 'listening'];
  const SURE = [[0.5, 'Guessing', '50%'], [0.75, 'Fairly sure', '75%'], [0.95, 'Certain', '95%']];
  const pct = n => `${Math.round(n * 100)}%`;

  document.addEventListener('DOMContentLoaded', async () => {
    const { esc } = window.ME;
    await ME.requireLearner();
    let B, profile;
    try { B = await ME.learner.backend(); ({ profile } = await B.load()); }
    catch (e) { $('dCard').textContent = e.message; return; }
    if (!profile) { $('dCard').innerHTML = '<p>Tell the tutor your level first. It takes a minute.</p><div class="btn-row"><a class="btn primary" href="./learner.html">Set up →</a></div>'; return; }
    const canSpeak = 'speechSynthesis' in window;
    const skills = SKILLS.filter(s => s !== 'listening' || canSpeak);
    let match;

    const start = () => { match = { n: 0, you: 0, ai: 0, right: 0, surprises: [], seen: [] }; mirror(); next(); };
    const score = () => { $('dScore').textContent = `Round ${Math.min(match.n + 1, ROUNDS)} of ${ROUNDS} · You ${match.you} · AI ${match.ai}`; };

    async function next() {
      if (match.n >= ROUNDS) return finish();
      score();
      $('dCard').innerHTML = '<p class="muted-sm">Loading…</p>';
      let q;
      try { q = await B.next({ skill: skills[match.n % skills.length], exclude: match.seen, speech: false, audio: canSpeak }); }
      catch (e) { $('dCard').innerHTML = `<p class="msg err">${esc(e.message)}</p>`; return; }
      if (!q.item) return finish();
      const it = q.item;
      match.seen.push(it.id);
      let sure = null;
      $('dCard').innerHTML = `<p class="muted-sm">${esc(it.skill)} · ${it.level}</p>${it.passage ? `<div class="passage">${esc(it.passage)}</div>` : ''}
        ${it.audio ? '<p><button class="btn audio-btn" type="button" id="play">▶ Play audio</button></p>' : ''}<div class="prompt">${esc(it.prompt)}</div>
        <p><b>1. How sure are you?</b></p><div class="tabs" role="group" aria-label="How sure are you">${SURE.map(([v, label, p]) => `<button class="tab" type="button" data-sure="${v}" aria-pressed="false">${label} · ${p}</button>`).join('')}</div>
        <p><b>2. Answer</b></p>${it.type === 'choice' ? `<div class="options">${it.options.map((o, i) => `<button class="option" type="button" data-o="${i}" disabled><span>${esc(o)}</span></button>`).join('')}</div>`
          : '<form class="answer-row" id="dForm"><input id="dAnswer" autocomplete="off" spellcheck="false" aria-label="Your answer" placeholder="Type your answer" maxlength="400" required disabled><button class="btn primary" type="submit" disabled>Check</button></form>'}<div id="dFb"></div>`;
      if (it.audio) { $('play').onclick = () => MEVoice.say(it.audio); setTimeout(() => MEVoice.say(it.audio), 300); }
      const answers = () => $('dCard').querySelectorAll('.option, #dForm input, #dForm button');
      $('dCard').querySelectorAll('[data-sure]').forEach(b => b.onclick = () => {
        sure = Number(b.dataset.sure);
        $('dCard').querySelectorAll('[data-sure]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        answers().forEach(el => { el.disabled = false; });
        $('dAnswer')?.focus();
      });
      const submit = async (answer, button) => {
        if (sure === null) return;
        const mine = sure; sure = null;
        $('dCard').querySelectorAll('[data-sure], .option, #dForm input, #dForm button').forEach(el => { el.disabled = true; });
        let r;
        try { r = await B.answer(q, answer); } catch (e) { $('dFb').innerHTML = `<p class="msg err">${esc(e.message)}</p>`; return; }
        if (it.type === 'choice') $('dCard').querySelectorAll('.option').forEach(o => { if (o.querySelector('span').textContent === r.answer) o.classList.add('right'); else if (o === button) o.classList.add('wrong'); });
        const ai = typeof q.predicted === 'number' ? q.predicted : 0.5, got = r.correct ? 1 : 0;
        const gap = (ai - got) ** 2 - (mine - got) ** 2, won = Math.abs(gap) < 0.005 ? 'draw' : gap > 0 ? 'you' : 'ai';
        if (won !== 'draw') match[won]++;
        match.n++; match.right += got;
        if (!got && mine > 0.9) match.surprises.push({ prompt: it.prompt, answer: r.answer });
        await ME.learner.saveDuel([mine, ai, got, Date.now()]);
        if (got) MEGame.right(1); else MEGame.wrong();
        $('dFb').innerHTML = `<div class="feedback-box ${got ? 'good' : 'bad'}"><b>${got ? 'Correct.' : `Not quite. Answer: ${esc(r.answer)}`}</b><div>${esc(r.explain)}</div>
          <div><strong>You said ${pct(mine)}. The AI said ${pct(ai)}. ${won === 'you' ? 'You win this round.' : won === 'ai' ? 'The AI wins this round.' : 'A draw.'}</strong></div></div>
          <div class="btn-row"><button class="btn primary" type="button" id="dNext">${match.n >= ROUNDS ? 'See the result →' : 'Next round →'}</button></div>`;
        score(); mirror();
        $('dNext').onclick = next;
        $('dNext').focus({ preventScroll: true });
        $('dNext').scrollIntoView({ block: 'nearest' });
      };
      $('dCard').querySelectorAll('.option').forEach(b => b.onclick = () => submit(b.dataset.o, b));
      if ($('dForm')) $('dForm').onsubmit = e => { e.preventDefault(); submit($('dAnswer').value); };
    }

    function finish() {
      $('dScore').textContent = '';
      const title = match.you > match.ai ? 'You know yourself better than the AI does.' : match.you < match.ai ? 'The AI read you better this time.' : 'A tie.';
      if (match.you > match.ai) MEGame.win();
      $('dCard').innerHTML = `<div class="summary-score">${match.you} : ${match.ai}</div><h2>${title}</h2><p class="lead">You answered ${match.right} of ${match.n} correctly.</p>
        ${match.surprises.length ? `<h3 style="font-size:18px">Surprises worth a second look</h3><p class="muted-sm">You were certain and it went wrong.</p><ul>${match.surprises.map(s => `<li><strong>${esc(s.prompt)}</strong> Answer: ${esc(s.answer)}</li>`).join('')}</ul>` : ''}
        <div class="btn-row"><button class="btn primary" type="button" id="dAgain">Play again</button><a class="btn" href="./map.html">Map</a></div>`;
      $('dAgain').onclick = start;
    }

    // The mirror: how often the learner is right at each level of sureness, over all saved rounds.
    function mirror() {
      const rows = ME.learner.duels();
      $('dMirror').hidden = !rows.length;
      if (!rows.length) return;
      const lines = SURE.map(([v, label]) => {
        const at = rows.filter(r => r[0] === v), real = at.length ? at.filter(r => r[2]).length / at.length : 0;
        const note = at.length < 5 ? 'more rounds needed' : real < v - 0.1 ? 'you feel surer than you are' : real > v + 0.1 ? 'you know more than you think' : 'well judged';
        return `<div class="skill-row"><span>${label}</span><div class="meter"><span style="width:${Math.round(real * 100)}%"></span></div><b>${at.length ? pct(real) : '–'}</b></div><p class="muted-sm">${at.length} ${at.length === 1 ? 'answer' : 'answers'} · ${note}</p>`;
      }).join('');
      $('dMirror').innerHTML = `<h2 style="font-size:20px">Your confidence mirror</h2><p class="muted-sm">How often you are right at each level of sureness.</p>${lines}<div class="btn-row"><button class="btn" type="button" id="dCsv">Download my rounds (CSV)</button></div>`;
      $('dCsv').onclick = () => {
        const csv = 'time,your_forecast,model_forecast,correct\n' + ME.learner.duels().map(r => `${new Date(r[3]).toISOString()},${r[0]},${r[1]},${r[2]}`).join('\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'beat-the-ai.csv'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      };
    }

    start();
  });
})();

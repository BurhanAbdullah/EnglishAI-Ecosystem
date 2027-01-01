/* Vocabulary trainer: choose the meaning, with spaced review saved on the device. */
(() => {
  const $ = id => document.getElementById(id), LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'], DAYS = [0, 1, 3, 7, 21, 60];
  document.addEventListener('DOMContentLoaded', async () => {
    const { esc } = window.ME;
    const load = () => new Promise((ok, fail) => { if (window.MEEngine) return ok(); const s = document.createElement('script'); s.src = './assets/engine.js'; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
    try { await load(); } catch { $('wCard').textContent = 'Could not load the words. Check your connection and reload.'; return; }
    const dict = window.MEEngine.LEXICON, all = Object.keys(dict);
    let level = (await (await ME.learner.backend()).load()).profile?.level || 'A1', current = null;
    const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
    const inLevel = () => all.filter(w => dict[w].level === level);
    function next() {
      const saved = ME.learner.words(), now = Date.now(), list = inLevel();
      const known = list.filter(w => saved[w]?.[0] > 0).length;
      $('wStats').textContent = `${level}: ${known} of ${list.length} words learned`;
      $('wLevels').innerHTML = LEVELS.map(l => `<button class="tab" type="button" data-l="${l}" aria-pressed="${l === level}">${l}</button>`).join('');
      const due = shuffle(list.filter(w => saved[w] && saved[w][1] <= now && w !== current)), fresh = shuffle(list.filter(w => !saved[w] && w !== current));
      current = due[0] || fresh[0];
      if (!current) { $('wCard').innerHTML = '<h2>All caught up.</h2><p class="lead">Come back later to review, or try another level.</p>'; return; }
      const word = dict[current];
      const options = shuffle([current, ...shuffle(all.filter(w => w !== current && dict[w].level === level)).slice(0, 2)]);
      $('wCard').innerHTML = `<h2 id="word">${esc(current)}</h2><p class="muted-sm">${esc(word.pos)} · <button class="linkish" type="button" id="hear">▶ hear it</button></p>
        <div class="options">${options.map(w => `<button class="option" type="button" data-w="${esc(w)}"><span>${esc(dict[w].meaning)}</span></button>`).join('')}</div><div id="wFb"></div>`;
      $('hear').onclick = () => MEVoice.say(current);
      $('wCard').querySelectorAll('.option').forEach(b => b.onclick = async () => {
        const right = b.dataset.w === current, words = ME.learner.words(), box = right ? Math.min(5, (words[current]?.[0] || 0) + 1) : 0;
        words[current] = [box, Date.now() + (box ? DAYS[box] * 86400000 : 600000)];
        await ME.learner.saveWords(words);
        $('wCard').querySelectorAll('.option').forEach(o => { o.disabled = true; if (o.dataset.w === current) o.classList.add('right'); else if (o === b) o.classList.add('wrong'); });
        if (right) MEGame.right(1); else MEGame.wrong();
        $('wFb').innerHTML = `<div class="feedback-box ${right ? 'good' : 'bad'}"><b>${right ? 'Correct!' : 'Not quite.'}</b><div><em>${esc(word.example)}</em></div>${word.pairs.length ? `<div>Goes with: ${word.pairs.map(esc).join(' · ')}</div>` : ''}</div><div class="btn-row"><button class="btn primary" type="button" id="wNext">Next word →</button></div>`;
        $('wNext').onclick = next;
      });
    }
    $('wLevels').onclick = e => { const b = e.target.closest('[data-l]'); if (b) { level = b.dataset.l; current = null; next(); } };
    $('look').onsubmit = async e => {
      e.preventDefault();
      const q = $('q').value.trim().toLowerCase(); if (!q) return;
      $('found').innerHTML = '<p class="muted-sm">Searching…</p>';
      try {
        const r = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(q)}`, { referrerPolicy: 'no-referrer' });
        if (r.status === 404) { $('found').innerHTML = '<p class="msg info">No entry for that word. Check the spelling.</p>'; return; }
        if (!r.ok) throw new Error(String(r.status));
        const [entry] = await r.json(), phonetic = entry.phonetics?.find(p => p.text)?.text || '';
        $('found').innerHTML = `<h3>${esc(entry.word)} <span class="muted-sm">${esc(phonetic)}</span></h3><button class="btn" type="button" id="qHear">▶ Hear it</button>${entry.meanings.slice(0, 4).map(m => `<p><b>${esc(m.partOfSpeech)}</b></p><ul>${m.definitions.slice(0, 3).map(d => `<li>${esc(d.definition)}${d.example ? `<br><em>${esc(d.example)}</em>` : ''}</li>`).join('')}</ul>`).join('')}`;
        $('qHear').onclick = () => MEVoice.say(entry.word);
      } catch { $('found').innerHTML = '<p class="msg err">The dictionary could not be reached. Try again later.</p>'; }
    };
    next();
  });
})();

/* Pronunciation: ear training with near-identical words, speaking practice and a sound guide. */
(() => {
  const $ = id => document.getElementById(id);
  const PAIRS = [['ship', 'sheep'], ['live', 'leave'], ['full', 'fool'], ['bad', 'bed'], ['cat', 'cut'], ['cot', 'coat'], ['think', 'sink'], ['three', 'tree'], ['then', 'den'], ['vest', 'west'], ['vine', 'wine'], ['pat', 'bat'], ['fan', 'van'], ['rice', 'lice'], ['right', 'light'], ['chip', 'ship'], ['sin', 'sing'], ['walk', 'work'], ['hat', 'at'], ['seat', 'sheet']];
  const LINES = ['I live near the sea.', 'Three thin trees.', 'She sells very good vegetables.', 'We will walk to work.', 'Please turn right at the light.', 'The weather is better than yesterday.', 'Would you like a cup of coffee?', 'I thought about it thoroughly.', 'How far is the railway station?', 'Nice to meet you.'];
  const SOUNDS = [['th', 'Put the tip of your tongue lightly between your teeth.', 'think, this, mother'], ['v and w', 'For v, touch your top teeth to your lower lip. For w, round both lips.', 'very, west, vowel'], ['long and short i', 'The sound in “sheep” is long with spread lips. In “ship” it is short and relaxed.', 'sheep, ship, leave, live'], ['r and l', 'For l, the tongue touches behind the top teeth. For r, it does not touch.', 'right, light, really'], ['p and b', 'Both use the lips. p has a puff of air.', 'pen, Ben, cap, cab'], ['word endings', 'Finish the last consonant. Do not drop it or add a vowel after it.', 'asked, months, world'], ['word stress', 'One syllable is louder and longer.', 'PHOtograph, phoTOGraphy, photoGRAphic']];
  const rate = () => Number($('rate').value), pick = n => Math.floor(Math.random() * n);
  document.addEventListener('DOMContentLoaded', () => {
    const { esc } = window.ME, V = window.MEVoice, Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    $('accent').innerHTML = V.ACCENTS.map(([code, name]) => `<option value="${code}"${code === V.accent() ? ' selected' : ''}>${name}</option>`).join('');
    const note = () => { $('voiceNote').textContent = !V.supported ? 'This browser cannot read aloud. Try Chrome, Edge or Safari.' : V.hasVoice(V.accent()) ? 'Your device has a voice for this accent.' : 'Your device may not have this accent installed, so you could hear another one.'; };
    $('accent').onchange = () => { V.setAccent($('accent').value); note(); };
    note(); if (V.supported) speechSynthesis.onvoiceschanged = note;

    let score = 0, tries = 0;
    function ear() {
      const pair = PAIRS[pick(PAIRS.length)], answer = pair[pick(2)];
      $('ear').innerHTML = `<p><button class="btn audio-btn" type="button" id="playPair">▶ Play</button> <span class="muted-sm" id="score">Score ${score}/${tries}</span></p><div class="options">${pair.map(w => `<button class="option" type="button"><span>${w}</span></button>`).join('')}</div><div id="earFb"></div>`;
      $('playPair').dataset.answer = answer;
      $('playPair').onclick = () => V.say(answer, rate());
      $('ear').querySelectorAll('.option').forEach(b => b.onclick = () => {
        const right = b.textContent === answer; tries++; if (right) { score++; MEGame.right(1); } else MEGame.wrong();
        $('score').textContent = `Score ${score}/${tries}`;
        $('ear').querySelectorAll('.option').forEach(o => { o.disabled = true; if (o.textContent === answer) o.classList.add('right'); else if (o === b) o.classList.add('wrong'); });
        $('earFb').innerHTML = `<div class="btn-row">${pair.map((w, i) => `<button class="btn" type="button" data-say="${i}">▶ ${w}</button>`).join('')}<button class="btn primary" type="button" id="earNext">Next →</button></div>`;
        $('earFb').querySelectorAll('[data-say]').forEach(c => c.onclick = () => V.say(pair[c.dataset.say], rate()));
        $('earNext').onclick = ear;
      });
    }

    let line = 0;
    function talk() {
      const text = LINES[line % LINES.length];
      $('talk').innerHTML = `<div class="passage" style="font-size:20px" id="line">${esc(text)}</div><div class="btn-row"><button class="btn" type="button" id="hearLine">▶ Hear it</button>${Recognition ? '<button class="btn primary" type="button" id="micLine">🎤 Speak</button>' : ''}<button class="btn" type="button" id="nextLine">Another →</button></div><p id="result" aria-live="polite">${Recognition ? '' : '<span class="muted-sm">This browser cannot listen. Repeat after the voice, or try Chrome or Safari.</span>'}</p>`;
      $('hearLine').onclick = () => V.say(text, rate());
      $('nextLine').onclick = () => { line++; talk(); };
      if (Recognition) $('micLine').onclick = () => {
        const r = new Recognition(), button = $('micLine'); r.lang = V.accent(); r.interimResults = false; button.disabled = true;
        const words = s => s.toLowerCase().replace(/[^a-z' ]/g, '').split(/\s+/).filter(Boolean);
        r.onresult = e => {
          const heard = e.results[0][0].transcript, left = words(heard);
          const marks = text.split(' ').map(w => { const i = left.indexOf(words(w)[0]); if (i < 0) return `<s>${esc(w)}</s>`; left.splice(i, 1); return `<b>${esc(w)}</b>`; });
          const all = !marks.some(m => m.startsWith('<s>')); if (all) MEGame.win();
          $('result').innerHTML = `${marks.join(' ')}<br><span class="muted-sm">I heard: “${esc(heard)}”. ${all ? 'Every word came through.' : 'Struck-through words were not understood. Listen again and repeat.'}</span>`;
        };
        r.onerror = e => { $('result').textContent = e.error === 'not-allowed' ? 'Microphone access is blocked. Allow it in your browser settings.' : 'I didn’t catch that. Try again.'; };
        r.onend = () => { button.disabled = false; };
        r.start();
      };
    }

    $('sounds').innerHTML = SOUNDS.map(([name, tip, examples]) => `<div class="skill-row" style="grid-template-columns:1fr auto"><div><b>${name}</b><div>${tip}</div><div class="muted-sm">${examples}</div></div><button class="btn" type="button" data-examples="${examples}" aria-label="Hear examples of ${name}">▶</button></div>`).join('');
    $('sounds').onclick = e => { const b = e.target.closest('[data-examples]'); if (b) V.say(b.dataset.examples, rate()); };
    ear(); talk();
  });
})();

/* The game layer: stages, stars, points, combos, sounds and confetti.
   Stars and points come from saved progress, so backups and every device mode keep them. */
(() => {
  const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const SKILLS = ['grammar', 'vocabulary', 'reading', 'writing', 'speaking', 'listening'];
  const SOUND = 'modern-english-sound';
  const stars = t => !t?.total ? 0 : t.done >= t.total ? 3 : t.done / t.total >= 0.7 ? 2 : t.done / t.total >= 0.4 ? 1 : 0;

  /** The 36 stages in playing order. A stage opens when the one before it has a star;
      the first stage of each level up to the learner's own is always open. */
  function stages(summary, startLevel) {
    const start = Math.max(0, LEVELS.indexOf(startLevel));
    let previous = 0;
    return LEVELS.flatMap((level, l) => SKILLS.map((skill, i) => {
      const t = summary.levels[level].skills[skill], n = stars(t);
      const open = n > 0 || t.done > 0 || previous > 0 || (i === 0 && l <= start);
      previous = n;
      return { number: l * SKILLS.length + i + 1, level, skill, stars: n, open, ...t };
    }));
  }

  const soundOn = () => { try { return localStorage.getItem(SOUND) !== 'off'; } catch { return true; } };
  const setSound = on => { try { localStorage.setItem(SOUND, on ? 'on' : 'off'); } catch { /* storage blocked */ } };
  let audio;
  function tones(notes) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!soundOn() || !Ctx) return;
    audio ||= new Ctx();
    audio.resume?.();
    notes.forEach((hz, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.09;
      o.frequency.value = hz; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.2);
    });
  }
  function confetti(count = 60) {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < count; i++) {
      const p = document.createElement('i');
      p.style.cssText = `left:${Math.random() * 100}%;background:hsl(${Math.random() * 360} 85% 58%);animation-delay:${Math.random() * 0.4}s;animation-duration:${1.4 + Math.random()}s`;
      box.appendChild(p);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 3000);
  }

  window.MEGame = {
    LEVELS, SKILLS, stars, stages, soundOn, setSound, confetti,
    points: summary => (summary?.correct || 0) * 10,
    right: combo => tones(combo >= 3 ? [660, 880, 1175] : [660, 880]),
    wrong: () => tones([220]),
    win: () => { tones([523, 659, 784, 1047]); confetti(120); },
  };
})();

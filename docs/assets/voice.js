/* Read text aloud in the accent the learner chose, using the voices on their device. */
(() => {
  const ACCENTS = [['en-GB', 'British'], ['en-US', 'American'], ['en-AU', 'Australian'], ['en-IN', 'Indian'], ['en-IE', 'Irish'], ['en-ZA', 'South African']];
  const KEY = 'modern-english-accent', supported = 'speechSynthesis' in window;
  const accent = () => { try { return localStorage.getItem(KEY) || 'en-GB'; } catch { return 'en-GB'; } };
  const setAccent = a => { try { localStorage.setItem(KEY, a); } catch { /* storage blocked */ } };
  const voiceFor = a => supported ? speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === a) : null;
  function say(text, rate = 0.92) {
    if (!supported) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = accent(); u.rate = rate;
    const voice = voiceFor(u.lang); if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  }
  if (supported) speechSynthesis.getVoices(); // some browsers load the list on first request
  window.MEVoice = { ACCENTS, accent, setAccent, say, supported, hasVoice: a => Boolean(voiceFor(a)) };
})();

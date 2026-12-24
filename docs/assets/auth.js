/* Modern English shared client: session, navigation, API and learner storage.
   With the Node server (server/) it uses accounts and saves progress to the database.
   On a static host such as GitHub Pages it runs in "device mode": progress stays in this browser. */
(() => {
  const script = document.currentScript;
  const BASE = new URL('./', new URL('..', script.src)).href; // the docs/ root
  const VERSION = '2026.12.21';
  const esc = v => String(v ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
  const css = href => { if (document.querySelector(`link[data-me="${href}"]`)) return; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `${BASE}assets/${href}?v=${VERSION}`; l.dataset.me = href; document.head.appendChild(l); };
  ['tokens.css', 'ux.css', 'theme-lock.css', 'premium.css', 'visual-refresh.css', 'app.css'].forEach(css);

  class ApiError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
  async function api(path, { method = 'GET', body } = {}) {
    let r;
    try { r = await fetch(BASE + path.replace(/^\//, ''), { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); }
    catch { throw new ApiError(0, 'offline', 'Can’t reach the server. Check your connection and try again.'); }
    const data = await r.json().catch(() => null);
    if (!r.ok) throw new ApiError(r.status, data?.error ?? 'error', data?.message ?? 'Something went wrong. Please try again.');
    return data;
  }

  let sessionPromise;
  /** { mode: 'server'|'device', authenticated, user, features } */
  function session(refresh = false) {
    if (!sessionPromise || refresh) sessionPromise = (async () => {
      try {
        const r = await fetch(`${BASE}api/me`, { credentials: 'same-origin' });
        if (r.ok && (r.headers.get('content-type') ?? '').includes('json')) return { mode: 'server', ...(await r.json()) };
      } catch { /* fall through */ }
      return { mode: 'device', authenticated: false, user: null, features: { github: false, mail: false, llm: false } };
    })();
    return sessionPromise;
  }

  /** Send signed-out visitors to the login page. Device mode needs no account. */
  async function requireLearner() {
    const s = await session();
    if (s.mode === 'server' && !s.authenticated) {
      location.replace(`${BASE}login.html?next=${encodeURIComponent(location.pathname.split('/').pop() || 'learner.html')}`);
      return new Promise(() => {});
    }
    return s;
  }

  // ---- Learner backend ----
  // Server mode: questions come one at a time from the API and are graded there.
  // Device mode (static hosting): the offline engine runs in the browser and stores progress locally.
  const LOCAL = 'modern-english-learner-v1';
  const readLocal = () => { try { return JSON.parse(localStorage.getItem(LOCAL) || 'null') || {}; } catch { return {}; } };
  const writeLocal = v => { try { localStorage.setItem(LOCAL, JSON.stringify(v)); } catch { /* private mode or full */ } };
  const loadScript = src => new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => fail(new Error('Could not load the tutor. Check your connection.')); document.head.appendChild(s); });
  const DEFAULTS = { focus: 'everyday', dailyGoal: 20, placed: true };
  let backendPromise;
  function backend() {
    if (backendPromise) return backendPromise;
    backendPromise = (async () => {
      const s = await session();
      if (s.mode === 'server') return {
        mode: 'server',
        load: () => api('/api/learner'),
        saveProfile: p => api('/api/learner', { method: 'PUT', body: p }),
        next: o => api('/api/practice/next', { method: 'POST', body: o }),
        answer: (q, answer) => api('/api/practice/answer', { method: 'POST', body: { ticket: q.ticket, answer: String(answer) } }),
        coach: body => api('/api/coach', { method: 'POST', body }),
      };
      await loadScript(`${BASE}assets/engine.js?v=${VERSION}`);
      const E = window.MEEngine;
      let { profile = null, state = null } = readLocal();
      if (profile) profile = { ...DEFAULTS, ...profile };
      state = state || E.emptyState();
      const save = () => writeLocal({ profile, state });
      const summary = () => profile ? E.summarize(state, profile, Date.now()) : null;
      return {
        mode: 'device',
        load: async () => ({ profile, summary: summary() }),
        saveProfile: async p => { profile = p; save(); return { profile }; },
        next: async o => {
          const skill = o.placement !== undefined ? E.placementSkill(o.placement, o.speech, o.audio) : o.skill || profile.skill;
          if (!skill) return { item: null };
          const it = E.pickItem(state, { skill, level: profile.level, now: Date.now(), exclude: new Set(o.exclude), allowSpeak: o.speech, allowAudio: o.audio, ...(o.placement !== undefined ? { target: 0.5 } : {}) });
          if (!it) return { item: null };
          const order = it.type === 'choice' ? E.shuffled(it.options.length) : [];
          return { item: E.publicItem(it, order), predicted: it.predicted, local: { it, order } };
        },
        answer: async (q, answer) => {
          const { it, order } = q.local;
          const raw = it.type === 'choice' ? String(order[Number(answer)] ?? -1) : String(answer);
          const r = E.applyAttempt(state, { id: String(Date.now()), itemId: it.id, answer: raw, at: Date.now() }, profile.level);
          state = r.state; save();
          return { ...E.feedback(it, r.correct), summary: summary() };
        },
        coach: async body => ({ builtIn: E.coach(body.turns[body.turns.length - 1].content) }),
      };
    })();
    return backendPromise;
  }
  const learner = { backend, clearDevice() { localStorage.removeItem(LOCAL); localStorage.removeItem('modern-english-queue-v1'); } };

  // ---- Navigation ----
  const NAV = [['Home', 'index.html'], ['Tutor', 'learner.html'], ['Dashboard', 'dashboard.html'], ['Platform', 'platform.html'], ['Capabilities', 'capabilities.html'], ['Research', 'research.html'], ['Docs', 'docs.html'], ['Community', 'join.html']];
  function navigation(s) {
    let header = document.querySelector('.nav');
    if (!header) return;
    const current = location.pathname.split('/').pop() || 'index.html';
    let nav = header.querySelector('.desktop-nav, nav');
    if (!nav) { nav = document.createElement('nav'); header.appendChild(nav); }
    nav.className = 'desktop-nav';
    nav.innerHTML = NAV.map(([label, href]) => `<a${href === current ? ' class="active" aria-current="page"' : ''} href="${BASE}${href}">${label}</a>`).join('');
    header.querySelector('.github')?.remove();
    let actions = header.querySelector('.nav-actions');
    if (!actions) { actions = document.createElement('div'); actions.className = 'nav-actions'; header.appendChild(actions); }
    const admin = s.user?.role === 'ADMIN' ? `<a class="nav-link-sm" href="${BASE}admin.html">Admin</a>` : '';
    actions.innerHTML = s.authenticated
      ? `${admin}<a class="nav-user" href="${BASE}profile.html">${esc(s.user.name || s.user.email)}</a><button class="nav-logout" type="button" data-logout>Log out</button>`
      : s.mode === 'server' ? `<a class="nav-link-sm" href="${BASE}login.html">Log in</a><a class="nav-cta" href="${BASE}signup.html">Start free →</a>`
      : `<a class="nav-cta" href="${BASE}learner.html">Start practising →</a>`;
    // Mobile menu
    if (!header.querySelector('.mobile-nav-toggle')) {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'mobile-nav-toggle'; button.setAttribute('aria-label', 'Open menu'); button.setAttribute('aria-expanded', 'false');
      button.innerHTML = '<span></span><span></span><span></span>';
      const panel = document.createElement('div'); panel.className = 'mobile-nav-panel'; panel.hidden = true;
      panel.innerHTML = `<div class="mobile-nav-head"><span>Menu</span><button type="button" class="mobile-nav-close" aria-label="Close menu">×</button></div><nav>${nav.innerHTML}</nav><div class="mobile-nav-actions">${actions.innerHTML}</div>`;
      header.appendChild(button); document.body.appendChild(panel);
      const toggle = open => { panel.hidden = !open; button.setAttribute('aria-expanded', String(open)); document.body.classList.toggle('mobile-nav-open', open); };
      button.onclick = () => toggle(true);
      panel.querySelector('.mobile-nav-close').onclick = () => toggle(false);
      panel.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
    }
    document.querySelectorAll('[data-logout]').forEach(b => b.addEventListener('click', async () => {
      await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
      learner.clearDevice();
      location.href = `${BASE}index.html`;
    }));
    document.querySelectorAll('[data-start]').forEach(a => { a.href = BASE + (s.mode === 'server' && !s.authenticated ? 'signup.html' : 'learner.html'); });
    document.body.dataset.mode = s.mode;
  }

  window.ME = { BASE, api, ApiError, session, requireLearner, learner, esc };
  window.ModernEnglishAuth = { getSession: () => session() }; // used by older pages
  document.addEventListener('DOMContentLoaded', async () => navigation(await session()));
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(`${BASE}sw.js`).catch(() => {});
})();

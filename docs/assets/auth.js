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

  // ---- Learner storage ----
  const LOCAL = 'modern-english-learner-v1';
  const QUEUE = 'modern-english-queue-v1';
  const readLocal = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
  const writeLocal = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode or full */ } };

  const learner = {
    async load() {
      const s = await session();
      const local = readLocal(LOCAL) || { profile: null, state: null };
      if (s.mode !== 'server') return local;
      const remote = await api('/api/learner');
      writeLocal(LOCAL, { ...remote, owner: s.user.id });
      await learner.flush();
      return remote;
    },
    async saveProfile(profile) {
      const s = await session();
      if (s.mode === 'server') await api('/api/learner', { method: 'PUT', body: profile });
      writeLocal(LOCAL, { ...(readLocal(LOCAL) || {}), profile });
    },
    /** Store the browser's new state now; send the attempt to the server in the background. */
    async record(attempt, state) {
      const s = await session();
      const local = readLocal(LOCAL) || {};
      writeLocal(LOCAL, { ...local, state });
      if (s.mode !== 'server') return null;
      const queue = readLocal(QUEUE) || [];
      queue.push(attempt);
      writeLocal(QUEUE, queue.slice(-200));
      return learner.flush(state.answered);
    },
    async flush(expect) {
      const queue = readLocal(QUEUE) || [];
      if (!queue.length) return null;
      try {
        const r = await api('/api/attempts', { method: 'POST', body: { attempts: queue, ...(expect ? { expect } : {}) } });
        writeLocal(QUEUE, (readLocal(QUEUE) || []).filter(a => !queue.some(q => q.id === a.id)));
        if (r.state) writeLocal(LOCAL, { ...(readLocal(LOCAL) || {}), state: r.state });
        return r.state ?? null;
      } catch { return null; } // kept in the queue; retried on the next answer or visit
    },
    pending: () => (readLocal(QUEUE) || []).length,
    clearDevice() { localStorage.removeItem(LOCAL); localStorage.removeItem(QUEUE); },
  };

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
})();

(() => {
  const $ = id => document.getElementById(id);
  const show = (el, text, kind = 'err') => { el.textContent = text; el.className = `msg ${kind}`; el.hidden = false; };
  const NEXT = ['learner.html', 'dashboard.html', 'profile.html', 'admin.html'];
  const next = () => { const n = new URLSearchParams(location.search).get('next'); return NEXT.includes(n) ? n : 'learner.html'; };
  async function submitting(form, run) {
    const b = form.querySelector('button[type=submit]'), label = b.textContent;
    b.disabled = true; b.textContent = 'Please wait…';
    try { await run(); } finally { b.disabled = false; b.textContent = label; }
  }
  document.addEventListener('DOMContentLoaded', async () => {
    const s = await ME.session();
    if (s.mode === 'device' && !$('resetForm')) { $('deviceOnly').hidden = false; $('authBox').hidden = true; return; }
    if (s.authenticated && !$('resetForm')) { location.replace(`./${next()}`); return; }
    if (s.features?.github && $('gh')) { $('gh').hidden = false; $('ghOr').hidden = false; $('gh').href = `./auth/github?next=${next()}`; }
    const auth = new URLSearchParams(location.search).get('auth');
    const notes = { 'not-configured': 'GitHub sign-in isn’t set up on this site yet.', 'invalid-state': 'That sign-in link expired. Please try again.', failed: 'GitHub sign-in didn’t work. Please try again.', 'no-email': 'Your GitHub account needs a verified email address.', suspended: 'This account is suspended. Contact the project team.' };
    if (notes[auth] && $('msg')) show($('msg'), notes[auth]);
    const login = $('loginForm'), signup = $('signupForm'), reset = $('resetForm'), forgot = $('forgotForm');
    if (login) login.onsubmit = e => { e.preventDefault(); submitting(login, async () => {
      try { await ME.api('/api/auth/login', { method: 'POST', body: { email: login.email.value, password: login.password.value } }); location.href = `./${next()}`; }
      catch (err) { show($('msg'), err.message); }
    }); };
    if (signup) signup.onsubmit = e => { e.preventDefault(); submitting(signup, async () => {
      try { await ME.api('/api/auth/signup', { method: 'POST', body: { name: signup.name.value, email: signup.email.value, password: signup.password.value } }); ME.learner.clearDevice(); location.href = './learner.html'; }
      catch (err) { show($('msg'), err.message); }
    }); };
    if ($('forgotBtn')) $('forgotBtn').onclick = () => { if (!s.features?.mail) { show($('msg'), 'Password reset by email isn’t set up on this site. Contact the project team to reset it.', 'info'); return; } forgot.hidden = false; $('femail').value = login.email.value; $('femail').focus(); };
    if (forgot) forgot.onsubmit = e => { e.preventDefault(); submitting(forgot, async () => {
      try { await ME.api('/api/auth/forgot', { method: 'POST', body: { email: $('femail').value } }); show($('fmsg'), 'If that email has an account, a reset link is on its way. It works for 30 minutes.', 'ok'); }
      catch (err) { show($('fmsg'), err.message); }
    }); };
    if (reset) {
      const token = location.hash.slice(1);
      if (!token) show($('msg'), 'This page needs the link from your reset email.');
      reset.onsubmit = e => { e.preventDefault(); submitting(reset, async () => {
        try { await ME.api('/api/auth/reset', { method: 'POST', body: { token, password: $('password').value } }); history.replaceState(null, '', location.pathname); location.href = './learner.html'; }
        catch (err) { show($('msg'), err.message); }
      }); };
    }
  });
})();

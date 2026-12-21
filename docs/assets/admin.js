(() => {
  const $ = id => document.getElementById(id), { esc } = window.ME;
  let status = 'PENDING', page = 0;
  const date = d => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  async function overview() { const o = await ME.api('/api/admin/overview'); $('aUsers').textContent = o.users; $('aActive').textContent = o.active; $('aPending').textContent = o.pending; }
  async function apps() {
    const r = await ME.api(`/api/admin/applications?status=${status}&page=${page}`);
    $('apps').innerHTML = r.applications.length ? r.applications.map(a => `<div style="padding:14px 0;border-bottom:1px solid #eef0f5"><strong>${esc(a.applicantName)}</strong> · <a href="mailto:${esc(a.applicantEmail)}">${esc(a.applicantEmail)}</a> <span class="muted-sm">· ${esc(a.area || '')} · ${esc(a.affiliation || '')} ${esc(a.country || '')} · ${date(a.createdAt)}</span>
      ${a.cvDriveUrl ? `<div><a href="${esc(a.cvDriveUrl)}" rel="noopener noreferrer" target="_blank">${esc(a.cvDriveUrl)}</a></div>` : ''}<p style="margin:6px 0"><b>Interest:</b> ${esc(a.motivation)}</p><p style="margin:6px 0"><b>Contribution:</b> ${esc(a.contribution || '')}</p>
      <div class="btn-row" style="margin-top:6px">${['ACCEPTED', 'REJECTED', 'PENDING'].filter(x => x !== a.status).map(x => `<button class="btn" data-app="${a.id}" data-to="${x}">${{ ACCEPTED: 'Accept', REJECTED: 'Reject', PENDING: 'Move to pending' }[x]}</button>`).join('')}</div></div>`).join('') : '<p class="muted-sm">Nothing here.</p>';
    $('aMore').hidden = !r.more; $('aPrev').hidden = page === 0;
  }
  async function users(q = '') {
    const r = await ME.api(`/api/admin/users?q=${encodeURIComponent(q)}`);
    $('users').innerHTML = `<div style="overflow:auto"><table class="table"><tr><th>Email</th><th>Name</th><th>Role</th><th>Answers</th><th>Joined</th><th></th></tr>${r.users.map(u => `<tr><td>${esc(u.email)}</td><td>${esc(u.name || '')}</td><td>${u.role}</td><td>${u.answered}</td><td>${date(u.createdAt)}</td><td>${u.role === 'ADMIN' ? '' : `<button class="btn" data-user="${u.id}" data-to="${u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'}">${u.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}</button>`}</td></tr>`).join('')}</table></div>`;
  }
  document.addEventListener('DOMContentLoaded', async () => {
    const s = await ME.session();
    if (s.mode !== 'server') { $('loading').textContent = 'Administration needs the Modern English server.'; return; }
    if (!s.authenticated) { location.replace('./login.html?next=admin.html'); return; }
    if (s.user.role !== 'ADMIN') { $('loading').textContent = 'This page is for administrators.'; return; }
    $('loading').hidden = true; $('adm').hidden = false;
    await Promise.all([overview(), apps(), users()]);
    $('aTabs').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; status = b.dataset.s; page = 0; $('aTabs').querySelectorAll('.tab').forEach(t => t.setAttribute('aria-pressed', String(t === b))); apps(); };
    $('aMore').onclick = () => { page++; apps(); }; $('aPrev').onclick = () => { page = Math.max(0, page - 1); apps(); };
    $('apps').onclick = async e => { const b = e.target.closest('[data-app]'); if (!b) return; b.disabled = true; try { await ME.api(`/api/admin/applications/${b.dataset.app}`, { method: 'POST', body: { status: b.dataset.to } }); await Promise.all([apps(), overview()]); } catch (err) { alert(err.message); b.disabled = false; } };
    $('users').onclick = async e => { const b = e.target.closest('[data-user]'); if (!b) return; if (b.dataset.to === 'SUSPENDED' && !confirm('Suspend this account? They will be logged out.')) return; try { await ME.api(`/api/admin/users/${b.dataset.user}`, { method: 'POST', body: { status: b.dataset.to } }); users($('uq').value); } catch (err) { alert(err.message); } };
    $('uForm').onsubmit = e => { e.preventDefault(); users($('uq').value); };
  });
})();

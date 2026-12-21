(() => {
  const $ = id => document.getElementById(id);
  document.addEventListener('DOMContentLoaded', async () => {
    const s = await ME.requireLearner();
    let data; try { data = await ME.learner.load(); } catch (e) { $('loading').textContent = e.message; return; }
    $('loading').hidden = true; $('prof').hidden = false;
    const f = $('pForm'), p = data.profile || { name: s.user?.name || '', firstLanguage: '', level: 'B1', skill: 'grammar', goal: '' };
    for (const k of ['name', 'firstLanguage', 'level', 'skill', 'goal']) f[k].value = p[k] || '';
    f.onsubmit = async e => {
      e.preventDefault(); const m = $('pMsg');
      const v = Object.fromEntries(new FormData(f)); for (const k in v) v[k] = v[k].trim();
      try { await ME.learner.saveProfile(v); m.className = 'msg ok'; m.textContent = 'Saved.'; } catch (err) { m.className = 'msg err'; m.textContent = err.message; }
      m.hidden = false;
    };
    if (s.mode === 'server') {
      $('account').hidden = false; $('accEmail').textContent = `Signed in as ${s.user.email}`;
      if (!s.user.hasPassword) $('delPwField').hidden = true;
      $('delForm').onsubmit = async e => {
        e.preventDefault();
        try { await ME.api('/api/me', { method: 'DELETE', body: { password: $('delPw').value || undefined, confirm: $('delConfirm').value } }); ME.learner.clearDevice(); location.href = './index.html'; }
        catch (err) { $('delMsg').textContent = err.message; $('delMsg').hidden = false; }
      };
    } else {
      $('deviceBox').hidden = false;
      $('wipe').onclick = () => { if (confirm('Erase all your progress on this device? This cannot be undone.')) { ME.learner.clearDevice(); location.href = './learner.html'; } };
    }
  });
})();

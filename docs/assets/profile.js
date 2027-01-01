(() => {
  const $ = id => document.getElementById(id);
  document.addEventListener('DOMContentLoaded', async () => {
    const s = await ME.requireLearner();
    let B, d; try { B = await ME.learner.backend(); d = await B.load(); } catch (e) { $('loading').textContent = e.message; return; }
    $('loading').hidden = true; $('prof').hidden = false;
    const f = $('pForm'), p = d.profile || { name: s.user?.name || '', firstLanguage: '', level: 'B1', skill: 'grammar', goal: '', focus: 'everyday', dailyGoal: 20, placed: false };
    for (const k of ['name', 'firstLanguage', 'level', 'skill', 'goal', 'focus', 'dailyGoal']) f[k].value = p[k] ?? '';
    f.onsubmit = async e => {
      e.preventDefault(); const m = $('pMsg');
      const v = Object.fromEntries(new FormData(f));
      const next = { name: v.name.trim(), firstLanguage: v.firstLanguage.trim(), level: v.level, skill: v.skill, goal: v.goal.trim(), focus: v.focus, dailyGoal: Number(v.dailyGoal), placed: p.placed ?? true };
      try { await B.saveProfile(next); m.className = 'msg ok'; m.textContent = 'Saved.'; } catch (err) { m.className = 'msg err'; m.textContent = err.message; }
      m.hidden = false;
    };
    $('retake').onclick = async () => { await B.saveProfile({ ...p, placed: false }); location.href = './learner.html'; };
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
      $('backup').onclick = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await ME.learner.exportDevice($('backupPw').value)], { type: 'application/json' })); a.download = `modern-english-progress-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
      $('restore').onchange = async e => {
        const file = e.target.files[0]; if (!file || !confirm('Replace the progress on this device with this backup?')) return;
        try { const text = await file.text(); let locked = false; try { locked = Boolean(JSON.parse(text).locked); } catch { /* refused below */ } await ME.learner.importDevice(text, locked ? prompt('This backup has a password. Enter it:') : ''); location.href = './dashboard.html'; }
        catch (err) { $('backupMsg').textContent = err.message; $('backupMsg').hidden = false; }
      };
      $('wipe').onclick = () => { if (confirm('Erase all your progress on this device? This cannot be undone.')) { ME.learner.clearDevice(); location.href = './learner.html'; } };
    }
  });
})();

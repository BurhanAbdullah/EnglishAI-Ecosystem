(() => {
  const form = document.getElementById('joinForm'), done = document.getElementById('done'), doneText = document.getElementById('doneText'), copyAgain = document.getElementById('copyAgain'), msg = document.getElementById('joinMsg');
  if (!form) return;
  let prepared = '';
  const build = d => ['Hello Dr. Mudasir Rahman,', '', 'I would like to contribute to Modern English.', `Name: ${d.name}`, `Email: ${d.email}`, `Role or affiliation: ${d.role || 'Not specified'}`, `Country or region: ${d.country || 'Not specified'}`, `Contribution area: ${d.area}`, `Profile: ${d.profile || 'Not provided'}`, '', `What interests me: ${d.interest}`, '', `How I can contribute: ${d.contribution}`].join('\n');
  async function copy() { try { await navigator.clipboard.writeText(prepared); doneText.textContent = 'Your introduction was copied. Paste it into a GitHub issue or discussion on the repository.'; } catch { doneText.textContent = prepared; } }
  copyAgain.hidden = true; copyAgain.addEventListener('click', copy);
  ME.session().then(s => { if (s.mode === 'device') { document.getElementById('privacyText').innerHTML = '<strong>Nothing is sent automatically.</strong> We prepare a message you can post on GitHub.'; form.querySelector('button[type=submit]').textContent = 'Prepare introduction →'; } });
  form.addEventListener('submit', async e => {
    e.preventDefault(); msg.hidden = true;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const d = Object.fromEntries(new FormData(form)), s = await ME.session(), b = form.querySelector('button[type=submit]');
    if (s.mode === 'server') {
      b.disabled = true;
      try { await ME.api('/api/applications', { method: 'POST', body: d }); form.hidden = true; done.hidden = false; doneText.textContent = 'The project leads will reply by email.'; }
      catch (err) { msg.textContent = err.message; msg.hidden = false; }
      finally { b.disabled = false; }
    } else {
      prepared = build(d); document.getElementById('doneEyebrow').textContent = 'Ready to share'; document.getElementById('doneTitle').textContent = 'Your introduction is prepared.';
      copyAgain.hidden = false; done.hidden = false; await copy();
    }
    done.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
})();

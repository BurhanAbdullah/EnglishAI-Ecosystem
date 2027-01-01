(() => {
  const $ = id => document.getElementById(id);
  const L = { grammar: 'Grammar', vocabulary: 'Vocabulary', reading: 'Reading', writing: 'Writing', speaking: 'Speaking', listening: 'Listening' };
  const FOCUS = { everyday: 'everyday life', work: 'work', travel: 'travel', exams: 'exams', study: 'study' };
  const WHY = { teach: 'Your recent answers show this needs a fresh look, so the tutor starts with easier questions and explanations.', practice: 'You are building this skill. Practice at your level will make it reliable.', review: 'You are close to mastering this. A review set will help it stick.', 'increase-difficulty': 'You are answering confidently, so the tutor will raise the difficulty.', assess: 'You haven’t tried this yet. A short set will find your level.' };
  document.addEventListener('DOMContentLoaded', async () => {
    await ME.requireLearner();
    let d; try { d = await (await ME.learner.backend()).load(); } catch (e) { $('loading').textContent = e.message; return; }
    if (!d.profile) { location.replace('./learner.html'); return; }
    const p = d.profile, s = d.summary;
    $('loading').hidden = true; $('dash').hidden = false;
    $('dName').textContent = `${p.name.split(' ')[0]}’s progress.`;
    $('dGoal').textContent = `Learning for ${FOCUS[p.focus] || 'everyday life'} · daily goal ${s.today}/${s.dailyGoal}${p.goal ? ` · ${p.goal}` : ''}`;
    $('sAnswered').textContent = s.answered; $('sAcc').textContent = s.answered ? `${Math.round(s.correct / s.answered * 100)}%` : '—';
    $('sStreak').textContent = s.streak; $('sDue').textContent = s.due;
    $('skills').innerHTML = Object.keys(L).map(k => { const v = s.skills[k]; return `<div class="skill-row"><a href="./learner.html?skill=${k}">${L[k]}</a><div class="meter" title="Mastery"><span style="width:${v ? Math.round(v.mastery * 100) : 0}%"></span></div><b>${v ? v.level : '—'}</b></div>`; }).join('') + '<p class="muted-sm">The bar shows mastery; the letters show your estimated level. A dash means not started.</p>';
    $('levels').innerHTML = Object.entries(s.levels || {}).map(([level, v]) => `<details class="level-block"><summary class="skill-row"><span><b>${level}</b></span><div class="meter"><span style="width:${Math.round(v.done / v.total * 100)}%"></span></div><b>${Math.floor(v.done / v.total * 100)}%</b></summary>${Object.entries(v.skills).map(([k, t]) => `<div class="skill-row"><a href="./learner.html?skill=${k}&level=${level}">${L[k]}</a><div class="meter"><span style="width:${Math.round(t.done / t.total * 100)}%"></span></div><b>${t.done}/${t.total}</b></div>`).join('')}</details>`).join('');
    $('recTitle').textContent = `${{ teach: 'Rebuild', practice: 'Practise', review: 'Review', 'increase-difficulty': 'Stretch', assess: 'Try' }[s.next.action] || 'Practise'} ${L[s.next.skill].toLowerCase()}`;
    $('recText').textContent = `${WHY[s.next.action] || ''} It also matters for ${FOCUS[p.focus] || 'your goals'}.`;
    $('recBtn').href = `./learner.html?skill=${s.next.skill}`;
  });
})();

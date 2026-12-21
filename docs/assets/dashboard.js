(() => {
  const E = window.MEEngine, $ = id => document.getElementById(id), { esc } = window.ME;
  const L = { grammar: 'Grammar', vocabulary: 'Vocabulary', reading: 'Reading', writing: 'Writing', speaking: 'Speaking', listening: 'Listening' };
  const WHY = { teach: 'Your recent answers show this needs a fresh look, so the tutor will start with easier questions and explanations.', practice: 'You are building this skill. Focused practice at your level will make it reliable.', review: 'You are close to mastering this. A review set will help it stick.', 'increase-difficulty': 'You are answering confidently, so the tutor will raise the difficulty.', assess: 'Answer a short set so the tutor can find your level.' };
  document.addEventListener('DOMContentLoaded', async () => {
    await ME.requireLearner();
    let data; try { data = await ME.learner.load(); } catch (e) { $('loading').textContent = e.message; return; }
    if (!data.profile) { location.replace('./learner.html'); return; }
    const p = data.profile, s = data.state || E.emptyState(), now = Date.now();
    $('loading').hidden = true; $('dash').hidden = false;
    $('dName').textContent = `${p.name.split(' ')[0]}’s progress.`;
    $('dGoal').textContent = p.goal ? `Goal: ${p.goal}` : 'Every answer updates your level, and anything you miss comes back for review.';
    $('sAnswered').textContent = s.answered; $('sAcc').textContent = s.answered ? `${Math.round(s.correct / s.answered * 100)}%` : '—';
    $('sStreak').textContent = E.streak(s, now); $('sDue').textContent = E.dueCount(s, now);
    $('skills').innerHTML = E.SKILLS.map(k => { const v = s.skills[k]; return `<div class="skill-row"><a href="./learner.html?skill=${k}">${L[k]}</a><div class="meter" title="Mastery"><span style="width:${v ? Math.round(v.mastery * 100) : 0}%"></span></div><b>${v ? E.levelName(v.ability) : '—'}</b></div>`; }).join('') + '<p class="muted-sm">The bar shows mastery; the letters show your estimated level. A dash means not started.</p>';
    const target = E.weakestSkill(s, p.skill), d = E.decide(s, target);
    $('recTitle').textContent = `${{ teach: 'Rebuild', practice: 'Practise', review: 'Review', 'increase-difficulty': 'Stretch', assess: 'Start' }[d.action] || 'Practise'} ${L[target].toLowerCase()}`;
    $('recText').textContent = WHY[d.action] || ''; $('recBtn').href = `./learner.html?skill=${target}`;
  });
})();

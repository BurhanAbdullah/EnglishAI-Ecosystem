(() => {
  const $ = id => document.getElementById(id);
  const L = { grammar: 'Grammar', vocabulary: 'Words', reading: 'Reading', writing: 'Writing', speaking: 'Speaking', listening: 'Listening' };
  const WORLD = { A1: 'First steps', A2: 'Everyday talk', B1: 'Getting around', B2: 'Speaking up', C1: 'Fine detail', C2: 'Mastery' };
  document.addEventListener('DOMContentLoaded', async () => {
    await ME.requireLearner();
    let d; try { d = await (await ME.learner.backend()).load(); } catch (e) { $('loading').textContent = e.message; return; }
    if (!d.profile) { location.replace('./learner.html'); return; }
    const G = window.MEGame, s = d.summary, all = G.stages(s, d.profile.level);
    // Where to play next: at the learner's own level first, then anywhere still short of three stars.
    const own = all.findIndex(x => x.level === d.profile.level);
    const order = [...all.slice(own), ...all.slice(0, own)];
    const now = order.find(x => x.open && !x.stars) || order.find(x => x.open && x.stars < 3);
    $('loading').hidden = true; $('map').hidden = false;
    $('mPoints').textContent = G.points(s); $('mStars').textContent = `${all.reduce((n, x) => n + x.stars, 0)}/${all.length * 3}`;
    $('mStreak').textContent = s.streak; $('mToday').textContent = `${s.today}/${s.dailyGoal}`;
    // Daily goal: celebrate once per day when it is reached.
    const met = s.today >= s.dailyGoal;
    $('goal').innerHTML = `<b>${met ? '🎁 Daily goal reached!' : `🎯 Daily goal: ${s.dailyGoal - s.today} more to go`}</b><div class="meter"><span style="width:${Math.min(100, Math.round(s.today / s.dailyGoal * 100))}%"></span></div>`;
    const day = new Date().toDateString();
    try { if (met && localStorage.getItem('modern-english-goal-day') !== day) { localStorage.setItem('modern-english-goal-day', day); G.win(); } } catch { /* storage blocked */ }
    const won = all.reduce((n, x) => n + x.stars, 0);
    const badges = [['🌱', 'First answer', s.answered, 1], ['💯', '100 correct', s.correct, 100], ['🏆', '500 correct', s.correct, 500],
      ['🔥', '3 day streak', s.streak, 3], ['⚡', '30 day streak', s.streak, 30], ['⭐', '25 stars', won, 25], ['🌟', '108 stars', won, all.length * 3],
      ...G.LEVELS.map(l => ['🎓', `${l} complete`, s.levels[l].done, s.levels[l].total])];
    $('badges').innerHTML = badges.map(([icon, name, have, need]) => `<li class="badge${have >= need ? ' won' : ''}"><span aria-hidden="true">${icon}</span><b>${name}</b><small>${have >= need ? 'Earned' : `${Math.min(have, need)} of ${need}`}</small></li>`).join('');
    const href = x => `./learner.html?skill=${x.skill}&level=${x.level}`;
    if (now) { $('play').href = href(now); $('play').textContent = `▶ Play stage ${now.number}`; }
    else { $('play').href = './learner.html'; $('play').textContent = 'All stars won · keep practising'; }
    $('worlds').innerHTML = G.LEVELS.map(level => `<section class="world"><h2>${level} · ${WORLD[level]}</h2><ol class="path">${all.filter(x => x.level === level).map(x => {
      const label = `Stage ${x.number}: ${L[x.skill]}, ${x.open ? `${x.stars} of 3 stars` : 'locked'}`;
      const inner = `<span class="node">${x.open ? x.number : '🔒'}</span><span class="stars" aria-hidden="true">${'★'.repeat(x.stars)}<i>${'★'.repeat(3 - x.stars)}</i></span><small>${L[x.skill]}</small>`;
      return `<li>${x.open ? `<a class="stage${x === now ? ' now' : ''}" href="${href(x)}" aria-label="${label}">${inner}</a>` : `<span class="stage locked" role="img" aria-label="${label}">${inner}</span>`}</li>`;
    }).join('')}</ol></section>`).join('');
  });
})();

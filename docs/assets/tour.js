(() => {
  const CHAPTERS = [[0, 'Welcome'], [8, 'Set up your tutor'], [17, 'Level check'], [30, 'Level map'], [38, 'Playing a stage'], [58, 'Listening and speaking'], [70, 'Coach'], [81, 'Words'], [90, 'Pronunciation and accents'], [109, 'Dashboard'], [119, 'Backup and profile'], [128, 'Start']];
  document.addEventListener('DOMContentLoaded', () => {
    const video = document.querySelector('video'), list = document.getElementById('chapters');
    list.innerHTML = CHAPTERS.map(([t, name]) => `<li><button class="linkish" type="button" data-t="${t}">${name}</button> <span class="muted-sm">${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</span></li>`).join('');
    list.onclick = e => { const b = e.target.closest('[data-t]'); if (b) { video.currentTime = Number(b.dataset.t); video.play(); video.scrollIntoView({ block: 'center' }); } };
  });
})();

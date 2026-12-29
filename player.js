// Audio-Player der Website. Wird nur auf Seiten geladen, die einen Player haben.
// Übersetzte Seiten bringen ihre Beschriftungen in <script id="worte"> mit. Auf der deutschen Seite steht der Text hier.
const worte = JSON.parse(document.getElementById('worte')?.textContent || '{}'), wort = w => worte[w] || w;
const alle = [];
const zeit = s => { s = Math.floor(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
document.querySelectorAll('.pl').forEach(pl => {
  const audio = new Audio(); audio.preload = 'none'; audio.src = pl.dataset.src; alle.push(audio);
  const q = s => pl.querySelector(s), btn = q('.pl-btn'), track = q('.pl-track'), time = q('.pl-time');
  let wunsch = null;   // gewünschte Stelle, solange die Länge noch nicht bekannt ist
  const zeig = a => {
    q('.pl-fill').style.width = q('.pl-knob').style.left = a * 100 + '%';
    track.setAttribute('aria-valuenow', Math.round(a * 100)); track.setAttribute('aria-valuetext', zeit(a * (audio.duration || 0)));
  };
  const spring = a => {
    a = Math.min(1, Math.max(0, a));
    if (isFinite(audio.duration)) audio.currentTime = a * audio.duration;
    else { wunsch = a; audio.preload = 'metadata'; audio.load(); }
    zeig(a);
  };
  audio.addEventListener('loadedmetadata', () => { if (wunsch != null) { audio.currentTime = wunsch * audio.duration; wunsch = null; } });
  audio.addEventListener('timeupdate', () => { if (audio.duration) zeig(audio.currentTime / audio.duration); time.textContent = zeit(audio.currentTime); });
  audio.addEventListener('play', () => { alle.forEach(a => a !== audio && a.pause()); pl.classList.add('playing'); btn.setAttribute('aria-label', wort('Pause')); });
  audio.addEventListener('pause', () => { pl.classList.remove('playing'); btn.setAttribute('aria-label', wort('Abspielen')); });
  audio.addEventListener('error', () => { time.textContent = wort('Datei fehlt'); });
  btn.addEventListener('click', () => { audio.paused ? audio.play().catch(() => {}) : audio.pause(); });
  const zieh = e => { const r = track.getBoundingClientRect(); spring((e.clientX - r.left) / r.width); };
  track.addEventListener('pointerdown', e => { track.setPointerCapture(e.pointerId); zieh(e); });
  track.addEventListener('pointermove', e => { if (track.hasPointerCapture(e.pointerId)) zieh(e); });
  track.addEventListener('keydown', e => {
    const d = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
    if (d && audio.duration) { e.preventDefault(); spring((audio.currentTime + d) / audio.duration); }
  });
});

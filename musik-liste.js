// Songlisten und Alben auf der Website. Wird nur auf Seiten geladen, die welche haben.
// Cover und Musik liegen bei den Künstler*innen. Geladen wird dort erst, wenn jemand etwas abspielt oder die Cover zeigt.
// Ausnahme: In der Musikbibliothek stehen kleine Kopien der Cover von der eigenen Website gleich im HTML (editor-bibliothek.js).
(() => {
  // Übersetzte Seiten bringen ihre Beschriftungen in <script id="worte"> mit. Auf der deutschen Seite steht der Text hier.
  const worte = JSON.parse(document.getElementById('worte')?.textContent || '{}'), wort = w => worte[w] || w;
  const bild = p => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
  const Z = { play: 'M8 5v14l11-7z', pause: 'M6 5h4v14H6zM14 5h4v14h-4z', vor: 'M5 5v14l10-7zM16 5h3v14h-3z', zur: 'M19 5v14L9 12zM5 5h3v14H5z', zu: 'M5.700 4 12 10.300 18.300 4 20 5.700 13.700 12l6.300 6.300-1.700 1.700L12 13.700 5.700 20 4 18.300 10.300 12 4 5.700z' };
  const zeit = s => { s = Math.floor(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const el = (tag, o = {}, ...k) => { const e = Object.assign(document.createElement(tag), o); e.append(...k); return e; };
  const audio = new Audio(); audio.preload = 'none';
  let liste = [], an = -1, fehler = 0;

  const mal = (wo, src, name) => {
    const leer = () => wo.replaceChildren(el('span', { textContent: (name || '?')[0].toUpperCase() }));
    if (!src) return leer();
    const i = new Image(); i.alt = ''; i.onload = () => wo.replaceChildren(i); i.onerror = leer; i.referrerPolicy = 'no-referrer'; i.src = src;
  };
  const cover = () => {
    document.querySelectorAll('.ml-bild[data-b]').forEach(b => { mal(b, b.dataset.b, b.textContent); b.removeAttribute('data-b'); });
    document.querySelectorAll('.ml-cover').forEach(b => { b.hidden = true; });
  };

  const leiste = el('section', { className: 'ml-leiste', hidden: true }); leiste.setAttribute('aria-label', wort('Player'));
  const knopf = (z, name, tu, cls = '') => { const b = el('button', { type: 'button', innerHTML: bild(Z[z]), onclick: tu, className: cls }); b.setAttribute('aria-label', name); return b; };
  const regler = el('input', { type: 'range', min: 0, max: 1000, value: 0 }); regler.setAttribute('aria-label', wort('Position'));
  const bildchen = el('span', { className: 'ml-bild' }), titel = el('b'), wer = el('span');
  const los = knopf('play', wort('Abspielen'), () => audio.paused ? audio.play().catch(() => {}) : audio.pause(), 'haupt');
  leiste.append(regler, bildchen, el('span', { className: 'ml-t' }, titel, wer), knopf('zur', wort('Zurück'), () => audio.currentTime > 4 ? audio.currentTime = 0 : spiel(an - 1)), los, knopf('vor', wort('Weiter'), () => spiel(an + 1)), knopf('zu', wort('Player schließen'), () => { audio.pause(); leiste.hidden = true; document.body.style.paddingBottom = ''; }));
  document.body.append(leiste);

  function spiel(n, neu) {
    if (neu) liste = neu;
    if (n < 0 || n >= liste.length) return audio.pause();
    an = n; const s = liste[n];
    if (typeof alle !== 'undefined') alle.forEach(a => a.pause());      // die einzelnen Player der Seite (player.js)
    cover(); audio.src = s.u; audio.play().catch(() => {}); regler.value = 0;
    titel.textContent = s.t; wer.textContent = s.k; mal(bildchen, s.b, s.t); leiste.hidden = false; document.body.style.paddingBottom = leiste.offsetHeight + 'px';
    if ('mediaSession' in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: s.t, artist: s.k, ...(s.b ? { artwork: [{ src: s.b }] } : {}) });
    zeig();
  }
  const zeig = () => document.querySelectorAll('.ml-go').forEach(b => { const ja = !leiste.hidden && b.dataset.u === liste[an]?.u; b.classList.toggle('an', ja); ja ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); });
  const stand = () => { los.innerHTML = bild(Z[audio.paused ? 'play' : 'pause']); los.setAttribute('aria-label', audio.paused ? wort('Abspielen') : wort('Pause')); };
  audio.addEventListener('play', stand); audio.addEventListener('pause', stand);
  audio.addEventListener('playing', () => { fehler = 0; });
  audio.addEventListener('ended', () => spiel(an + 1));
  audio.addEventListener('error', () => { wer.textContent = wort('Dieser Song ist gerade nicht erreichbar.'); if (++fehler < 3) setTimeout(() => audio.error && spiel(an + 1), 1800); });
  audio.addEventListener('timeupdate', () => { if (audio.duration && !regler.matches(':active')) regler.value = audio.currentTime / audio.duration * 1000; });
  regler.addEventListener('change', () => { if (audio.duration) audio.currentTime = regler.value / 1000 * audio.duration; });
  if ('mediaSession' in navigator) for (const [k, f] of [['previoustrack', () => spiel(an - 1)], ['nexttrack', () => spiel(an + 1)]]) try { navigator.mediaSession.setActionHandler(k, f); } catch { /* kennt der Browser nicht */ }

  const songs = box => [...box.querySelectorAll('.ml-go')].map(b => ({ u: b.dataset.u, t: b.querySelector('b').textContent, k: b.dataset.k, b: b.dataset.c }));
  const zeile = s => {
    const b = el('button', { type: 'button', className: 'ml-go' }, el('span', { className: 'ml-t' }, el('b', { textContent: s.t })), el('time', { textContent: s.d ? zeit(s.d) : '' }));
    Object.assign(b.dataset, { u: s.u, k: s.k, c: s.b }); return el('li', {}, b);
  };
  const fenster = el('dialog', { className: 'ml-fenster' }); document.body.append(fenster);
  function album(b) {
    const a = JSON.parse(b.dataset.a), farbe = getComputedStyle(b);
    for (const f of ['--ac', '--aufac']) { fenster.style.setProperty(f, farbe.getPropertyValue(f)); }
    const kopie = a.f && el('button', { type: 'button', textContent: wort('Feed-Link kopieren'), onclick: () => navigator.clipboard.writeText(a.f).then(() => { kopie.textContent = wort('Kopiert'); }, () => {}) });   // nur in der Bibliothek
    const auf = el('ol', { className: 'ml-liste' }, ...a.s.map(([t, u, d]) => zeile({ t, u, d, k: a.k, b: a.b }))); auf.style.gridTemplateRows = `repeat(${a.s.length},auto)`;
    const top = el('div', { className: 'ml-top' }, el('button', { type: 'button', className: 'haupt', innerHTML: bild(Z.play) + wort('Abspielen'), onclick: () => { spiel(0, songs(fenster)); fenster.close(); } }), el('a', { href: a.l, textContent: wort('In Musiktunnel öffnen') }), ...(kopie ? [kopie] : []), el('button', { type: 'button', textContent: wort('Schließen'), onclick: () => fenster.close() }));
    fenster.replaceChildren(el('h2', { textContent: a.t }), el('p', { textContent: a.i ? `${a.k} · ${a.i}` : a.k }), top, auf); fenster.showModal(); zeig();
  }
  document.addEventListener('click', e => {
    if (e.target === fenster) return fenster.close();
    const go = e.target.closest('.ml-go'), alb = e.target.closest('.ml-album'), box = e.target.closest('.musik,.ml-fenster');
    if (box) for (const f of ['--ac', '--aufac']) leiste.style.setProperty(f, getComputedStyle(box).getPropertyValue(f));
    if (alb) return album(alb);
    if (go) { const l = songs(box); if (fenster.open) fenster.close(); return spiel(l.findIndex(s => s.u === go.dataset.u), l); }
    if (e.target.closest('.ml-alle')) return spiel(0, songs(box));
    if (e.target.closest('.ml-cover')) cover();
  });
  if (document.querySelector('.musik[data-sofort]')) cover();
})();

/* Farbfeld für Website-Editor und App-Editor: Farbwähler, Hex und RGB, eigene Farbfelder.
   Ein Klick auf ein Farbfeld (input type=color) öffnet es. Die eigenen Farben liegen in farben.json im Website-Ordner. */
'use strict';
window.farbfeld = ({ lies, schreib, bereit, benutzt, meldung }) => {
  const DATEI = 'farben.json', el = (tag, props = {}, ...kinder) => { const e = Object.assign(document.createElement(tag), props); e.append(...kinder); return e; };
  document.head.append(el('style', { textContent: `
#farbfeld { position: fixed; z-index: 90; width: 264px; max-height: calc(100vh - 16px); overflow: auto; padding: 12px; background: var(--panel); border: 1px solid #38566a; border-radius: 10px; box-shadow: 0 16px 50px rgba(0,0,0,.6); }
#farbfeld[hidden] { display: none; }
#farbfeld .ff-oben { display: grid; grid-template-columns: 44px 1fr; gap: 8px; align-items: end; }
#farbfeld input[type=color] { width: 44px; height: 44px; border-radius: 8px; cursor: pointer; }
#farbfeld label { display: grid; gap: 2px; color: var(--dim); font-size: 11px; }
#farbfeld label input { width: 100%; box-sizing: border-box; color: var(--text); font-size: 13px; }
#farbfeld .ff-rgb { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 8px; }
#farbfeld h4 { margin: 12px 0 6px; font-size: 11px; font-weight: 500; color: var(--dim); }
#farbfeld .ff-eigene { display: grid; gap: 2px; max-height: 190px; overflow: auto; }
#farbfeld .ff-zeile { display: grid; grid-template-columns: 1fr auto; border-radius: 6px; }
#farbfeld .ff-zeile button { background: none; border: 0; padding: 4px 6px; }
#farbfeld .ff-zeile button:hover { background: var(--panel2); }
#farbfeld .ff-wahl { display: flex; align-items: center; gap: 8px; min-width: 0; text-align: left; }
#farbfeld .ff-wahl span { overflow: hidden; text-overflow: ellipsis; }
#farbfeld i { flex: none; width: 20px; height: 20px; border-radius: 50%; border: 1px solid #ffffff55; }
#farbfeld .on { box-shadow: inset 0 0 0 1.5px var(--sel); }
#farbfeld .ff-benutzt { display: flex; flex-wrap: wrap; gap: 5px; }
#farbfeld .ff-benutzt button { width: 24px; height: 24px; padding: 0; border-radius: 50%; border: 1px solid #ffffff55; }
#farbfeld form { display: grid; grid-template-columns: 1fr auto; gap: 6px; margin: 12px 0 0; align-items: end; }
#farbfeld p { margin: 0; color: var(--dim); font-size: 12px; }` }));

  const waehler = el('input', { type: 'color', title: 'Farbwähler öffnen' }); waehler.setAttribute('aria-label', 'Farbwähler öffnen');
  const hexFeld = el('input', { type: 'text', spellcheck: false, autocomplete: 'off' });
  const rgb = ['R', 'G', 'B'].map(n => { const i = el('input', { type: 'number', min: 0, max: 255, step: 1 }); i.setAttribute('aria-label', { R: 'Rot', G: 'Grün', B: 'Blau' }[n]); return i; });
  const eigene = el('div', { className: 'ff-eigene' }), used = el('div', { className: 'ff-benutzt' });
  const name = el('input', { type: 'text', maxLength: 40, placeholder: 'z. B. Sonnengelb' }), form = el('form', {}, el('label', {}, 'Name', name), el('button', { textContent: 'Farbe speichern' }));
  const feld = el('div', { id: 'farbfeld', hidden: true }, el('div', { className: 'ff-oben' }, waehler, el('label', {}, 'Hex oder RGB', hexFeld)),
    el('div', { className: 'ff-rgb' }, ...rgb.map((i, k) => el('label', {}, 'RGB'[k], i))), el('h4', { textContent: 'Deine Farben' }), eigene, el('h4', { textContent: 'Schon benutzt' }), used, form);
  feld.setAttribute('role', 'dialog'); feld.setAttribute('aria-label', 'Farbe wählen'); document.body.append(feld);

  let ziel = null, farbe = '#000000', liste = [], offen = false;   // offen: Änderung noch nicht mit „change“ abgeschlossen
  const zahlen = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
  const alsHex = l => '#' + l.map(n => Math.min(255, Math.max(0, Math.round(n) || 0)).toString(16).padStart(2, '0')).join('');
  /** Versteht #abc, aabbcc, „255, 80, 0“ und rgb(255 80 0). */
  function deute(t) {
    t = t.trim().toLowerCase(); const h = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(t);
    if (h) return '#' + (h[1].length === 3 ? [...h[1]].map(c => c + c).join('') : h[1]);
    const m = /^(?:rgb\s*\()?\s*(\d{1,3})[\s,;]+(\d{1,3})[\s,;]+(\d{1,3})\s*\)?$/.exec(t);
    return m && m.slice(1).every(n => +n < 256) ? alsHex(m.slice(1).map(Number)) : null;
  }
  /** Die Editoren bauen ihre Felder nach einer Änderung neu auf. Dann gilt das Feld an derselben Stelle. */
  const farbfelder = () => [...document.querySelectorAll('input[type=color]')].filter(i => !feld.contains(i));
  const jetzt = () => { if (ziel && !ziel.el.isConnected) ziel.el = farbfelder()[ziel.nr]; return ziel?.el; };
  function zeig(ausser) {
    waehler.value = farbe; if (ausser !== hexFeld) hexFeld.value = farbe; const z = zahlen(farbe); rgb.forEach((i, k) => { if (i !== ausser) i.value = z[k]; });
    feld.querySelectorAll('[data-hex]').forEach(b => b.classList.toggle('on', b.dataset.hex === farbe));
    name.value = liste.find(f => f.hex === farbe)?.name || '';
  }
  function setz(h, fertig, ausser) {
    farbe = h; zeig(ausser); const z = jetzt(); if (!z) return;
    z.value = h; offen = true; z.dispatchEvent(new Event('input', { bubbles: true })); if (fertig) schliess();
  }
  /** Schließt die Änderung ab, damit sie ein einziger Schritt im Verlauf ist. */
  function schliess() { if (!offen) return; offen = false; jetzt()?.dispatchEvent(new Event('change', { bubbles: true })); }
  function zu() { if (feld.hidden) return; schliess(); feld.hidden = true; ziel = null; }

  async function lade() { let l = null; try { l = JSON.parse(await lies(DATEI)).farben; } catch { /* noch keine Datei */ } liste = Array.isArray(l) ? l.filter(f => /^#[0-9a-f]{6}$/.test(f?.hex)).map(f => ({ name: String(f.name || f.hex), hex: f.hex })) : []; }
  /** Liest vor dem Schreiben frisch, damit der andere Editor nichts verliert. */
  async function aendere(tu) {
    if (!bereit()) return meldung('Verbinde erst den Website-Ordner. Dort werden deine Farben gespeichert.');
    let da = null; try { da = await lies(DATEI); } catch { /* noch keine Datei */ }
    if (da) try { JSON.parse(da); } catch { return meldung('Die Datei farben.json ist beschädigt. Deine Farbe wurde nicht gespeichert.'); }
    try { await lade(); liste = tu(liste); await schreib(DATEI, JSON.stringify({ farben: liste }, null, 1) + '\n'); } catch (e) { meldung('Die Farbe ließ sich nicht speichern: ' + e.message); }
    male();
  }
  function male() {
    eigene.replaceChildren(...liste.map(f => {
      const punkt = el('i'); punkt.style.background = f.hex;
      const b = el('button', { type: 'button', className: 'ff-wahl', title: `${f.hex}, RGB ${zahlen(f.hex).join(', ')}`, onclick: () => setz(f.hex, true) }, punkt, el('span', { textContent: f.name })); b.dataset.hex = f.hex;
      const x = el('button', { type: 'button', textContent: '✕', title: 'Aus deinen Farben löschen', onclick: () => { if (confirm(`„${f.name}“ aus deinen Farben löschen?\nWas du damit gestaltet hast, behält seine Farbe.`)) aendere(l => l.filter(g => g.hex !== f.hex)); } }); x.setAttribute('aria-label', f.name + ' löschen');
      return el('div', { className: 'ff-zeile' }, b, x);
    }));
    if (!liste.length) eigene.append(el('p', { textContent: bereit() ? 'Noch keine. Stell eine Farbe ein, gib ihr einen Namen und speichere sie.' : 'Verbinde den Website-Ordner, dann siehst du sie hier.' }));
    used.replaceChildren(...benutzt().map(h => { const b = el('button', { type: 'button', title: h, onclick: () => setz(h, true) }); b.style.background = h; b.dataset.hex = h; b.setAttribute('aria-label', 'Farbe ' + h); return b; }));
    zeig();
  }
  async function auf(i) {
    zu(); ziel = { el: i, nr: farbfelder().indexOf(i) }; farbe = i.value; const r = i.getBoundingClientRect();
    feld.hidden = false; male(); await lade(); if (!ziel) return; male();
    feld.style.left = Math.max(8, Math.min(innerWidth - feld.offsetWidth - 8, r.left)) + 'px';
    feld.style.top = Math.max(8, Math.min(innerHeight - feld.offsetHeight - 8, r.bottom + 6)) + 'px';
    hexFeld.focus(); hexFeld.select();
  }

  waehler.oninput = () => setz(waehler.value, false); waehler.onchange = schliess;
  hexFeld.oninput = () => { const h = deute(hexFeld.value); if (h) setz(h, false, hexFeld); };
  hexFeld.onchange = () => { schliess(); zeig(); };
  rgb.forEach(i => { i.oninput = () => { if (i.value !== '') setz(alsHex(rgb.map(x => +x.value)), false, i); }; i.onchange = () => { schliess(); zeig(); }; });
  form.onsubmit = e => {
    e.preventDefault(); const n = name.value.trim() || farbe, hex = farbe;
    aendere(l => l.some(f => f.hex === hex) ? l.map(f => f.hex === hex ? { name: n, hex } : f) : [...l, { name: n, hex }]);
  };
  // Statt des Farbwählers vom Browser öffnet sich zuerst dieses Feld. Den Farbwähler gibt es darin.
  document.addEventListener('click', e => { const i = e.target.closest?.('input[type=color]') || (e.target.closest?.('label')?.control?.type === 'color' ? e.target.closest('label').control : null); if (!i || feld.contains(i)) return; e.preventDefault(); auf(i); }, true);
  document.addEventListener('pointerdown', e => { if (!feld.hidden && !feld.contains(e.target)) zu(); }, true);
  addEventListener('blur', () => { if (document.activeElement?.tagName === 'IFRAME') zu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !feld.hidden) { e.preventDefault(); e.stopPropagation(); const z = jetzt(); zu(); z?.focus(); } }, true);
};

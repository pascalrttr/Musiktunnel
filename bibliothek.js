// Musikbibliothek der Website: Filter, Platz auf der Seite und das Formular „Release einreichen“.
// Abspielen und das Fenster mit den Songs macht musik-liste.js. Das Formular schickt selbst nichts ab, es schreibt nur eine E-Mail.
(() => {
  const worte = JSON.parse(document.getElementById('worte')?.textContent || '{}'), wort = w => worte[w] || w, sprache = document.documentElement.lang || 'de';
  const el = (tag, o = {}, ...k) => { const e = Object.assign(document.createElement(tag), o); e.append(...k); return e; };
  const STUECK = 24;   // so viele Karten auf einmal

  /* ── Filter ── */
  document.querySelectorAll('.bibliothek').forEach(box => {
    const karten = [...box.querySelectorAll('.ml-album')], f = k => box.querySelector(`[data-f=${k}]`)?.value || '', zahl = box.querySelector('.bib-zahl');
    const mehr = el('button', { type: 'button', className: 'bib-mehr', textContent: wort('Mehr zeigen') }); box.append(mehr); let bis = STUECK;
    const klein = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const texte = new Map(karten.map(k => [k, klein([...k.children].slice(1).map(x => x.textContent).join(' '))]));
    const filtern = () => {
      const g = f('g'), [c, o] = f('o').split('|'), q = klein(f('q').trim());
      const da = karten.filter(k => (!g || JSON.parse(k.dataset.g).includes(g)) && (!c || k.dataset.c === c) && (!o || k.dataset.o === o) && (!q || texte.get(k).includes(q)));
      const zeigen = new Set(da.slice(0, bis)); karten.forEach(k => { k.hidden = !zeigen.has(k); });
      const text = `${da.length} ${wort(da.length === 1 ? 'Release' : 'Releases')}`; if (zahl.textContent !== text) zahl.textContent = text;
      box.querySelector('.bib-leer').hidden = da.length > 0; mehr.hidden = da.length <= bis; mehr.style.display = mehr.hidden ? 'none' : '';
    };
    box.addEventListener('input', () => { bis = STUECK; filtern(); });
    mehr.addEventListener('click', () => { const vorher = bis; bis += STUECK; filtern(); karten.filter(k => !k.hidden)[vorher]?.focus(); });
    filtern();
  });

  /* ── Alles unter der Bibliothek rückt nach, wenn sie höher oder niedriger wird ── */
  const zahlAus = s => parseFloat(s.match(/\*\s*(-?[\d.]+)/)?.[1]);
  document.querySelectorAll('.ansicht').forEach(a => {
    const box = a.querySelector('.bibliothek'); if (!box) return;
    const breite = parseFloat(a.style.getPropertyValue('--breite')), hoehe = a.style.height, ende = zahlAus(box.style.top) + Number(box.dataset.h);
    const darunter = [...a.children].filter(x => x !== box && zahlAus(x.style.top) >= ende - 1);
    const ruecken = () => {
      if (!a.clientWidth) return;
      const d = Math.round(box.offsetHeight - box.dataset.h * a.clientWidth / breite);
      darunter.forEach(x => { x.style.marginTop = d + 'px'; }); a.style.height = `calc(${hoehe} + ${d}px)`;
    };
    new ResizeObserver(ruecken).observe(box);
  });

  /* ── Release einreichen ── */
  const LAENDER = 'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(' ');
  const GENRES = ['Ambient', 'Elektronisch', 'Experimentell', 'Folk', 'Hip-Hop', 'Indie', 'Jazz', 'Klassik', 'Metal', 'Noise', 'Pop', 'Post-Punk', 'Punk', 'R&B', 'Reggae', 'Rock', 'Singer-Songwriter', 'Techno'];
  const knopf = document.querySelector('.bib-ein'); if (!knopf) return;
  const mail = knopf.dataset.mail, namen = new Intl.DisplayNames([sprache], { type: 'region' });
  const d = el('dialog', { className: 'ml-fenster bib-form' }); document.body.append(d);
  const feld = (name, text, o = {}, hilfe) => { const l = el('label', {}, wort(text), el('input', { type: 'text', name, maxLength: 200, ...o })); if (hilfe) l.append(el('p', { className: 'klein', textContent: wort(hilfe) })); return l; };
  const laender = el('select', { name: 'c' }, el('option', { value: '', textContent: wort('Bitte wählen') }), ...LAENDER.map(c => [c, namen.of(c)]).sort((a, b) => a[1].localeCompare(b[1], sprache)).map(([c, n]) => el('option', { value: c, textContent: n })));
  if (sprache === 'de') laender.querySelector('[value=DE]').defaultSelected = true;
  const wolke = el('div', { className: 'wolke' }, ...GENRES.map(g => el('label', {}, el('input', { type: 'checkbox', name: 'g', value: g }), wort(g))));
  const fehler = el('p', { className: 'fehler' }); fehler.setAttribute('role', 'alert');
  const zu = () => el('button', { type: 'button', textContent: wort('Schließen'), onclick: () => d.close() });
  const form = el('form', { noValidate: true },
    feld('f', 'Link zu eurem Release', { inputMode: 'url', maxLength: 2000, placeholder: 'https://', autocomplete: 'off' }, 'Der Link aus „Teilen“ in Musiktunnel oder die Adresse eures RSS-Feeds.'),
    el('div', { className: 'paar' }, feld('k', 'Band oder Künstler*in'), feld('t', 'Titel des Releases')),
    el('fieldset', {}, el('legend', { textContent: wort('Genre, höchstens drei') }), wolke, feld('g2', 'Anderes Genre', { maxLength: 40 })),
    el('div', { className: 'paar' }, feld('o', 'Woher kommt ihr? (Ort)'), el('label', {}, wort('Land'), laender)),
    el('label', { className: 'haken' }, el('input', { type: 'checkbox', name: 'r' }), el('span', { textContent: wort('Wir haben die Rechte an der Musik und am Cover. Das Release darf mit diesen Angaben in der Bibliothek stehen und dort abgespielt werden.') })),
    fehler, el('div', { className: 'ml-top' }, el('button', { type: 'submit', className: 'haupt', textContent: wort('E-Mail erstellen') }), zu()),
    el('p', { className: 'klein', textContent: wort('Eure Musik bleibt bei euch, wir verlinken sie nur. Bevor etwas erscheint, hören wir rein. Wollt ihr wieder raus, genügt eine E-Mail.') }));
  form.querySelector('[name=g2]').parentNode.style.cssText = 'margin-top:12px;font-weight:400';
  // Prüft einen Link: Feed, Webseite mit Feed oder „Teilen“-Link zu einem Album. Playlists zählen nicht.
  const guterLink = s => { try { const u = new URL(s); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !/#teilen-/.test(s); } catch { return false; } };
  form.addEventListener('submit', e => {
    e.preventDefault(); const w = n => form.elements[n].value.replace(/\s+/g, ' ').trim();
    const g = [...new Set([...form.querySelectorAll('[name=g]:checked')].map(x => x.value).concat(w('g2').split(',').map(x => x.trim()).filter(Boolean)))];
    const halt = (n, t) => { fehler.textContent = wort(t); (form.elements[n].length && !form.elements[n].options ? form.elements[n][0] : form.elements[n]).focus(); };
    if (/#teilen-/.test(w('f'))) return halt('f', 'Dieser Link führt zu einer Playlist oder zu einzelnen Songs. Wir brauchen den Link zum Album.');
    if (!guterLink(w('f'))) return halt('f', 'Der Link fehlt noch. Er beginnt mit https://');
    if (!w('k')) return halt('k', 'Wie heißt die Band?');
    if (!w('t')) return halt('t', 'Wie heißt das Release?');
    if (!g.length || g.length > 3) return halt('g', 'Wählt ein bis drei Genres.');
    if (!w('o')) return halt('o', 'Woher kommt ihr?');
    if (!w('c')) return halt('c', 'Wählt noch das Land.');
    if (!form.elements.r.checked) return halt('r', 'Ohne eure Zustimmung können wir das Release nicht zeigen.');
    fehler.textContent = '';
    // Die Zeilen liest der Website-Editor (editor-bibliothek.js) wieder ein.
    const text = [wort('Hallo, wir möchten dieses Release einreichen:'), '', `Link: ${w('f')}`, `Band: ${w('k')}`, `${wort('Titel')}: ${w('t')}`, `Genre: ${g.join(', ')}`, `${wort('Ort')}: ${w('o')}`, `${wort('Land')}: ${namen.of(w('c'))} (${w('c')})`,
      `${wort('Rechte')}: ${wort('Ja, wir haben die Rechte an Musik und Cover, und das Release darf in der Bibliothek stehen und dort abgespielt werden.')}`, ''].join('\r\n');
    bereit(text, `${wort('Release für die Bibliothek')}: ${w('k')} – ${w('t')}`);
  });
  function bereit(text, betreff) {
    const adresse = `mailto:${mail}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text)}`, feldText = el('textarea', { readOnly: true, value: text.trim() });
    const kopie = el('button', { type: 'button', textContent: wort('Text kopieren'), onclick: async () => { try { await navigator.clipboard.writeText(text); kopie.textContent = wort('Kopiert'); } catch { feldText.select(); } } });
    const h = el('h2', { textContent: wort('Fast fertig'), tabIndex: -1 });
    d.replaceChildren(h, el('p', { textContent: wort('Öffne die fertige E-Mail und schick sie ab. Erst dann kommt sie bei uns an.') }),
      el('div', { className: 'ml-top' }, el('a', { className: 'haupt', href: adresse, textContent: wort('E-Mail öffnen') }), kopie),
      el('label', { style: 'margin-top:18px' }, `${wort('Geht das Öffnen nicht? Dann kopiere den Text und schick ihn an')} ${mail}`, feldText),
      el('div', { className: 'ml-top', style: 'margin-top:16px' }, el('button', { type: 'button', textContent: wort('Zurück'), onclick: anfang }), zu()));
    h.focus();
  }
  function anfang() { d.replaceChildren(el('h2', { textContent: wort('Release einreichen') }), el('p', { textContent: wort('Daraus wird eine fertige E-Mail an uns.') }), form); }
  const auf = () => { if (d.open) return; anfang(); d.showModal(); };
  document.addEventListener('click', e => {
    if (e.target.closest('.bib-ein')) return auf();
    if (e.target.closest('a[href$="#einreichen"]')) { e.preventDefault(); auf(); }
  });
  const ausLink = () => { if (location.hash === '#einreichen') auf(); };
  addEventListener('hashchange', ausLink); ausLink();
})();

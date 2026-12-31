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

  /* ── Release einreichen ──
     Der Link genügt, Titel, Band und Genre kommen aus dem Feed. Gefragt wird nur, was dort fehlt.
     Eingereicht wird bei der Annahmestelle (annahme/einreichen.php auf dem eigenen Webspace). Gibt es keine oder antwortet sie nicht, wird eine E-Mail daraus. */
  const GENRES = ['Ambient', 'Elektronisch', 'Experimentell', 'Folk', 'Hip-Hop', 'Indie', 'Jazz', 'Klassik', 'Metal', 'Noise', 'Pop', 'Post-Punk', 'Punk', 'R&B', 'Reggae', 'Rock', 'Singer-Songwriter', 'Techno'];
  const knopf = document.querySelector('.bib-ein'); if (!knopf) return;
  const mail = knopf.dataset.mail, annahme = knopf.dataset.annahme, namen = new Intl.DisplayNames([sprache], { type: 'region' });
  const d = el('dialog', { className: 'ml-fenster bib-form' }); document.body.append(d);
  const feld = (name, text, o = {}, hilfe) => { const l = el('label', {}, wort(text), el('input', { type: 'text', name, maxLength: 200, ...o })); if (hilfe) l.append(el('p', { className: 'klein', textContent: wort(hilfe) })); return l; };
  const laender = el('select', { name: 'c' }, el('option', { value: '', textContent: wort('Bitte wählen') }), ...FEED.LAENDER.map(c => [c, namen.of(c)]).sort((a, b) => a[1].localeCompare(b[1], sprache)).map(([c, n]) => el('option', { value: c, textContent: n })));
  if (sprache === 'de') laender.querySelector('[value=DE]').defaultSelected = true;
  const wolke = el('div', { className: 'wolke' }, ...GENRES.map(g => el('label', {}, el('input', { type: 'checkbox', name: 'g', value: g }), wort(g))));
  const fehler = el('p', { className: 'fehler' }); fehler.setAttribute('role', 'alert');
  const stand = el('p', { className: 'klein' }); stand.setAttribute('role', 'status');
  const zu = () => el('button', { type: 'button', textContent: wort('Schließen'), onclick: () => d.close() });
  const namenFelder = el('div', { className: 'paar' }, feld('k', 'Band oder Künstler*in'), feld('t', 'Titel des Releases')), genreFeld = el('fieldset', {}, el('legend', { textContent: wort('Genre, höchstens drei') }), wolke, feld('g2', 'Anderes Genre', { maxLength: 80 }));
  const fund = el('div', { className: 'fund', hidden: true }), welches = el('select', { name: 'album' }), welchesFeld = el('label', { hidden: true }, wort('Welches Release?'), welches);
  const senden = el('button', { type: 'submit', className: 'haupt', textContent: wort('Weiter') });
  const falle = el('div', { className: 'bib-falle' }, el('input', { type: 'text', name: 'webseite', tabIndex: -1, autocomplete: 'off' })); falle.setAttribute('aria-hidden', 'true');
  const rest = el('div', { className: 'rest', hidden: true }, fund, welchesFeld, namenFelder, genreFeld,
    el('div', { className: 'paar' }, feld('o', 'Woher kommt ihr? (Ort)', { maxLength: 100 }), el('label', {}, wort('Land'), laender)),
    el('label', { className: 'haken' }, el('input', { type: 'checkbox', name: 'r' }), el('span', { textContent: wort('Wir haben die Rechte an der Musik und am Cover. Das Release darf mit diesen Angaben in der Bibliothek stehen und dort abgespielt werden.') })),
    el('label', { className: 'haken' }, el('input', { type: 'checkbox', name: 'm' }), el('span', { textContent: wort('Musiktunnel darf eine kleine Kopie unseres Covers auf musiktunnel.de speichern und in der App und auf der Website zeigen. Das können wir jederzeit per E-Mail widerrufen.') })), falle);
  const form = el('form', { noValidate: true },
    feld('f', 'Link zu eurem Release', { inputMode: 'url', maxLength: 1000, placeholder: 'https://', autocomplete: 'off' }, 'Der Link aus „Teilen“ in Musiktunnel oder die Adresse eures RSS-Feeds.'),
    stand, rest, fehler, el('div', { className: 'ml-top' }, senden, zu()),
    el('p', { className: 'klein', textContent: wort('Eure Musik bleibt bei euch, wir verlinken sie nur. Bevor etwas erscheint, hören wir rein. Wollt ihr wieder raus, genügt eine E-Mail.') }));
  form.querySelector('[name=g2]').parentNode.style.cssText = 'margin-top:12px;font-weight:400';
  const F = form.elements, wert = n => F[n].value.replace(/\s+/g, ' ').trim(), sage = (t, wo) => { fehler.textContent = t ? wort(t) : ''; wo?.focus(); };
  const guterLink = s => { try { const u = new URL(s); return /^https?:$/.test(u.protocol) && u.hostname.includes('.'); } catch { return false; } };

  /* Link lesen und einsetzen, was im Feed steht */
  let alben = [], adresse = '', gelesen = '', lauf = 0, uhr = 0;
  function einsetzen(a) {
    F.k.value = a?.k || ''; F.t.value = a?.t || ''; F.o.value = a?.o || F.o.value;
    const g = (a?.g || []).slice(0, 3), da = new Set(); form.querySelectorAll('[name=g]').forEach(x => { x.checked = g.some(y => { const ja = [x.value, wort(x.value)].some(z => z.toLowerCase() === y.toLowerCase()); if (ja) da.add(y); return ja; }); });
    F.g2.value = g.filter(x => !da.has(x)).join(', ');
    namenFelder.hidden = !!a; genreFeld.hidden = !!a && g.length > 0; fund.hidden = !a; adresse = a ? a.f : FEED.feedAus(wert('f'));
    if (a) fund.replaceChildren(el('b', { textContent: a.t }), el('span', { textContent: [a.k, `${a.songs.length} ${wort(a.songs.length === 1 ? 'Song' : 'Songs')}`, ...g.map(wort)].join(' · ') }),
      el('button', { type: 'button', textContent: wort('Angaben ändern'), onclick: () => { fund.hidden = true; namenFelder.hidden = genreFeld.hidden = false; F.k.focus(); } }));
    rest.hidden = false; senden.textContent = wort(annahme ? 'Einreichen' : 'E-Mail erstellen');
  }
  async function linkLesen() {
    const s = wert('f'), mein = ++lauf; clearTimeout(uhr); if (s === gelesen && !rest.hidden) return;
    rest.hidden = true; senden.textContent = wort('Weiter'); stand.textContent = ''; gelesen = s;
    if (/#teilen-/.test(s)) return sage('Dieser Link führt zu einer Playlist oder zu einzelnen Songs. Wir brauchen den Link zum Album.', F.f);
    const u = FEED.feedAus(s); if (!guterLink(u)) return sage('Der Link fehlt noch. Er beginnt mit https://', F.f);
    sage(''); stand.textContent = wort('Einen Moment, wir lesen den Link …');
    try { const l = await FEED.holen(u); if (mein !== lauf) return; alben = l; stand.textContent = ''; }
    catch (e) {
      if (mein !== lauf) return; stand.textContent = ''; alben = []; welchesFeld.hidden = true;
      if (!e.gesperrt) return sage('Unter diesem Link finden wir keine Musik. Nehmt am besten den Link aus „Teilen“ in Musiktunnel.');
      stand.textContent = wort('Den Link konnten wir nicht selbst auslesen. Füllt bitte noch diese Angaben aus.'); return einsetzen(null);
    }
    welches.replaceChildren(...alben.map((a, i) => el('option', { value: i, textContent: a.t }))); welchesFeld.hidden = alben.length < 2; einsetzen(alben[0]);
  }
  F.f.addEventListener('input', () => { lauf++; rest.hidden = true; gelesen = ''; senden.textContent = wort('Weiter'); stand.textContent = ''; sage(''); clearTimeout(uhr); if (guterLink(wert('f'))) uhr = setTimeout(linkLesen, 700); });
  welches.addEventListener('change', () => einsetzen(alben[+welches.value]));

  form.addEventListener('submit', async e => {
    e.preventDefault(); if (senden.disabled) return; if (rest.hidden) return linkLesen();
    const g = [...new Set([...form.querySelectorAll('[name=g]:checked')].map(x => x.value).concat(wert('g2').split(',').map(x => x.trim()).filter(Boolean)))];
    if (!wert('k') || !wert('t')) { namenFelder.hidden = false; return wert('k') ? sage('Wie heißt das Release?', F.t) : sage('Wie heißt die Band?', F.k); }
    if (!g.length || g.length > 3 || g.some(x => x.length > 40)) { genreFeld.hidden = false; return sage('Wählt ein bis drei Genres.', F.g[0]); }
    if (!wert('o')) return sage('Woher kommt ihr?', F.o);
    if (!wert('c')) return sage('Wählt noch das Land.', F.c);
    if (!F.r.checked) return sage('Ohne eure Zustimmung können wir das Release nicht zeigen.', F.r);
    if (!F.m.checked) return sage('Ohne eure Zustimmung zur kleinen Kopie des Covers können wir das Release nicht zeigen.', F.m);
    sage(''); const x = { f: adresse, k: wert('k'), t: wert('t'), g, o: wert('o'), c: wert('c') };
    if (annahme) {
      senden.disabled = true; senden.textContent = wort('Wird eingereicht …');
      try {
        const r = await fetch(annahme, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000), body: JSON.stringify({ tu: 'einreichen', ...x, r: true, webseite: F.webseite.value }) });
        if (r.ok && (await r.json()).ok) return danke(x);
      } catch { /* dann per E-Mail */ } finally { senden.disabled = false; senden.textContent = wort('Einreichen'); }
    }
    // Die Zeilen liest der Website-Editor (editor-bibliothek.js) wieder ein.
    const text = [wort('Hallo, wir möchten dieses Release einreichen:'), '', `Link: ${x.f}`, `Band: ${x.k}`, `${wort('Titel')}: ${x.t}`, `Genre: ${g.join(', ')}`, `${wort('Ort')}: ${x.o}`, `${wort('Land')}: ${namen.of(x.c)} (${x.c})`,
      `${wort('Rechte')}: ${wort('Ja, wir haben die Rechte an Musik und Cover, und das Release darf in der Bibliothek stehen und dort abgespielt werden.')}`, `Cover: ${wort('Ja, eine kleine Kopie des Covers darf auf musiktunnel.de liegen und in der App und auf der Website gezeigt werden.')}`, ''].join('\r\n');
    bereit(text, `${wort('Release für die Bibliothek')}: ${x.k} – ${x.t}`);
  });
  function danke(x) {
    form.reset(); rest.hidden = true; gelesen = ''; senden.textContent = wort('Weiter');
    const h = el('h2', { textContent: wort('Danke, ist angekommen!'), tabIndex: -1 });
    d.replaceChildren(h, el('p', { textContent: `${x.k} – ${x.t}` }), el('p', { textContent: wort('Wir hören rein. Wenn alles passt, steht euer Release bald in der Bibliothek.') }), el('div', { className: 'ml-top' }, el('button', { type: 'button', className: 'haupt', textContent: wort('Noch eins einreichen'), onclick: anfang }), zu())); h.focus();
  }
  function bereit(text, betreff) {
    const adresse = `mailto:${mail}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text)}`, feldText = el('textarea', { readOnly: true, value: text.trim() });
    const kopie = el('button', { type: 'button', textContent: wort('Text kopieren'), onclick: async () => { try { await navigator.clipboard.writeText(text); kopie.textContent = wort('Kopiert'); } catch { feldText.select(); } } });
    const h = el('h2', { textContent: wort('Fast fertig'), tabIndex: -1 });
    d.replaceChildren(h, el('p', { textContent: (annahme ? wort('Das direkte Einreichen klappt gerade nicht, per E-Mail geht es aber.') + ' ' : '') + wort('Öffne die fertige E-Mail und schick sie ab. Erst dann kommt sie bei uns an.') }),
      el('div', { className: 'ml-top' }, el('a', { className: 'haupt', href: adresse, textContent: wort('E-Mail öffnen') }), kopie),
      el('label', { style: 'margin-top:18px' }, `${wort('Geht das Öffnen nicht? Dann kopiere den Text und schick ihn an')} ${mail}`, feldText),
      el('div', { className: 'ml-top', style: 'margin-top:16px' }, el('button', { type: 'button', textContent: wort('Zurück'), onclick: anfang }), zu()));
    h.focus();
  }
  function anfang() { d.replaceChildren(el('h2', { textContent: wort('Release einreichen') }), el('p', { textContent: wort(annahme ? 'Fügt den Link ein, den Rest lesen wir so weit wie möglich selbst aus.' : 'Daraus wird eine fertige E-Mail an uns.') }), form); }
  const auf = () => { if (d.open) return; anfang(); d.showModal(); };
  document.addEventListener('click', e => {
    if (e.target.closest('.bib-ein')) return auf();
    if (e.target.closest('a[href$="#einreichen"]')) { e.preventDefault(); auf(); }
  });
  const ausLink = () => { if (location.hash === '#einreichen') auf(); };
  addEventListener('hashchange', ausLink); ausLink();
})();

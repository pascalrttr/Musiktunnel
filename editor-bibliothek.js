/* Musikbibliothek der Website, für den Website-Editor: Karten, Filter und das Fenster „Releases“ zum Eintragen.
   Die Einträge stehen einmal in layout.js unter "bibliothek". Die Musik bleibt bei den Bands, bei uns liegt nur eine kleine Kopie des Covers, wenn die Band zugestimmt hat:
   { mail, annahme (Adresse der Annahmestelle, leer = nur E-Mail), eintraege: [{ t Titel, k Band, f Feed, l Link in die App, b Cover bei der Band, m kleine Kopie des Covers bei uns (false = die Band möchte keine), s [[Song, Adresse, Sekunden]], g [Genres], o Ort, c Land (DE), d Datum }] }
   Auf der fertigen Seite arbeiten musik-liste.js, bibliothek.js und bibliothek.css. */
window.BIBLIOTHEK = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const land = (c, l) => { try { return c ? new Intl.DisplayNames([l], { type: 'region' }).of(c) : ''; } catch { return c; } };
  const { LAENDER, feedAus, lesen, holen } = FEED;

  /* ── Karten und Filter ── */
  function html(it, b, wort = w => w, l = 'de') {
    const liste = [...b.eintraege].sort((x, y) => (y.d || '').localeCompare(x.d || '') || x.k.localeCompare(y.k, 'de') || x.t.localeCompare(y.t, 'de'));
    const sortiert = m => [...m].sort((x, y) => x[1].localeCompare(y[1], l));
    const genres = new Map(), orte = new Map();
    for (const e of liste) {
      for (const g of e.g || []) if (!genres.has(g.toLowerCase())) genres.set(g.toLowerCase(), wort(g));
      if (e.c) { if (!orte.has(e.c)) orte.set(e.c, new Map()); if (e.o) orte.get(e.c).set(e.o.toLowerCase(), e.o); }
    }
    const wahl = (f, name, alle, innen) => innen ? `<label><span>${esc(wort(name))}</span><select data-f="${f}"><option value="">${esc(wort(alle))}</option>${innen}</select></label>` : '';
    const option = ([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`;
    const herkunft = sortiert([...orte.keys()].map(c => [c, land(c, l)])).map(([c, n]) => `<optgroup label="${esc(n)}">${option([c, `${n} (${wort('alle')})`])}${sortiert(orte.get(c)).map(([o, t]) => option([c + '|' + o, t])).join('')}</optgroup>`).join('');
    const karte = (e, i) => {
      const g = (e.g || []).map(wort), info = [g.join(', '), [e.o, land(e.c, l)].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
      const a = { t: e.t, k: e.k, b: e.b, l: e.l, f: e.f, i: info, s: e.s || [] };
      return `<button type="button" class="ml-album bib-f${i % 4}" data-a="${esc(JSON.stringify(a))}" data-g="${esc(JSON.stringify((e.g || []).map(x => x.toLowerCase())))}" data-c="${esc(e.c || '')}" data-o="${esc((e.o || '').toLowerCase())}">${e.m ? `<span class="ml-bild"><img src="${esc(e.m)}" alt="" loading="lazy"></span>` : `<span class="ml-bild" data-b="${esc(e.b)}"><span>${esc((e.t || '?')[0].toUpperCase())}</span></span>`}<b>${esc(e.t)}</b><span>${esc(e.k)}</span><span class="bib-wo">${esc([g.join(', '), e.o].filter(Boolean).join(' · '))}</span></button>`;
    };
    return `<div class="bib-filter">${wahl('g', 'Genre', 'Alle Genres', sortiert(genres).map(option).join(''))}${wahl('o', 'Herkunft', 'Alle Orte', herkunft)}<label class="bib-suche"><span>${esc(wort('Suche'))}</span><input type="search" data-f="q" placeholder="${esc(wort('Band oder Titel'))}"></label></div>
<div class="ml-top"><button type="button" class="haupt bib-ein" data-mail="${esc(b.mail)}" data-annahme="${esc(b.annahme || '')}">${esc(wort('Release einreichen'))}</button>${it.sofort || liste.every(e => e.m) ? '' : `<button type="button" class="ml-cover">${esc(wort('Cover zeigen'))}</button>`}<span class="bib-zahl" role="status">${liste.length} ${esc(wort(liste.length === 1 ? 'Release' : 'Releases'))}</span></div>
<div class="ml-raster" style="grid-template-columns:repeat(${Math.max(1, it.cols || 1)},minmax(0,1fr))">${liste.map(karte).join('')}</div>
<p class="bib-leer"${liste.length ? ' hidden' : ''}>${esc(wort('Dazu ist noch nichts da.'))}</p>`;
  }

  /* ── Offene Listen, die jede*r kopieren darf ── */
  const listen = (b, name) => {
    const feeds = [...new Map(b.eintraege.map(e => [e.f, e])).values()];
    return {
      'bibliothek/liste.json': JSON.stringify({ art: 'musiktunnel-bibliothek', version: 1, name, releases: b.eintraege.map(e => ({ titel: e.t, band: e.k, feed: e.f, genre: e.g || [], ort: e.o || '', land: e.c || '', seit: e.d || '', ...(e.m ? { cover: e.m.replace(/^bibliothek\//, '') } : {}) })) }, null, 1) + '\n',
      'bibliothek/liste.opml': `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0"><head><title>${esc(name)}</title></head><body>\n${feeds.map(e => `<outline type="rss" text="${esc(e.k + ' – ' + e.t)}" xmlUrl="${esc(e.f)}"/>`).join('\n')}\n</body></opml>\n`,
    };
  };

  /* ── E-Mail einer Band lesen. Die Zeilen schreibt das Formular in bibliothek.js, deutsch oder englisch. ── */
  function ausMail(text) {
    const z = {}, namen = { link: 'f', band: 'k', titel: 't', title: 't', genre: 'g', ort: 'o', town: 'o', land: 'c', country: 'c', rechte: 'r', rights: 'r', cover: 'm' };
    for (const zeile of text.split(/\r?\n/)) {
      const m = zeile.match(/^[>\s*]*([A-Za-z]+)\s*:\s*(.+?)\s*$/), k = m && namen[m[1].toLowerCase()]; if (k && !z[k]) z[k] = m[2];
    }
    return { f: feedAus(z.f || text), k: z.k || '', t: z.t || '', g: genresAus(z.g || ''), o: z.o || '', c: (z.c || '').match(/\(([A-Z]{2})\)/)?.[1] || '', r: /^(ja|yes)\b/i.test(z.r || ''), m: /^(ja|yes)\b/i.test(z.m || '') };
  }
  const genresAus = s => { const da = new Map(); for (const g of s.split(',').map(x => x.trim()).filter(Boolean)) if (!da.has(g.toLowerCase())) da.set(g.toLowerCase(), g); return [...da.values()].slice(0, 5); };

  /** offen: Der Browser darf den Feed lesen. Sonst steckt das Album vollständig im Link, wie bei „Teilen“ in der App. */
  const eintrag = async (a, offen) => ({ f: a.f, b: a.b, s: a.songs.map(x => [x.t, MUSIK.direkt(x.u), x.sek]),
    l: offen ? 'app/index.html#abo-' + encodeURIComponent(a.f) : await MUSIK.teilen({ v: 1, k: 'p', n: a.t, s: a.songs.map(x => [x.id, x.u, x.t, x.k, x.b, x.sek, a.t]), f: [] }) });

  /* ── Kleine Kopie des Covers, höchstens 480 Pixel. Der Name kommt aus dem Inhalt, ein neues Cover bekommt also einen neuen Namen. ── */
  const KOPIE = /^[0-9a-f]{16}\.(webp|jpg)$/, KOPIE_AB = '2026-12-31';   // Seit diesem Tag fragt das Formular nach der Zustimmung zur Kopie.
  async function kopie(quelle) {
    if (typeof quelle === 'string') { const r = await fetch(quelle, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('Bild nicht gefunden'); quelle = await r.blob(); }
    const bild = await createImageBitmap(quelle), s = Math.min(1, 480 / Math.max(bild.width, bild.height)), c = new OffscreenCanvas(Math.max(1, Math.round(bild.width * s)), Math.max(1, Math.round(bild.height * s))), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(bild, 0, 0, c.width, c.height); bild.close();
    const blob = await c.convertToBlob({ type: 'image/webp', quality: .8 }), p = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
    return [`bibliothek/cover/${p}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`, blob];
  }
  /** Kopien, die zu keinem Eintrag mehr gehören. Der Editor löscht sie beim Speichern. */
  const verwaist = (b, namen) => { const da = new Set(b.eintraege.map(e => e.m).filter(Boolean)); return namen.filter(n => KOPIE.test(n) && !da.has('bibliothek/cover/' + n)); };

  /* ── Fenster „Releases“ im Editor ── */
  /* Annahmestelle: ein kleines Programm auf dem eigenen Webspace (annahme/einreichen.php). Der Schlüssel dazu bleibt in diesem Browser. */
  function stelle({ daten, merken, holeGemerktes }) {
    let zugang = null, offeneListe = [], erledigt = [];
    const fragen = async (tu, mehr = {}) => {
      const r = await fetch(daten().annahme, { method: 'POST', credentials: 'omit', signal: AbortSignal.timeout(12000), body: JSON.stringify({ tu, schluessel: zugang, ...mehr }) });
      const a = await r.json().catch(() => ({})); if (!r.ok || !a.ok) throw new Error(a.fehler === 'schluessel' ? 'Der Zugang passt nicht zur Annahmestelle.' : 'Die Annahmestelle antwortet nicht richtig.');
      return a;
    };
    const nimm = a => { offeneListe = a.liste.filter(x => !erledigt.some(e => e.id === x.id)); return offeneListe; };
    return {
      async start() { zugang = await holeGemerktes('annahme') || null; erledigt = await holeGemerktes('annahme-erledigt') || []; },
      get da() { return !!(zugang && daten().annahme); }, get zugang() { return zugang; }, get liste() { return offeneListe; },
      async setze(z) { zugang = z; await merken('annahme', z); },
      async laden() { return this.da ? nimm(await fragen('liste')) : (offeneListe = []); },
      async ablehnen(id) { nimm(await fragen('weg', { ids: [id] })); },
      /** Angenommen heißt: im Editor eingetragen. Auf dem Webspace wird erst nach dem Speichern gelöscht, damit nichts verloren geht. */
      async annehmen(id, f) { erledigt.push({ id, f }); offeneListe = offeneListe.filter(x => x.id !== id); await merken('annahme-erledigt', erledigt); },
      async gespeichert() {
        if (!this.da || !erledigt.length) return;
        const ids = erledigt.filter(e => daten().eintraege.some(x => x.f === e.f)).map(e => e.id);
        if (ids.length) await fragen('weg', { ids }); erledigt = []; await merken('annahme-erledigt', []); await this.laden();
      },
      async datei(vorlage, website) {
        const z = zugang || [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('');   // ein vorhandener Zugang bleibt, er gilt auch für die Absprache und bei der anderen Person
        const p = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(z)))].map(x => x.toString(16).padStart(2, '0')).join('');
        if (!/^https:\/\/[a-z0-9.-]+$/i.test(website) || !vorlage.includes('{{PRUEFSUMME}}')) throw new Error('Die Vorlage für die Annahmestelle fehlt.');
        return [z, vorlage.replace('{{PRUEFSUMME}}', p).replace('{{WEBSITE}}', website)];
      },
    };
  }
  function fenster({ daten, fertig, meldung, schreibe, annahme, vorlage, website, zahl }) {
    const d = document.createElement('dialog'); d.id = 'bibModal'; document.body.append(d);
    let nr = -1, alben = [], offen = true, neu = null, ein = null, lauf = 0, bild = null, laeuft = false;   // ein: die Einreichung, die gerade offen ist. bild: selbst ausgewähltes Cover
    const $ = s => d.querySelector(s), feld = k => $(`[name=${k}]`);
    const sag = (t, warn) => { const p = $('.stand'); p.textContent = t; p.classList.toggle('warn', !!warn); };
    const asag = (t, warn) => { const p = $('.astand'); p.textContent = t; p.classList.toggle('warn', !!warn); };
    async function pruefen() {
      if (!daten().annahme) return asag('Trag erst die Adresse ein.', true); if (!annahme.zugang) return asag('Hier fehlt noch der Zugang.', true);
      asag('Wird geprüft …'); try { const n = (await annahme.laden()).length; ein = null; nr = -1; zeichne(); $('details').open = true; asag(`Verbunden. ${n} neu eingereicht.`); } catch (e) { asag(e.name === 'Error' ? e.message : 'Unter dieser Adresse antwortet keine Annahmestelle.', true); }
    }
    const ohneKopie = () => daten().eintraege.filter(x => !x.m && x.m !== false && x.b);
    const legeAb = async quelle => { const [pfad, blob] = await kopie(quelle); await schreibe(pfad, blob); return pfad; };
    /** Holt die Kopien für alle Einträge, die noch keine haben. */
    async function alleCover() {
      const l = ohneKopie(); if (laeuft || !l.length || !confirm(`Haben die Bands zugestimmt, dass wir eine kleine Kopie ihres Covers auf der Website speichern?\n\n${[...new Set(l.map(x => x.k))].join(', ')}`)) return;
      laeuft = true; const fehlt = []; sag('Cover werden geholt …');
      try { for (const x of l) try { x.m = await legeAb(x.b); } catch (e) { if (e.ordner) return sag(e.message, true); fehlt.push(x.t); } } finally { laeuft = false; }
      fertig(); nr = -1; ein = null; zeichne();
      if (fehlt.length) sag(`Diese Cover ließen sich nicht holen: ${fehlt.join(', ')}. Klick das Release links an und wähle das Bild selbst aus.`, true); else sag('Alle Cover sind da. Jetzt noch speichern und hochladen.');
    }
    function zeichne(e = {}, start = false) {
      const b = daten(); bild = null;
      d.innerHTML = `<header><h2>Releases in der Bibliothek</h2><button type="button" data-tu="zu">Schließen</button></header><div class="zwei">
      <section>${annahme.liste.length ? `<h3>Neu eingereicht (${annahme.liste.length})</h3><div class="liste neue">${annahme.liste.map(x => `<button type="button" data-ein="${esc(x.id)}"${x === ein ? ' class="an"' : ''}><b>${esc(x.t)}</b><span>${esc(x.k)} · ${esc(x.g.join(', '))} · ${esc(x.o)}</span></button>`).join('')}</div>` : annahme.da ? '<p class="note">Gerade ist nichts neu eingereicht.</p>' : ''}
      <button type="button" class="primary" data-tu="neu">+ Selbst eintragen</button>${ohneKopie().length ? `<button type="button" data-tu="cover">Fehlende Cover holen (${ohneKopie().length})</button>` : ''}
      <div class="liste">${b.eintraege.map((x, i) => `<button type="button" data-nr="${i}"${i === nr ? ' class="an"' : ''}><b>${esc(x.t)}</b><span>${esc(x.k)}${!x.g?.length || !x.o ? ' · Genre oder Ort fehlt' : ''}</span></button>`).join('') || '<p class="note">Noch keine Einträge.</p>'}</div>
      <label class="f">E-Mail, falls das direkte Einreichen nicht klappt<input type="text" inputmode="email" name="mail" value="${esc(b.mail)}"></label>
      <details${b.annahme ? '' : ' open'}><summary>Annahmestelle einrichten</summary><p class="note">Damit landen Einreichungen direkt hier. Ohne sie erstellt das Formular eine E-Mail.</p>
      <button type="button" data-tu="phpdatei">1. Datei für den Webspace erstellen</button>
      <label class="f">2. Adresse der Datei auf dem Webspace<input type="text" name="annahme" value="${esc(b.annahme)}" placeholder="https://…/einreichen.php"></label>
      <button type="button" data-tu="pruefen">3. Verbindung prüfen</button>
      <p class="note">Für die zweite Person:</p><button type="button" data-tu="zugang">Zugang kopieren</button>
      <label class="f">Zugang einfügen<input type="text" name="zugang" autocomplete="off" spellcheck="false" style="-webkit-text-security:disc"></label><p class="note astand" role="status"></p></details></section>
      <form><h3>${ein ? 'Eingereicht' : nr < 0 ? 'Neues Release' : 'Release ändern'}</h3>
      ${nr < 0 && !ein ? `<label class="f">1. Füge den Text aus der E-Mail der Band ein, oder nur den Link<textarea name="text" rows="5"></textarea></label>` : ''}
      <label class="f">Link zum Feed<input type="text" name="f" value="${esc(e.f)}"></label>
      <div class="btns"><button type="button" data-tu="lesen">${nr < 0 && !ein ? '2. Musik einlesen' : 'Musik neu einlesen'}</button><button type="button" data-tu="datei" hidden>Feed-Datei auswählen</button><input type="file" accept=".xml,.rss,application/rss+xml,text/xml" hidden></div>
      <p class="note stand" role="status">${e.s ? `${e.s.length} ${e.s.length === 1 ? 'Song' : 'Songs'} eingelesen.` : ''}</p>
      <div class="hoeren"></div>
      <label class="f welches" hidden>Welches Album?<select name="album"></select></label>
      <div class="row"><label class="f">Titel<input type="text" name="t" value="${esc(e.t)}"></label><label class="f">Band oder Künstler*in<input type="text" name="k" value="${esc(e.k)}"></label></div>
      <label class="f">Genres, mit Komma getrennt<input type="text" name="g" list="bibGenres" value="${esc((e.g || []).join(', '))}"></label><datalist id="bibGenres">${[...new Set(b.eintraege.flatMap(x => x.g || []))].map(g => `<option value="${esc(g)}">`).join('')}</datalist>
      <div class="row"><label class="f">Ort<input type="text" name="o" value="${esc(e.o)}"></label><label class="f">Land<select name="c"><option value=""></option>${LAENDER.map(c => [c, land(c, 'de')]).sort((x, y) => x[1].localeCompare(y[1], 'de')).map(([c, n]) => `<option value="${c}"${c === (e.c ?? 'DE') ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label></div>
      <label class="check"${ein ? ' hidden' : ''}><input type="checkbox" name="ja"${nr < 0 && !ein ? '' : ' checked'}> Ich habe reingehört, und die Band hat zugestimmt</label>
      <label class="check"><input type="checkbox" name="m"${e.m || ein && ein.am >= KOPIE_AB ? ' checked' : ''}> Die Band erlaubt eine kleine Kopie des Covers auf unserer Website</label>
      ${ein && !(ein.am >= KOPIE_AB) ? '<p class="note">Diese Einreichung ist älter als die Frage nach der Kopie. Setz das Häkchen nur, wenn die Band zugestimmt hat.</p>' : ''}
      <div class="btns"><button type="button" data-tu="bild">Cover selbst auswählen</button><input type="file" name="bild" accept="image/jpeg,image/png,image/webp" hidden></div><p class="note bstand" role="status">${e.m ? 'Eine kleine Kopie des Covers ist da.' : 'Mit dem Häkchen holt der Editor das Cover von selbst.'}</p>
      <div class="btns ende"><button type="submit" class="primary">${ein ? 'Annehmen' : nr < 0 ? '3. In die Bibliothek aufnehmen' : 'Übernehmen'}</button>${ein ? '<button type="button" class="danger" data-tu="ablehnen">Ablehnen</button>' : ''}${nr < 0 ? '' : '<button type="button" class="danger" data-tu="weg">Aus der Bibliothek nehmen</button>'}</div>
      <p class="note">${ein ? 'Die Band hat beim Einreichen bestätigt, dass sie die Rechte hat und einverstanden ist. ' : ''}Online ist es erst, wenn du danach im Editor speicherst und hochlädst.</p></form></div>`;
      alben = []; neu = null; lauf++; zahl(annahme.liste.length); if (start) d.showModal();
    }
    function nimm(i) {
      const a = alben[i]; neu = a; if (!a) return; feld('f').value = a.f;
      feld('t').value = a.t; $('.hoeren').innerHTML = a.songs.slice(0, 30).map(x => `<div><span>${esc(x.t)}</span><audio controls preload="none" src="${esc(MUSIK.direkt(x.u))}"></audio></div>`).join(''); if (!feld('k').value) feld('k').value = a.k; if (!feld('g').value) feld('g').value = a.g.join(', ');
      sag(`${a.songs.length} ${a.songs.length === 1 ? 'Song' : 'Songs'} eingelesen.`);
    }
    function zeigAlben(l) {
      alben = l; const w = feld('album'); w.innerHTML = l.map((a, i) => `<option value="${i}">${esc(a.t)} (${a.songs.length})</option>`).join(''); $('.welches').hidden = l.length < 2;
      const t = feld('t').value.trim().toLowerCase(), i = Math.max(0, l.findIndex(a => a.t.toLowerCase() === t)); w.value = i; nimm(i);
    }
    async function einlesen() {
      const u = feedAus(feld('f').value); $('[data-tu=datei]').hidden = true; neu = null;
      if (!u) return sag(/#teilen-/.test(feld('f').value) ? 'Das ist ein Link zu einer Playlist. Gebraucht wird der Link zum Album.' : 'Hier fehlt noch der Link zum Feed.', true);
      sag('Wird gelesen …'); const mein = ++lauf;
      try { const l = await holen(u); if (mein !== lauf) return; offen = true; zeigAlben(l); }
      catch (e) {
        if (mein !== lauf) return;
        if (!e.gesperrt) return sag(e.message, true);
        $('[data-tu=datei]').hidden = false; sag('Der Server der Band lässt sich von hier nicht lesen. Öffne den Link in einem neuen Tab, sichere die Seite mit ⌘S und wähle die Datei hier aus.', true);
      }
    }
    d.addEventListener('input', e => {
      if (e.target.name === 'text') { const m = ausMail(e.target.value); if (m.f) for (const k of ['f', 't', 'k', 'o']) feld(k).value = m[k]; if (m.f) { feld('g').value = m.g.join(', '); feld('m').checked = m.m; if (m.c) feld('c').value = m.c; einlesen(); } }
      if (e.target.name === 'album') nimm(+e.target.value);
    });
    d.addEventListener('change', async e => {
      if (e.target.name === 'annahme') { const v = e.target.value.trim(); if (v && !/^https:\/\/[^\s"<>]+$/i.test(v)) return asag('Die Adresse beginnt mit https://', true); daten().annahme = v; fertig(); }
      if (e.target.name === 'zugang') { const z = e.target.value.trim().match(/^musiktunnel-annahme:([0-9a-f]{64})$/)?.[1]; if (!z) return asag('Das ist kein gültiger Zugang.', true); await annahme.setze(z); await pruefen(); }
      if (e.target.name === 'mail') { daten().mail = e.target.value.trim(); fertig(); }
      if (e.target.name === 'bild') { bild = e.target.files[0] || null; if (bild) { feld('m').checked = true; $('.bstand').textContent = `Ausgewählt: ${bild.name}`; } return; }
      if (e.target.type === 'file' && e.target.files[0]) try { const l = lesen(await e.target.files[0].text(), feedAus(feld('f').value)).alben; if (!l.length) throw new Error('In dieser Datei sind keine Songs.'); offen = false; zeigAlben(l); } catch (x) { sag(x.message, true); }
    });
    d.addEventListener('submit', async e => {
      e.preventDefault(); if (laeuft) return; const b = daten(), alt = b.eintraege[nr], w = k => feld(k).value.trim();
      if (!neu && !alt) return sag('Lies zuerst die Musik ein.', true);
      if (!neu && feedAus(w('f')) !== alt.f) return sag('Der Link ist neu. Lies die Musik noch einmal ein.', true);
      if (!w('t') || !w('k')) return sag('Titel und Band fehlen noch.', true);
      if (!feld('ja').checked) return sag('Setz bitte noch das Häkchen, dass die Band zugestimmt hat.', true);
      if (nr < 0 && b.eintraege.some(x => x.f === neu.f && x.t.toLowerCase() === w('t').toLowerCase())) return sag('Dieses Release steht schon in der Bibliothek.', true);
      const h = new Date(), x = { ...alt, t: w('t'), k: w('k'), ...(neu ? await eintrag(neu, offen) : {}), g: genresAus(w('g')), o: w('o'), c: w('c'), d: alt?.d || `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}` };
      let ohne = false; laeuft = true;
      try {
        if (!feld('m').checked) { if (alt?.m || alt?.m === false) x.m = false; else delete x.m; }
        else if (bild || !alt?.m || x.b !== alt.b) { sag('Das Cover wird geholt …'); try { x.m = await legeAb(bild || x.b); } catch (f) { if (f.ordner) return sag(f.message, true); ohne = true; delete x.m; } }
      } finally { laeuft = false; }
      if (alt) b.eintraege[nr] = x; else b.eintraege.push(x);
      if (ein) await annahme.annehmen(ein.id, x.f);
      fertig(); nr = -1; ein = null; zeichne(); sag(`„${x.t}“ ist eingetragen.${ohne ? ' Das Cover ließ sich nicht holen. Klick das Release links an und wähle das Bild selbst aus.' : ''}`, ohne);
    });
    d.addEventListener('click', e => {
      const k = e.target.closest('button'); if (!k) return;
      if (k.dataset.ein) { ein = annahme.liste.find(x => x.id === k.dataset.ein); nr = -1; zeichne(ein); return einlesen(); }
      if (k.dataset.nr) { ein = null; nr = +k.dataset.nr; return zeichne(daten().eintraege[nr]); }
      ({ zu: () => d.close(), pruefen,
        ablehnen: async () => { if (!confirm(`„${ein.t}“ ablehnen? Die Einreichung wird gelöscht.`)) return; try { await annahme.ablehnen(ein.id); ein = null; zeichne(); meldung('Abgelehnt und gelöscht.'); } catch (x) { sag(x.name === 'Error' ? x.message : 'Die Annahmestelle ist gerade nicht erreichbar.', true); } },
        phpdatei: async () => {
          if (annahme.zugang && !confirm('Es gibt schon einen Zugang. Mit einer neuen Datei gilt der alte nicht mehr, auch nicht für die zweite Person. Fortfahren?')) return;
          try { const [z, t] = await annahme.datei(await vorlage(), website()), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/octet-stream' })); a.download = 'einreichen.php'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); await annahme.setze(z); asag('„einreichen.php“ liegt in deinen Downloads. Lade sie auf den Webspace. Nicht auf GitHub hochladen.'); } catch (x) { asag(x.message, true); }
        },
        zugang: async () => { if (!annahme.zugang) return asag('Es gibt noch keinen Zugang.', true); try { await navigator.clipboard.writeText('musiktunnel-annahme:' + annahme.zugang); asag('Kopiert. Behandle den Zugang wie ein Passwort und schick ihn nur der zweiten Person.'); } catch { asag('Kopieren wurde nicht erlaubt.', true); } }, neu: () => { nr = -1; ein = null; zeichne(); }, lesen: einlesen, cover: alleCover, bild: () => feld('bild').click(), datei: () => $('input[type=file]').click(),
        weg: () => { const x = daten().eintraege[nr]; if (!confirm(`„${x.t}“ aus der Bibliothek nehmen? Die Musik bei der Band bleibt, wie sie ist.`)) return; daten().eintraege.splice(nr, 1); nr = -1; fertig(); zeichne(); meldung('Entfernt.'); } }[k.dataset.tu] || (() => {}))();
    });
    return async () => { nr = -1; ein = null; zeichne({}, true); if (!annahme.da) return; try { await annahme.laden(); if (nr < 0 && !ein && !feld('f').value && !feld('text')?.value) zeichne(); zahl(annahme.liste.length); } catch { asag('Die Annahmestelle ist gerade nicht erreichbar.', true); $('details').open = true; } };
  }
  return { html, listen, verwaist, fenster, stelle, ausMail, feedAus, lesen };
})();

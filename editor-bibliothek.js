/* Musikbibliothek der Website, für den Website-Editor: Karten, Filter und das Fenster „Releases“ zum Eintragen.
   Die Einträge stehen einmal in layout.js unter "bibliothek" und enthalten nur Links, die Musik bleibt bei den Bands:
   { mail, eintraege: [{ t Titel, k Band, f Feed, l Link in die App, b Cover, s [[Song, Adresse, Sekunden]], g [Genres], o Ort, c Land (DE), d Datum }] }
   Auf der fertigen Seite arbeiten musik-liste.js, bibliothek.js und bibliothek.css. */
window.BIBLIOTHEK = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const LAENDER = 'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(' ');
  const land = (c, l) => { try { return c ? new Intl.DisplayNames([l], { type: 'region' }).of(c) : ''; } catch { return c; } };
  const web = v => typeof v === 'string' && /^https?:\/\//i.test(v) ? v : '';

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
      return `<button type="button" class="ml-album bib-f${i % 4}" data-a="${esc(JSON.stringify(a))}" data-g="${esc(JSON.stringify((e.g || []).map(x => x.toLowerCase())))}" data-c="${esc(e.c || '')}" data-o="${esc((e.o || '').toLowerCase())}"><span class="ml-bild" data-b="${esc(e.b)}"><span>${esc((e.t || '?')[0].toUpperCase())}</span></span><b>${esc(e.t)}</b><span>${esc(e.k)}</span><span class="bib-wo">${esc([g.join(', '), e.o].filter(Boolean).join(' · '))}</span></button>`;
    };
    return `<div class="bib-filter">${wahl('g', 'Genre', 'Alle Genres', sortiert(genres).map(option).join(''))}${wahl('o', 'Herkunft', 'Alle Orte', herkunft)}<label class="bib-suche"><span>${esc(wort('Suche'))}</span><input type="search" data-f="q" placeholder="${esc(wort('Band oder Titel'))}"></label></div>
<div class="ml-top"><button type="button" class="haupt bib-ein" data-mail="${esc(b.mail)}">${esc(wort('Release einreichen'))}</button>${it.sofort ? '' : `<button type="button" class="ml-cover">${esc(wort('Cover zeigen'))}</button>`}<span class="bib-zahl" role="status">${liste.length} ${esc(wort(liste.length === 1 ? 'Release' : 'Releases'))}</span></div>
<div class="ml-raster" style="grid-template-columns:repeat(${Math.max(1, it.cols || 1)},minmax(0,1fr))">${liste.map(karte).join('')}</div>
<p class="bib-leer"${liste.length ? ' hidden' : ''}>${esc(wort('Dazu ist noch nichts da.'))}</p>`;
  }

  /* ── Offene Listen, die jede*r kopieren darf ── */
  const listen = (b, name) => {
    const feeds = [...new Map(b.eintraege.map(e => [e.f, e])).values()];
    return {
      'bibliothek/liste.json': JSON.stringify({ art: 'musiktunnel-bibliothek', version: 1, name, releases: b.eintraege.map(e => ({ titel: e.t, band: e.k, feed: e.f, genre: e.g || [], ort: e.o || '', land: e.c || '', seit: e.d || '' })) }, null, 1) + '\n',
      'bibliothek/liste.opml': `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0"><head><title>${esc(name)}</title></head><body>\n${feeds.map(e => `<outline type="rss" text="${esc(e.k + ' – ' + e.t)}" xmlUrl="${esc(e.f)}"/>`).join('\n')}\n</body></opml>\n`,
    };
  };

  /* ── E-Mail einer Band lesen. Die Zeilen schreibt das Formular in bibliothek.js, deutsch oder englisch. ── */
  function ausMail(text) {
    const z = {}, namen = { link: 'f', band: 'k', titel: 't', title: 't', genre: 'g', ort: 'o', town: 'o', land: 'c', country: 'c', rechte: 'r', rights: 'r' };
    for (const zeile of text.split(/\r?\n/)) {
      const m = zeile.match(/^[>\s*]*([A-Za-z]+)\s*:\s*(.+?)\s*$/), k = m && namen[m[1].toLowerCase()]; if (k && !z[k]) z[k] = m[2];
    }
    return { f: feedAus(z.f || text), k: z.k || '', t: z.t || '', g: genresAus(z.g || ''), o: z.o || '', c: (z.c || '').match(/\(([A-Z]{2})\)/)?.[1] || '', r: /^(ja|yes)\b/i.test(z.r || '') };
  }
  const genresAus = s => { const da = new Map(); for (const g of s.split(',').map(x => x.trim()).filter(Boolean)) if (!da.has(g.toLowerCase())) da.set(g.toLowerCase(), g); return [...da.values()].slice(0, 5); };
  /** Nimmt eine Feed-Adresse oder einen Link aus „Teilen“ in der App. */
  function feedAus(s) {
    const u = s.match(/https?:\/\/[^\s<>"]+/i)?.[0] || ''; if (/#teilen-/.test(u)) return '';
    const abo = u.match(/#abo-(.+)$/)?.[1]; if (!abo) return u;
    try { return web(decodeURIComponent(abo)); } catch { return ''; }
  }

  /* ── Feed lesen, nach denselben Regeln wie die App (Staffeln sind Alben, gleiche Kennungen) ── */
  const hash = s => {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (const ch of String(s)) { const c = ch.codePointAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  };
  function lesen(xml, url) {
    const doc = new DOMParser().parseFromString(xml.trim(), 'text/xml'), ch = doc.querySelector('rss > channel');
    if (!ch || doc.querySelector('parsererror')) throw new Error('Unter diesem Link liegt kein lesbarer RSS-Feed.');
    const kids = (el, ...n) => [...el.children].filter(c => n.includes(c.nodeName.toLowerCase())), text = (el, ...n) => { for (const x of n) { const v = kids(el, x)[0]?.textContent.trim(); if (v) return v; } return ''; };
    const adr = v => { try { return v ? web(new URL(v.trim(), url).href) : ''; } catch { return ''; } };
    const bild = el => adr(kids(el, 'itunes:image')[0]?.getAttribute('href') || (kids(el, 'image')[0] && text(kids(el, 'image')[0], 'url')));
    const id = hash(text(ch, 'podcast:guid') || url), titel = text(ch, 'title') || 'Ohne Titel', k = text(ch, 'itunes:author', 'author') || titel, b = bild(ch);
    const g = [...new Set(kids(ch, 'category').map(c => c.textContent.trim()).filter(x => x && !/^(musik?|music|podcasts?)$/i.test(x)))].slice(0, 5);
    const staffeln = new Map();
    for (const i of kids(ch, 'item')) {
      const e = kids(i, 'enclosure').find(x => /^audio\//i.test(x.getAttribute('type') || '') || /\.(mp3|m4a|aac|ogg|oga|opus|flac|wav)(\?|#|$)/i.test(x.getAttribute('url') || '')), u = adr(e?.getAttribute('url')); if (!u) continue;
      const s = kids(i, 'podcast:season', 'itunes:season')[0], nr = parseFloat(s?.textContent) || 0, folge = parseFloat(text(i, 'podcast:episode', 'itunes:episode', 'itunes:order'));
      const sek = Math.round(text(i, 'itunes:duration').split(':').reduce((n, x) => n * 60 + (parseFloat(x) || 0), 0));
      if (!staffeln.has(nr)) staffeln.set(nr, []);
      staffeln.get(nr).push({ id: hash(id + '|' + (text(i, 'guid') || u)), u, t: text(i, 'title', 'itunes:title') || 'Ohne Titel', k: text(i, 'itunes:author', 'author') || k, b: bild(i) || b, sek, folge, name: s?.getAttribute('name') || '', at: Date.parse(text(i, 'pubDate', 'pubdate')) || 0 });
    }
    const musik = text(ch, 'podcast:medium').toLowerCase() === 'music';
    const alben = [...staffeln].map(([nr, l]) => {
      const viele = staffeln.size > 1, name = l.find(x => x.name)?.name, tage = new Set(l.map(x => x.at));
      if (l.every(x => !isNaN(x.folge))) l.sort((x, y) => x.folge - y.folge); else if (musik && tage.size === l.length && !tage.has(0)) l.sort((x, y) => x.at - y.at);
      return { t: viele ? name || (nr ? `${titel}, Teil ${nr}` : titel) : titel, k, b: viele && new Set(l.map(x => x.b)).size === 1 ? l[0].b : b || l[0].b, g, f: url, songs: l };
    });
    return { alben, weitere: kids(ch, 'podcast:remoteitem').map(r => adr(r.getAttribute('feedUrl'))).filter(Boolean).slice(0, 50) };
  }
  /** Holt alle Alben hinter einer Adresse. Ein Band-Feed verweist auf weitere Feeds, je Album einer. */
  async function holen(url) {
    const einer = async u => { let r; try { r = await fetch(u, { credentials: 'omit', signal: AbortSignal.timeout(15000) }); } catch { throw Object.assign(new Error('gesperrt'), { gesperrt: true }); } if (!r.ok) throw new Error(`Unter diesem Link ist nichts zu finden (Antwort ${r.status}).`); return lesen(await r.text(), r.url); };
    const { alben, weitere } = await einer(url), mehr = await Promise.allSettled(weitere.map(einer));
    const alle = [...alben, ...mehr.flatMap(x => x.status === 'fulfilled' ? x.value.alben : [])]; if (!alle.length) throw new Error('In diesem Feed sind keine Songs.');
    return alle;
  }
  /** offen: Der Browser darf den Feed lesen. Sonst steckt das Album vollständig im Link, wie bei „Teilen“ in der App. */
  const eintrag = async (a, offen) => ({ f: a.f, b: a.b, s: a.songs.map(x => [x.t, MUSIK.direkt(x.u), x.sek]),
    l: offen ? 'app/index.html#abo-' + encodeURIComponent(a.f) : await MUSIK.teilen({ v: 1, k: 'p', n: a.t, s: a.songs.map(x => [x.id, x.u, x.t, x.k, x.b, x.sek, a.t]), f: [] }) });

  /* ── Fenster „Releases“ im Editor ── */
  function fenster({ daten, fertig, meldung }) {
    const d = document.createElement('dialog'); d.id = 'bibModal'; document.body.append(d);
    let nr = -1, alben = [], offen = true, neu = null;
    const $ = s => d.querySelector(s), feld = k => $(`[name=${k}]`);
    const sag = (t, warn) => { const p = $('.stand'); p.textContent = t; p.classList.toggle('warn', !!warn); };
    function zeichne(e = {}, start = false) {
      const b = daten();
      d.innerHTML = `<header><h2>Releases in der Bibliothek</h2><button type="button" data-tu="zu">Schließen</button></header><div class="zwei">
      <section><button type="button" class="primary" data-tu="neu">+ Neues Release</button>
      <div class="liste">${b.eintraege.map((x, i) => `<button type="button" data-nr="${i}"${i === nr ? ' class="an"' : ''}><b>${esc(x.t)}</b><span>${esc(x.k)}${!x.g?.length || !x.o ? ' · Genre oder Ort fehlt' : ''}</span></button>`).join('') || '<p class="note">Noch keine Einträge.</p>'}</div>
      <label class="f">Einreichungen gehen an<input type="text" inputmode="email" name="mail" value="${esc(b.mail)}"></label></section>
      <form><h3>${nr < 0 ? 'Neues Release' : 'Release ändern'}</h3>
      ${nr < 0 ? `<label class="f">1. Füge den Text aus der E-Mail der Band ein, oder nur den Link<textarea name="text" rows="5"></textarea></label>` : ''}
      <label class="f">Link zum Feed<input type="text" name="f" value="${esc(e.f)}"></label>
      <div class="btns"><button type="button" data-tu="lesen">${nr < 0 ? '2. Musik einlesen' : 'Musik neu einlesen'}</button><button type="button" data-tu="datei" hidden>Feed-Datei auswählen</button><input type="file" accept=".xml,.rss,application/rss+xml,text/xml" hidden></div>
      <p class="note stand" role="status">${e.s ? `${e.s.length} ${e.s.length === 1 ? 'Song' : 'Songs'} eingelesen.` : ''}</p>
      <label class="f welches" hidden>Welches Album?<select name="album"></select></label>
      <div class="row"><label class="f">Titel<input type="text" name="t" value="${esc(e.t)}"></label><label class="f">Band oder Künstler*in<input type="text" name="k" value="${esc(e.k)}"></label></div>
      <label class="f">Genres, mit Komma getrennt<input type="text" name="g" list="bibGenres" value="${esc((e.g || []).join(', '))}"></label><datalist id="bibGenres">${[...new Set(b.eintraege.flatMap(x => x.g || []))].map(g => `<option value="${esc(g)}">`).join('')}</datalist>
      <div class="row"><label class="f">Ort<input type="text" name="o" value="${esc(e.o)}"></label><label class="f">Land<select name="c"><option value=""></option>${LAENDER.map(c => [c, land(c, 'de')]).sort((x, y) => x[1].localeCompare(y[1], 'de')).map(([c, n]) => `<option value="${c}"${c === (e.c ?? 'DE') ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label></div>
      <label class="check"><input type="checkbox" name="ja"${nr < 0 ? '' : ' checked'}> Ich habe reingehört, und die Band hat zugestimmt</label>
      <div class="btns ende"><button type="submit" class="primary">${nr < 0 ? '3. In die Bibliothek aufnehmen' : 'Übernehmen'}</button>${nr < 0 ? '' : '<button type="button" class="danger" data-tu="weg">Aus der Bibliothek nehmen</button>'}</div>
      <p class="note">Online ist es erst, wenn du danach im Editor speicherst und hochlädst.</p></form></div>`;
      alben = []; neu = null; if (start) d.showModal();
    }
    function nimm(i) {
      const a = alben[i]; neu = a; if (!a) return; feld('f').value = a.f;
      feld('t').value = a.t; if (!feld('k').value) feld('k').value = a.k; if (!feld('g').value) feld('g').value = a.g.join(', ');
      sag(`${a.songs.length} ${a.songs.length === 1 ? 'Song' : 'Songs'} eingelesen.`);
    }
    function zeigAlben(l) {
      alben = l; const w = feld('album'); w.innerHTML = l.map((a, i) => `<option value="${i}">${esc(a.t)} (${a.songs.length})</option>`).join(''); $('.welches').hidden = l.length < 2;
      const t = feld('t').value.trim().toLowerCase(), i = Math.max(0, l.findIndex(a => a.t.toLowerCase() === t)); w.value = i; nimm(i);
    }
    async function einlesen() {
      const u = feedAus(feld('f').value); $('[data-tu=datei]').hidden = true; neu = null;
      if (!u) return sag(/#teilen-/.test(feld('f').value) ? 'Das ist ein Link zu einer Playlist. Gebraucht wird der Link zum Album.' : 'Hier fehlt noch der Link zum Feed.', true);
      sag('Wird gelesen …');
      try { const l = await holen(u); offen = true; zeigAlben(l); }
      catch (e) {
        if (!e.gesperrt) return sag(e.message, true);
        $('[data-tu=datei]').hidden = false; sag('Der Server der Band lässt sich von hier nicht lesen. Öffne den Link in einem neuen Tab, sichere die Seite mit ⌘S und wähle die Datei hier aus.', true);
      }
    }
    d.addEventListener('input', e => {
      if (e.target.name === 'text') { const m = ausMail(e.target.value); if (m.f) for (const k of ['f', 't', 'k', 'o']) feld(k).value = m[k]; if (m.f) { feld('g').value = m.g.join(', '); if (m.c) feld('c').value = m.c; einlesen(); } }
      if (e.target.name === 'album') nimm(+e.target.value);
    });
    d.addEventListener('change', async e => {
      if (e.target.name === 'mail') { daten().mail = e.target.value.trim(); fertig(); }
      if (e.target.type === 'file' && e.target.files[0]) try { const l = lesen(await e.target.files[0].text(), feedAus(feld('f').value)).alben; if (!l.length) throw new Error('In dieser Datei sind keine Songs.'); offen = false; zeigAlben(l); } catch (x) { sag(x.message, true); }
    });
    d.addEventListener('submit', async e => {
      e.preventDefault(); const b = daten(), alt = b.eintraege[nr], w = k => feld(k).value.trim();
      if (!neu && !alt) return sag('Lies zuerst die Musik ein.', true);
      if (!neu && feedAus(w('f')) !== alt.f) return sag('Der Link ist neu. Lies die Musik noch einmal ein.', true);
      if (!w('t') || !w('k')) return sag('Titel und Band fehlen noch.', true);
      if (!feld('ja').checked) return sag('Setz bitte noch das Häkchen, dass die Band zugestimmt hat.', true);
      if (nr < 0 && b.eintraege.some(x => x.f === neu.f && x.t.toLowerCase() === w('t').toLowerCase())) return sag('Dieses Release steht schon in der Bibliothek.', true);
      const h = new Date(), x = { ...alt, t: w('t'), k: w('k'), ...(neu ? await eintrag(neu, offen) : {}), g: genresAus(w('g')), o: w('o'), c: w('c'), d: alt?.d || `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}` };
      if (alt) b.eintraege[nr] = x; else b.eintraege.push(x);
      fertig(); nr = -1; zeichne(); sag(`„${x.t}“ ist eingetragen.`);
    });
    d.addEventListener('click', e => {
      const k = e.target.closest('button'); if (!k) return;
      if (k.dataset.nr) { nr = +k.dataset.nr; return zeichne(daten().eintraege[nr]); }
      ({ zu: () => d.close(), neu: () => { nr = -1; zeichne(); }, lesen: einlesen, datei: () => $('input[type=file]').click(),
        weg: () => { const x = daten().eintraege[nr]; if (!confirm(`„${x.t}“ aus der Bibliothek nehmen? Die Musik bei der Band bleibt, wie sie ist.`)) return; daten().eintraege.splice(nr, 1); nr = -1; fertig(); zeichne(); meldung('Entfernt.'); } }[k.dataset.tu] || (() => {}))();
    });
    return () => { nr = -1; zeichne({}, true); };
  }
  return { html, listen, fenster, ausMail, feedAus, lesen };
})();

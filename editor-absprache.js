/* Absprache für Website-Editor und App-Editor. Drei Fragen, bevor jemand etwas überschreibt:
   1. Ist der Ordner auf dem neuesten Stand? Verglichen wird der Ordner .git mit GitHub.
   2. Arbeitet gerade die andere Person? Das weiß belegung.php auf dem eigenen Webspace, neben der Annahmestelle, mit demselben Zugang.
   3. Werden gerade Programme gebaut? Das steht in bauen.json auf dem Zweig „absprache“ und gilt nur für den App-Editor.
   Antwortet eine der Stellen nicht, gilt sie als frei: Die Editoren müssen auch ohne sie gehen. */
window.ABSPRACHE = (() => {
  const API = 'https://api.github.com/repos/pascalrttr/Musiktunnel', BAUEN = 'https://raw.githubusercontent.com/pascalrttr/Musiktunnel/absprache/bauen.json';
  const MIN = 60000, SHA = /^[0-9a-f]{40}$/;
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const hol = async (u, o = {}) => fetch(u, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(8000), ...o });
  const api = async p => { const r = await hol(API + p); if (!r.ok) throw Object.assign(new Error('GitHub ' + r.status), { status: r.status }); return r.json(); };

  /* ── Ordner .git lesen ── */
  async function bytes(dir, pfad) { const p = pfad.split('/'); let d = dir; for (const x of p.slice(0, -1)) d = await d.getDirectoryHandle(x); return new Uint8Array(await (await (await d.getFileHandle(p.at(-1))).getFile()).arrayBuffer()); }
  const text = async (dir, pfad) => new TextDecoder().decode(await bytes(dir, pfad)).trim();
  /** Stand des Ordners: Zweig und letzter Commit. */
  async function kopf(dir) {
    const h = await text(dir, '.git/HEAD'), ref = /^ref: (.+)$/.exec(h)?.[1]; if (!ref) return { zweig: '', sha: h };
    const sha = await text(dir, '.git/' + ref).catch(async () => (await text(dir, '.git/packed-refs')).split('\n').find(z => z.endsWith(' ' + ref))?.slice(0, 40));
    return { zweig: ref.replace('refs/heads/', ''), sha };
  }
  /** Vorgänger eines Commits, der noch als einzelne Datei daliegt. Ältere sind gepackt, die kennt GitHub ohnehin. */
  async function eltern(dir, sha) {
    try {
      const s = new Blob([await bytes(dir, `.git/objects/${sha.slice(0, 2)}/${sha.slice(2)}`)]).stream().pipeThrough(new DecompressionStream('deflate')), t = await new Response(s).text();
      return [...t.slice(t.indexOf('\0') + 1).split('\n\n')[0].matchAll(/^parent ([0-9a-f]{40})$/gm)].map(m => m[1]);
    } catch { return null; }
  }
  /** aktuell, veraltet (mit den geänderten Dateien) oder unklar */
  async function stand(dir) {
    let k; try { k = await kopf(dir); } catch { return { art: 'unklar' }; }
    if (!SHA.test(k.sha || '')) return { art: 'unklar' };
    if (k.zweig !== 'main') return { art: 'zweig', zweig: k.zweig };
    let online; try { online = (await api('/commits/main')).sha; } catch { return { art: 'unklar' }; }
    // Noch nicht hochgeladene eigene Commits überspringen: Kommt der Online-Stand darunter vor, ist alles da.
    const da = new Set([k.sha]), offen = [k.sha], fremd = [];
    while (offen.length && da.size < 400 && !da.has(online)) { const s = offen.shift(), e = await eltern(dir, s); if (!e) fremd.push(s); for (const x of e || []) if (!da.has(x)) { da.add(x); offen.push(x); } }
    if (da.has(online)) return { art: 'aktuell' };
    const ab = await text(dir, '.git/refs/remotes/origin/main').catch(() => '');
    for (const s of new Set([da.has(ab) ? ab : k.sha, ...fremd.slice(0, 2)])) {
      try { const v = await api(`/compare/${s}...${online}`); return v.status === 'identical' || v.status === 'behind' ? { art: 'aktuell' } : { art: 'veraltet', dateien: v.files?.length < 300 ? v.files.flatMap(f => [f.filename, f.previous_filename || f.filename]) : null }; }
      catch (e) { if (e.status !== 404) return { art: 'unklar' }; }
    }
    return { art: 'unklar' };
  }
  /** Prüfsumme, unter der git genau diesen Inhalt führt */
  async function gitSha(b) { const k = new TextEncoder().encode(`blob ${b.length}\0`), a = new Uint8Array(k.length + b.length); a.set(k); a.set(b, k.length); return hex(await crypto.subtle.digest('SHA-1', a)); }

  /* ── Zwei Stände zusammenführen: basis ist der gemeinsame Anfang, mein und ihr sind daraus entstanden ── */
  const gleich = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b), istObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const marke = x => istObj(x) ? x.id ?? x.e ?? (x.f && x.t ? x.f + '\n' + x.t : null) : null;
  const nachMarke = l => { const m = new Map(l.map(x => [marke(x), x])); return m.has(null) || m.size !== l.length ? null : m; };
  /** Beide Seiten bleiben erhalten. Haben beide genau dieselbe Stelle geändert, gilt mein, und doppelt.n zählt mit. */
  function mische(basis, mein, ihr, doppelt = { n: 0 }) {
    if (gleich(mein, ihr) || gleich(basis, ihr)) return mein; if (gleich(basis, mein)) return ihr;
    if (istObj(mein) && istObj(ihr)) {
      const b = istObj(basis) ? basis : {}, out = {};
      for (const k of new Set([...Object.keys(ihr), ...Object.keys(mein)])) { const v = mische(b[k], mein[k], ihr[k], doppelt); if (v !== undefined) out[k] = v; }
      return out;
    }
    if (Array.isArray(mein) && Array.isArray(ihr)) {
      const b = nachMarke(Array.isArray(basis) ? basis : []), m = nachMarke(mein), i = nachMarke(ihr);
      if (b && m && i) {
        // Reihenfolge wie bei mir, Neues von der anderen Seite kommt hinter seinen Vorgänger
        const folge = [...m.keys()]; let vor = null; for (const k of i.keys()) { if (!m.has(k)) folge.splice(vor === null ? 0 : folge.indexOf(vor) + 1, 0, k); vor = k; }
        return folge.map(k => mische(b.get(k), m.get(k), i.get(k), doppelt)).filter(x => x !== undefined);
      }
    }
    doppelt.n++; return mein;
  }

  /* ── Anzeige ── */
  const css = `#abs-fenster{position:fixed;inset:0;z-index:90;display:grid;place-items:center;background:rgba(5,14,20,.72);padding:20px}#abs-fenster>div{background:#12242f;color:#e6f1f8;border:1px solid #38566a;border-radius:14px;padding:26px 28px;max-width:480px;font-size:15px;line-height:1.5}
#abs-fenster h2{margin:0 0 8px;font-size:22px;line-height:1.2;font-weight:700}#abs-fenster p{margin:0 0 14px;color:#b9cedb}#abs-fenster .abs-k{display:flex;flex-wrap:wrap;gap:8px}#abs-fenster button{font-size:15px;padding:9px 15px}#abs-fenster input{width:100%;font-size:16px;padding:9px 11px;margin:0 0 14px;box-sizing:border-box}
#abs-streifen{display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;flex:none;background:#f0b26b;color:#23150a;padding:7px 14px;font-size:14px;font-weight:600}#abs-streifen button{background:#23150a;color:#fff;border-color:#23150a}
#abs-knopf{white-space:nowrap}header [inert]{opacity:.4}#abs-fenster[hidden],#abs-streifen[hidden]{display:none}`;
  const vor = s => s < 90 ? 'gerade eben' : new Date(Date.now() - s * 1000).toLocaleString('de-DE', s > 64800 ? { weekday: 'long', hour: '2-digit', minute: '2-digit' } : { hour: '2-digit', minute: '2-digit' });
  const seit = s => s < 90 ? 'seit eben' : 'seit ' + vor(s) + ' Uhr';

  /** o: wo ('website'|'app'), name (Name des Editors), datei (steht für den hochgeladenen Stand), wichtig(Dateiname), dir(), dirty(), merken, hole,
      frisch() übernimmt den neuen Stand aus dem Ordner, sperren(an) macht den Editor zum reinen Ansehen, meldung, download(text, name) */
  function start(o) {
    document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
    const fenster = document.createElement('div'), streifen = document.createElement('div'), knopf = document.createElement('button');
    fenster.id = 'abs-fenster'; fenster.hidden = true; fenster.setAttribute('role', 'dialog'); fenster.setAttribute('aria-modal', 'true'); streifen.id = 'abs-streifen'; streifen.hidden = true; streifen.setAttribute('role', 'status'); knopf.id = 'abs-knopf'; knopf.type = 'button';
    document.body.append(fenster); document.querySelector('header').after(streifen); document.querySelector('header .right').prepend(knopf);
    let id = '', wer = '', schluessel = '', adresse = '', da = '';         // da: '' unbekannt, 'ja', 'fehlt' (nicht eingerichtet), 'nein' (antwortet nicht)
    let b = null, bau = null, st = { art: 'unklar' }, ansehen = false, bauOk = '', standOk = false, aktiv = 0, gefragt = 0, geprueft = 0, bauZeit = 0, geschrieben = '';
    let zeigt = '', laeuft = null, lief = false;                            // lief: Die Absprache hat in diesem Browser schon einmal geantwortet

    /* Fenster: ein Satz, was los ist, und höchstens drei Knöpfe */
    function zeig(art, titel, satz, knoepfe, feld = '') {
      zeigt = art; fenster.innerHTML = `<div><h2>${esc(titel)}</h2><p>${esc(satz)}</p>${feld}<div class="abs-k">${knoepfe.map(([t], i) => `<button type="button" data-i="${i}"${i ? '' : ' class="primary"'}>${esc(t)}</button>`).join('')}</div></div>`;
      for (const k of fenster.querySelectorAll('button')) k.onclick = () => knoepfe[k.dataset.i][1](); fenster.hidden = false; (fenster.querySelector('input') || fenster.querySelector('button')).focus();
    }
    const zu = () => { zeigt = ''; fenster.hidden = true; };
    const fremd = () => b && !b.mein ? b : null, bauend = () => o.wo === 'app' && bau && bauOk !== bau.seit ? bau : null, gesperrt = () => !!(fremd() || bauend());
    const veraltet = () => st.art === 'veraltet' && !standOk && (!st.dateien || st.dateien.some(o.wichtig));
    const werSatz = () => { const f = fremd(); return f ? f.zustand === 'gespeichert' ? `${f.wer} hat hier gespeichert, aber noch nicht hochgeladen` : `${f.wer} arbeitet ${seit(f.seit)} am ${o.name}` : `${bauend().was}`; };
    function male() {
      const zuSehen = !!o.dir() && gesperrt(); o.sperren(zuSehen);
      if (zuSehen && !ansehen && zeigt !== 'belegt') frage(); if (!zuSehen && zeigt === 'belegt') zu(); if (!zuSehen) ansehen = false;
      streifen.hidden = !(zuSehen && ansehen); if (!streifen.hidden) { streifen.innerHTML = `<span>${esc(werSatz())}. Du kannst nur ansehen.</span><button type="button">Übernehmen</button>`; streifen.lastChild.onclick = () => frage(); }
      if (o.dir() && veraltet() && !zeigt && !zuSehen) pull(); if (!veraltet() && zeigt === 'pull') zu();
      knopf.hidden = !o.dir();
      knopf.textContent = zuSehen ? 'Nur ansehen' : da === 'nein' ? 'Absprache nicht erreichbar' : b?.mein ? (b.zustand === 'gespeichert' ? 'Noch hochladen' : 'Du arbeitest hier') : da === 'fehlt' ? 'Absprache einrichten' : st.art === 'unklar' ? 'Frei, Stand unklar' : 'Frei';
      knopf.title = 'Wer arbeitet gerade am ' + o.name + '?';
    }
    function frage() {
      const f = fremd(), s = bauend();
      zeig('belegt', f ? werSatz() : 'Die App ist gerade gesperrt', f ? (f.zustand === 'gespeichert' ? 'Warte am besten, bis das online ist. Sonst kommt ihr euch in die Quere.' : 'Sobald frei ist, geht es hier von selbst weiter.') + (o.dirty() ? ' Deine ungespeicherten Änderungen bleiben hier erhalten, solange du dieses Fenster offen lässt.' : '') : `${s.was}. Ändert sich die App jetzt, müssen alle Programme neu gebaut werden.`,
        [['Nur ansehen', () => { ansehen = true; zu(); male(); }], [f ? 'Trotzdem übernehmen' : 'Trotzdem bearbeiten', () => zeig('belegt', 'Wirklich übernehmen?', f ? `Sprich dich vorher kurz mit ${f.wer} ab. ${f.wer} kann danach hier nicht mehr speichern.` : 'Sag vorher kurz Bescheid, dass du die App jetzt änderst.',
          [['Abbrechen', frage], ['Ja, übernehmen', async () => { if (f) await halten(f.nr); else bauOk = s.seit; zu(); await pruefen(true); }]])]]);
    }
    function pull() {
      zeig('pull', 'Erst „Pull origin“ klicken', 'Auf GitHub liegt etwas Neueres als in deinem Ordner. Klick in GitHub Desktop auf „Pull origin“ (vielleicht heißt der Knopf erst „Fetch origin“) und komm hierher zurück.' + (o.dirty() ? ' Deine Änderungen gehen dabei nicht verloren.' : ''),
        [['Erledigt, weiter', async () => { await pruefen(true); if (zeigt === 'pull') o.meldung('Der Ordner ist noch nicht auf dem neuesten Stand.'); }],
          ['Es klappt nicht', () => zeig('pull', 'Trotzdem weiter?', 'Dann kann es sein, dass du die Arbeit der anderen Person überschreibst. Frag im Zweifel erst Claude.', [['Zurück', pull], ['Trotzdem weiter', () => { standOk = true; zu(); male(); }]])]]);
    }
    /** Der Name steht nur auf dem eigenen Webspace und in diesem Browser. */
    const nenne = () => new Promise(ok => zeig('name', 'Wie heißt du?', 'So sieht die andere Person, wer gerade arbeitet. Das fragen wir nur einmal.', [['Fertig', async () => { const v = fenster.querySelector('input').value.trim().slice(0, 30); if (!v) return; wer = v; await o.merken('absprache-name', v); zu(); ok(); }]], '<input type="text" maxlength="30" aria-label="Dein Name" autocomplete="off">'));

    /* ── Belegung auf dem Webspace ── */
    async function ruf(tu, mehr = {}) {
      if (!schluessel || !adresse) { da = 'fehlt'; return null; }
      try {
        const r = await hol(adresse, { method: 'POST', body: JSON.stringify({ tu, wo: o.wo, id, schluessel, ...mehr }) });
        if (r.status === 404 || r.status === 403) { da = 'fehlt'; b = null; return null; }
        const a = await r.json(); if (!r.ok) throw 0; if (!lief) { lief = true; await o.merken('absprache-lief', true); } da = 'ja'; b = a.belegung; return a;
      } catch {
        // Fehlt die Datei, schickt der Webspace eine Fehlerseite, die der Browser gar nicht erst herausgibt. Hat es hier noch nie geklappt, fehlt sie also wohl.
        da = lief ? 'nein' : 'fehlt'; if (!b?.mein) b = null; return null; }
    }
    const halten = async statt => { if (!wer && schluessel && da !== 'fehlt') await nenne(); if (!wer) return null; return ruf('halten', { wer, zustand: geschrieben && !o.dirty() ? 'gespeichert' : 'offen', stand: geschrieben, ...(statt ? { statt } : {}) }); };
    /** Ist das, was zuletzt gespeichert wurde, inzwischen online? Dann ist die Stelle frei. */
    async function hochgeladen() {
      if (b?.zustand !== 'gespeichert' || !b.stand) return;
      try {
        if ((await api('/git/trees/main')).tree.find(x => x.path === o.datei)?.sha !== b.stand) return;
        if (b.mein) { geschrieben = ''; await ruf('frei'); } else { b = null; }
      } catch { /* dann eben später */ }
    }

    /* ── Regelmäßig nachsehen ── */
    async function pruefen(frisch = false) {
      if (!o.dir() || !id) return; if (laeuft) { await laeuft; if (!frisch) return; }
      laeuft = (async () => {
        const nun = Date.now(), alt = frisch || nun - geprueft > 5 * MIN; if (alt) geprueft = nun;
        await einlesen();
        await Promise.all([
          wer && nun - aktiv < 15 * MIN && (b?.mein ? b.zustand === 'offen' : o.dirty()) ? halten() : ruf('stand'),
          alt ? stand(o.dir()).then(s => { if (s.art !== 'veraltet') standOk = false; st = s; }) : 0,
          o.wo === 'app' && (frisch || nun - bauZeit > MIN) ? hol(BAUEN).then(r => r.ok ? r.json() : null).then(j => { bauZeit = nun; const a = j?.app; bau = a && typeof a.was === 'string' && Date.parse(a.bis) > Date.now() ? { was: a.was.slice(0, 120), seit: String(a.seit) } : null; }).catch(() => { bau = null; }) : 0,
        ]);
        if (alt || b?.mein) await hochgeladen();
        if (!veraltet()) await o.frisch();
      })();
      try { await laeuft; } finally { laeuft = null; }
      male();
    }
    async function einlesen() {
      schluessel = await o.hole('annahme') || '';
      try { const t = await text(o.dir(), 'layout.js'), a = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)).bibliothek?.annahme || ''; adresse = /^https:\/\/.+\/[^/]+\.php$/i.test(a) ? a.replace(/[^/]+$/, 'belegung.php') : ''; } catch { adresse = ''; }
    }
    const bereit = (async () => { id = await o.hole('absprache-id'); if (!id) { id = hex(crypto.getRandomValues(new Uint8Array(16))); await o.merken('absprache-id', id); } wer = await o.hole('absprache-name') || ''; lief = !!await o.hole('absprache-lief'); })();
    setInterval(() => { if (!document.hidden) pruefen(); }, MIN);
    addEventListener('focus', () => { const nun = Date.now(); if (nun - gefragt < 15000 && zeigt !== 'pull') return; gefragt = nun; pruefen(zeigt === 'pull' || nun - geprueft > MIN); });
    addEventListener('pagehide', () => { if (b?.mein && b.zustand === 'offen') navigator.sendBeacon(adresse, JSON.stringify({ wo: o.wo, id, schluessel, ...(geschrieben ? { tu: 'halten', wer, zustand: 'gespeichert', stand: geschrieben } : { tu: 'frei' }) })); });

    async function einrichten() {
      const nichts = 'Damit du siehst, wer gerade arbeitet, braucht es einmal eine kleine Datei auf dem Webspace.';
      if (!schluessel) return zeig('info', 'Absprache einrichten', 'In diesem Browser fehlt der Zugang zur Annahmestelle. Öffne den Website-Editor, dann „Releases“ und „Annahmestelle einrichten“, und füge dort den Zugang ein.', [['Verstanden', zu]]);
      zeig('info', 'Absprache einrichten', nichts + ' Erstelle sie hier und lade sie in denselben Ordner wie „einreichen.php“.', [['Datei erstellen', async () => {
        try { const v = await text(o.dir(), 'annahme/belegung.php'); if (!v.includes('{{PRUEFSUMME}}')) throw 0; o.download(v.replace('{{PRUEFSUMME}}', hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(schluessel)))), 'belegung.php'); o.meldung('Die Datei liegt bei deinen Downloads.'); } catch { o.meldung('Die Vorlage annahme/belegung.php fehlt im Ordner.'); }
      }], ['Verbindung prüfen', async () => { await pruefen(true); if (da === 'ja') { zu(); o.meldung('Die Absprache ist eingerichtet.'); } else o.meldung('Dort antwortet noch nichts. Liegt „belegung.php“ schon neben „einreichen.php“?'); }], ['Schließen', zu]]);
    }
    knopf.onclick = () => {
      if (gesperrt()) return frage(); if (da === 'fehlt') return einrichten();
      const mein = b?.mein, info = da === 'nein' ? 'Der Webspace antwortet gerade nicht. Du kannst normal weiterarbeiten, sag der anderen Person aber kurz Bescheid.' : mein ? b.zustand === 'gespeichert' ? 'Du hast gespeichert. Lade es in GitHub Desktop hoch, dann wird der Editor von selbst frei.' : 'Die andere Person sieht, dass du hier arbeitest. Wenn du 30 Minuten nichts machst, wird der Editor von selbst frei.' : 'Gerade arbeitet hier niemand. Sobald du etwas änderst, sieht die andere Person das.';
      zeig('info', 'Wer arbeitet gerade?', info + (st.art === 'unklar' ? ' Ob dein Ordner auf dem neuesten Stand ist, ließ sich nicht prüfen. Klick in GitHub Desktop vorsichtshalber auf „Pull origin“.' : ''), [['Schließen', zu], ...(da === 'nein' ? [['Neu einrichten', einrichten]] : []), ...(mein && !o.dirty() ? [['Jetzt freigeben', async () => { geschrieben = ''; await ruf('frei'); zu(); male(); }]] : [])]);
    };
    male();
    return {
      mische, gitSha,
      /** Ordner wurde verbunden */
      verbunden: async () => { await bereit; await pruefen(true); },
      /** Im Editor wurde etwas geändert: Die Stelle gehört ab jetzt mir, wenn sie frei ist. */
      async geaendert() { aktiv = Date.now(); if (!o.dir() || !id || b?.mein && b.zustand === 'offen' || gesperrt() || da !== 'ja' || zeigt === 'name' || laeuft) return; await halten(); male(); },
      /** Direkt vor dem Speichern. false: Es wird nicht gespeichert, und auf dem Schirm steht, warum. */
      async darf() {
        await bereit; await pruefen(true); if (!gesperrt() && !veraltet() && da === 'ja' && !b?.mein) { await halten(); male(); }
        if (gesperrt()) { ansehen = false; frage(); return false; } if (veraltet()) { if (zeigt !== 'pull') pull(); return false; }
        if (st.art === 'zweig' && !confirm(`In GitHub Desktop ist gerade der Zweig „${st.zweig || 'ohne Namen'}“ offen und nicht „main“. Was du jetzt speicherst, geht so nicht online.\nTrotzdem speichern?`)) return false;
        return true;
      },
      /** Nach dem Speichern: Belegt bleibt es, bis die Änderung online ist. */
      async gespeichert() { try { geschrieben = await gitSha(await bytes(o.dir(), o.datei)); } catch { geschrieben = ''; } if (b?.mein) await halten(); await hochgeladen(); male(); },
    };
  }
  return { start, mische, stand, gitSha };
})();

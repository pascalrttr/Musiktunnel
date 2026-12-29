'use strict';
// Probestück für „Eigenen Server verbinden“. Gehört nicht zur App und speichert nichts.
const $ = id => document.getElementById(id), audio = $('audio');
const WARTEN = 60000;                                   // lang, weil der Browser zwischendurch um Erlaubnis fragen kann
let server = null, alben = [], lauf = 0, blob = '', bericht = [];

const say = (text, bad = false) => { $('status').textContent = text; $('status').className = bad ? 'fehler' : ''; };
function note(what, result) {
  bericht = bericht.filter(([w]) => w !== what); bericht.push([what, result]);
  $('ergebnis').textContent = bericht.map(([w, r]) => `${w}: ${r}`).join('\n'); $('bericht').hidden = false;
}
class Meldung extends Error {}

/* ---------- Adresse ---------- */
function base(raw) {
  let s = raw.trim(); if (!/^[a-z][a-z\d+.-]*:\/\//i.test(s)) s = 'http://' + s;
  let u; try { u = new URL(s); } catch { throw new Meldung('Diese Adresse ist nicht vollständig. Sie sieht etwa so aus: http://192.168.1.10:4533'); }
  if (!/^https?:$/.test(u.protocol)) throw new Meldung('Die Adresse muss mit http:// oder https:// anfangen.');
  return u.origin + u.pathname.replace(/\/(app|web)(\/.*)?$/, '').replace(/\/+$/, '');
}
const loop = h => /^(localhost|127\.[\d.]+|\[::1\])$/i.test(h);
const literal = h => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)[\d.]+$/.test(h) || /\.local$/i.test(h);
const tail = h => /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.[\d.]+$/.test(h) || /\.ts\.net$/i.test(h);   // Tailscale
function kind(url) {                                    // Art der Adresse, ohne sie zu verraten
  const h = new URL(url).hostname;
  return loop(h) ? 'dieses Gerät' : literal(h) ? 'Heimnetz' : tail(h) ? 'Tailscale' : /^\d+(\.\d+){3}$/.test(h) || h.startsWith('[') ? 'andere IP-Adresse' : h.includes('.') ? 'Name mit Punkt' : 'kurzer Name';
}

async function erlaubnis() {                            // nur Browser wie Chrome kennen diese Erlaubnis
  for (const name of ['local-network-access', 'local-network']) try { return (await navigator.permissions.query({ name })).state; } catch { /* unbekannt */ }
  return '';
}

/* ---------- Anfragen ----------
   Erst ganz normal. Klappt das nicht, sagen wir dem Browser ausdrücklich, dass der Server im Heimnetz steht (Chrome fragt dann um Erlaubnis). */
let space = '';
async function ask(url, options = {}) {
  const go = extra => fetch(url, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(WARTEN), ...options, ...extra });
  if (space) return go({ targetAddressSpace: space });
  try { return await go({}); } catch (e) {
    if (e.name === 'TimeoutError' || !url.startsWith('http:')) throw e;
    const want = loop(new URL(url).hostname) ? 'loopback' : 'local', r = await go({ targetAddressSpace: want });
    space = want; return r;
  }
}

/* ---------- Navidrome (Subsonic-Schnittstelle) ---------- */
async function navidrome(root, user, pass) {
  const salt = [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join('');
  const login = { u: user, t: md5(pass + salt), s: salt, v: '1.16.1', c: 'Musiktunnel', f: 'json' };
  const url = (what, more = {}) => `${root}/rest/${what}?${new URLSearchParams({ ...login, ...more })}`;
  const call = async (what, more) => {
    const r = await ask(url(what, more)), d = await r.json().catch(() => null), a = d?.['subsonic-response'];
    if (!a) return null;
    if (a.status !== 'ok') throw new Meldung(a.error?.code === 40 ? 'Name oder Passwort stimmen nicht.' : `Der Server meldet: ${a.error?.message || 'unbekannter Fehler'}`);
    return a;
  };
  const hello = await call('ping'); if (!hello) return null;
  return {
    art: `${hello.type || 'Subsonic-Server'} ${hello.serverVersion || ''}`.trim(),
    alben: async () => ((await call('getAlbumList2', { type: 'newest', size: 20 }))?.albumList2?.album || []).map(a => ({ id: a.id, titel: a.name, von: a.artist, bild: a.coverArt ? url('getCoverArt', { id: a.coverArt, size: 200 }) : '' })),
    songs: async id => ((await call('getAlbum', { id }))?.album?.song || []).map(s => ({ titel: s.title, von: s.artist, format: s.suffix, url: url('stream', { id: s.id }) })),
  };
}

/* ---------- Jellyfin ---------- */
async function jellyfin(root, user, pass) {
  const info = await ask(`${root}/System/Info/Public`).then(r => r.ok ? r.json() : null).catch(e => { if (e instanceof SyntaxError) return null; throw e; });
  if (!info?.Version) return null;
  const id = [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join('');
  const who = `MediaBrowser Client="Musiktunnel", Device="Server-Test", DeviceId="${id}", Version="0.1"`;
  const r = await ask(`${root}/Users/AuthenticateByName`, { method: 'POST', headers: { Authorization: who, 'Content-Type': 'application/json' }, body: JSON.stringify({ Username: user, Pw: pass }) });
  if (r.status === 401) throw new Meldung('Name oder Passwort stimmen nicht.');
  if (r.status === 429) throw new Meldung('Zu viele Versuche. Bitte warte eine Minute und probiere es dann noch einmal.');
  if (!r.ok) throw new Meldung(`Der Server meldet Fehler ${r.status}.`);
  const { AccessToken: key, User: me } = await r.json();
  const items = async more => {
    const a = await ask(`${root}/Items?${new URLSearchParams({ userId: me.Id, ...more })}`, { headers: { Authorization: `${who}, Token="${key}"` } });
    if (!a.ok) throw new Meldung(`Der Server meldet Fehler ${a.status}.`);
    return (await a.json()).Items || [];
  };
  return {
    art: `${info.ProductName || 'Jellyfin'} ${info.Version}`,
    alben: async () => (await items({ includeItemTypes: 'MusicAlbum', recursive: true, sortBy: 'DateCreated', sortOrder: 'Descending', limit: 20 })).map(a => ({ id: a.Id, titel: a.Name, von: a.AlbumArtist, bild: a.ImageTags?.Primary ? `${root}/Items/${a.Id}/Images/Primary?maxWidth=200` : '' })),
    songs: async album => (await items({ parentId: album, includeItemTypes: 'Audio', sortBy: 'ParentIndexNumber,IndexNumber' })).map(s => ({ titel: s.Name, von: s.Artists?.join(', '), format: s.Container, url: `${root}/Audio/${s.Id}/stream?${new URLSearchParams({ static: true, ApiKey: key, api_key: key })}` })),
  };
}

/* ---------- Anzeige ---------- */
function row(item, act) {
  const li = document.createElement('li'), b = document.createElement('button'), text = document.createElement('span'), t = document.createElement('b');
  b.type = 'button'; t.textContent = item.titel || 'Ohne Titel'; text.append(t, item.von || '');
  if ('bild' in item) {
    const img = document.createElement(item.bild ? 'img' : 'span');
    if (item.bild) {
      img.alt = '';
      img.onload = () => { if (!img.src.startsWith('blob:')) note('Cover', 'klappt direkt'); };
      img.onerror = async () => {
        img.onerror = null;
        try { const r = await ask(item.bild); if (!r.ok) throw 0; img.src = URL.createObjectURL(await r.blob()); note('Cover', 'klappt über Umweg'); } catch { note('Cover', 'klappt nicht'); }
      };
      img.src = item.bild;
    } else img.className = 'leer';
    b.append(img);
  }
  b.append(text); b.onclick = act; li.append(b); return li;
}
function showAlben() {
  $('titel').textContent = 'Alben'; $('zurueck').hidden = true; $('musik').hidden = false;
  $('liste').replaceChildren(...alben.map(a => row(a, () => openAlbum(a))));
}
async function openAlbum(a) {
  const my = lauf; say('Songs werden geladen …');
  try {
    const songs = await server.songs(a.id); if (my !== lauf) return;
    $('titel').textContent = a.titel || 'Album'; $('zurueck').hidden = false;
    $('liste').replaceChildren(...songs.map(s => row(s, () => play(s)))); say(songs.length ? 'Tippe auf einen Song.' : 'In diesem Album sind keine Songs.');
    note('Songliste', songs.length ? 'klappt' : 'leer'); $('titel').scrollIntoView({ block: 'start' });
  } catch (e) { if (my === lauf) { note('Songliste', 'klappt nicht'); say(e instanceof Meldung ? e.message : 'Die Songs konnten nicht geladen werden.', true); } }
}

/* ---------- Abspielen: erst direkt, sonst den ganzen Song laden und dann abspielen ---------- */
let song = 0;
const start = src => new Promise((ok, no) => {
  const timer = setTimeout(() => no(new Error('Zeit')), 30000), end = f => v => { clearTimeout(timer); f(v); };
  audio.src = src; audio.play().then(end(ok), end(no));
});
async function play(s) {
  const my = ++song; audio.pause(); $('spieler').hidden = false; $('laeuft').textContent = s.titel || 'Ohne Titel'; say('Song wird geladen …');
  if (blob) { URL.revokeObjectURL(blob); blob = ''; }
  const format = s.format ? ` (${s.format})` : '';
  try { await start(s.url); if (my === song) { note('Abspielen', 'klappt direkt' + format); say('Der Song läuft. Hörst du ihn?'); } return; } catch (e) { if (my !== song) return; if (e.name === 'NotAllowedError') return tap(format, 'direkt'); }
  try {
    const r = await ask(s.url); if (!r.ok) throw new Error(r.status);
    const data = await r.blob(); if (my !== song) return;
    blob = URL.createObjectURL(data); await start(blob); if (my === song) { note('Abspielen', 'klappt über Umweg' + format); say('Der Song läuft. Hörst du ihn?'); }
  } catch (e) {
    if (my !== song) return;
    if (e.name === 'NotAllowedError') return tap(format, 'über Umweg');
    note('Abspielen', 'klappt nicht' + format + (e.name === 'NotSupportedError' ? ', Format nicht unterstützt' : '')); say('Der Song ließ sich nicht abspielen. Probiere bitte noch einen anderen.', true);
  }
}
function tap(format, how) {
  say('Der Song ist bereit. Tippe im Player auf Abspielen.');
  audio.addEventListener('playing', () => { note('Abspielen', `klappt ${how}, nach zweitem Tippen` + format); say('Der Song läuft. Hörst du ihn?'); }, { once: true });
}

/* ---------- Verbinden ---------- */
$('form').addEventListener('submit', async e => {
  e.preventDefault(); const my = ++lauf; song++; space = ''; server = null; alben = []; bericht = [];
  audio.pause(); audio.removeAttribute('src');
  for (const id of ['musik', 'spieler', 'bericht', 'pruefen']) $(id).hidden = true;
  let root; try { root = base($('adresse').value); } catch (x) { return say(x.message, true); }
  $('los').disabled = true; say('Verbindung wird geprüft … Wenn der Browser fragt, ob diese Seite auf dein Heimnetz zugreifen darf, tippe auf „Zulassen“.');
  note('Gerät', navigator.userAgent); note('Adresse', `${root.split(':')[0]}, ${kind(root)}`); note('Seite', location.protocol.slice(0, -1));
  try {
    const user = $('name').value.trim(), pass = $('passwort').value;
    server = await navidrome(root, user, pass) || await jellyfin(root, user, pass);
    if (!server) throw new Meldung('Dort antwortet ein Server, aber kein Navidrome oder Jellyfin. Bitte prüfe die Adresse.');
    note('Verbindung', space ? 'klappt mit Heimnetz-Erlaubnis' : 'klappt'); note('Server', server.art);
    alben = await server.alben(); note('Alben', alben.length ? 'klappt' : 'keine gefunden');
    say(alben.length ? 'Verbunden. Öffne ein Album und tippe auf einen Song.' : 'Verbunden, aber auf dem Server sind noch keine Alben.'); if (alben.length) showAlben();
  } catch (x) {
    if (x instanceof Meldung) { note('Verbindung', x.message.startsWith('Name oder') ? 'klappt, Anmeldung abgelehnt' : 'Fehler'); say(x.message, true); }
    else {
      const darf = await erlaubnis();
      note('Verbindung', 'klappt nicht'); note('Heimnetz-Erlaubnis', { granted: 'ja', denied: 'nein', prompt: 'noch nicht gefragt' }[darf] || 'kennt dieser Browser nicht');
      const mixed = location.protocol === 'https:' && root.startsWith('http:');
      say(darf === 'denied' ? 'Dieser Browser darf hier nicht auf dein Heimnetz zugreifen. Tippe auf das Symbol links neben der Internetadresse, erlaube den Zugriff auf das lokale Netzwerk und verbinde dich noch einmal.' : `Keine Verbindung.${mixed && darf !== 'granted' ? ' Wahrscheinlich blockiert der Browser sie, weil die Adresse mit http:// anfängt.' : ''}\nÖffne den Server zum Vergleich in einem neuen Tab. Erscheint er dort, ist er erreichbar und der Browser sperrt nur diese Seite aus. Erscheint er nicht, stimmt die Adresse nicht oder das Gerät ist nicht im selben WLAN. Läuft dein Server über Tailscale, muss Tailscale auch auf diesem Gerät eingeschaltet sein.`, true);
      $('oeffnen').href = root + '/'; $('pruefen').hidden = false;
    }
  } finally { if (my === lauf) $('los').disabled = false; }
});
$('zurueck').onclick = showAlben;
$('kopieren').onclick = async () => {
  try { await navigator.clipboard.writeText($('ergebnis').textContent); $('kopieren').textContent = 'Kopiert'; } catch { getSelection().selectAllChildren($('ergebnis')); $('kopieren').textContent = 'Markiert, bitte kopieren'; }
  setTimeout(() => { $('kopieren').textContent = 'Ergebnis kopieren'; }, 2500);
};

/* Liest Feeds von Bands. Gebraucht vom Formular „Release einreichen“ (bibliothek.js) und vom Website-Editor (editor-bibliothek.js). */
window.FEED = (() => {
  const LAENDER = 'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(' ');
  const web = v => typeof v === 'string' && /^https?:\/\//i.test(v) ? v : '';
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
    const g = [...new Set([...kids(ch, 'category').map(c => c.textContent), ...kids(ch, 'itunes:category').flatMap(c => [c, ...kids(c, 'itunes:category')]).map(c => c.getAttribute('text') || '')].map(x => x.replace(/\s+/g, ' ').trim().slice(0, 40)).filter(x => x && !/^(musik?|music( (commentary|history|interviews))?|podcasts?)$/i.test(x)))].slice(0, 5);
    const o = text(ch, 'podcast:location').replace(/\s+/g, ' ').slice(0, 100);   // steht nur in wenigen Feeds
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
      return { t: viele ? name || (nr ? `${titel}, Teil ${nr}` : titel) : titel, k, b: viele && new Set(l.map(x => x.b)).size === 1 ? l[0].b : b || l[0].b, g, o, f: url, songs: l };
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
  return { LAENDER, feedAus, lesen, holen };
})();

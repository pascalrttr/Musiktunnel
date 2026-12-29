'use strict';
// MD5 nach RFC 1321. Die Navidrome-Schnittstelle (Subsonic) verlangt es für die Anmeldung, Browser bringen es nicht mit.
function md5(text) {
  const b = new TextEncoder().encode(text), n = b.length, len = ((n + 8 >> 6) + 1) * 64, v = new DataView(new ArrayBuffer(len));
  b.forEach((x, i) => v.setUint8(i, x)); v.setUint8(n, 128);
  v.setUint32(len - 8, n * 8 >>> 0, true); v.setUint32(len - 4, Math.floor(n / 536870912), true);
  const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21], K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296));
  let s = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  for (let o = 0; o < len; o += 64) {
    let [A, B, C, D] = s;
    for (let i = 0; i < 64; i++) {
      const r = i >> 4;
      const [f, g] = r === 0 ? [B & C | ~B & D, i] : r === 1 ? [D & B | ~D & C, (5 * i + 1) % 16] : r === 2 ? [B ^ C ^ D, (3 * i + 5) % 16] : [C ^ (B | ~D), 7 * i % 16];
      const x = A + f + K[i] + v.getUint32(o + g * 4, true) >>> 0, q = S[r * 4 + i % 4];
      [A, D, C, B] = [D, C, B, B + (x << q | x >>> 32 - q) >>> 0];
    }
    s = [s[0] + A >>> 0, s[1] + B >>> 0, s[2] + C >>> 0, s[3] + D >>> 0];
  }
  const out = new DataView(new ArrayBuffer(16)); s.forEach((x, i) => out.setUint32(i * 4, x, true));
  return [...new Uint8Array(out.buffer)].map(x => x.toString(16).padStart(2, '0')).join('');
}

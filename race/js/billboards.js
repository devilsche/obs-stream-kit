/* Race – Reklametafeln am Streckenrand: Werbung für Entry (myentry.info) und zufällige Termine von dort, bei jedem Rennstart neue.
 *   open(T, ads) → (x, z) => bool      false, wo Bäume die Sicht auf eine Tafel verdecken würden (world.js lässt sie dort weg)
 *   createBillboards({ T, scene, aniso, mat, kit }, ads, old) → { refresh() }
 * ads = [[Punkt, Seite], …] aus dem Plan der Strecke; old: verwitterte Holztafeln statt Stahl. Die Texte holt refresh() im Hintergrund von net/ads
 * (race_srv/billboards.py); ohne Antwort bleibt die Werbung für Entry stehen. Jede dritte Tafel wirbt immer für Entry selbst. */
import * as THREE from 'three';
const W = 9, H = 4.5, LOW = 2.3, OFF = 1.5, PX = 1024, PY = 512, VIOLET = '#3d1560', GOLD = '#f2b705';
const SPOTS = [['Find your', 'next night out'], ['Concerts, festivals', '& shows near you'], ['Never miss', 'a show again']];

export function open(T, ads = []) {
  const L = {}; return (x, z) => {
    if (!ads.length) return true; T.locate(x, z, -1, L);
    for (const [i, sd] of ads) { const d = ((i - L.i + T.N * 1.5) % T.N) - T.N / 2; if (d < -4 || d > 38 || L.q * sd < 0) continue; const e = Math.abs(L.q) - T.rail(L.i, sd); if (e > 1 && e < (d < 5 ? W + 5 : 13 - d * 0.22)) return false; } return true;
  };
}

// Zeilenumbruch; schrumpft die Schrift, bis alles in `rows` Zeilen passt
function lines(x, text, width, size, rows) {
  for (; ; size -= 4) { x.font = `800 ${size}px "DM Sans", Arial, sans-serif`; const out = []; let l = ''; for (const w of text.split(' ')) { const t = l ? l + ' ' + w : w; if (l && x.measureText(t).width > width) { out.push(l); l = w; } else l = t; } out.push(l);
    if (out.length <= rows && out.every((s) => x.measureText(s).width <= width)) return [out, size];
    if (size <= 40) { const cut = out.slice(0, rows); if (out.length > rows) cut[rows - 1] += ' …'; while (x.measureText(cut[rows - 1] || '').width > width) cut[rows - 1] = cut[rows - 1].replace(/.( …)?$/, ' …').replace(/\s+…$/, '…'); return [cut, size]; } }
}
function weather(x, seed) {   // Brettfugen, ausgeblichene Farbe, Kratzer
  let s = seed * 7919 + 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; x.save(); x.globalAlpha = 0.16; x.fillStyle = '#c9a878'; x.fillRect(0, 0, PX, PY); x.globalAlpha = 0.5; x.fillStyle = '#2a1c10'; for (let y = 64; y < PY; y += 64) x.fillRect(0, y - 1.5, PX, 3);
  for (let n = 0; n < 130; n++) { x.globalAlpha = 0.08 + r() * 0.2; x.fillStyle = r() < 0.6 ? '#8a6a45' : '#e7d6b4'; x.fillRect(r() * PX, r() * PY, 10 + r() * 90, 1 + r() * 3); } x.restore();
}
function brand(x, logo, n) {
  const g = x.createLinearGradient(0, 0, PX, PY); g.addColorStop(0, '#5e2a79'); g.addColorStop(1, '#2b0f45'); x.fillStyle = g; x.fillRect(0, 0, PX, PY); x.fillStyle = GOLD; x.fillRect(0, PY - 112, PX, 112);
  if (logo) { x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(34, 50, 452, 300, 28); x.fill(); x.drawImage(logo, 50, 92, 420, 210); }
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#ffffff'; const t = SPOTS[n % SPOTS.length]; const size = Math.min(...t.map((s) => lines(x, s, 470, 84, 1)[1])); x.font = `800 ${size}px "DM Sans", Arial, sans-serif`; t.forEach((s, k) => x.fillText(s, 524, 190 + k * size * 1.12));
  x.textAlign = 'center'; x.fillStyle = VIOLET; x.font = '800 84px "DM Sans", Arial, sans-serif'; x.fillText('myentry.info', PX / 2, PY - 28);
}
function event(x, e, img) {
  x.fillStyle = '#1b0a2c'; x.fillRect(0, 0, PX, PY); const w = 500, k = Math.max(w / img.width, PY / img.height), a = w / k, b = PY / k; x.drawImage(img, Math.min(img.width - a, Math.max(0, img.width * e.x - a / 2)), Math.min(img.height - b, Math.max(0, img.height * e.y - b / 2)), a, b, 0, 0, w, PY);
  x.fillStyle = VIOLET; x.fillRect(w, 0, PX - w, PY); x.fillStyle = GOLD; x.fillRect(w, 0, 10, PY); x.fillRect(w, PY - 84, PX - w, 84);
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; const l = w + 36, room = PX - l - 24, [name, s] = lines(x, e.name, room, 76, 3); x.fillStyle = '#ffffff'; name.forEach((t, n) => x.fillText(t, l, 40 + s * 0.8 + n * s * 1.06));
  const [when] = [lines(x, e.when, room, 56, 1)]; x.fillStyle = GOLD; x.font = `800 ${when[1]}px "DM Sans", Arial, sans-serif`; x.fillText(when[0][0], l, 334); const [town] = [lines(x, e.town || e.venue, room, 54, 1)]; x.fillStyle = '#ffffff'; x.fillText(town[0][0], l, 396);
  x.fillStyle = VIOLET; x.font = '800 50px "DM Sans", Arial, sans-serif'; x.fillText('myentry.info', l, PY - 25);
}
const image = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

/* k: Bausteine aus scenery.js (road, put, B, RD, V, M4, gnd, shade) */
export function createBillboards(k, ads = [], old = false) {
  const { T, scene, aniso, road, put, B, RD, V, M4, gnd, shade } = k, list = [], wood = 0x5a4028, steel = 0x7d8287, back = old ? 0x6b4e32 : 0x2a2d32; let logo = null, run = 0;
  // Eigenleuchten: im Gegenlicht bleibt die Schrift lesbar
  ads.forEach(([i, sd], n) => {
    // örtlich: +z zum ankommenden Fahrer, x quer zur Bahn; leicht zur Fahrbahn gedreht
    const q = sd * (T.rail(i, sd) + OFF + W / 2), at = road(i).multiply(M4().makeTranslation(q, 0, 0)).multiply(M4().makeRotationY(-sd * 0.2)), p = V(0, 0, 0), foot = (x, z) => { p.set(x, 0, z).applyMatrix4(at); return gnd(p.x, p.z) - p.y; };
    const base = Math.max(foot(-W / 2, 0), foot(W / 2, 0), 0), y = base + LOW + H / 2, g = [B(back, W + 0.3, H + 0.3, 0.16, 0, y, -0.1)], col = old ? wood : steel;
    for (const x of [-W * 0.36, 0, W * 0.36]) { const a = foot(x, -0.35) - 0.4; g.push(RD(col, V(x, a, -0.35), V(x, y + H * 0.42, -0.35), old ? 0.19 : 0.15, old ? 0.15 : 0.15, 8), RD(col, V(x, foot(x, -2.4) - 0.3, -2.4), V(x, y - 0.3, -0.4), 0.08, 0.08, 6)); }
    for (const v of [-1, 1]) g.push(B(col, W + 0.44, 0.14, 0.3, 0, y + v * (H / 2 + 0.1), -0.05), B(col, 0.14, H + 0.34, 0.3, v * (W / 2 + 0.15), y, -0.05));
    if (!old) { g.push(B(steel, W, 0.07, 0.7, 0, y - H / 2 - 0.35, 0.4)); for (const x of [-3.2, 0, 3.2]) g.push(B(0x22252a, 0.5, 0.16, 0.22, x, y - H / 2 - 0.24, 0.72)); }
    put(g, at);
    const c = document.createElement('canvas'); c.width = PX; c.height = PY; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(W, H), shade(new THREE.MeshStandardMaterial({ map: t, roughness: old ? 0.92 : 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.16 }))); o.applyMatrix4(at.clone().multiply(M4().makeTranslation(0, y, 0.02))); o.receiveShadow = true; o.name = 'billboard'; scene.add(o);
    const b = { x: c.getContext('2d'), t, n, own: n % 3 === 0 }; list.push(b); paint(b);
  });
  function paint(b, e, img) { if (e) event(b.x, e, img); else brand(b.x, logo, b.n / 3 | 0); if (old) weather(b.x, b.n + 1); b.t.needsUpdate = true; }
  const ready = Promise.all([image('assets/sticker_entry.webp'), document.fonts?.load('800 60px "DM Sans"')]).then(([l]) => { logo = l; list.forEach((b) => { if (!b.e) paint(b); }); }).catch(() => {});
  // neue Termine; eine Tafel nach der anderen, damit das Hochladen der Bilder nicht in einem Bild zusammenfällt
  async function refresh() {
    const my = ++run, free = list.filter((b) => !b.own); if (!free.length) return;
    try { await ready; const r = await fetch(window.__RACE_NET__?.ads || 'net/ads', { cache: 'no-store', signal: AbortSignal.timeout(12000) }), d = r.ok ? await r.json() : null, rows = d?.list || [];
      for (const [n, b] of free.entries()) { const e = rows[n], img = e && await image('net/ads/' + e.id); if (my !== run) return; if (img) { b.e = e; paint(b, e, img); } else { b.e = null; paint(b); } await new Promise((f) => setTimeout(f, 60)); }
    } catch { /* Entry nicht erreichbar: es bleibt, was hängt */ }
  }
  return { refresh, list };
}

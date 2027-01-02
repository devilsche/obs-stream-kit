/* Race – Reklametafeln am Streckenrand: Werbung für Entry (myentry.info) mit zufälligen Terminen von dort, bei jedem Rennstart neue, dazwischen Hoxbox (hoxbox.de).
 *   open(T, ads) → (x, z) => bool      false, wo Bäume die Sicht auf eine Tafel verdecken würden (world.js lässt sie dort weg)
 *   createBillboards({ T, scene, aniso, mat, kit }, ads, old) → { refresh() }
 * ads = [[Punkt, Seite], …] aus dem Plan der Strecke; old: verwitterte Holztafeln statt Stahl. Die Texte holt refresh() im Hintergrund von net/ads
 * (race_srv/billboards.py); ohne Antwort bleibt die Werbung für Entry stehen. Fest: je Strecke abwechselnd Entry selbst und Hoxbox (own). */
import * as THREE from 'three';
const W = 16, H = 8, LOW = 3.2, OFF = 1.5, PX = 1024, PY = 512, VIOLET = '#3d1560', GOLD = '#f2b705';
const SPOTS = [['Find your', 'next show'], ['Concerts', 'near you'], ['Never miss', 'a show']];

export function open(T, ads = []) {
  const L = {}; return (x, z) => {
    if (!ads.length) return true; T.locate(x, z, -1, L);
    for (const [i, sd] of ads) { const d = ((i - L.i + T.N * 1.5) % T.N) - T.N / 2; if (d < -4 || d > 100 || L.q * sd < 0) continue; const e = Math.abs(L.q) - T.rail(L.i, sd); if (e > 1 && e < (d < 5 ? W + 5 : Math.max(5, W + 3 - d * 0.2))) return false; } return true;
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
  const g = x.createLinearGradient(0, 0, PX, PY); g.addColorStop(0, '#5e2a79'); g.addColorStop(1, '#2b0f45'); x.fillStyle = g; x.fillRect(0, 0, PX, PY); x.fillStyle = GOLD; x.fillRect(0, PY - 124, PX, 124);
  if (logo) { x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(24, 24, 500, 340, 28); x.fill(); x.drawImage(logo, 32, 72, 484, 242); }
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#ffffff'; const t = SPOTS[n % SPOTS.length]; const size = Math.min(...t.map((s) => lines(x, s, 460, 110, 1)[1])); x.font = `800 ${size}px "DM Sans", Arial, sans-serif`; t.forEach((s, k) => x.fillText(s, 548, 180 + k * size * 1.12));
  x.textAlign = 'center'; x.fillStyle = VIOLET; x.font = '800 112px "DM Sans", Arial, sans-serif'; x.fillText('myentry.info', PX / 2, PY - 28);
}
// Hoxbox: Schriftzug auf dunklem Grund, daneben der Kartenfächer der Spieleseite
function hoxbox(x, word, n) {
  const g = x.createRadialGradient(PX * 0.8, 0, 40, PX * 0.8, 0, 900); g.addColorStop(0, '#3a2147'); g.addColorStop(1, '#17121f'); x.fillStyle = g; x.fillRect(0, 0, PX, PY); if (word) x.drawImage(word, 24, 66, 640, 160); else { x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff7ec'; x.font = '800 120px "DM Sans", Arial, sans-serif'; x.fillText('Hoxbox.de', 40, 190, 660); }
  [['#e2474c', -0.3, 'M0 -44 42 34 -42 34Z'], ['#f4b41f', -0.1, 'M44 0A44 44 0 1 1 -44 0A44 44 0 1 1 44 0Z'], ['#22a06b', 0.1, 'M-38 -38H38V38H-38Z'], ['#3573e0', 0.3, 'M0 -52 52 0 0 52 -52 0Z']].forEach(([c, a, p]) => { x.save(); x.translate(884, 560); x.rotate(a); x.translate(0, -330); x.fillStyle = '#fff7ec'; x.beginPath(); x.roundRect(-76, -112, 152, 224, 20); x.fill(); x.fillStyle = c; x.beginPath(); x.roundRect(-66, -102, 132, 204, 13); x.fill(); x.fillStyle = '#fff7ec'; x.fill(new Path2D(p)); x.restore(); });
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#ffc15e'; const t = [['Game night', 'in your browser'], ['Open a lobby,', 'send the link']][n % 2], size = Math.min(...t.map((s) => lines(x, s, 620, 92, 1)[1])); x.font = `800 ${size}px "DM Sans", Arial, sans-serif`; t.forEach((s, k) => x.fillText(s, 44, 356 + k * size * 1.14));
}
function event(x, e, img, logo) {
  // Wenig Text, so groß wie möglich: links das Bild, rechts der Name, darunter Tag und Stadt als Band über die ganze Breite
  const w = 400, foot = 128, h = PY - foot, k = Math.max(w / img.width, h / img.height), a = w / k, b = h / k; x.fillStyle = VIOLET; x.fillRect(0, 0, PX, PY);
  x.drawImage(img, Math.min(img.width - a, Math.max(0, img.width * e.x - a / 2)), Math.min(img.height - b, Math.max(0, img.height * e.y - b / 2)), a, b, 0, 0, w, h); x.fillStyle = GOLD; x.fillRect(0, h, PX, foot);
  if (logo) { x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(12, h - 104, 196, 92, 14); x.fill(); x.drawImage(logo, 16, h - 104, 188, 94); }
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; const l = w + 26, [name, s] = lines(x, short(e.name), PX - l - 18, 124, 3); x.fillStyle = '#ffffff'; const top = (h - name.length * s) / 2; name.forEach((t, n) => x.fillText(t, l, top + s * 0.82 + n * s));
  x.textAlign = 'center'; x.fillStyle = VIOLET; const [line] = lines(x, e.when.split(',')[0] + ' · ' + (e.town || e.venue), PX - 48, 104, 1); x.fillText(line[0], PX / 2, PY - 30);
}
// Untertitel nach Strich oder Doppelpunkt weglassen, wenn davor schon ein brauchbarer Name steht
const short = (t) => { const a = t.split(/\s+[-–—|]\s*|:\s+|\s*\(/)[0].trim(); return t.length > 22 && a.length >= 5 ? a : t; };
// Alpha 4 heißt für post.js: nicht verwischen. Sonst wäre die Schrift bei Tempo 200 unlesbar
const sharp = (m) => Object.assign(m, { onBeforeCompile(s) { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 4.;'); }, customProgramCacheKey: () => 'sharp' });
const image = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

/* k: Bausteine aus scenery.js (road, put, B, RD, V, M4, gnd, shade) */
// Termine aus der Umgebung: Herkunft des Ortes in Pause und Ergebnis nennen (Bedingung der Lizenz)
function source(near) {
  for (const id of ['pause', 'results']) {
    const box = document.getElementById(id); let p = box?.querySelector('.geo'); if (!box || (!p && !near)) continue;
    if (!p) { p = document.createElement('p'); p.className = 'note geo'; const a = document.createElement('a'); a.className = 'credits'; a.href = 'https://db-ip.com'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'IP Geolocation by DB-IP (new tab)'; p.append('Events on the billboards are picked near your estimated location. ', a); box.append(p); }
    p.hidden = !near;
  }
}

export function createBillboards(k, ads = [], old = false) {
  const { T, scene, aniso, road, put, B, RD, V, M4, gnd, shade } = k, list = [], wood = 0x5a4028, steel = 0x7d8287, back = old ? 0x6b4e32 : 0x2a2d32; let logo = null, word = null, run = 0;
  // Eigenleuchten: im Gegenlicht bleibt die Schrift lesbar
  ads.forEach(([i, sd], n) => {
    // örtlich: +z zum ankommenden Fahrer, x quer zur Bahn; leicht zur Fahrbahn gedreht
    const q = sd * (T.rail(i, sd) + OFF + W / 2), at = road(i).multiply(M4().makeTranslation(q, 0, 0)).multiply(M4().makeRotationY(-sd * 0.26)), p = V(0, 0, 0), foot = (x, z) => { p.set(x, 0, z).applyMatrix4(at); return gnd(p.x, p.z) - p.y; };
    const base = Math.max(foot(-W / 2, 0), foot(W / 2, 0), 0), y = base + LOW + H / 2, g = [B(back, W + 0.3, H + 0.3, 0.16, 0, y, -0.1)], col = old ? wood : steel;
    for (const x of [-W * 0.36, 0, W * 0.36]) { const a = foot(x, -0.35) - 0.4; g.push(RD(col, V(x, a, -0.35), V(x, y + H * 0.42, -0.35), old ? 0.3 : 0.24, old ? 0.24 : 0.24, 8), RD(col, V(x, foot(x, -4) - 0.3, -4), V(x, y - 0.3, -0.4), 0.13, 0.13, 6)); }
    for (const v of [-1, 1]) g.push(B(col, W + 0.44, 0.14, 0.3, 0, y + v * (H / 2 + 0.1), -0.05), B(col, 0.14, H + 0.34, 0.3, v * (W / 2 + 0.15), y, -0.05));
    if (!old) { g.push(B(steel, W, 0.07, 0.7, 0, y - H / 2 - 0.35, 0.4)); for (const x of [-5.6, 0, 5.6]) g.push(B(0x22252a, 0.5, 0.16, 0.22, x, y - H / 2 - 0.24, 0.72)); }
    put(g, at);
    const c = document.createElement('canvas'); c.width = PX; c.height = PY; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(W, H), shade(sharp(new THREE.MeshStandardMaterial({ map: t, roughness: old ? 0.92 : 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.16 })))); o.applyMatrix4(at.clone().multiply(M4().makeTranslation(0, y, 0.02))); o.receiveShadow = true; o.name = 'billboard'; scene.add(o);
    const b = { x: c.getContext('2d'), t, n, own: n % 3 === 0 || n % 6 === 5, hox: n % 6 === 3 || n % 6 === 5 }; list.push(b); paint(b);
  });
  function paint(b, e, img) { if (e) event(b.x, e, img, logo); else if (b.hox) hoxbox(b.x, word, b.n >> 2); else brand(b.x, logo, b.n / 3 | 0); if (old) weather(b.x, b.n + 1); b.t.needsUpdate = true; }
  const ready = Promise.all([image('assets/sticker_entry.webp'), image('assets/word_hoxbox.webp'), document.fonts?.load('800 60px "DM Sans"')]).then(([l, w]) => { logo = l; word = w; list.forEach((b) => { if (!b.e) paint(b); }); }).catch(() => {});
  // neue Termine; eine Tafel nach der anderen, damit das Hochladen der Bilder nicht in einem Bild zusammenfällt
  // at = [Breite, Länge] vom Fahrer selbst eingetragen (place.js): nur Termine von dort
  async function refresh(at) {
    const my = ++run, free = list.filter((b) => !b.own); if (!free.length) return;
    try { await ready; const r = await fetch(at ? 'net/ads' : window.__RACE_NET__?.ads || 'net/ads', { ...(at ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ at }) } : {}), cache: 'no-store', signal: AbortSignal.timeout(12000) }), d = r.ok ? await r.json() : null, rows = d?.list || []; if (my !== run) return; source(!!d?.near);
      for (const [n, b] of free.entries()) { const e = rows[n], img = e && await image('net/ads/' + e.id); if (my !== run) return; if (img) { b.e = e; paint(b, e, img); } else { b.e = null; paint(b); } await new Promise((f) => setTimeout(f, 60)); }
    } catch { /* Entry nicht erreichbar: es bleibt, was hängt */ }
  }
  return { refresh, list };
}

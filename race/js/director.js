/* Race – Regie der OBS-Übertragung: Kameras an der Strecke, Verfolger, Fahrt vor dem Auto, Hubschrauber, Haube, Cockpit, Vogelperspektive; wer gezeigt wird und wie lange.
 * Zweikampf: oft aus dem Cockpit des Angreifers oder senkrecht von oben, dazwischen Streckenkamera. Dreikampf (drei Autos dicht hintereinander): Fernsehkameras, die alle drei im Bild halten.
 *   const D = createDirector({ T, scene, cam, mode })     mode = auto (engster Zweikampf) | leader | host
 *   view = tv (alle Kameras) | top (immer senkrecht von oben, Karte steht fest, im Tunnel hilft der Verfolger aus)
 *        | film (immer schräg von oben: Drohne, die langsam um das Auto schwenkt; im Tunnel ebenfalls der Verfolger)
 *   side = Anteil der Bildbreite, um den das Auto aus der Mitte nach rechts rückt, wenn oben links das Spielfenster liegt (nur film)
 *     D.start(autos)                 neues Rennen, autos = Autos der Physik mit slot, model, v, loc
 *     D.update(dt, clock, rows, host) → { car, focus: Vector3, cut, kind, zoom, inside }     inside = Kamera sitzt im Auto (kind onboard)
 *                                        stellt cam; rows = live-model.js rows(), host = uid des Streamers
 *     D.sites                        geprüfte Streckenkameras · D.shot · D.force(art, platz) für Prüfläufe
 *
 * Streckenkameras werden einmal gesucht: an jeder Kurve und auf den langen Stücken stehen Kandidaten knapp hinter der Leitplanke. Es zählt, wie
 * lange man ein Auto von dort ohne Baum, Hügel oder Bauwerk dazwischen sieht. Was zu kurz ist, fällt weg.
 *     D.note('crash', platz, wucht)  Unfall melden (Wucht = Tempoänderung in m/s); Ausfälle, Überschläge, Überholmanöver und die schnellste Runde erkennt die Regie selbst
 * Ruhe: jede Einstellung steht mindestens MIN s; danach wird erst geschnitten, wenn das Bild leer würde oder MAX erreicht ist. */
import * as THREE from 'three';
import { clamp, still } from './core.js';
const MIN = 4.5, MAX = 12, NEED = 4.2, V3 = () => new THREE.Vector3();

export function findSites(T, scene) {
  /* Hindernisse: Bäume als Säulen im Raster, alles Gebaute über einen Strahl */
  const CELL = 12, grid = new Map(), solid = []; scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return; const t = o.geometry.attributes.t; if (t) { if (o.geometry.attributes.r) for (let i = 0; i < t.count; i++) { const x = t.getX(i), z = t.getZ(i), s = t.getW(i), k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); if (s < 0.5) continue; if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, z, Math.min(5.6, 2.6 * s), t.getY(i) + 10.5 * s]); } return; }
    if (o.isInstancedMesh || o.geometry.attributes.a || !o.geometry.attributes.position || o.material?.transparent || o.material?.isShaderMaterial) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < 400) solid.push(o);
  });
  const tree = (x, y, z) => { const a = Math.floor(x / CELL), b = Math.floor(z / CELL); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const t of grid.get((a + i) + ',' + (b + j)) || []) if (y < t[3] && (t[0] - x) ** 2 + (t[1] - z) ** 2 < t[2] * t[2]) return true; return false; };
  const L = {}, P = [0, 0, 0], A = V3(), B = V3(), ray = new THREE.Raycaster();
  function clear(c, i) {   // Sichtlinie von c auf ein Auto an Punkt i, erst Bäume und Gelände
    T.point(i, 0, P); const y1 = P[1] + 0.9, d = Math.hypot(P[0] - c[0], P[2] - c[2]), n = Math.ceil(d / 2.5); let h = -1;
    for (let k = 0; k < n; k++) { const u = k / n, x = c[0] + (P[0] - c[0]) * u, y = c[1] + (y1 - c[1]) * u, z = c[2] + (P[2] - c[2]) * u; T.locate(x, z, h, L); h = L.i; const a = Math.abs(L.q), r = T.rail(L.i, L.q < 0 ? -1 : 1); if (a > r - 1.5 && tree(x, y, z)) return false; if (a < r + 1.4) { if (T.surf(L.i, L.q) + (a > r - 0.3 && k > 1 ? 1.25 : 0.1) > y) return false; } else if ((a > r + 1.5 && T.ground(x, z) + 0.3 > y)) return false; } return true;
  }
  function open(c, i) { T.point(i, 0, P); A.set(...c); B.set(P[0], P[1] + 0.9, P[2]).sub(A); ray.far = B.length() - 2; ray.near = 0.05; ray.set(A, B.normalize()); return !ray.intersectObjects(solid, false).length; }

  /* Orte: Scheitel jeder Kurve, dazwischen alle 200 m einer */
  const N = T.N, spots = []; { let on = -1, top = 0; for (let i = 0; i < N; i++) { const k = Math.abs(T.K[i]); if (k > 0.006) { if (on < 0) { on = i; top = i; } if (k > Math.abs(T.K[top])) top = i; } else if (on >= 0) { if (i - on > 8) spots.push(top); on = -1; } } }
  for (let k = 0, l = [...spots]; k < l.length; k++) { const a = l[k], b = l[(k + 1) % l.length], d = (b - a + N) % N; for (let n = 1; n < Math.round(d * T.ds / 200); n++) spots.push((a + Math.round(d * n / Math.round(d * T.ds / 200))) % N); }
  const out = [], STEP = 4;
  for (const i0 of spots) {
    let best = null;
    for (const sd of [-1, 1]) for (const di of [-18, -6, 6, 18, 30]) for (const [dq, h] of [[0.35, 2.1], [1.9, 4.6], [1.9, 6.2]]) {
      const i = (i0 + di + N) % N; if (T.under(i)) continue; const q = sd * (T.rail(i, sd) + dq); T.point(i, q, P); const c = [P[0], T.surf(i, q) + h, P[2]]; T.locate(c[0], c[2], -1, L); if (Math.abs(L.q) < T.rail(L.i, L.q < 0 ? -1 : 1) + dq - 0.3 || tree(...c)) continue;   // dort liegt schon ein anderes Stück Strecke oder ein Baum
      let a = 0, b = 0; while (a < 130 && clear(c, i - a - STEP)) a += STEP; while (b < 48 && clear(c, i + b + STEP)) b += STEP; const m = (a + Math.min(b, 34) * 0.8) * T.ds; if (m < 90) continue;
      let v = 0; for (let k = -a; k < b; k++) v += Math.max(12, Math.min(60, Math.sqrt(11 / Math.max(0.003, Math.abs(T.K[(i + k + N) % N]))))); v /= a + b;   // grobes Tempo
      const score = Math.min(9, m / v) + (h < 3 ? 0.5 : 0) + (T.K[i] * sd < 0 ? 0.6 : 0); if (best && best.score >= score) continue; if (![-a, -a >> 1, 0, b >> 1, b].every((k) => open(c, i + k))) continue; best = { i, sd, pos: c, a: a * T.ds, b: b * T.ds, score, s: i * T.ds };
    }
    if (best && !out.some((o) => Math.hypot(o.pos[0] - best.pos[0], o.pos[2] - best.pos[2]) < 25)) out.push(best);
  }
  // Ziel: erhöht ein Stück hinter der Linie, fast in Fahrtrichtung: das Feld kommt auf die Kamera zu, sie muss kaum schwenken. Weiter hinten ist ruhiger, geht aber nur mit freier Sicht auf die Linie und die Gerade davor
  let finish = null; for (const m of [62, 50, 40, 30, 20]) for (const sd of [-1, 1]) { if (finish) continue; const f = Math.round(m / T.ds), q = sd * (T.rail(f, sd) + 0.35); T.point(f, q, P); const c = [P[0], T.surf(f, q) + 4.6, P[2]]; if (T.under(f) || tree(...c) || m > 20 && ![0, -40, -90, -150].every((d) => { const i = (Math.round(d / T.ds) + N) % N; return clear(c, i) && open(c, i); })) continue; finish = { i: f, sd, pos: c, a: 330, b: m, s: f * T.ds, finish: true }; }
  if (!finish) { const f = Math.round(20 / T.ds), q = -(T.rail(f, -1) - 0.3); T.point(f, q, P); finish = { i: f, sd: -1, pos: [P[0], T.surf(f, q) + 3.4, P[2]], a: 330, b: 20, s: f * T.ds, finish: true }; }
  return { list: out.sort((a, b) => a.s - b.s), finish, tree };
}

export function createDirector({ T, scene, cam, mode = 'auto', view = 'tv', side: shift = 0, aspect = 16 / 9, mirror = null }) {
  const { list: sites, finish, tree } = findSites(T, scene), wrap = (d) => d - T.length * Math.round(d / T.length), P = [0, 0, 0], L = {};
  const at = V3(), aim = V3(), pos = V3(), dir = V3(), tmp = V3(), tmp2 = V3(), focus = V3(), Y = new THREE.Vector3(0, 1, 0); let cars = [], shot = null, age = 0, fov = 40, snap = true, last = [], lastSite = null, forced = null, pair = null, pack = null, grid = 0, sat = null, near0 = cam.near, ended = 0, air = {}, news = [], fast = null, order = new Map(), passed = null, off = V3(), pan = V3(), hold = 0;
  const roof = (s) => { if (!T.tunnel) return false; const a = T.tunnel.a * T.ds, b = T.tunnel.b * T.ds; return s > a - 130 && s < b + 60; };   // hier kann kein Hubschrauber folgen
  // Cockpit: Fahrerkopf aus, Instrumente und Spiegel an; die Kamera darf dann näher an die Teile heran
  function sit(c) { if (sat === c) return; if (sat?.model) sat.model.cockpit(false, mirror); sat = c; if (c) c.model.cockpit(true, mirror); cam.near = c ? Math.min(0.12, near0) : near0; cam.updateProjectionMatrix(); }
  const bySlot = (s) => cars.find((c) => c.slot === s) || null;

  /* ---------- Wer wird gezeigt? ---------- */
  // Zweikampf: je enger, desto besser; vorn zählt mehr, Menschen am Steuer auch; das laufende Duell hat einen Vorsprung, damit nicht hin und her geschnitten wird; wer lange im Bild war (air, s), macht anderen Platz
  function choose(rows, host) {
    const live = rows.filter((r) => !r.done && r.seen), first = live[0] || rows[0]; pair = pack = null; if (!first) return null; if (mode === 'leader') return first; const h = mode === 'host' && rows.find((r) => r.uid === host); if (h && (!h.done || !live.length)) return h;
    let best = null, top = 0; for (let k = 1; k < live.length; k++) { const b = live[k], a = live[k - 1]; if (b.place !== a.place + 1 || b.prog < 0) continue; const v = (1 / (0.35 + b.ahead)) * (1 + 0.8 / a.place) * (1 + (a.human && !a.bot ? 0.2 : 0) + (b.human && !b.bot ? 0.2 : 0)) * (shot && shot.slot === b.slot ? 1.35 : 1) / (1 + (air[b.slot] || 0) / 14); if (b.ahead < 2.5 && v > top) { top = v; best = [a, b]; } }
    if (!best) return first; pair = [best[0].slot, best[1].slot];
    // hängt noch einer dran, ist es ein Dreikampf; gezeigt wird der mittlere
    const k = live.indexOf(best[1]), tie = (x, y) => x && y && y.place === x.place + 1 && y.prog >= 0 && y.ahead < 1.2; if (best[1].ahead < 1.2) { const a = tie(best[1], live[k + 1]) ? [k - 1, k, k + 1] : tie(live[k - 2], best[0]) ? [k - 2, k - 1, k] : null; if (a) { pack = a.map((i) => live[i].slot); return live[a[1]]; } }
    return best[1];
  }

  /* ---------- Was ist gerade wichtig? ---------- */
  // Unfall vor Überholmanöver vor Zweikampf vor schnellster Runde. Meldungen verfallen: wer zu spät schneidet, zeigt nur noch Staub
  const WORTH = { crash: 6, fast: 9 };
  function note(kind, slot, power = 1) { const o = news.find((x) => x.kind === kind && x.slot === slot); if (o) { o.power = Math.max(o.power, power); o.t = Math.min(o.t, 1); return; } news.push({ kind, slot, power, t: 0 }); }
  function watch(dt, rows, clock) {
    for (const o of news) o.t += dt; news = news.filter((o) => o.t < WORTH[o.kind]); passed = passed && (passed.t += dt) < 4 ? passed : null;
    for (const c of cars) { const bad = !!c.dmg?.wreck || c.uy < 0.35; if (bad && !c.aired) note('crash', c.slot, 30); c.aired = bad; }   // liegt auf dem Dach oder ist ausgefallen
    // Platztausch auf der Strecke: die Einstellung bleibt, bis das Manöver ausgefahren ist
    for (const r of rows) { const p = order.get(r.slot); if (clock > 6 && p && r.place < p && !r.done && r.speed > 8) { const b = rows[r.place]; if (b && b.ahead < 1.5) passed = { a: r.slot, b: b.slot, t: 0 }; } order.set(r.slot, r.place); }
    let best = null; for (const r of rows) if (r.best && (!best || r.best < best.best)) best = r; if (best && (!fast || best.best < fast.time - 1e-4)) { if (fast && clock > 20) note('fast', best.slot); fast = { slot: best.slot, time: best.best }; }
  }
  function urgent(rows) {   // Unfall im Bild zeigen; nie in der Zielankunft des Ersten, nie zweimal derselbe
    const o = news.filter((x) => x.kind === 'crash' && x.power >= 7).sort((a, b) => b.power - a.power)[0]; if (!o || age < 1.1 || o.t > 3.5) return null; const c = bySlot(o.slot); if (!c || !rows.some((r) => r.slot === o.slot)) return null; news = news.filter((x) => x.kind !== 'crash');
    if (shot && shot.kind === 'crash') { shot.max = Math.max(shot.max, age + 3); return null; } if (shot && !/onboard|hood/.test(shot.kind) && Math.hypot(c.v.x - at.x, c.v.z - at.z) < 12 && (shot.slot === o.slot || shot.pair?.includes(o.slot))) { shot.max = Math.max(shot.max, age + 4); shot.min = Math.max(shot.min, age + 3.5); return null; }   // ist schon zu sehen: dranbleiben
    return { kind: 'crash', slot: o.slot, pair: null, pack: null, min: 4, max: 6.5 };
  }

  /* ---------- Welche Einstellung? ---------- */
  function siteFor(c) {   // Streckenkamera, an der dieses Auto gleich vorbeikommt und lange genug im Bild bleibt
    const v = Math.max(14, c.speed); let best = null, top = 0; for (const o of sites) { if (o === lastSite) continue; const d = wrap(o.s - c.loc.s); if (d > o.a - 4 || d < 25) continue; const t = (d + Math.min(o.b, 45)) / v; if (t < NEED) continue; const n = Math.min(t, 8) + (d < 200 ? 1 : 0); if (n > top) { top = n; best = o; } } return best;
  }
  function next(rows, host, clock) {
    let r = choose(rows, host); const f = !pack && !(pair && r && r.ahead < 0.9) && mode === 'auto' && news.find((x) => x.kind === 'fast'), g = f && rows.find((x) => x.slot === f.slot && !x.done); if (g) { r = g; pair = null; news = news.filter((x) => x !== f); }   // kein enger Kampf: den Fahrer der schnellsten Runde zeigen
    const c = r && bySlot(r.slot); if (!c) return null; if (!forced && rows.every((x) => x.done)) return { slot: rows[0].slot, pair: null, kind: last[0] === 'heli' || roof(c.loc.s) ? 'chase' : 'heli', min: 6, max: MAX }; const base = { slot: r.slot, pair, pack, min: MIN, max: MAX }; if (forced) return { ...base, ...forced, min: 1e9, max: 1e9 };
    const duel = !pack && pair && pair[1] === r.slot && r.ahead < 1.2, close = /^(onboard|bird|hood|front)$/;
    if (clock > 5) { const o = siteFor(c); if (o && (pack ? last[0] !== 'track' || last[1] !== 'track' || last[2] !== 'track' : duel ? close.test(last[0]) && Math.random() < 0.65 : last[0] !== 'track' || last[1] !== 'track')) return { ...base, kind: 'track', site: o, max: 16 }; }
    const fit = c.spec.eye && !c.dmg?.wreck && !(c.uy < 0.5), W = pack ? { heli: 3, chase: 1, bird: 0.8 } : duel ? { onboard: 3, bird: 2.4, front: 1.5, hood: 1.2, chase: 1.2, heli: 0.8 } : { chase: 3, heli: 2, front: 1.2, onboard: 0.8, hood: 0.3, bird: 0.3 };
    const pool = Object.entries(W).filter(([k]) => k !== last[0] && (k !== 'heli' && k !== 'bird' || !roof(c.loc.s)) && (k !== 'front' || c.speed > 8) && (k !== 'onboard' || fit)); if (!pool.length) pool.push(['chase', 1]); let n = Math.random() * pool.reduce((a, x) => a + x[1], 0); const kind = (pool.find((x) => (n -= x[1]) <= 0) || pool[0])[0];
    return { ...base, kind, min: 6, max: { hood: 7, chase: 10, onboard: 9 }[kind] || 8 };
  }
  // Ist die laufende Einstellung am Ende?
  function over(rows, clock) {
    if (!shot) return true; const c = bySlot(shot.slot), r = rows.find((x) => x.slot === shot.slot); if (!c || !r) return true; if (shot.until !== undefined) return clock > shot.until; if (shot.kind === 'crash') return age > shot.max; if (age >= shot.max && !(passed && shot.pair?.includes(passed.a) && passed.t < 2.5 && age < shot.max + 3) || ((shot.kind === 'heli' || shot.kind === 'bird') && !shot.forced && roof(c.loc.s)) || (shot.kind === 'onboard' && (c.dmg?.wreck || c.uy < 0.3))) return true;
    if (shot.kind === 'track') { const d = wrap(shot.site.s - c.loc.s); return d < -shot.site.b || (age > MIN && d > shot.site.a + 20); } if (r.done && clock > r.done + 2.5 && rows.some((x) => !x.done)) return true;
    if (passed && shot.pair?.includes(passed.a) && passed.t < 2.5 && age < shot.max + 3) return false;   // Überholmanöver ausfahren lassen
    if (age < shot.min) return false; if (rows.some((x) => !x.done) && siteFor(c) && shot.kind !== 'track') return true; return age > shot.max - 1;
  }

  // In den Leitplanken bleiben, über der Fahrbahn
  function inside(p, min = 0.7) { T.locate(p.x, p.z, -1, L); const lim = T.rail(L.i, L.q < 0 ? -1 : 1) - 0.5; if (Math.abs(L.q) > lim) { const o = Math.sign(L.q) * (Math.abs(L.q) - lim); p.x += T.TZ[L.i] * o; p.z -= T.TX[L.i] * o; } p.y = Math.max(p.y, T.surf(L.i, clamp(L.q, -lim, lim)) + min); return p; }
  const ease = (a, b, k, dt) => a + (b - a) * (snap ? 1 : 1 - Math.exp(-dt * k)), glide = (a, b, k, dt) => { if (snap) a.copy(b); else a.lerp(b, 1 - Math.exp(-dt * k)); return a; };
  // gedämpfte Feder ohne Überschwingen: läuft weich an und aus, v merkt sich das Tempo
  const V = V3(), float = (a, b, v, w, dt) => { if (snap) { a.copy(b); v.set(0, 0, 0); return a; } const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) for (const k of ['x', 'y', 'z']) { v[k] += ((b[k] - a[k]) * w * w - v[k] * 2 * w) * h; a[k] += v[k] * h; } return a; };
  // Streckenkamera in der Nähe eines Unfalls
  const near = (c) => { let best = null, top = 95; for (const o of sites) { const d = wrap(o.s - c.loc.s), m = Math.hypot(o.pos[0] - c.v.x, o.pos[2] - c.v.z); if (d > o.a - 6 || d < -o.b + 6 || m > top || m < 9) continue; top = m; best = o; } return best; };
  const spot = (c, up, out) => out.set(c.v.x, c.v.y + up, c.v.z), tall = (c) => c.dims.box.y1, vfov = (wide, d) => 2 * Math.atan(Math.tan(Math.atan(wide / 2 / Math.max(1, d))) / aspect) * 180 / Math.PI;

  /* ---------- Immer von oben ---------- */
  // Das Bild dreht sich nie mit und liegt wie die Streckenkarte in der Ecke (+z oben), sonst wird einem in jeder Kurve schwindlig. Höhe nach dem Abstand des Feldes ringsum
  const dark = (s) => { if (!T.tunnel) return false; const a = T.tunnel.a * T.ds, b = T.tunnel.b * T.ds; return s > a - 6 && s < b + 6; }, W = V3(); let high = 60, turn = 0;
  function above(dt, clock, rows, host) {
    let r = rows.find((x) => x.slot === shot?.slot), cut = !shot; const left = rows.some((x) => !x.done);
    if (!r || age > 7 || (r.done && left && clock > r.done + 2.5)) { const n = left ? choose(rows, host) : rows[0]; if (n && n.slot !== r?.slot) { const a = r && bySlot(r.slot), b = bySlot(n.slot); if (!b) return null; if (!a || Math.hypot(a.v.x - b.v.x, a.v.z - b.v.z) > 90) cut = true; r = n; } age = 0; }   // Nachbarn: hinübergleiten statt schneiden
    const c = r && bySlot(r.slot); if (!c) { shot = null; return null; } const kind = dark(c.loc.s) ? 'chase' : 'top'; if (shot && shot.kind !== kind) cut = true; if (!shot || cut || shot.slot !== c.slot) shot = { kind, slot: c.slot, pair };
    if (cut) snap = true; if (kind === 'chase') return { c, cut };
    const v = c.v, wait = clock < 3; let n = 1, far = 0; at.set(v.x, v.y, v.z); for (const o of cars) { if (o === c) continue; const d = Math.hypot(o.v.x - v.x, o.v.z - v.z); if (d > (wait ? 90 : 45)) continue; const k = wait ? 1 : 1 - d / 45; at.x += o.v.x * k; at.z += o.v.z * k; n += k; far = Math.max(far, d * k); } at.x /= n; at.z /= n;
    at.x += (c.cur.vx || 0) * 0.35; at.z += (c.cur.vz || 0) * 0.35; glide(W, at, 4, dt); high = ease(high, clamp(46 + far * 0.9 + c.speed * 0.3, 50, 84), 0.9, dt);
    cam.up.set(0, 0, 1); cam.position.set(W.x, W.y + high, W.z); cam.lookAt(W); cam.fov = fov = 40; cam.updateProjectionMatrix(); snap = false; focus.copy(W); return { c, cut, done: true };
  }

  /* ---------- Film: schräg von oben ---------- */
  // Winkel gegen die Fahrtrichtung (0 = Kamera hinter dem Auto, 180 = davor), Höhenwinkel, Abstand, Schwenk in Grad je Sekunde, Brennweite
  const FILM = [{ az: 22, el: 20, d: 17, pan: -4, fov: 40 }, { az: 142, el: 22, d: 20, pan: 3.5, fov: 36 }, { az: -52, el: 25, d: 22, pan: 4.5, fov: 36 }, { az: -8, el: 36, d: 34, pan: 2, fov: 36 }, { az: -146, el: 19, d: 21, pan: -3.5, fov: 34 }, { az: 72, el: 28, d: 24, pan: -5, fov: 36 }], RAD = Math.PI / 180;
  const cave = (s) => { if (!T.tunnel) return false; const a = T.tunnel.a * T.ds, b = T.tunnel.b * T.ds; return s > a - 48 && s < b + 40; };
  let fi = -1, az = 0, el = 0, lift = 0, dist = 30, look = 0;
  const seat = (c, a, e, d, out) => { const h = Math.atan2(dir.x, dir.z) + Math.PI + a * RAD; return out.set(at.x + Math.sin(h) * Math.cos(e * RAD) * d, at.y + Math.sin(e * RAD) * d, at.z + Math.cos(h) * Math.cos(e * RAD) * d); };
  function hidden(p) {   // steht ein Baum oder ein Hang zwischen Kamera und Auto?
    const n = 14; for (let k = 0; k < n; k++) { const u = k / n, x = p.x + (at.x - p.x) * u, y = p.y + (at.y + 0.8 - p.y) * u, z = p.z + (at.z - p.z) * u; if (tree(x, y, z)) return true; T.locate(x, z, -1, L); if (Math.abs(L.q) > T.rail(L.i, L.q < 0 ? -1 : 1) + 1.5 && T.ground(x, z) + 0.8 > y) return true; } return false;
  }
  function film(dt, clock, rows, host) {
    let r = rows.find((x) => x.slot === shot?.slot), cut = !shot; const left = rows.some((x) => !x.done), wait = clock < 3;
    if (!r || (!wait && age > shot.max) || (r.done && left && clock > r.done + 2.5)) { const n = left ? choose(rows, host) : rows[0]; r = n || r; cut = true; }
    const c = r && bySlot(r.slot); if (!c) { shot = null; return null; } const kind = cave(c.loc.s) ? 'chase' : 'film'; if (shot && shot.kind !== kind) cut = true;
    tmp.set(c.fx, 0, c.fz); if (c.speed > 5) tmp.lerp(tmp2.set(c.cur.vx, 0, c.cur.vz).normalize(), 0.5).normalize(); if (cut) { snap = true; age = 0; } glide(dir, tmp, 0.9, dt).normalize();
    // Blickpunkt: das gezeigte Auto, dazu wer in der Nähe fährt; am Start das ganze Feld
    let n = 1, far = 0; tmp2.set(c.v.x, c.v.y + 0.6, c.v.z); for (const o of cars) { if (o === c) continue; const d = Math.hypot(o.v.x - c.v.x, o.v.z - c.v.z), lim = wait ? 90 : 34; if (d > lim) continue; const k = wait ? 1 : (1 - d / lim) * 0.8; tmp2.x += o.v.x * k; tmp2.y += (o.v.y + 0.6) * k; tmp2.z += o.v.z * k; n += k; far = Math.max(far, d * k); } tmp2.divideScalar(n);
    if (!cut) tmp2.addScaledVector(tmp.set(c.cur.vx || 0, 0, c.cur.vz || 0), 0.12); glide(at, tmp2, 7, dt);
    if (cut) {   // nächste Einstellung mit freier Sicht, nie zweimal dieselbe
      if (wait) fi = 1; else for (let k = 0, i = fi; k < FILM.length; k++) { i = (i + 1 + (k ? 0 : Math.floor(Math.random() * 2))) % FILM.length; if (i === fi) continue; const f = FILM[i]; if (k === FILM.length - 1 || !hidden(seat(c, f.az, f.el, f.d + far * 0.8, pos))) { fi = i; break; } }
      const f = FILM[fi]; az = f.az; el = f.el; lift = 0; look = 0; shot = { kind, slot: c.slot, pair, max: 7 + Math.random() * 3 };
    }
    if (kind === 'chase') return { c, cut };
    const f = FILM[fi]; if (!still) az += f.pan * dt; dist = ease(dist, f.d + far * (wait ? 0.62 : 0.8) + c.speed * 0.09, 1.2, dt);
    look -= dt; if (look <= 0) { look = 0.2; const p = seat(c, az, el + lift, dist, tmp); lift = hidden(p) ? Math.min(74 - f.el, lift + 7) : lift > 0 && !hidden(seat(c, az, el + lift - 7, dist, tmp)) ? Math.max(0, lift - 2) : lift; if (snap) for (let k = 0; k < 8 && hidden(seat(c, az, f.el + lift, dist, tmp)); k++) lift = Math.min(74 - f.el, lift + 7); }   // verdeckt: höher steigen, danach wieder sinken
    el = ease(el, f.el + lift, 1.6, dt); if (snap) el = f.el + lift; seat(c, az, el, dist, pos); T.locate(pos.x, pos.z, -1, L); pos.y = Math.max(pos.y, T.ground(pos.x, pos.z) + 3);
    cam.up.set(0, 1, 0); cam.position.copy(pos); aim.copy(at); if (shift) { tmp.copy(at).sub(pos).normalize(); tmp2.crossVectors(tmp, Y).normalize(); aim.addScaledVector(tmp2, -shift * 2 * dist * Math.tan(f.fov * RAD / 2) * aspect); aim.y += dist * 0.05; } cam.lookAt(aim);
    cam.fov = fov = f.fov; cam.updateProjectionMatrix(); snap = false; focus.set(c.v.x, c.v.y, c.v.z); return { c, cut, done: true };
  }

  function update(dt, clock, rows, host) {
    age += dt; for (const k in air) air[k] *= Math.exp(-dt / 45); if (shot) air[shot.slot] = (air[shot.slot] || 0) + dt; watch(dt, rows, clock); let cut = false; const lead = rows.find((r) => !r.done), run = rows[0]; if (!cars.length || !run) return null; const total = run.goal || 0;
    let cut2 = null; if ((view === 'top' || view === 'film') && !forced) { cut2 = (view === 'top' ? above : film)(dt, clock, rows, host); if (!cut2) return null; if (cut2.done) return { car: cut2.c, focus, cut: cut2.cut, kind: view, zoom: Math.tan(cam.fov * Math.PI / 360) / 0.55 }; cut = cut2.cut; }
    // Ziel: rechtzeitig vor dem Sieger steht die Zielkamera und bleibt, bis die Verfolger durch sind
    const home = total && lead && !forced && clock > 10 ? total - lead.prog : 1e9;
    const line = home < 300 && home > 60 && bySlot(lead.slot)?.speed > 5 && (!rows.some((r) => r.done) || lead.gap < 12 || lead.human);
    let want = null; if (cut2) { /* Tunnel: der Verfolger ist schon gewählt */ } else if (forced) { if (!shot || !shot.forced) want = 'force'; } else if (clock < -2.2) { if (shot?.kind !== 'grid') want = { kind: 'grid', slot: run.slot, until: -2.2 }; } else if (clock < 3.2) { if (shot?.kind !== 'lights') want = { kind: 'lights', slot: run.slot, until: 3.2 }; } else if (line && shot?.kind !== 'finish') want = { kind: 'finish', site: finish, slot: lead.slot, until: 1e9 };
    // Die Zielkamera fährt nicht mit durch: sie bleibt auf der Linie stehen, solange gleich noch einer kommt, und wird dann weggeschnitten
    if (!want && shot?.kind === 'finish') { const c = bySlot(shot.slot), n = lead && (total - lead.prog < 260 || (total - lead.prog) / Math.max(10, lead.speed) < 5) ? lead : null, over = wrap(c.loc.s) > 0 && wrap(c.loc.s) < 400; if (n && n.slot !== shot.slot && over) { shot.slot = n.slot; hold = 0; } else if (over && (hold += dt) > 2.2) { shot = null; hold = 0; } }
    if (!want && !cut2 && !forced && shot?.kind !== 'finish' && clock > 3.2 && mode !== 'host') want = urgent(rows);
    if (want === 'force') { shot = { ...next(rows, host, clock), forced: true }; cut = true; } else if (want) { shot = want; cut = true; } else if (!cut2 && over(rows, clock)) { const n = next(rows, host, clock); if (n) { if (shot) { last.unshift(shot.kind === 'finish' || shot.kind === 'crash' ? 'track' : shot.kind); last.length = Math.min(last.length, 3); } if (n.kind === 'track') lastSite = n.site; shot = n; cut = true; } }
    if (!shot) return null; if (cut) { snap = true; if (!cut2) age = 0; } const c = bySlot(shot.slot); if (!c) { shot = null; return null; } const v = c.v, sp = c.speed, box = c.dims.box, len = box.z1 - box.z0; let f = 40; cam.up.set(0, 1, 0);

    // Zweiter im Bild: der Gegner des Duells, wenn er nah genug ist
    const mate = shot.pair ? bySlot(shot.pair[0] === shot.slot ? shot.pair[1] : shot.pair[0]) : null, gap = mate ? Math.hypot(mate.v.x - v.x, mate.v.z - v.z) : 1e9;
    // Dreikampf: Mitte und Ausdehnung der Gruppe; wer abreißen lässt, zählt nicht mehr
    const crew = (shot.pack || shot.pair || []).filter((x) => x !== shot.slot).map(bySlot).filter((x) => x && Math.hypot(x.v.x - v.x, x.v.z - v.z) < 34), trio = crew.length > 1, reach = Math.max(0, ...crew.map((x) => Math.hypot(x.v.x - v.x, x.v.z - v.z))), mid = (up, out) => { spot(c, up, out); for (const x of crew) out.add(spot(x, up, tmp2)); return out.divideScalar(crew.length + 1); };
    if (shot.kind === 'finish') {
      // Blick folgt dem Nächsten bis an die Linie und wartet dort; Schwenk und Brennweite sind träge wie ein Stativkopf
      pos.set(...shot.site.pos); const d = Math.min(0, wrap(c.loc.s)), i = ((Math.round(Math.max(d, -260) / T.ds) % T.N) + T.N) % T.N; if (d > -260 && d < 0) spot(c, 0.9, at); else { T.point(i, 0, P); at.set(P[0], P[1] + 0.9, P[2]); } T.point(0, 0, P); tmp.set(P[0], P[1] + 1.1, P[2]); at.lerp(tmp, clamp(1 + d / 45, 0, 1)); float(aim, at, pan, 2.1, dt);
      f = clamp(vfov(11.5, pos.distanceTo(aim)), 6, 40); fov = ease(fov, f, 1.4, dt); cam.position.copy(pos); cam.lookAt(aim);
    } else if (shot.kind === 'crash') {
      // Unfall: nächste Streckenkamera mit freier Sicht, sonst von schräg oben; der Ausschnitt ist weit genug für Trümmer und alle Beteiligten
      spot(c, 0.7, at); if (cut) { shot.site = near(c); tmp.set(c.cur.vx || 0, 0, c.cur.vz || 0); if (tmp.length() < 3) tmp.set(c.fx, 0, c.fz); dir.copy(tmp.normalize()); } float(aim, at, pan, 5, dt);
      if (shot.site) { pos.set(...shot.site.pos); f = clamp(vfov(15 + len, pos.distanceTo(aim)), 8, 50); } else { const a = (still ? 0 : age * 5) * RAD, x = dir.x * Math.cos(a) - dir.z * Math.sin(a), z = dir.x * Math.sin(a) + dir.z * Math.cos(a); tmp.set(aim.x - x * (11 + len) - z * 5, aim.y + 6.5, aim.z - z * (11 + len) + x * 5); inside(tmp, 2.5); glide(pos, tmp, 2.5, dt); f = 44; }
      fov = ease(fov, f, 1.6, dt); cam.position.copy(pos); cam.lookAt(aim);
    } else if (shot.kind === 'track') {
      pos.set(...shot.site.pos); spot(c, tall(c) * 0.5, at); tmp2.copy(at).sub(pos).normalize(); const side = Math.abs(tmp2.x * c.rx + tmp2.z * c.rz), across = Math.sqrt(Math.max(0, 1 - side * side)); let wide = Math.max(6.5, (len * across + 2 * side) * 2.1); tmp.copy(at); if (trio) { tmp.copy(mid(0.7, V)); wide += reach * 2 * across * 0.95; } else if (mate && gap < 32) { tmp.lerp(spot(mate, tall(mate) * 0.5, tmp2), 0.45); wide += gap * across * 0.95; }
      glide(off, tmp.sub(at), 1.8, dt); at.add(off); glide(aim, at, 9, dt);   // wer dazukommt oder abreißt, verschiebt das Bild weich statt mit einem Ruck
      f = clamp(vfov(wide, pos.distanceTo(aim)), 5.5, 52); fov = ease(fov, f, 2.2, dt); cam.position.copy(pos); cam.lookAt(aim);
    } else if (shot.kind === 'grid') {   // langsame Fahrt am Feld entlang, von vorn nach hinten
      const u = still ? 0.4 : clamp(age * 0.11, 0, 1), s = 9 - u * (grid - 14); T.point(Math.round(s / T.ds), 0, P); const i = ((Math.floor(s / T.ds) % T.N) + T.N) % T.N, q = 5.4, fr = s / T.ds - Math.floor(s / T.ds); T.point(i, q, P); pos.set(P[0] + T.TX[i] * fr * T.ds, P[1] + 1.9, P[2] + T.TZ[i] * fr * T.ds); T.point(i - 9, -0.6, P); aim.set(P[0] + T.TX[i] * fr * T.ds, P[1] + 0.7, P[2] + T.TZ[i] * fr * T.ds); fov = 44; cam.position.copy(pos); cam.lookAt(aim);
    } else if (shot.kind === 'lights') { const i = -Math.round((grid + 13) / T.ds); T.point(i, 4.2, P); pos.set(P[0], P[1] + 4.6 + tall(c) * 0.5, P[2]); T.point(0, 0, P); aim.set(P[0], P[1] + 2.9, P[2]); fov = clamp(vfov(19, grid + 13), 14, 40) + (still ? 0 : age * 0.25); cam.position.copy(pos); cam.lookAt(aim);
    } else {
      tmp.set(c.fx, 0, c.fz); if (sp > 5) tmp.lerp(tmp2.set(c.cur.vx, 0, c.cur.vz).normalize(), 0.5).normalize(); glide(dir, tmp, shot.kind === 'front' ? 2.2 : shot.kind === 'bird' ? 1.3 : 3.4, dt).normalize();
      if (shot.kind === 'heli') { const s = c.loc.s - 27 - len, n = Math.floor(s / T.ds), fr = s / T.ds - n, i = ((n % T.N) + T.N) % T.N; T.point(i, c.loc.q * 0.3, P); tmp.set(P[0] + T.TX[i] * fr * T.ds, v.y + 15.5, P[2] + T.TZ[i] * fr * T.ds); glide(pos, tmp, 3, dt); spot(c, 0.6, at).addScaledVector(dir, 5); if (trio) at.copy(mid(0.6, tmp)).addScaledVector(dir, 3); else if (mate && gap < 32) at.lerp(spot(mate, 0.6, tmp), 0.4); glide(aim, at, 6, dt); fov = ease(fov, 40 + Math.min(14, len) + (trio ? Math.min(8, reach * 0.4) : 0), 2, dt); cam.position.copy(pos); cam.lookAt(aim); }
      else if (shot.kind === 'front') { const back = box.z1 + 6.5 + len * 0.35; pos.copy(spot(c, 0, tmp)).addScaledVector(dir, back).addScaledVector(tmp2.crossVectors(dir, Y), -1.4); pos.y = v.y + tall(c) * 0.75 + 0.55; inside(pos, 0.8); spot(c, tall(c) * 0.52, aim); fov = ease(fov, 46, 3, dt); cam.position.copy(pos); cam.lookAt(aim); }
      // Vogelperspektive: über dem Duell, Fahrtrichtung zeigt im Bild nach oben; die Höhe richtet sich nach dem Abstand der Autos
      else if (shot.kind === 'bird') { mid(0.5, at).addScaledVector(dir, 3 + sp * 0.07); glide(aim, at, 7, dt); high = ease(high, clamp(25 + reach * 1.5 + len * 0.8 + sp * 0.12, 30, 68), 1.1, dt); cam.up.copy(dir); cam.position.copy(aim).addScaledVector(dir, -high * 0.16); cam.position.y += high; fov = 40; cam.lookAt(aim); }
      // Cockpit: Augpunkt des Fahrers, der Blick geht leicht mit dem Lenkrad
      else if (shot.kind === 'onboard') { const q = c.model.root.quaternion; pos.set(...c.spec.eye).applyQuaternion(q).add(tmp.set(v.x, v.y, v.z)); turn = ease(turn, v.steer || 0, 5, dt); if (!still || c.uy >= 0.7) cam.up.set(0, 1, 0).applyQuaternion(q); aim.set(-0.02 - Math.sin(turn) * 0.45, -0.13, 1).applyQuaternion(q).multiplyScalar(20).add(pos); fov = ease(fov, 62 + Math.min(7, sp * 0.08), 3, dt); cam.position.copy(pos); cam.lookAt(aim); }
      else if (shot.kind === 'hood') { const q = c.model.root.quaternion; pos.set(0, box.y0 + (box.y1 - box.y0) * (box.y1 > 1.8 ? 0.6 : box.y1 < 1.35 ? 0.83 : 0.76), box.y1 > 1.8 ? box.z1 + 0.06 : box.z1 * (box.y1 < 1.35 ? 0.5 : 0.42)).applyQuaternion(q).add(tmp.set(v.x, v.y, v.z)); cam.up.set(0, 1, 0).applyQuaternion(q); aim.set(0, -0.05, 1).applyQuaternion(q).multiplyScalar(20).add(pos); fov = ease(fov, 60 + Math.min(12, sp * 0.18), 3, dt); cam.position.copy(pos); cam.lookAt(aim); }
      else { const d = 4.2 - box.z0 + Math.max(0, tall(c) - 1.3) * 1.8 + Math.min(1.2, sp * 0.014); pos.copy(spot(c, 0, tmp)).addScaledVector(dir, -d); pos.y = v.y + 1.6 + Math.max(0, tall(c) - 1.3) * 1.2; inside(pos); spot(c, 0.75 + Math.max(0, tall(c) - 1.3) * 0.6, aim).addScaledVector(dir, 5); fov = ease(fov, 50 + Math.min(10, sp * 0.13), 2, dt); cam.position.copy(pos); cam.lookAt(aim); }
    }
    const inboard = shot.kind === 'onboard'; sit(inboard ? c : null);
    cam.fov = fov; cam.updateProjectionMatrix(); snap = false; focus.copy(shot.kind === 'grid' || shot.kind === 'lights' ? tmp.copy(cam.position).lerp(aim, 0.5) : spot(c, 0, tmp));
    return { car: c, focus, cut, kind: shot.kind, inside: inboard, zoom: Math.tan(cam.fov * Math.PI / 360) / 0.55 };
  }
  return { update, note, sites, finish, start(list) { sit(null); cars = list; near0 = cam.near; air = {}; shot = lastSite = pair = passed = fast = null; news = []; order = new Map(); hold = 0; for (const c of list) c.aired = false; last = []; age = 0; snap = true; grid = Math.max(20, ...list.map((c) => -wrap(c.loc.s))); }, stop() { sit(null); cars = []; shot = null; }, resize(a) { aspect = a; }, get shot() { return shot; }, get age() { return age; }, force(kind, site) { forced = kind ? { kind, site } : null; shot = null; } };
}

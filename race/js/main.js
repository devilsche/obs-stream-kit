/* Race (Prototyp) – Ablauf: laden, Menü, Rennen, Kamera, Anzeige, Speicher- und Bildratenwächter. */
import * as THREE from 'three';
import { build, HALF } from './track.js';
import { createWorld as createPhysics } from './physics.js';
import { createWorld, SUN } from './world.js';
import { createDriver, ideal } from './ai.js';
import { SPECS } from './specs.js';
import { load, make } from './cars.js';
import { createPost } from './post.js';
import { createFx } from './fx.js';
import { createAudio } from './audio.js';
import { createDebris } from './damage.js';
import { createMirrors } from './dash.js';
import initJolt from '../vendor/jolt-physics.wasm.js';

const $ = (id) => document.getElementById(id), P = new URLSearchParams(location.search), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const store = { get(k, d) { try { return localStorage.getItem('race.' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('race.' + k, v); } catch { /* privater Modus */ } } };
const GFX = { low: { mirror: 512, shadow: 1024, far: 2048, trees: 13, grass: false, msaa: 0, bloom: false, blurSamples: 6, px: 1, scale: 0.8 }, mid: { mirror: 768, shadow: 2048, far: 3072, trees: 10, grass: true, msaa: 2, bloom: true, blurSamples: 8, px: 1, scale: 1 }, high: { mirror: 1024, shadow: 3072, far: 4096, trees: 8, grass: true, msaa: 4, bloom: true, blurSamples: 12, px: 1.5, scale: 1 } };
const BUDGET = 900;   // MB Grafikspeicher: darüber wird gewarnt und die Auflösung gesenkt
const gfx = P.get('gfx') || store.get('gfx', 'high'), Q = GFX[gfx] || GFX.high, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('gfx').value = gfx in GFX ? gfx : 'high'; for (const [k, d] of [['opp', '3'], ['laps', '3'], ['level', '0.6'], ['vol', '60'], ['hurt', '1'], ['blur', still ? '0' : '60']]) $(k).value = P.get(k) ?? store.get(k, d);

const canvas = $('view'), R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.info.autoReset = false; R.toneMapping = THREE.NoToneMapping;
const cam = new THREE.PerspectiveCamera(60, 1, 0.12, 5000), T = build(); let world, post, fx, debris, mirrors, J, W, audio = null, lost = false;
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; stopRace(); say('Graphics memory was lost. Reload the page.'); report('context-lost', {}); });
const say = (t) => { $('state').textContent = t; };

/* ---------- Menü ---------- */
let pick = SPECS[store.get('car', 'sf90')] ? store.get('car', 'sf90') : 'sf90', color = store.get('color.' + pick, SPECS[pick].colors[0]);
function buildMenu() {
  $('cars').replaceChildren(...Object.entries(SPECS).map(([id, s]) => { const l = document.createElement('label'), i = document.createElement('input'), b = document.createElement('b'), t = document.createElement('span'); i.type = 'radio'; i.name = 'car'; i.value = id; i.checked = id === pick; b.textContent = s.name; t.textContent = `${s.year}, ${s.power} hp, ${s.mass} kg, ${s.drive.toLowerCase()}`; l.append(i, b, t); i.onchange = () => { pick = id; color = store.get('color.' + id, s.colors[0]); store.set('car', id); paints(); show(); }; return l; })); paints();
}
const NAMES = ['Paint 1', 'Paint 2', 'Paint 3', 'Paint 4', 'Paint 5', 'Paint 6'];
function paints() { $('paints').replaceChildren(...SPECS[pick].colors.map((c, n) => { const l = document.createElement('label'), i = document.createElement('input'); const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), ci = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); sv.setAttribute('viewBox', '0 0 32 32'); sv.setAttribute('aria-hidden', 'true'); for (const [k, v] of [['cx', 16], ['cy', 16], ['r', 16], ['fill', c]]) ci.setAttribute(k, v); sv.append(ci); l.append(sv); i.type = 'radio'; i.name = 'paint'; i.checked = c === color; i.setAttribute('aria-label', NAMES[n]); l.append(i); i.onchange = () => { color = c; store.set('color.' + pick, c); if (stage) stage.setColor(c); }; return l; })); }

/* ---------- Ausstellung im Menü ---------- */
let stage = null, stageCar = null;
async function show() {
  const id = pick, tpl = await load(id); if (state !== 'menu' || id !== pick) return; if (stage) stage.free(); if (stageCar) stageCar.remove();
  stageCar = W.add(SPECS[id], tpl, { i: 4, q: 0.5 }); stage = make(tpl, color); world.scene.add(stage.root);
}

/* ---------- Eingaben ---------- */
const keys = new Set(), MAPK = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'h' };
addEventListener('keydown', (e) => { if (state === 'menu') return; if (MAPK[e.code]) { keys.add(MAPK[e.code]); e.preventDefault(); } if (e.repeat) return; if (e.code === 'KeyC') { view = (view + 1) % VIEWS.length; seat(); post.cut(); snap = true; } else if (e.code === 'KeyR') reset(); else if (e.code === 'Escape') menu(); });
addEventListener('keydown', (e) => { if (e.code === 'KeyI' && !e.repeat && !/INPUT|SELECT/.test(e.target.tagName)) $('debug').hidden = !$('debug').hidden; });
addEventListener('keyup', (e) => keys.delete(MAPK[e.code])); addEventListener('blur', () => keys.clear());
let padB = {}; const soft = { t: 0, b: 0, s: 0 };
function input(c, dt) {
  const g = navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p && p.mapping === 'standard') : null; let t = keys.has('u') ? 1 : 0, b = keys.has('d') ? 1 : 0, s = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), h = keys.has('h') ? 1 : 0, an = false;
  if (g) { const x = g.axes[0], dz = 0.09, a = Math.abs(x) > dz ? Math.sign(x) * Math.pow((Math.abs(x) - dz) / (1 - dz), 1.5) : 0; if (a) { s = a; an = true; } t = Math.max(t, g.buttons[7].value); b = Math.max(b, g.buttons[6].value); if (g.buttons[0].pressed || g.buttons[5].pressed) h = 1; const once = (n, f) => { if (g.buttons[n].pressed && !padB[n]) f(); padB[n] = g.buttons[n].pressed; }; once(3, () => { view = (view + 1) % VIEWS.length; seat(); post.cut(); snap = true; }); once(1, reset); once(9, menu); }
  // Tasten kennen nur ganz oder gar nicht: Pedale laufen kurz an, die Lenkung baut sich auf
  const to = (k, v, up, dn) => { const d = v - soft[k]; soft[k] += clamp(d, -(dn) * dt, (up) * dt); return soft[k]; };
  c.input.throttle = to('t', t, 7, 12); c.input.brake = to('b', b, 7, 14); soft.s = an ? s : soft.s + clamp(s - soft.s, -(s === 0 || s * soft.s < 0 ? 7 : 3.8) * dt, (s === 0 || s * soft.s < 0 ? 7 : 3.8) * dt); c.input.steer = soft.s; c.input.hand = h;
}
function reset() { if (state !== 'race' || !me || me.held) return; revive(me); me.held = true; me.wait = me.moved > 0 ? 1.2 : 0.3; post.cut(); snap = true; }
// heil zurück auf die Bahn, dorthin, wo gerade niemand kommt
function revive(c) { let q = clamp(c.loc.q, -3, 3); const free = (x) => cars.every((o) => { if (o === c) return true; let d = c.loc.s - o.loc.s; if (d > T.length / 2) d -= T.length; if (d < -T.length / 2) d += T.length; return d < -8 || d > 40 || Math.abs(o.loc.q - x) > 2.6; }); if (!free(q)) q = [-4, 4, 0].find(free) ?? q; c.repair(); c.model.heal(); c.place(c.loc.i, q); c.wreckT = 0; c.puff = 0; }

/* ---------- Rennen ---------- */
let state = 'load', cars = [], me = null, clock = 0, laps = 3, bigT = 0, view = +store.get('view', 0) || 0, snap = true, raceLog = null;
async function start() {
  if (state !== 'menu') return; state = 'wait'; $('go').disabled = true; for (const k of ['opp', 'laps', 'level', 'hurt', 'vol', 'blur']) store.set(k, $(k).value);
  if (audio === null) audio = createAudio($('vol').value / 100) || false; if (audio) { audio.resume(); audio.volume($('vol').value / 100); }
  const tpl = await load(pick), n = +$('opp').value; if (stage) { stage.free(); stage = null; stageCar.remove(); stageCar = null; } laps = +$('laps').value; W.damage = +$('hurt').value; post.opts.blur = $('blur').value / 60;
  const others = SPECS[pick].colors.filter((c) => c !== color), slot = Math.min(n, Math.ceil(n * 0.7));
  for (let k = 0; k <= n; k++) {
    const mine = k === slot, c = W.add(SPECS[pick], tpl, { i: Math.round(T.N - 8.6 / T.ds - k * 10 / T.ds), q: k % 2 ? 2.6 : -2.6 }); c.kind = pick; c.mine = mine; c.prog = c.loc.s - T.length; c.lastS = c.loc.s; c.lap = 0; c.done = 0;
    c.model = make(tpl, mine ? color : others[k % others.length]); c.model.spec = c.spec; c.wreckT = 0; c.moved = 0; world.scene.add(c.model.root); c.v = {}; const lv = +$('level').value; c.ai = createDriver(T, c, lv - k * 0.05, k + 1); if (mine) me = c; cars.push(c);
  }
  W.hits.length = W.dents.length = 0; W.resetProps(world.stack); fx.clear(); debris.clear(); seat(); clock = -3.6; me.t0 = 0; me.best = 0; bigT = 0; count = 4; soft.t = soft.b = soft.s = 0; keys.clear(); $('menu').hidden = true; $('hud').hidden = false; $('hOf').textContent = '/ ' + cars.length; $('hBest').textContent = '–'; canvas.focus(); snap = true; post.cut(); state = 'race'; raceLog = { fr: [], worst: 0 }; big('');
}
function stopRace() { cars.forEach((c) => { c.model.free(); c.remove(); }); cars = []; me = null; if (audio) audio.stop(); }
function menu() { if (state !== 'race') return; report('race', summary()); stopRace(); fx.clear(); debris.clear(); state = 'menu'; $('hud').hidden = true; $('menu').hidden = false; $('go').disabled = false; $('go').focus(); post.cut(); show(); }
let count = 4; const big = (t, small, s = 0) => { $('hBig').textContent = t; $('hBig').classList.toggle('small', !!small); bigT = s; };
const fmt = (t) => t ? Math.floor(t / 60) + ':' + (t % 60).toFixed(3).padStart(6, '0') : '–';
function rules(dt) {
  clock += dt; if (clock < 0) { const n = Math.ceil(-clock); if (n < count && n <= 3) { count = n; big(String(n)); if (audio) audio.beep(); } } else if (count > 0) { count = 0; big('Go', false, 1); if (audio) audio.go(); cars.forEach((c) => { c.held = false; }); }
  if (bigT > 0 && (bigT -= dt) <= 0) big('');
  for (const c of cars) {
    if (c.wait > 0 && (c.wait -= dt) <= 0 && clock > 0) c.held = false; c.moved = c.speed > 3 ? c.moved + dt : c.moved;
    if (c.dmg.wreck) { if (!c.wreckT && c === me && !c.done) big('Wrecked\nCar is being recovered', true, 0); c.wreckT += dt; if (c.wreckT > 5 && !c.done) { revive(c); c.held = true; c.wait = 0.8; if (c === me) { big(''); post.cut(); snap = true; } } }
    let d = c.loc.s - c.lastS; if (d > T.length / 2) d -= T.length; if (d < -T.length / 2) d += T.length; c.prog += d; c.lastS = c.loc.s; const l = Math.floor(c.prog / T.length) + 1;
    if (l > c.lap) { c.lap = l; if (c === me) { if (l > 1) { const t = clock - me.t0, rec = !me.best || t < me.best; if (rec) me.best = t; $('hBest').textContent = fmt(me.best); if (l <= laps) big(fmt(t) + (rec && l > 2 ? '\nBest lap' : ''), true, 2.6); if (audio) audio.lap(rec); } me.t0 = clock; } if (l > laps && !c.done) { c.done = clock; if (c === me) finish(); } }
  }
}
const order = () => [...cars].sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog));
function finish() { const p = order().indexOf(me) + 1; big(`${p}${['st', 'nd', 'rd'][p - 1] || 'th'} place\nBest lap ${fmt(me.best)}\nEsc for menu`, true, 0); bigT = 0; report('finish', summary()); }

/* ---------- Kamera ---------- */
const VIEWS = [{ d: 5.4, h: 1.75, a: 0.85 }, { d: 8.2, h: 2.7, a: 0.9 }, { hood: 1 }, { cockpit: 1 }], cp = new THREE.Vector3(), ct = new THREE.Vector3(), dirv = new THREE.Vector3(0, 0, 1), tmp = new THREE.Vector3(), up = new THREE.Vector3(); let fov = 62, shake = 0, sq = 0, roll = 0, pushy = 0, ax = 0, lv = 0, hitFx = 0;
function camera(dt, t) {
  if (!me) { if (stage) { const a = still ? 0.7 : 0.7 + t * 0.12, b = stageCar.cur; ct.set(b.x, b.y + 0.62, b.z); cam.position.set(b.x + Math.sin(a) * 6.1, b.y + 1.45, b.z + Math.cos(a) * 6.1); cam.up.set(0, 1, 0); cam.lookAt(ct); if (innerWidth > 900) cam.translateX(-1.35); cam.fov = 40; cam.updateProjectionMatrix(); } return; }
  const v = me.v, V = VIEWS[view], b = me.model.tpl.box, sp = me.speed, q = me.model.root.quaternion, k = clamp(sp / 85, 0, 1.1); 
  const acc = dt > 0 ? clamp((me.fwd - lv) / dt, -20, 14) : 0; lv = me.fwd; ax += (acc - ax) * Math.min(1, dt * 5); shake = Math.max(0, shake - dt * 2.6); sq += dt * (18 + sp * 0.5);
  const rough = me.air ? 0 : me.surf.reduce((s, x) => s + [0, 0.5, 0.7, 1][x], 0) / 4 * Math.min(1, sp / 18), am = still ? 0 : (shake * 0.05 + rough * 0.012 + k * k * 0.0012) * (V.cockpit ? 0.12 : V.hood ? 0.4 : 1), nx = (Math.sin(sq * 2.1) + Math.sin(sq * 3.7)) * am, ny = (Math.sin(sq * 2.9 + 1) + Math.cos(sq * 4.3)) * am;
  let f;
  if (V.hood || V.cockpit) {
    tmp.set(...(V.cockpit ? me.spec.eye : [0, b.y0 + (b.y1 - b.y0) * 0.76, b.z1 * 0.42])).applyQuaternion(q); cam.position.set(v.x, v.y, v.z).add(tmp); up.set(0, 1, 0).applyQuaternion(q); tmp.set((V.cockpit ? -0.02 : 0) - Math.sin(v.steer) * (V.cockpit ? 0.55 : 0.25), (V.cockpit ? -0.13 : -0.05) - ax * 0.002, 1).applyQuaternion(q); cam.position.y += ny; cam.up.copy(up); cam.lookAt(tmp.multiplyScalar(20).add(cam.position)); f = V.cockpit ? 62 + k * 7 : 62 + k * 20;
  } else {
    // Blickrichtung zwischen Nase und Fahrtrichtung: beim Driften sieht man, wohin es geht
    tmp.set(me.fx, 0, me.fz); if (sp > 4) tmp.lerp(up.set(me.cur.vx, 0, me.cur.vz).normalize().multiplyScalar(me.fwd < -1 ? -1 : 1), clamp((sp - 4) / 14, 0, 0.62)); tmp.normalize(); if (snap) { dirv.copy(tmp); pushy = 0; roll = 0; } dirv.lerp(tmp, 1 - Math.exp(-dt * (5.5 + k * 5))).normalize();
    pushy += (clamp(ax * 0.045, -0.75, 0.5) - pushy) * Math.min(1, dt * 4); const D = V.d + pushy + k * 0.55 + b.z1 * 0.3, H = V.h - k * 0.32; roll += (clamp(-me.cur.wy * sp * 0.0011, -0.035, 0.035) - roll) * Math.min(1, dt * 4);
    // Bezugspunkt ist die Hinterachse: beim Einlenken schwenkt die Nase, das Heck bleibt im Bild stehen
    const az = me.dims.wheels.RL.z, rxx = v.x + me.fx * az, rzz = v.z + me.fz * az; cp.set(rxx - dirv.x * (D + az), v.y + H, rzz - dirv.z * (D + az)); T.locate(cp.x, cp.z, me.loc.i, L0); const lim = T.rail(L0.i, L0.q < 0 ? -1 : 1) - 0.35; if (Math.abs(L0.q) > lim) { const o = Math.sign(L0.q) * (Math.abs(L0.q) - lim); cp.x += T.TZ[L0.i] * o; cp.z -= T.TX[L0.i] * o; } cp.y = Math.max(cp.y, T.surf(L0.i, L0.q) + 0.7);
    cam.position.set(cp.x + nx, cp.y + ny, cp.z); cam.up.set(0, 1, 0); ct.set(rxx + dirv.x * (5 - az), v.y + V.a, rzz + dirv.z * (5 - az)); cam.lookAt(ct); cam.rotateZ(still ? 0 : roll); f = 56 + k * 27;
  }
  fov = snap ? f : fov + (f - fov) * Math.min(1, dt * 4); cam.fov = fov; cam.updateProjectionMatrix(); snap = false;
}
const L0 = {};
function seat() { if (me) me.model.cockpit(!!VIEWS[view].cockpit, mirrors.tex); }

/* ---------- Anzeige ---------- */
const map = $('map').getContext('2d'); let mapImg = null; const [mx0, mz0, mx1, mz1] = T.bounds, ms = 184 / Math.max(mx1 - mx0, mz1 - mz0), mp = (x, z) => [110 - (x - (mx0 + mx1) / 2) * ms, 110 - (z - (mz0 + mz1) / 2) * ms];
function minimap() {
  if (!mapImg) { mapImg = document.createElement('canvas'); mapImg.width = mapImg.height = 220; const c = mapImg.getContext('2d'); c.lineJoin = 'round'; for (const [w, s] of [[9, 'rgba(0,0,0,.65)'], [4.5, '#f3f3f5']]) { c.beginPath(); for (let i = 0; i <= T.N; i += 3) c.lineTo(...mp(T.X[i % T.N], T.Z[i % T.N])); c.closePath(); c.lineWidth = w; c.strokeStyle = s; c.stroke(); } c.fillStyle = '#f2b705'; const [x, y] = mp(T.X[0], T.Z[0]); c.fillRect(x - 6, y - 1.5, 12, 3); }
  map.clearRect(0, 0, 220, 220); map.drawImage(mapImg, 0, 0); for (const c of [...cars].sort((a) => (a === me ? 1 : -1))) { const [x, y] = mp(c.cur.x, c.cur.z); map.beginPath(); map.arc(x, y, c === me ? 7 : 5, 0, 7); map.fillStyle = c === me ? '#f2b705' : '#d2374a'; map.fill(); map.lineWidth = 2; map.strokeStyle = '#101216'; map.stroke(); }
}
let hudT = 0; const put = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
function hud(dt) { const r = clamp((me.rpm - 500) / (me.spec.rpm[1] - 500), 0, 1), rv = $('hRev'); rv.value = r; rv.classList.toggle('red', me.rpm > me.spec.up * 0.95); if ((hudT -= dt) > 0) return; hudT = 0.066; put('hSpeed', String(Math.round(Math.abs(me.fwd) * 3.6))); put('hGear', me.held ? 'N' : me.gear < 0 ? 'R' : me.gear === 0 ? 'N' : String(me.gear)); put('hPos', String(order().indexOf(me) + 1)); put('hLap', `${clamp(me.lap, 1, laps)} / ${laps}`); put('hTime', fmt(Math.max(0.001, (me.done || clock) - me.t0))); $('hTc').classList.toggle('on', me.tc < 0.8 && me.gas > 0.2); $('hAbs').classList.toggle('on', me.abs < 0.8 && me.brake > 0.2); if (W.damage) { put('hDmg', Math.round(me.dmg.total * 100) + ' %'); me.dmg.zone.forEach((z, n) => { const l = z > 0.6 ? '3' : z > 0.25 ? '2' : z > 0.02 ? '1' : '0', e = $('z' + n); if (e.dataset.l !== l) e.dataset.l = l; }); } $('hCar').toggleAttribute('hidden', !W.damage); minimap(); }

/* ---------- Speicher und Bildrate ---------- */
const gl = R.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
let mem = { tex: 0, geo: 0, rt: 0, all: 0 };
function memory() {
  const tx = new Set(), ge = new Set(); let t = 0, g = 0; world.scene.traverse((o) => { if (o.geometry) ge.add(o.geometry); for (const m of [o.material].flat()) if (m) { for (const k in m) if (m[k] && m[k].isTexture) tx.add(m[k]); if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v && v.isTexture) tx.add(v); } } });
  tx.forEach((x) => { const i = x.image; if (i && i.width) t += i.width * i.height * 4 * 1.33; }); t += 1024 * 1024 * 4 * 1.33 * 7; ge.forEach((x) => { for (const k in x.attributes) g += x.attributes[k].array.byteLength; if (x.index) g += x.index.array.byteLength; });
  const M = 1 / 1048576; mem = { tex: t * M, geo: g * M, rt: (post.bytes() + mirrors.bytes + Q.shadow * Q.shadow * 8 + world.farBytes) * M }; mem.all = mem.tex + mem.geo + mem.rt; return mem;
}
let scale = Q.scale, win = { t: 0, n: 0, max: 0, cpu: 0 }, fps = 0, low = 0, cpu = 0, bestFps = 0, slow = 0, lastRep = -1e9;
function size() { const p = Math.min(devicePixelRatio || 1, Q.px) * scale, w = Math.max(320, Math.round(innerWidth * p)), h = Math.max(200, Math.round(innerHeight * p)); if (canvas.width !== w || canvas.height !== h) R.setSize(w, h, false); post.size(w, h); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', () => post && size());
function watch(dt, ms) {
  win.t += dt; win.n++; win.max = Math.max(win.max, dt); win.cpu += ms; if (raceLog && state === 'race' && clock > 0) raceLog.fr.push(Math.round(dt * 1e4) / 10); if (raceLog && raceLog.fr.length > 40000) raceLog.fr.splice(0, 20000); if (win.t < 1) return;
  fps = win.n / win.t; low = 1 / win.max; cpu = win.cpu / win.n; win = { t: 0, n: 0, max: 0, cpu: 0 }; memory(); if (state !== 'race' || document.hidden) return; bestFps = Math.max(bestFps, fps);
  // Auflösung nachführen: lieber etwas weicher als ruckeln, bei Luft langsam wieder hoch
  slow = fps < 50 && cpu < 12 ? slow + 1 : 0; if (slow >= 2 && scale > 0.55) { scale = Math.max(0.55, scale - 0.1); slow = 0; size(); } else if (fps > 58 && scale < Q.scale && Math.random() < 0.12) { scale = Math.min(Q.scale, scale + 0.05); size(); }
  if (fps < 20 && fps < bestFps * 0.5 && performance.now() - lastRep > 20000) { lastRep = performance.now(); report('drop', { fps: +fps.toFixed(1), best: +bestFps.toFixed(1), ...summary() }); }
}
const pct = (a, p) => { const s = [...a].sort((x, y) => y - x); return s.length ? +(1000 / s[Math.floor(s.length * p)]).toFixed(1) : 0; };
function summary() { const i = R.info, f = raceLog ? raceLog.fr : [], h = performance.memory; return { avg: f.length ? +(1000 * f.length / f.reduce((a, b) => a + b, 0)).toFixed(1) : 0, low1: pct(f, 0.01), worst: f.length ? Math.max(...f.slice(5)) : 0, cpu: +cpu.toFixed(2), w: canvas.width, h: canvas.height, scale: +scale.toFixed(2), gfx, mem: Math.round(mem.all), geo: i.memory.geometries, tex: i.memory.textures, calls, tris, heap: h ? Math.round(h.usedJSHeapSize / 1048576) : 0, phys: Math.round(W.free() / 1024), cars: cars.length, car: pick, clock: Math.round(clock), gpu }; }
function report(kind, d) { const b = JSON.stringify({ kind, ...d }); console.info('perf ' + b); if (!P.has('nolog')) fetch('perf', { method: 'POST', body: b }).catch(() => {}); }
let calls = 0, tris = 0, dbgT = 0;
function debug(dt) { if ($('debug').hidden || (dbgT -= dt) > 0) return; dbgT = 0.3; const m = mem, h = performance.memory; $('debug').textContent = `${fps.toFixed(0)} fps, lowest ${low.toFixed(0)}, script ${cpu.toFixed(1)} ms\n${canvas.width} x ${canvas.height} (${Math.round(scale * 100)} %), ${calls} draw calls, ${(tris / 1e6).toFixed(2)} M triangles\nGraphics memory about ${m.all.toFixed(0)} of ${BUDGET} MB (textures ${m.tex.toFixed(0)}, models ${m.geo.toFixed(0)}, buffers ${m.rt.toFixed(0)})\nObjects: ${R.info.memory.geometries} models, ${R.info.memory.textures} textures${h ? ', heap ' + Math.round(h.usedJSHeapSize / 1048576) + ' MB' : ''}\n${gpu}` + (me ? `\nrpm ${me.rpm.toFixed(0)}, slip ${me.slip.map((x) => x.toFixed(2)).join(' ')}, drift ${(me.beta * 57.3).toFixed(0)}, off ${me.loc.q.toFixed(1)} m` : ''); }

/* ---------- Bildschleife ---------- */
let lastT = 0, scr = 0;
function frame(now) {
  requestAnimationFrame(frame); if (lost) return; const raw = Math.min(0.25, (now - lastT) / 1000) || 0.016; lastT = now; tickFrame(Math.min(raw, 0.1), now / 1000, raw);
}
const GLASS = ['#cfe3e6', '#9fb8bc'], BITS = ['#15161a', '#1d1e22', '#8b9095'], cw = new THREE.Vector3();
// Treffer aus der Physik sichtbar machen: Delle, Splitter, Funken, abfallende Teile
function crashes() {
  for (const h of W.dents) {
    const c = h.car, m = c.model, s = c.cur, q = m.root.quaternion.set(s.qx, s.qy, s.qz, s.qw); m.root.position.set(s.x, s.y, s.z); cw.set(h.x, h.y, h.z).applyQuaternion(q).add(m.root.position);
    if (audio) audio.crash(h, c === me ? 0 : cw.distanceTo(cam.position), c === me); if (!W.damage) continue; m.dent(h);
    const near = cw.distanceTo(cam.position) < 160; if (near && h.dv > 3) debris.shards(cw.x, cw.y, cw.z, s.vx, s.vy, s.vz, Math.min(34, Math.round((h.dv - 2) * 2.2)), [m.color, ...BITS, ...(h.dv > 7 ? GLASS : [])]);
    if (near) fx.sparks(cw.x, cw.y, cw.z, s.vx, 0, s.vz, Math.min(40, Math.round(h.dv * 2)));
    const fr = h.nz < -0.5 && h.z > 0, re = h.nz > 0.5 && h.z < 0; if ((fr || re) && (h.dv > 8.5 || c.dmg.zone[fr ? 0 : 1] > 0.6)) { const b = m.bumper(fr); if (b) debris.big(b[0], [s.vx * 0.7, 2.2, s.vz * 0.7], [Math.random() * 4 - 2, Math.random() * 3 - 1.5, Math.random() * 4 - 2], 0.16, b[1]); }
    if (h.lost >= 0) { const w = m.wheel(h.lost), k = h.lost % 2 ? 1 : -1; if (w) debris.big(w[0], [s.vx * 0.85 + c.rx * k * 3, 3.4, s.vz * 0.85 + c.rz * k * 3], [3, 2, 3], w[2], w[1], true); }
  }
  W.dents.length = 0;
}
function tickFrame(dt, t, raw) {
  const t0 = performance.now(); let hv = 0, slide = 0;
  if (state === 'race') { if (!me.done && !auto) input(me, dt); }
  W.step(dt, (d) => { if (state !== 'race') return; rules(d); for (const c of cars) if (c !== me || c.done || auto) c.ai(d, cars); });
  if (state === 'race') {
    for (const h of W.hits) { const n = h.a === me || h.b === me; if (n) { hv = Math.max(hv, h.v); slide = Math.max(slide, h.slide); } if (!h.soft && (h.v > 1.6 || h.slide > 9) && Math.random() < 0.5) { const o = h.a || h.b; fx.sparks(h.x, h.y, h.z, o.cur.vx, 0, o.cur.vz, Math.min(10, 1 + h.v)); } } W.hits.length = 0;
    if (hv > 1) { shake = Math.min(1.4, shake + hv * 0.12); hitFx = Math.min(1, hitFx + hv * 0.06); } hitFx = Math.max(0, hitFx - dt * 3);
    crashes(); W.eachProp(world.stack); for (const c of cars) W.view(c, c.v); me.model.root.quaternion.set(me.v.qx, me.v.qy, me.v.qz, me.v.qw);
  } else if (stageCar) { W.view(stageCar, stage.v || (stage.v = {})); }
  camera(dt, t); if (me) for (const c of cars) c.model.pose(c.v, c, cam, c === me, dt); else if (stage) stage.pose(stage.v, stageCar, cam, true, dt);
  if (me) for (const c of cars) if (c === me || c.model.root.position.distanceTo(cam.position) < 90) fx.car(c, c.v, dt, c.id + '_');
  if (dbgEye && me) { const q = me.model.root.quaternion; cam.position.set(...dbgEye).applyQuaternion(q).add(me.model.root.position); cam.up.set(0, 1, 0); cam.lookAt(me.v.x, me.v.y + 0.5, me.v.z); }
  cam.updateMatrixWorld(); debris.update(dt); fx.update(dt, canvas.height, cam); tmp.copy(cam.position).addScaledVector(dirF(), 34); world.update(dt, cam, tmp); R.info.reset();
  if (!dbgSkip && me && VIEWS[view].cockpit) mirrors.render(me.model); if (!dbgSkip) post.render(world.scene, cam, me ? cars.map((c) => c.model) : stage ? [stage] : [], dt, still ? 0 : hitFx); calls = R.info.render.calls; tris = R.info.render.triangles;
  if (me) { hud(dt); if (audio) { audio.cars(cars, me, cam, dt); if (hv > 0) audio.hit(hv, slide); else audio.quiet(); } } debug(dt); watch(raw || dt, performance.now() - t0);
}
const df = new THREE.Vector3(), dirF = () => { cam.getWorldDirection(df); df.y = 0; return df.normalize(); };
const auto = P.has('auto'); let dbgSkip = false, dbgEye = null;

/* ---------- Laden ---------- */
(async () => {
  try {
    buildMenu(); J = await initJolt({ locateFile: (f) => 'vendor/' + f }); W = createPhysics(J, T); say('Building the track');
    world = await createWorld(R, T, ideal(T, SPECS.sf90), Q); post = createPost(R, { ...Q, blur: $('blur').value / 60 }); fx = createFx(world.scene); debris = createDebris(world.scene, T); mirrors = createMirrors(R, world.scene, Q.mirror); size(); state = 'menu'; say('Loading cars'); await Promise.all(Object.keys(SPECS).map(load)); await show();
    say('Preparing graphics'); camera(0, 0); await R.compileAsync(world.scene, cam); $('go').disabled = false; $('go').textContent = 'Start race'; say('Ready'); if (P.has('manual')) { size(); } else requestAnimationFrame(frame); if (P.has('go')) start();
  } catch (e) { console.error(e); say('Could not start: ' + e.message); }
})();
$('menu').addEventListener('submit', (e) => { e.preventDefault(); start(); });
$('gfx').addEventListener('change', () => { store.set('gfx', $('gfx').value); location.reload(); });
$('vol').addEventListener('input', () => { if (audio) audio.volume($('vol').value / 100); });
addEventListener('pagehide', () => { if (state === 'race') report('race', summary()); });
window.__race = { skip: (v) => { dbgSkip = v; }, eye: (v) => { dbgEye = v; }, get me() { return me; }, get cars() { return cars; }, get state() { return state; }, get clock() { return clock; }, W, T, R, cam, THREE, SUN, HALF, step: tickFrame, summary, memory, start, menu, view: (n) => { view = n; seat(); snap = true; post.cut(); }, get world() { return world; }, get phys() { return W; }, get audio() { return audio; }, get debris() { return debris; }, crashes };

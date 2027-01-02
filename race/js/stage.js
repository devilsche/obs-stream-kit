/* Race – 3D-Teil der OBS-Übertragung (stage.html). Baut dieselbe Welt wie das Spiel auf, alle Autos gehören fremden Rechnern (netphys.js),
 * die Kamera führt die Regie (director.js). Kennt weder Verbindung noch Anzeigen: race/js/live.js füttert ihn über window.__stage.
 *   __stage.ready                     Promise, erfüllt nach dem Laden der Strecke
 *   .begin(race, { now, startAt, rows, host })   Rennen laden und zeigen; now() = Server-Uhr, startAt() = Startzeit | null, rows() = Stand (live-model.js)
 *   .states(ts, liste) · .own(liste) · .dent(m) · .lap(m) · .zone(ev) · .gift(ev) · .podium(liste) (Siegerehrung, bis end()) · .end() · .free() · .onshot(f)   f({ slot, kind }) bei jedem Schnitt · .onlost(f)
 * Adresse: gfx=low|mid|high, sound=0|1, volume=0..1, cam=auto|leader|host, view=tv|top|film, side=0..0.3 (film: Auto rückt nach rechts), track=<id> (eine Bühne kennt nur ihre Strecke; live.js baut für eine andere eine neue) */
import * as THREE from 'three';
import initJolt from '../vendor/jolt-physics.wasm.js';
import { $, P, bus } from './core.js';
import { build } from './track.js';
import { createWorld as createPhysics } from './physics.js';
import { createWorld } from './world.js';
import { ideal } from './ai.js';
import { SPECS } from './specs.js';
import { createPost, settle } from './post.js';
import { createFx } from './fx.js';
import { createAudio } from './audio.js';
import { createDebris } from './damage.js';
import { createTags } from './tags.js';
import { createRace } from './race.js';
import { createSync } from './netphys.js';
import { createDirector } from './director.js';
import { dismiss, lineup, shot, warm as figures } from './podium.js';
import { ZONED } from './zone.js';
import * as GA from './garage.js';
import { cab } from './dustfree.js';
import { createMirrors } from './dash.js';
import { setWindow } from './cablight.js';

const GFX = {   // wie GFX in main.js, Spiegel klein und nur in der Cockpit-Einstellung; das Bild ist nie größer als die Quelle
  low: { shadow: 1024, far: 2048, trees: 13, grass: false, msaa: 0, bloom: false, blurSamples: 6, scale: 0.8 },
  mid: { shadow: 2048, far: 3072, trees: 10, grass: true, msaa: 2, bloom: true, blurSamples: 8, mirror: 512, scale: 1 },
  high: { shadow: 3072, far: 4096, trees: 8, grass: true, msaa: 4, bloom: true, blurSamples: 12, mirror: 768, scale: 1 }
}, Q = GFX[P.get('gfx')] || GFX.mid, vol = Math.min(1, Math.max(0, +P.get('volume') || 0.5)), loud = P.get('sound') === '1';
const canvas = $('view'), R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.info.autoReset = false; R.toneMapping = THREE.NoToneMapping;
const T = build(P.get('track') || undefined), cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.3, 5000), tmp = new THREE.Vector3(), cw = new THREE.Vector3(), eye = { position: new THREE.Vector3() };
let W, world, post, mirrors = null, fx, debris, tags, race, D, S = null, audio = null, on = false, dead = false, link = null, own = [], wait = [], run = 0, scale = Q.scale, onshot = null, onlost = null, shown = null, pod = null, manual = P.has('manual'), slow = { t: 0, n: 0, bad: 0, good: 0, back: 4, wait: 0, up: 99 }, meter = null;

canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (dead) return; on = false; dead = true; if (onlost) onlost(); });
function size() { if (!innerWidth || !innerHeight || !post) return; const w = Math.max(320, Math.round(innerWidth * scale)), h = Math.max(180, Math.round(innerHeight * scale)); if (canvas.width !== w || canvas.height !== h) R.setSize(w, h, false); post.size(w, h); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); tags.size(); D.resize(cam.aspect); }
addEventListener('resize', size);
const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });

const ready = (async () => {
  if (loud) for (const f of ['car-race-sound', 'car-engine-audio', 'car-drive-sounds']) await script(`js/${f}.js`).catch(() => console.warn('Klang fehlt:', f));
  const scan = GA.scan(); W = createPhysics(await initJolt({ locateFile: (f) => 'vendor/' + f }), T); post = createPost(R, { ...Q, blur: 0.55 }); world = await createWorld(R, T, ideal(T, SPECS.sf90), { ...Q, px: 1 });
  await settle(R); post.look(world); fx = createFx(world.scene, T, world.air && world.SUN); debris = createDebris(world.scene, T); race = createRace({ T, W, world, fx, debris, R }); tags = createTags(T); D = mirrors = Q.mirror ? createMirrors(R, world.scene, Q.mirror) : null; D = createDirector({ T, scene: world.scene, cam, mirror: mirrors?.tex, mode: P.get('cam') || 'auto', view: P.get('view') || 'tv', side: Math.min(0.3, Math.max(0, +P.get('side') || 0)) });
  if (!await scan) throw new Error('no vehicles found'); size(); if (!manual) requestAnimationFrame(frame);
})();
ready.catch((e) => console.error('Übertragung:', e));

// Alles einmal unsichtbar übersetzen, von außen und mit eingeblendetem Cockpit; sonst stockt das Bild beim ersten Schnitt ins Auto
async function prime() { const l = race.cars.map((c) => c.model); l.forEach((m) => m.cockpit(true, mirrors?.tex)); try { await post.warm(world.scene, cam); } finally { l.forEach((m) => m.cockpit(false, mirrors?.tex)); } await post.warm(world.scene, cam); }
async function begin(r, o) {
  if (r.track && r.track !== T.id) throw new Error('stage shows another track'); const n = ++run; await ready; await probe; if (n !== run || dead) throw new Error('superseded'); stop(); link = o; own = r.own; wait = []; world.ads.refresh();
  figures(); const list = await race.begin({ cls: r.cls, laps: r.laps, damage: r.damage, zone: r.zone || false, arms: r.arms ? { start: r.arms, log: r.armLog || [], send() {} } : null, gifts: r.gifts ? { log: r.gifts } : null, net: true, clock: () => { const a = o.startAt(); return a === null ? -9 : (S ? S.time : o.now()) - a; },
    cars: r.cars.map((c) => ({ id: c.car, slot: c.slot, color: SPECS[c.car]?.colors[c.color] || '#888888', mine: false, remote: true, name: c.name, skill: c.skill, uid: c.uid, who: c.who, outfit: c.outfit, stick: c.stick, deco: c.deco || undefined, tyre: c.tyre })) });
  if (n !== run || dead) { race.end(); throw new Error('superseded'); }
  S = createSync({ W, T, now: o.now, states() {}, send() {} }); S.attach(list); S.owners(own, '-view-'); for (const [f, ...a] of wait) S[f](...a); wait = []; D.start(list); race.cars.forEach((c) => c.model.spare()); await prime(); if (n !== run || dead) throw new Error('superseded');
  if (loud && audio === null) audio = createAudio(vol, { T }) || false; if (audio) { audio.resume(); if (r.arms) sound(() => audio.arms()); else if (r.zone && r.cls === ZONED) sound(() => audio.airdrop()); } post.cut(); race.rewind(); slow = { t: 0, n: 0, bad: 0 }; meter = { id: r.race_id, t: 0, n: 0, low: 0, worst: 0, from: scale }; shown = null; on = true;
}
// Solange der Raum offen ist: Fahrzeuge der Klasse schon laden und einmal unsichtbar aufstellen. Das Übersetzen der Shader dauert beim ersten
// Mal am längsten; danach steht das Bild rechtzeitig zur Startampel. begin() wartet, bis die Probe fertig ist
let probe = Promise.resolve();
function warm(cls) {
  const n = run; return probe = probe.then(async () => {
    await ready; const free1 = () => n === run && !on && !dead && !link, ids = GA.cars(cls); for (const id of ids) if (free1()) await GA.take(id); if (!free1() || !ids.length) return;
    try { await race.begin({ cls, laps: 1, damage: 0, net: true, clock: () => -9, cars: ids.map((id, k) => ({ id, slot: k, color: SPECS[id].colors[0], mine: false, remote: true, name: '', skill: 0.6, uid: 'warm' + k, who: k % 3 === 1 ? 'man' : k % 3 ? 'woman' : GA.homeCrew(cls) })) }); race.cars.forEach((c) => c.model.spare()); await prime(); } finally { race.end(); }
  }).catch((e) => console.warn('Vorladen:', e.message));
}
const feed = (f, ...a) => { if (S) S[f](...a); else if (f !== 'push') wait.push([f, ...a]); };
let deaf = false; const sound = (f) => { if (!audio) return; try { f(); } catch (e) { if (!deaf) console.error('Klang:', e); deaf = true; } };
bus.on('arms', (e) => { if (e.k === 'shot' && on && (e.hit || e.at)) { const q = e.hit ? e.hit.cur : e.at, d = Math.hypot(q.x - cam.position.x, q.y - cam.position.y, q.z - cam.position.z); if (d < 90) sound(() => audio.struck(e.hit ? 'car' : e.at.mat, q, d)); } const o = e.c || e, p = o.cur || o, k = { shot: 'mg', rocket: 'whoosh', boom: 'burst' }[e.k]; if (k && on) sound(() => audio.arm(k, p, Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z))); });
bus.on('zone', (e, old) => { if (e.k === 'boom' && !old && on) { fx.blast.boom(e.x, e.y + 0.3, e.z, 1.35, { crater: true, torn: true }); fx.wipe(e.x, e.z, e.r * 1.5); } }); bus.on('count', () => sound(() => audio.beep())); bus.on('go', () => sound(() => audio.go()));

function stop() { on = false; pod = null; dismiss(); sound(() => audio.stop()); D.stop(); if (S) { S.detach(); S = null; } race.end(); fx.clear(); debris.clear(); tags.clear(); link = null; }
function free() { run++; if (!dead && post) stop(); dead = true; on = false; if (audio && audio.ctx) audio.ctx.close().catch(() => {}); R.dispose(); R.forceContextLoss(); }

// Treffer sichtbar machen: Delle, Splitter, Funken, abfallende Teile (wie crashes() in main.js)
const GLASS = ['#cfe3e6', '#9fb8bc'], BITS = ['#15161a', '#1d1e22', '#8b9095'];
function crashes() {
  for (const h of W.dents) {
    const c = h.car, m = c.model; if (!m) continue; const s = c.cur; m.root.quaternion.set(s.qx, s.qy, s.qz, s.qw); m.root.position.set(s.x, s.y, s.z); cw.set(h.x, h.y, h.z).applyQuaternion(m.root.quaternion).add(m.root.position); sound(() => audio.crash(h, cw.distanceTo(cam.position), false)); if (h.dv > 5) D.note('crash', c.slot, h.dv); if (!W.damage) continue; m.dent(h);
    const near = cw.distanceTo(cam.position) < 170; if (near && h.dv > 3) debris.shards(cw.x, cw.y, cw.z, s.vx, s.vy, s.vz, Math.min(34, Math.round((h.dv - 2) * 2.2)), [m.color, ...BITS, ...(h.dv > 7 ? GLASS : [])]); if (near) fx.sparks(cw.x, cw.y, cw.z, s.vx, 0, s.vz, Math.min(40, Math.round(h.dv * 2)));
    const fr = h.nz < -0.5 && h.z > 0, re = h.nz > 0.5 && h.z < 0; if ((fr || re) && (h.dv > 8.5 || c.dmg.zone[fr ? 0 : 1] > 0.6)) { const b = m.bumper(fr); if (b) debris.big(b[0], [s.vx * 0.7, 2.2, s.vz * 0.7], [Math.random() * 4 - 2, Math.random() * 3 - 1.5, Math.random() * 4 - 2], 0.16, b[1]); }
    if (h.lost >= 0) { const w = m.wheel(h.lost), k = h.lost % 2 ? 1 : -1; if (w) debris.big(w[0], [s.vx * 0.85 + c.rx * k * 3, 3.4, s.vz * 0.85 + c.rz * k * 3], [3, 2, 3], w[2], w[1], true); }
  }
  W.dents.length = 0;
}

// Siegerehrung: die Autos gehören ab jetzt diesem Bild, die Regie macht Pause. → ob es etwas zu zeigen gibt
function podium(top) {
  const l = top.map((r) => race.cars.find((c) => c.uid === r.uid)); if (!on || !l.length || l.some((c) => !c)) return false; D.stop(); if (S) { S.detach(); S = null; } pod = { t: 0, cut: true, car: l[0], spot: lineup({ T, cars: race.cars, top: l }), focus: new THREE.Vector3() }; fx.clear(); debris.clear(); return true;
}
function honour(dt) { const cut = pod.cut; pod.cut = false; if (!cut) pod.t += dt; shot({ T, cam, spot: pod.spot, t: pod.t, low: +P.get('side') > 0 }); return { cut, car: pod.car, kind: 'podium', zoom: 0.6, focus: pod.focus.set(pod.car.v.x, pod.car.v.y, pod.car.v.z) }; }
let lastT = 0; function frame(now) { if (dead) return; requestAnimationFrame(frame); const raw = Math.min(0.25, (now - lastT) / 1000) || 0.016; lastT = now; if (!on) return; tick(Math.min(raw, 0.1)); watch(raw); }
// Zu langsam für die Grafik: lieber weicher als ruckelnd. OBS zeigt 60 Bilder, schon 45 sieht man; das Spiel nebenan rechnet auf derselben Karte.
// Die Bildrate springt oft erst nach der zweiten Stufe (60 oder 30, dazwischen nichts). Bringen beide nichts (Quelle in OBS auf 30 Bilder gestellt, Prozessor am Anschlag), gehen sie zurück und es bleibt dabei.
// Läuft es wieder rund, kommt die Auflösung stufenweise zurück; hält eine Stufe nicht, wartet der nächste Versuch doppelt so lang.
function watch(dt) {
  if (race.clock > 0 && !pod) { meter.t += dt; meter.n++; if (dt > 1 / 40) meter.low++; meter.worst = Math.max(meter.worst, dt); }
  slow.t += dt; slow.n++; if (slow.t < 2) return; const fps = slow.n / slow.t; slow.t = slow.n = 0; if (slow.stop && fps >= 24) return;
  const w = slow.was; if (w && fps > w.fps * 1.04) slow.was = null; else if (w && w.n > 1 && w.fps >= 24) { scale = w.scale; slow.was = null; slow.stop = true; size(); return; }
  slow.up += 2; slow.wait -= 2; slow.good = fps > 57 ? slow.good + 1 : 0; if (slow.good >= 3 && scale < Q.scale && slow.wait <= 0) { slow.good = 0; slow.up = 0; slow.was = null; scale = Math.min(Q.scale, scale + 0.15); size(); return; } if (slow.up > 60 && scale >= Q.scale) slow.back = 4;
  slow.bad = fps < 50 ? slow.bad + 1 : 0; if (slow.bad >= (slow.was ? 1 : 2) && scale > 0.5) { slow.bad = 0; slow.was ||= { fps, scale, n: 0 }; slow.was.n++; if (slow.up < 16) slow.back = Math.min(60, slow.back * 2); slow.wait = slow.back; scale = Math.max(0.5, scale - 0.15); size(); }
}
function tick(dt) {
  const cars = race.cars; race.before(dt); W.step(dt, (d) => { if (!pod) race.step(d); }); race.after();
  for (const h of W.hits) if (!h.soft && (h.v > 1.6 || h.slide > 9) && Math.random() < 0.5) { const o = h.a || h.b; fx.sparks(h.x, h.y, h.z, o.cur.vx, 0, o.cur.vz, Math.min(10, 1 + h.v)); } W.hits.length = 0; crashes(); W.eachProp(world.stack);
  for (const c of cars) { W.view(c, c.v); c.model.root.position.set(c.v.x, c.v.y, c.v.z); c.model.root.quaternion.set(c.v.qx, c.v.qy, c.v.qz, c.v.qw); }
  const rows = link.rows(), goal = race.opt.laps * T.length; if (rows[0]) rows[0].goal = goal; const o = pod ? honour(dt) : D.update(dt, race.clock, rows, link.host()); if (!o) return; if (o.cut) post.cut(); if (onshot && (o.cut || shown !== o.car.slot)) { shown = o.car.slot; onshot({ slot: o.car.slot, kind: o.kind }); }
  // Detailstufe nach Größe im Bild statt nach Entfernung: die Streckenkameras zoomen stark
  for (const c of cars) { const p = c.model.root.position; eye.position.copy(cam.position).sub(p).multiplyScalar(Math.min(1, o.zoom)).add(p); c.model.pose(c.v, c, eye, (o.kind === 'hood' || o.inside) && c === o.car, dt); if (p.distanceTo(eye.position) < 90) fx.car(c, c.v, dt, c.id + '_'); }
  race.showArms(dt, cam, o.car); race.show(dt, cam); cam.updateMatrixWorld(); debris.update(dt); cab(o.car.v, o.car.dims.box, o.inside ? o.car.spec.airy : 0); setWindow(o.car.model.root, o.inside ? (T.tunnel && T.under(o.car.loc.i) ? 0.12 : 1) : 0); if (o.inside && mirrors) mirrors.render(o.car.model); post.opts.sharp = !!o.inside; fx.update(dt, canvas.height, cam, cars); world.update(dt, cam, o.focus); world.beams(cars, cam); if (world.show) post.storm(world.show(dt, { cars, me: o.car, clock: race.clock, net: true, storm: !pod, war: !pod, cam, zone: race.zone }), dt); post.eye(world.eye()); R.info.reset(); const by = (c) => c.model.root.position.distanceToSquared(o.car.model.root.position);
  post.render(world.scene, cam, [...cars].sort((a, b) => by(a) - by(b)).map((c) => c.model), dt, 0); tags.draw(cars, o.car, cam, !['grid', 'lights', 'podium'].includes(o.kind), ['top', 'film', 'bird'].includes(o.kind)); sound(() => { audio.cars(cars, o.car, cam, dt, !!o.inside); audio.show(world.show, cam, o.car, dt); audio.quiet(); });
}

window.__stage = {
  ready, begin, warm, podium, free, end: () => { run++; if (!dead && post) stop(); }, states: (ts, l) => feed('push', ts, l), dent: (m) => feed('dent', m), own: (l) => { own = l; if (S) S.owners(l, '-view-'); },
  arm: (m) => { if (race?.arms) race.arms.on(m); },
  gift: (ev) => { if (race?.gifts) race.gifts.on(ev); },
  zone: (ev) => { if (race?.zone) race.zone.on(ev); },
  lap: (m) => { const c = S && S.car(m.slot); if (c && m.finish) c.done = m.finish; }, onshot: (f) => { onshot = f; }, onlost: (f) => { onlost = f; }, get on() { return on; }, get scale() { return scale; },
  // Bildrate der letzten Übertragung: Mittel, Anteil der Bilder über 25 ms (%), längstes Bild (ms)
  get perf() { return meter && meter.t > 5 ? { avg: +(meter.n / meter.t).toFixed(1), slow: +(100 * meter.low / meter.n).toFixed(1), worst: Math.round(meter.worst * 1000), w: canvas.width, h: canvas.height, from: meter.from, scale: +scale.toFixed(2), cars: race.cars.length } : null; }, get meterId() { return meter && meter.id; }, get info() { return { geo: R.info.memory.geometries, tex: R.info.memory.textures, calls: R.info.render.calls }; },
  // Zugriff für Prüfläufe
  test: { get D() { return D; }, get race() { return race; }, get S() { return S; }, get world() { return world; }, get post() { return post; }, get W() { return W; }, cam, R, T, THREE, tick, stop: (v) => { on = !v; } }
};

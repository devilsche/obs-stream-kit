/* Race – Ablauf: laden, Menü, Rennen, Bildschleife. Die Teile liegen in eigenen Dateien:
 *   core (Kleinzeug, Ereignisse) · track, tracks/ (Strecken), trackpick (Auswahl) · garage (Klassen, Modelle, Fahrer) · menu (Menü, Pause, Ergebnis) · race (Regeln) · ai · camera · input · hud · perf
 *   world, track, physics, cars, driver, dash, damage, fx, post, audio
 * `game` am Ende ist die Schnittstelle für den Mehrspieler (lobby.js, net.js). */
import * as THREE from 'three';
import initJolt from '../vendor/jolt-physics.wasm.js';
import { $, P, bus, clamp, fmt, nth, still, store } from './core.js';
import { build, HALF, known } from './track.js';
import { createTrackPick, facts, reload } from './trackpick.js';
import { createPlate } from './plate.js';
import { splash } from './splash.js';
import { createWorld as createPhysics } from './physics.js';
import { createWorld } from './world.js';
import { ideal } from './ai.js';
import { SPECS } from './specs.js';
import { make } from './cars.js';
import { createPost, settle } from './post.js';
import { createFx } from './fx.js';
import { createAudio } from './audio.js';
import { createGuide } from './guide.js';
import { createDebris } from './damage.js';
import { createMirrors } from './dash.js';
import { createCamera } from './camera.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createTags } from './tags.js';
import { fresh } from './paint.js';
import { createPerf } from './perf.js';
import { createPlace } from './place.js';
import { createMenu } from './menu.js';
import { createViewer } from './viewer.js';
import { createRace } from './race.js';
import { createTv } from './tv.js';
import { ZONED } from './zone.js';
import { GIFTS } from './gifts.js';
import * as GA from './garage.js';
import { cab } from './dustfree.js';
import { setWindow } from './cablight.js';

const GFX = {
  low: { mirror: 512, shadow: 1024, far: 2048, trees: 13, grass: false, msaa: 0, bloom: false, blurSamples: 6, px: 1, scale: 0.8, models: 3 },
  mid: { mirror: 768, shadow: 2048, far: 3072, trees: 10, grass: true, msaa: 2, bloom: true, blurSamples: 8, px: 1, scale: 1, models: 4 },
  high: { mirror: 1024, shadow: 3072, far: 4096, trees: 8, grass: true, msaa: 4, bloom: true, blurSamples: 12, px: 1.5, scale: 1, models: 6 }
};
const want = P.get('gfx') || store.get('gfx', 'high'), gfx = want in GFX ? want : 'high', Q = GFX[gfx], auto = P.has('auto');
const NAMES = ['Lena Brandt', 'Marco Vitti', 'Jonas Falk', 'Aiko Mori', 'Tom Hale', 'Sofia Lund', 'Pavel Novak', 'Emma Clarke'], WOMEN = /^(Lena|Aiko|Sofia|Emma) /;
$('gfx').value = gfx;

const canvas = $('view'), R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
// gleich zu Beginn fragen: später wartet die Antwort auf alle Shader, die schon bestellt sind
const gpu = (() => { const gl = R.getContext(), d = gl.getExtension('WEBGL_debug_renderer_info'); return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'unknown'; })();
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.info.autoReset = false; R.toneMapping = THREE.NoToneMapping;
const cam = new THREE.PerspectiveCamera(60, 1, 0.12, 5000), trackId = [P.get('track'), store.get('track', 'forest')].find((x) => x && known(x)) || 'forest', T = build(trackId), picker = createTrackPick({ T, change: (t) => { rows(t); menu.course(t); plate?.set(t === T ? null : t, R); } });
let plate = null;
let oiled = false, viewer = null, world, post, fx, debris, guide, mirrors, W, view, race, hud, tags, perf, audio = null, lost = false, state = 'load', me = null, tail = 0, tv = null, own = null;   // own = eigene Kamera vor dem Ziel
// Ladeanzeige in der Mitte: wait(Text, 0…1) – ohne Zahl läuft der Balken unbestimmt, wait('') blendet aus; zurück läuft er beim Laden der Seite nie
const wait = (t, k) => { const b = $('waitBar'); $('wait').hidden = !t; if (t) $('waitT').textContent = t; if (!t || k === undefined) b.removeAttribute('value'); else { b.value = Math.max(b.value, k); if (splash.on && state === 'load') splash.bar(b.value * 0.7); } };
const say = (t) => { $('state').textContent = t; }, setState = (s) => { if (s === state) return; state = s; bus.emit('state', s); };
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; if (perf) perf.report('context-lost', {}); if (state !== 'load' && state !== 'wait') dead(); });
// Grafik weg: alles anhalten, der große Knopf lädt die Seite neu
function dead() { quiet(false); if (race) race.end(); me = null; hush(); setState('lost'); menu.closePause(); menu.open(); $('hud').hidden = true; splash.hide(); menu.busy(''); wait(''); say('The graphics driver stopped. Reload the page to continue.'); const b = $('go'); b.type = 'button'; b.textContent = 'Reload page'; b.onclick = () => location.reload(); b.focus(); }

/* ---------- Menü und Ausstellung ---------- */
const menu = createMenu({ track: T.id, course: T, start: () => start(), show: () => show(), paint: (c) => { if (stage) { stage.setColor(c); show(); } }, volume: (v) => { if (audio) audio.volume(v); }, blur: (v) => { if (view) view.blur(v); }, resume, restart: () => again(), leave });
const place = createPlace((at) => world?.ads.refresh(at));
let stage = null, stageCar = null, shows = 0, showing = null;
// Gleiches Auto: Modell stehen lassen, nur Lack, Fahrer, Aufkleber und Design tauschen (garage.js board)
async function show() {
  if (state !== 'menu') return; const n = ++shows, o = menu.choice(), spec = SPECS[o.id]; if (viewer) viewer.choose(o.id); let tpl; loading();
  try { [tpl] = await Promise.all([GA.take(o.id), GA.crewReady(o)]); } catch (e) { console.warn('Modell fehlt:', o.id, e.message); if (n === shows && state === 'menu') { loaded(); menu.ready(); say('That vehicle could not be loaded.'); } return; }
  const live = () => state === 'menu' && n === shows; if (!live()) return; const same = stage && stage.tpl === tpl, env = world.scene.environment, nice = menu.options().nice, own = spec.cls === GA.ARMED;
  if (same) { stage.setColor(o.color); race.showroom({ model: stage, dims: stageCar.dims }, nice, own); const s = stage; await GA.board(s, tpl, spec, o, 0, R, env, () => s === stage && n === shows); if (live()) loaded(); return; }
  // Neues Auto: fertig aufbauen und seine Shader im Hintergrund übersetzen, erst dann tauschen; so lange bleibt das alte stehen
  const next = make(tpl, o.color, spec), car = W.add(spec, tpl, { i: 40, q: 0.5 }), swap = () => { unstage(); stage = next; stageCar = car; car.place(4, 0.5); world.scene.add(next.root); GA.trim([o.id], 3); loaded(); }; next.spec = spec; next.v = {}; let done = false;
  try { race.showroom({ model: next, dims: car.dims }, nice, own); await GA.board(next, tpl, spec, o, 0, R, env, live); if (live() && stage) await post.ready(next.root, world.scene, cam, live); if (live()) { swap(); done = true; } } finally { if (!done) { next.free(); car.remove(); } }
}
// Balken erst, wenn es spürbar dauert
let loadT = 0; const loading = () => { clearTimeout(loadT); loadT = setTimeout(() => { if (state === 'menu' && cleanSay) { $('carload').hidden = false; wait('Loading ' + SPECS[menu.choice().id].name); say('Loading vehicle'); } }, 250); }, loaded = () => { clearTimeout(loadT); $('carload').hidden = true; if (cleanSay) { wait(''); say('Ready'); } };
function unstage() { if (stage) stage.free(); if (stageCar) stageCar.remove(); stage = stageCar = null; }
let cleanSay = false;

/* ---------- Rennen ---------- */
// Gegner: gemischte Autos der Klasse, reihum aus einer gemischten Liste; gleiche Modelle in anderen Farben
function rivals(o, n) {
  const mix = (l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const list = GA.cars(o.cls), kinds = [...mix(list.filter((x) => x !== o.id)), o.id].slice(0, Math.max(1, Q.models - 1)), names = mix(NAMES), used = [[o.id, o.color]];
  return Array.from({ length: n }, (_, k) => { const id = kinds[k % kinds.length], color = fresh(id, mix(SPECS[id].colors), used); used.push([id, color]); return { id, color, name: names[k % names.length], who: GA.homeCrew(o.cls, WOMEN.test(names[k % names.length])) }; });
}
// Felder, die es nur auf Sandstrecken gibt
function rows(t) { $('warRow').hidden = !t.def.sand; $('stormRow').hidden = !t.def.sand || !!t.wet; }
let lastRun = null;
let early = false;   // schon beim Laden auf Start gedrückt: das Rennen beginnt, sobald alles bereit ist (noch ein Druck nimmt es zurück)
async function start() {
  if (!lost && (state === 'load' || state === 'menu')) picker.roll();
  if (picker.next && !lost) { const o = menu.choice(); curtain(picker.next, o, o.cls); splash.text('Loading ' + picker.next.name); splash.keep(); reload(picker.next.id, true); return; }
  if (!cleanSay && !lost && (state === 'load' || state === 'menu')) { early = !early; menu.soon(early); return; }
  if (state !== 'menu') return; const o = menu.choice(), p = menu.options(), slot = Math.min(p.opp, Math.ceil(p.opp * 0.7)), foes = rivals(o, p.opp);
  const cars = Array.from({ length: p.opp + 1 }, (_, k) => { const mine = k === slot, e = mine ? { id: o.id, color: o.color, name: 'You', who: o.who, outfit: o.outfit, stick: o.stick, deco: o.deco, tyre: o.tyre } : foes.pop(); return { ...e, slot: k, mine, skill: p.level - k * 0.05 }; });
  lastRun = { cars, cls: o.cls, laps: p.laps, damage: p.damage, zone: $('zone').value !== '0', nice: p.nice }; await begin(lastRun).catch(() => {});
}
// Ladebildschirm mit Strecke und Auto; das Auto kommt als Bild von der Bühne, auf der es gerade steht
function curtain(t, car, cls) { let shot = null; try { shot = portrait(car.id); } catch (e) { console.error('Bild fürs Laden:', e); } splash.show({ t, facts: facts(t), car: SPECS[car.id].name, cls: GA.CLASSES[cls] || '', shot }); }
function portrait(id) {
  if (!stage || !stageCar || !post || lost || stage.tpl.id !== id) return null; viewer.off(stage); lens(true, true); view.show(stage, stageCar.cur, 0); W.view(stageCar, stage.v); stage.pose(stage.v, stageCar, cam, true, 0); cam.updateMatrixWorld(); const sc = scenery(); post.cut(); post.render(sc, cam, [stage], 0, 0);
  const s = document.createElement('canvas'), k = Math.min(1, 1100 / canvas.height); s.width = Math.round(canvas.width * k); s.height = Math.round(canvas.height * k); s.getContext('2d').drawImage(canvas, 0, 0, s.width, s.height); return s.toDataURL('image/jpeg', 0.88);
}
// Szene der Bühne: die geladene Strecke oder das Rundumbild der vorgemerkten
function scenery() { const p = plate?.on && stage && !me; if (p) plate.hold(stage); else if (stage && stage.root.parent !== world.scene) world.scene.add(stage.root); return p ? plate.scene : world.scene; }
let halt = false;   // stop() während des Ladens
async function begin(o) {
  if (state === 'load' || state === 'wait' || lost) throw new Error('Not ready'); halt = false; if (state !== 'menu') tidy(); setState('wait'); if (viewer) { viewer.toggle(false); viewer.off(stage); } menu.close(); $('hud').hidden = true; menu.busy('Loading'); say('Loading vehicles'); const held = splash.on ? 0.7 : 0; if (held) splash.text('Loading vehicles'); else curtain(T, o.cars.find((c) => c.mine) || o.cars[0], o.cls); shows++; unstage();
  const vol = $('vol').value / 100; if (audio === null) audio = createAudio(vol, { T }) || false; if (audio) { audio.resume(); audio.volume(vol); if (o.nice || o.arms) sound(() => audio.arms()); else if (o.zone && o.cls === ZONED) sound(() => audio.airdrop()); }
  world.ads.refresh(place.at());   // läuft nebenher, das Rennen wartet nicht darauf
  try {
    const list = await race.begin(o); me = race.cars.find((c) => c.mine) || race.cars[0]; tail = 0; view.blur($('blur').value / 60); view.set(view.view); view.follow(me, 0); seat(true); aid(); race.cars.forEach((c) => c.model.spare()); await post.warm(world.scene, cam, (k) => { splash.text('Preparing graphics'); splash.bar(held + (1 - held) * k); }); seat(view.cockpit); if (halt || lost) throw new Error('Cancelled');
    input.clear(); hud.fresh(); $('hud').hidden = false; splash.hide(); if (P.has('nohud')) $('hud').hidden = true; canvas.focus(); view.cut(); perf.start(); race.rewind(); setState('race'); return list;
  } catch (e) { if (lost) { dead(); throw e; } if (!halt) console.error(e); splash.hide(); race.end(); me = null; setState('menu'); menu.busy(''); menu.open(); say(halt ? 'Ready' : 'Could not start the race: ' + e.message); $('go').focus(); show(); throw e; }
}
// Ein Fehler im Klang darf das Rennen nicht anhalten: einmal melden, weiterfahren
let deaf = false; function sound(f) { if (!audio) return; try { f(); } catch (e) { if (!deaf) console.error('Klang:', e); deaf = true; } }
function onair(on) { if (!tv || on === tv.on) return; if (on) { own ??= clamp(+store.get('view', 0) || 0, 0, 3); tv.start(race.cars); seat(false); } else { tv.stop(); seat(view.cockpit); view.cut(); } $('hud').classList.toggle('on-tv', on); }
// Nach dem Ziel: Fernsehbild der Autos, die noch fahren. C schaltet weiter durch die eigenen Kameras und wieder zurück
function turn() { if (!me?.done || !me.mine || tail > 0 && !race.net) { view.next(); store.set('view', view.view); } else if (tv.on) { onair(false); view.set(0); } else if (view.view === 3) onair(true); else view.next(); }
function hush() { sound(() => audio.stop()); }
function tidy() { perf.report('race'); if (me?.done && own !== null) { onair(false); view.set(own); } own = null; $('hTv').hidden = true; race.end(); me = null; aid(); hush(); fx.clear(); debris.clear(); menu.closePause(); $('results').hidden = true; }
function stop() { if (state === 'wait') halt = true; if (state !== 'race' && state !== 'pause') return; quiet(false); tidy(); setState('menu'); $('hud').hidden = true; menu.busy(''); menu.open(); say('Ready'); $('go').focus(); post.cut(); show(); }
function leave() { stop(); bus.emit('leave'); }
function again() { if (!lastRun || race.opt.net) return; quiet(false); begin({ ...lastRun }).catch(() => {}); }
function quiet(on) { const c = audio && audio.ctx; if (!c || !c.suspend) return; on ? c.suspend() : c.resume(); }
// Pause nur allein: online läuft das Rennen weiter, das Menü liegt darüber
function pause() { if (state !== 'race' || document.querySelector('dialog[open]')) return; input.clear(); if (!race.opt.net) { setState('pause'); quiet(true); } menu.pause(race.opt.net); }
function resume() { if (state === 'pause') { setState('race'); quiet(false); } if (state === 'race') canvas.focus(); }
// Anderer Tab: allein hält das Rennen an, statt beim Zurückkommen mit losgelassenen Tasten weiterzulaufen
document.addEventListener('visibilitychange', () => { if (document.hidden && !auto && me?.mine && !me.done && !race.opt.net) pause(); });

/* ---------- Meldungen der Regeln ---------- */
bus.on('count', (n) => { hud.big(String(n)); sound(() => audio.beep()); });
bus.on('go', () => { hud.big('Go', false, 1); sound(() => audio.go()); });
bus.on('lap', (c, n, t, rec) => { if (c !== me) return; if (n < race.opt.laps) hud.big(fmt(t) + (rec && n > 1 ? '\nBest lap' : ''), true, 2.6); sound(() => audio.lap(rec)); race.net?.lap?.(c.uid, n, t, c.best); });
bus.on('wreck', (c) => { if (c === me && !c.done) hud.big('Wrecked\nVehicle is being recovered', true, 0); });
bus.on('over', (c, on) => { if (c === me && !c.done && !c.dmg.wreck) hud.big(on ? 'Rolled over\nVehicle is being recovered' : '', on, 0); });
bus.on('reset', (c) => { if (c !== me) return; hud.big(''); view.cut(); });
bus.on('finish', (c) => { if (c !== me || !c.mine) return; hud.big(nth(race.order().indexOf(c) + 1) + ' place', false, 3); tail = 3; perf.report('finish'); });
// Redzone, Kisten, Powerups (zone.js); old = schon länger her (später dazugekommen): nicht mehr melden
const PERK = { power: (e) => `+${Math.round(e.gain * 100)} % acceleration`, speed: (e) => `+${Math.round(e.gain * 100)} % top speed`, oil: () => 'Oil spill', fix: () => 'Repair' };
bus.on('zone', (e, old) => {
  if (e.k === 'boom' && !old && state === 'race') { fx.blast.boom(e.x, e.y + 0.3, e.z, 1.35, { crater: true, torn: true }); fx.wipe(e.x, e.z, e.r * 1.5); }
  if (old || !me || state !== 'race') return; const mine = me.mine && e.slot === me.slot;
  if (e.k === 'boom') { const d = Math.hypot(e.x - me.cur.x, e.z - me.cur.z); if (d < 90) view.jolt(1.6 * (1 - d / 90) ** 2); if (d < 11) hitFx = Math.max(hitFx, 0.7); }
  else if (e.k === 'loot' && mine) { hud.big(PERK[e.w](e) + '\nPress F or LB', true, 2.6); sound(() => audio.lap(true)); }
});
// Geschenke von Zuschauern (gifts.js)
bus.on('gift', (e, old) => {
  if (old || !me?.mine || e.slot !== me.slot || state !== 'race') return;
  if (e.k === 'gift') { hud.big(`${GIFTS[e.w]} from ${e.by}\nPress ${race.arms ? 'X or D-pad up' : 'F or LB'}`, true, 3); sound(() => audio.lap(true)); } else if (e.k === 'off') hud.big('Shield took the hit', true, 1.6); else if (e.w === 'fix') hud.big('Repaired', true, 1.4);
});
// Fahrmodus mit Waffen (guns.js)
const LOOT = { fix: 'Repaired', belt: 'Rapid fire', rocket: 'Rockets', mine: 'Mines', oil: 'Oil' };
// Einschlag hören: am getroffenen Auto, sonst dort, wo die Kugel landet
function struck(e) { const p = e.hit ? e.hit.cur : e.at; if (!p) return; const d = e.hit === me ? 0 : Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z); if (d < 90) sound(() => audio.struck(e.hit ? 'car' : e.at.mat, p, d)); }
bus.on('arms', (e) => {
  if (!me || state !== 'race') return; const o = e.c || e, p = o.cur || o, d = o === me ? 0 : Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z);
  if (e.k === 'shot') { sound(() => audio.arm('mg', p, d)); if (e.hit === me) hitFx = Math.max(hitFx, 0.22); struck(e); }
  else if (e.k === 'rocket') sound(() => audio.arm('whoosh', p, d)); else if (e.k === 'boom') { sound(() => audio.arm('burst', e, d)); if (d < 70) view.jolt(1.5 * (1 - d / 70) ** 2); }
  else if (e.k === 'take' && e.c === me && me.mine) { hud.big(LOOT[e.w] + (e.w === 'fix' || e.w === 'belt' ? '' : '\nPress G or RB'), true, 1.6); sound(() => audio.lap(true)); }
  else if (e.k === 'kill' && e.by === me && e.c !== me && me.mine) hud.big('You wrecked ' + e.c.name, true, 2);
});
function table() {   // Ergebnis allein; wird nachgeführt, bis alle im Ziel sind
  const st = race.standings(), o = race.opt; menu.results(st.map((s) => ({ place: s.place, name: s.name, car: s.car, time: s.time, gap: s.time ? s.gap : 0, best: s.best, mine: s.mine, status: s.c.dmg.wreck ? 'Wrecked' : 'On track' })), { sub: `${T.name}, ${o.laps} ${o.laps === 1 ? 'lap' : 'laps'}, ${GA.CLASSES[o.cls] || ''}` });
}

/* ---------- Eingaben ---------- */
const input = createInput({ armed: () => !!race?.arms, driving: () => state === 'race' && !document.querySelector('dialog[open]') && !listed(), action(a) { if (a === 'info') $('debug').hidden = !$('debug').hidden; else if (state !== 'race') return; else if (a === 'view') turn(); else if (a === 'reset') { if (me?.mine) race.reset(me); } else if (a === 'item') { if (me?.mine && !me.dmg.wreck && !race.arms) { if (race.opt.net) bus.emit('item'); else race.use(me); } } else if (a === 'gift') { if (me?.mine && !me.dmg.wreck && race.opt.net) bus.emit('present'); } else if (a === 'second') { if (me?.mine) race.second(me); } else if (a === 'pause') pause(); } });

/* ---------- Bildschleife ---------- */
function size() { if (!innerWidth || !innerHeight) return; const p = Math.min(devicePixelRatio || 1, Q.px) * (perf ? perf.scale : Q.scale), w = Math.max(320, Math.round(innerWidth * p)), h = Math.max(200, Math.round(innerHeight * p)); if (canvas.width !== w || canvas.height !== h) R.setSize(w, h, false); post.size(w, h); lens(true); if (tags) tags.size(); redraw = true; }
// Freies Feld für das Auto neben dem Menü in kleinen Fenstern [Breite, Höhe] oder null = ganzes Fenster; Grenzen wie in race.css („Kleine Fenster“)
function stagebox() { const w = innerWidth, h = innerHeight; if (me || w > 1100 || $('menu').hidden || document.body.classList.contains('bare')) return null; return w >= 640 && h <= 520 ? [w * 0.42, h] : [w, h * 0.4]; }
let boxed = '';   // die Kamera rechnet, als wäre das Feld das ganze Bild, und zeichnet darüber hinaus weiter
function lens(force, full) { const b = full ? null : stagebox(), k = b ? b.join() : ''; if (!force && k === boxed) return; boxed = k; if (b) cam.setViewOffset(b[0], b[1], 0, 0, innerWidth, innerHeight); else { cam.clearViewOffset(); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } if (post) post.cut(); }
addEventListener('resize', () => post && size());
let grow = false;   // neue Auflösung erst vor dem nächsten Zeichnen: eine Größenänderung löscht das fertige Bild
let lastT = 0, redraw = true, slowT = 0, hitFx = 0, skipDraw = false, eye = null; const tmp = new THREE.Vector3(), cw = new THREE.Vector3(), ahead = new THREE.Vector3();
let dueT = 0;
function frame(now) {
  requestAnimationFrame(frame); if (lost) return;
  const cap = +$('fps').value; if (cap) { if (now < dueT - 1) return; dueT = Math.max(dueT + 1000 / cap, now - 500 / cap); }   // Grenze im Mittel einhalten, auch wenn der Bildschirm kein Vielfaches davon zeigt
  const raw = Math.min(0.25, (now - lastT) / 1000) || 0.016; lastT = now;
  if (state !== 'race' || document.querySelector('dialog[open]') || listed()) input.menu(raw); else input.buttons();
  if (state === 'wait' || (state === 'pause' && !redraw)) return; redraw = false; tickFrame(Math.min(raw, 0.1), now / 1000, raw);
}

const GLASS = ['#cfe3e6', '#9fb8bc'], BITS = ['#15161a', '#1d1e22', '#8b9095'];
// Treffer aus der Physik sichtbar machen: Delle, Splitter, Funken, abfallende Teile
function crashes() {
  for (const h of W.dents) {
    const c = h.car, m = c.model; if (!m) continue; const s = c.cur, q = m.root.quaternion.set(s.qx, s.qy, s.qz, s.qw); m.root.position.set(s.x, s.y, s.z); cw.set(h.x, h.y, h.z).applyQuaternion(q).add(m.root.position);
    sound(() => audio.crash(h, c === me ? 0 : cw.distanceTo(cam.position), c === me)); if (h.dv > 5 && tv.on) tv.director.note('crash', c.slot, h.dv); if (!W.damage) continue; m.dent(h);
    const near = cw.distanceTo(cam.position) < 160; if (near && h.dv > 3) debris.shards(cw.x, cw.y, cw.z, s.vx, s.vy, s.vz, Math.min(34, Math.round((h.dv - 2) * 2.2)), [m.color, ...BITS, ...(h.dv > 7 ? GLASS : [])]);
    if (near) fx.sparks(cw.x, cw.y, cw.z, s.vx, 0, s.vz, Math.min(40, Math.round(h.dv * 2)));
    const fr = h.nz < -0.5 && h.z > 0, re = h.nz > 0.5 && h.z < 0; if ((fr || re) && (h.dv > 8.5 || c.dmg.zone[fr ? 0 : 1] > 0.6)) { const b = m.bumper(fr); if (b) debris.big(b[0], [s.vx * 0.7, 2.2, s.vz * 0.7], [Math.random() * 4 - 2, Math.random() * 3 - 1.5, Math.random() * 4 - 2], 0.16, b[1]); }
    if (h.lost >= 0) { const w = m.wheel(h.lost), k = h.lost % 2 ? 1 : -1; if (w) debris.big(w[0], [s.vx * 0.85 + c.rx * k * 3, 3.4, s.vz * 0.85 + c.rz * k * 3], [3, 2, 3], w[2], w[1], true); }
  }
  W.dents.length = 0;
}

// Mehrspieler: wer REST Sekunden nichts drückt, für den fährt die KI, bis er wieder eingreift (zählt als KI-Hilfe, lobby.js meldet es)
const REST = 5; let last = 0, pilot = false;
function idle() {
  const on = !!race.opt.net && !!me?.mine && !me.done && race.clock > 0; if (!on || input.active()) last = on ? race.clock : 0; const p = on && race.clock - last >= REST;
  if (p !== pilot) { pilot = p; if (p) { me.input.fire = me.input.horn = false; } else input.clear(true); bus.emit('idle', p); } if (p) hud.big('AI is driving\nSteer or accelerate to take over', true, 0.5);
}
function tickFrame(dt, t, raw) {
  if (grow) { grow = false; size(); } lens();
  const t0 = performance.now(), racing = state === 'race', cars = race ? race.cars : []; let hv = 0, slide = 0;
  if (racing) {
    if (!me || !cars.includes(me)) me = cars.find((c) => c.mine) || race.order()[0] || null; if (me && !me.mine && (slowT -= dt) < 0) { slowT = 3; const a = race.order()[0]; if (a !== me) { seat(false); me = a; seat(view.cockpit); view.cut(); } }
    race.before(dt); idle(); if (me?.mine && !me.done && !auto && !pilot) input.drive(me, dt);
  }
  if (state !== 'pause') W.step(dt, (d) => { if (!racing) return; race.step(d); race.run(d, auto || pilot); });
  if (racing) {
    race.after(); if (race.opt.net && race.clock < -4 && !race.cars.some((c) => c.speed > 3)) hud.big('Waiting for the others', true, 0.5); for (const h of W.hits) { if (h.a === me || h.b === me) { hv = Math.max(hv, h.v); slide = Math.max(slide, h.slide); } if (!h.soft && (h.v > 1.6 || h.slide > 9) && Math.random() < 0.5) { const o = h.a || h.b; fx.sparks(h.x, h.y, h.z, o.cur.vx, 0, o.cur.vz, Math.min(10, 1 + h.v)); } } W.hits.length = 0;
    if (hv > 1) { view.jolt(hv * 0.12); hitFx = Math.min(1, hitFx + hv * 0.06); } hitFx = Math.max(0, hitFx - dt * 3);
    crashes(); W.eachProp(world.stack); for (const c of cars) W.view(c, c.v); if (me) me.model.root.quaternion.set(me.v.qx, me.v.qy, me.v.qz, me.v.qw);
  } else if (stageCar) { W.view(stageCar, stage.v); viewer.drive(stage, dt); }
  let shown = null; if (tv.on && (!me || pod())) onair(false); if (me && tv.on) { shown = tv.update(dt, race); if (!shown) onair(false); else if (shown.cut) post.cut(); }
  const at = shown?.car || me, inside = shown ? !!shown.inside : view.cockpit, rear = !shown && view.back; if (me && !shown) view.follow(me, dt); else if (me) { /* die Regie führt */ } else if (stage && viewer.on) viewer.look(stage, dt, mirrors.tex); else if (stage) { viewer.off(stage); view.show(stage, stageCar.cur, t); }
  if (me) for (const c of cars) c.model.pose(c.v, c, shown ? tv.eye(c, shown) : cam, c === at && (!shown || inside), dt); else if (stage) stage.pose(stage.v, stageCar, cam, true, dt);
  if (me) for (const c of cars) if (c === me || c.model.root.position.distanceTo(cam.position) < 90) fx.car(c, c.v, dt, c.id + '_');
  if (eye && me) { const q = me.model.root.quaternion; cam.position.set(...eye).applyQuaternion(q).add(me.model.root.position); cam.up.set(0, 1, 0); cam.lookAt(me.v.x, me.v.y + 0.5, me.v.z); }
  if (race && me) { race.showArms(state === 'pause' ? 0 : dt, cam, at); race.show(state === 'pause' ? 0 : dt, cam); } cam.updateMatrixWorld(); debris.update(dt); cab(at?.v, at?.dims.box, inside ? at?.spec.airy : 0); fx.update(dt, canvas.height, cam, cars); setWindow((at?.model || stage)?.root, me ? (inside && !rear ? (T.tunnel && T.under(at.loc.i) ? 0.12 : 1) : 0) : viewer.inside ? 1 : 0); cam.getWorldDirection(ahead); ahead.y = 0; if (!me && stage) tmp.copy(stage.root.position); else if (shown) tmp.copy(shown.focus); else tmp.copy(cam.position).addScaledVector(ahead.normalize(), 27); world.update(dt, cam, tmp, me ? 44 : 14); world.beams(me ? cars : stage ? [stage] : [], cam, !me); if (world.show) post.storm(world.show(state === 'pause' ? 0 : dt, { cars, me, clock: me ? race.clock : 0, net: !!race?.opt?.net, storm: !T.wet && $('storm').value !== '0', war: $('war').value !== '0', cam, zone: race?.zone }), dt); post.eye(world.eye()); R.info.reset();
  if (!skipDraw && me && inside && !rear) mirrors.render(at.model); else if (!skipDraw && !me && stage && viewer.inside) mirrors.render(stage);
  post.opts.sharp = !!me && inside;   // im Cockpit keine Bewegungsunschärfe auf dem eigenen Auto
  if (!skipDraw) post.render(me ? world.scene : scenery(), cam, me ? [at, ...cars.filter((c) => c !== at).sort((a, b) => a.model.root.position.distanceToSquared(cam.position) - b.model.root.position.distanceToSquared(cam.position))].map((c) => c.model) : stage ? [stage] : [], dt, still ? 0 : hitFx);
  if (me && racing) { if (me.oily > 0 && !oiled) hud.big('Oil on the tyres', true, 1.4); oiled = me.oily > 0; }
  aid(); if (me) { hud.update(dt, me, race); sound(() => { audio.cars(cars, at, cam, dt, inside); audio.show(world.show, cam, at, dt); if (hv > 0) audio.hit(hv, slide); else audio.quiet(); }); if (racing && tail > 0 && (tail -= dt) <= 0) { if (!race.net) { tail = 1; table(); } else tail = 0; if (me?.done && own === null && !pod()) onair(true); } }
  const line = !!(me?.mine && me.done && own !== null && !pod() && !listed()); if ($('hTv').hidden === line) $('hTv').hidden = !line; if (line) { const t = shown ? `TV view: ${shown.car.name}` : 'Your vehicle'; if ($('hTvT').textContent !== t) $('hTvT').textContent = t; }
  tags.draw(cars, at, cam, state !== 'menu' && !$('hud').hidden && $('names').value !== '0'); perf.show(dt, me); perf.watch(raw || dt, performance.now() - t0, racing && race.clock > 0);
}
const listed = () => !$('results').hidden && !document.documentElement.classList.contains('podium-wait');   // steht die Ergebnistafel da? Vor der Ehrung ist sie noch unsichtbar
const pod = () => document.documentElement.classList.contains('podium-on');   // die Siegerehrung stellt ihre eigene Kamera
// Hilfslinie nur allein und nur für das eigene Auto
function aid() { guide.show(me?.mine && !race.opt.net && $('guide').value === '1' && !me.dmg.wreck ? me : null); }
function seat(on) { if (me) me.model.cockpit(!!on, mirrors.tex); }

/* ---------- Schnittstelle für den Mehrspieler: lobby.js exportiert mount(game, platz) ---------- */
const game = {
  begin, stop, on: bus.on, get state() { return state; }, get clock() { return race.clock; }, get racers() { return race.cars; }, get me() { return me; }, drop: (c) => { if (c === me) me = null; race.drop(c); },
  setNet: (n) => race.setNet(n), get form() { return race.form; }, finish: (rows) => { if (state === 'race') menu.results(rows.map((r) => ({ ...r, car: r.car || race.cars.find((c) => c.uid === r.uid)?.kind, mine: r.mine ?? race.cars.some((c) => c.uid === r.uid && c.mine), gap: r.gap ?? (r.time && rows[0].time ? r.time - rows[0].time : 0) })), { net: true, sub: `${T.name}, ${race.opt.laps} ${race.opt.laps === 1 ? 'lap' : 'laps'}` }); },
  gift: (ev) => race.gifts && race.gifts.on(ev), zone: (ev) => race.zone && race.zone.on(ev), arm: (m) => race.arms && race.opt.net && race.arms.on(m), choice: menu.choice, setClass: menu.setClass, lockClass: menu.lock, CLASSES: GA.CLASSES, cars: GA.cars, loaner: GA.loaner, SPECS, message: (t, s = 2) => hud.big(t, true, s), W, T, lockTrack: picker.lock, get track() { return picker.picked; }
};

/* ---------- Laden ---------- */
(async () => {
  try {
    const named = 'Loading ' + T.name; wait(named, 0.03); THREE.DefaultLoadingManager.onProgress = (_, n, all) => { if (!cleanSay) wait(named, 0.05 + 0.2 * n / Math.max(all, 40)); };
    const scan = GA.scan(); W = createPhysics(await initJolt({ locateFile: (f) => 'vendor/' + f }), T); game.W = W; say('Building the track');
    if (P.has('go')) { const u = new URL(location.href); u.searchParams.delete('go'); history.replaceState(null, '', u); }   // gilt nur für dieses eine Laden
    rows(T); let first = null;   // das gezeigte Auto lädt neben der Strecke und bestellt seine Shader als Erstes
    post = createPost(R, { ...Q, blur: $('blur').value / 60 }); plate = createPlate({ T, shadow: Q.shadow }); if (picker.next) plate.set(picker.next, R); world = await createWorld(R, T, ideal(T, SPECS.sf90), { ...Q, step: (k) => wait(named, 0.25 + 0.15 * k), early: async () => { if (!await scan) return null; menu.ready(); menu.soon(false); const o = menu.choice(), [tpl] = await Promise.all([GA.take(o.id), GA.crewReady(o)]); first = make(tpl, o.color, SPECS[o.id]); first.spare(); await GA.board(first, tpl, SPECS[o.id], { ...o, stick: false }, 0, R, null); return first.root; } }); say('Preparing graphics'); await settle(R, 20000, (k) => wait(named, 0.4 + 0.24 * k)); post.look(world); fx = createFx(world.scene, T, world.air && world.SUN); debris = createDebris(world.scene, T); guide = createGuide({ T, scene: world.scene }); mirrors = createMirrors(R, world.scene, Q.mirror);
    race = createRace({ T, W, world, fx, debris, R }); hud = createHud(T, W, PERK); tv = createTv({ T, scene: world.scene, cam, mirror: mirrors.tex }); tags = createTags(T); view = createCamera({ cam, T, input, post, seat, view: clamp(+store.get('view', 0) || 0, 0, 3) });
    viewer = createViewer({ cam, post, still });
    perf = createPerf({ gpu, R, W, world, post, mirrors, Q, gfx, resize: () => { grow = true; }, info: () => ({ cars: race.cars.length, car: menu.choice().id, clock: Math.round(race.clock) }) }); size();
    say('Loading vehicles'); wait(named, 0.65); if (!await scan) throw new Error('no vehicles found'); state = 'menu'; menu.ready(); const o = menu.choice(); await Promise.all([GA.take(o.id), GA.crewReady(o)]); await show();
    say('Preparing graphics'); wait(named, 0.67); if (stage) view.show(stage, stageCar.cur, 0); if (!early) await post.warm(world.scene, cam, (k) => { say(`Preparing graphics ${Math.round(k * 100)}%`); wait(named, 0.67 + 0.33 * k); }); if (first) first.free(); first = null; if (lost) { dead(); return; } menu.busy(''); wait(''); say('Ready'); cleanSay = true; bus.emit('state', 'menu'); picker.focus(); lobby(); extras(); if (!P.has('manual')) requestAnimationFrame(frame); if (P.has('go') || early) start(); else if (viewer.wanted) viewer.toggle(true);
  } catch (e) { console.error(e); wait(''); say('Could not start: ' + e.message); }
})();
// Nur in der Webanwendung (app/views_race_net.py): Bestenliste, Raum öffnen und teilen
async function extras() { if (!window.__RACE_NET__) return; document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'extras.css' })); for (const f of ['host', 'records', 'follow']) try { (await import(`./${f}.js`)).mount(game, $('mp')); } catch (e) { console.error(f + ':', e); } }
async function lobby() { try { const r = await fetch('js/lobby.js', { method: 'HEAD' }); if (r.ok) (await import('./lobby.js')).mount(game, $('mp')); } catch (e) { console.error('Mehrspieler:', e); } }
addEventListener('pagehide', () => { if (state === 'race') perf.report('race'); });

// Zugriff für Prüfläufe
window.__race = {
  game, skip: (v) => { skipDraw = v; }, eye: (v) => { eye = v; }, get me() { return me; }, get cars() { return race ? race.cars : []; }, get state() { return state; }, get clock() { return race.clock; }, get race() { return race; }, get cam3() { return view; }, get W() { return W; }, T, R, cam, THREE, get SUN() { return world.SUN; }, HALF,
  get post() { return post; }, step: tickFrame, summary: () => perf.summary(), memory: () => perf.memory(), start, menu: leave, pause, view: (n) => view.set(n), get world() { return world; }, get phys() { return W; }, get audio() { return audio; }, get fx() { return fx; }, get debris() { return debris; }, crashes, GA, results: table, get stage() { return stage; }, get plate() { return plate; }, portrait, get viewer() { return viewer; }
};

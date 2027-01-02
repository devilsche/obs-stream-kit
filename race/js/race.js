/* Race – ein Rennen: Startaufstellung, Uhr, Runden, Platzierung, Bergung, Ergebnis. Kennt weder Menü noch Kamera.
 *   createRace({ T, W, world, fx, debris, R })
 *     .begin({ cars: [{ id, slot, color, mine, name, remote, ai, skill, uid, who, outfit, stick }], cls, laps, damage, clock, net }) → Autos in derselben Reihenfolge
 *     .before(dt)  .step(dt)  .after()     um die Physikschritte eines Bildes herum;  .standings()  .revive(c)  .drop(c)  .end()
 * Autos mit c.remote gehören einem anderen Rechner: sie bekommen hier keine KI, kein Zurücksetzen und keine Bergung (race/js/net.js führt sie).
 * zone: true = Redzone und Kisten mit eigenem Schiedsrichter (allein), Liste = Protokoll des Servers (race/js/zone.js), sonst aus; .use(c) setzt ein Powerup ein
 * nice: true = Fahrmodus „Have a nice day“ (race/js/guns.js; dann ohne Redzone), im Mehrspieler arms: { start, log, send } vom Raum; .second(c) setzt die zweite Waffe ein
 * gifts: { log, send } = Hilfen von Zuschauern im Mehrspieler (gifts.js); .show(dt, cam) zeichnet Auspuffflammen (pipes.js) und Schilde
 * Ereignisse über core.js bus: 'gift' (ereignis, alt), 'arms' (ereignis), 'zone' (ereignis, alt), 'go', 'count' (n), 'lap' (c, n, zeit, beste), 'solo' (c, zeit, neben der Strecke: eigene Runde allein gegen die KI), 'finish' (c, zeit, beste), 'wreck' (c), 'over' (c, liegt auf dem Dach: ja/nein), 'reset' (c). */
import { feed } from './media.js';   // Bildschirme im Cockpit
import * as THREE from 'three';
import { SPECS } from './specs.js';
import { make } from './cars.js';
import { createDriver, createForm, level, match, lapTime } from './ai.js';
import { bus, clamp, store } from './core.js';
import { deal, seedOf } from './livery.js';
import { HALF, KERB } from './track.js';
import { createZone, ZONED } from './zone.js';
import { createArms, ARMS } from './guns.js';
import { createGunView } from './guns-view.js';
import { createGifts } from './gifts.js';
import { createFlames } from './pipes.js';
import { createShields } from './shield.js';
import * as GA from './garage.js';
import { tyred } from './tyres.js';
const CUT = HALF + KERB + 1;   // weiter außen steht das ganze Auto neben der Strecke (wie race_srv/track.py CUT)
const MARK = 40;   // alle 40 m eine Zeitmarke für die Abstände

const onReset = (c) => bus.emit('reset', c);   // außerhalb von begin(): dort hielte sie sämtliche Vorlagen des Rennens fest

export function createRace({ T, W, world, fx, debris, R, cam }) {
  let form = null, cars = [], opt = {}, clock = 0, count = 4, net = null, zone = null, arms = null, armsView = null, gifts = null; const flames = createFlames(world.scene), shields = createShields(world.scene);

  /* Gegner richten sich allein gegen die KI nach der besten Runde des Spielers (je Strecke und Auto gemerkt). Fährt er langsamer als sonst, sinkt der Wert nach und nach.
     Die erste Runde beginnt im Stand und zählt nur, solange es keine fliegende gibt (rund 5 % Zuschlag heraus). */
  let own = null, mount = null, pace = 0, dressed = false; const paceKey = () => `pace.${T.id || T.name}.${own}${mount && mount !== SPECS[own] ? '.' + mount.tyre : ''}`;
  function learn(lap, flying, me) {
    const t = flying ? lap : lap * 0.95, calc = lapTime(T, mount); if (t < calc * 0.6 || t > calc * 1.6 || (!flying && pace)) return; pace = !pace || t < pace ? t : pace * 0.85 + t * 0.15; store.set(paceKey(), pace.toFixed(2));
    for (const c of cars) if (c !== me && !c.mine) c.skill = match(T, mount, c.level, pace).skill;
  }
  async function begin(o) {
    end(); const list = o.cars.map((e) => ({ ...e, id: SPECS[e.id] && GA.cars().includes(e.id) ? e.id : GA.loaner(o.cls || SPECS[e.id]?.cls, e.id, e.slot) })); if (list.some((e) => !e.id)) throw new Error('No vehicle available in this class');
    const ids = [...new Set(list.map((e) => e.id))], tpl = {}; for (const id of ids) tpl[id] = await GA.take(id);   // nacheinander: sonst stehen kurz alle Rohdaten zugleich im Speicher
    opt = { laps: 3, damage: 1, ...o }; if (!opt.net) net = null; W.damage = opt.damage; clock = opt.clock ? opt.clock() : -3.6; count = 4;
    // Startplätze alle 10 m, abwechselnd links und rechts, Nase an der Linie; lange Fahrzeuge stehen weiter auseinander
    const len = Math.max(...ids.map((id) => tpl[id].box.z1 - tpl[id].box.z0)), gap = len > 8.5 ? 10 * Math.ceil((len + 2) / 10) : 10, mineE = list.find((e) => e.mine), ref = opt.net || !mineE ? null : tyred(SPECS[mineE.id], mineE.tyre), n = list.length;
    own = ref ? mineE.id : null; mount = ref; pace = own ? +store.get(paceKey(), 0) || 0 : 0; const aim = (s) => match(T, ref, s, pace);
    const decos = deal(list.map((e) => ({ cls: SPECS[e.id].cls, deco: e.deco })), opt.seed ?? seedOf(list.map((e) => e.name).join('|') + (opt.net ? '' : Math.random())));   // im Mehrspieler sehen alle dieselbe Auslosung
    // human: für ihn warten die Gegner (ai.js patience); wer erst mitten im Rennen dazukommt, kennt die Abstände nicht und lässt es
    for (const [k, e] of list.entries()) {
      const slot = e.slot ?? k, t = tpl[e.id], robot = opt.net ? /^ai-/.test(e.uid) : !e.mine, spec = !robot || !ref ? tyred(SPECS[e.id], e.tyre) : level(T, SPECS[e.id], ref, aim(e.skill ?? 0.6).k), c = W.add(spec, t, { i: Math.floor(T.N - (6.5 + slot * gap + t.box.z1) / T.ds), q: slot % 2 ? 2.6 : -2.6 });
      Object.assign(c, { kind: e.id, mine: !!e.mine, remote: !!e.remote, uid: e.uid ?? k, name: e.name || 'Driver ' + (k + 1), slot, prog: c.loc.s - T.length, lastS: c.loc.s, lap: 0, done: 0, best: 0, last: 0, lapT: 0, t0: 0, marks: [], wreckT: 0, moved: 0, wait: 0, v: {}, onReset });
      c.model = make(t, e.color || SPECS[e.id].colors[k % SPECS[e.id].colors.length], spec); c.model.spec = spec; c.level = e.skill ?? 0.6; c.human = !robot && clock <= 0; c.skill = ref && !e.mine ? aim(c.level).skill : c.level; c.ai = createDriver(T, c, c.skill, slot + 1); c.cut = false; cars.push(c); world.scene.add(c.model.root); W.view(c, c.v);
      c.cast = { who: e.who || GA.homeCrew(SPECS[e.id].cls), outfit: e.outfit, tone: e.mine ? 0 : k + 1, id: e.id, cls: SPECS[e.id].cls, paint: e.color || SPECS[e.id].colors[0] };
      await GA.board(c.model, t, spec, { who: e.who || GA.homeCrew(SPECS[e.id].cls), outfit: e.outfit, stick: e.stick, deco: decos[k], no: slot + 1, paint: e.color || SPECS[e.id].colors[0] }, e.mine ? 0 : k + 1, R, world.scene.environment);
    }
    if (opt.net ? opt.arms : opt.nice) { armsView ||= createGunView({ T, scene: world.scene, fx }); arms = createArms({ T, W, net: opt.net ? { ...opt.arms, cars } : null, tell: (e) => { armsView.on(e); bus.emit('arms', e); } }); W.damage = Math.max(ARMS.least, W.damage); armsView.mount(cars, arms); }   // ohne Schaden wären die Waffen wirkungslos
    else if (opt.zone && opt.cls === ZONED) zone = createZone({ W, T, log: Array.isArray(opt.zone) ? opt.zone : [], solo: opt.zone === true, laps: opt.laps, tell: (e, old) => bus.emit('zone', e, old) });
    if (!arms && opt.cls === GA.ARMED) { armsView ||= createGunView({ T, scene: world.scene, fx }); armsView.mount(cars, null); dressed = true; }   // ohne Waffen: nur die Motoraufbauten
    if (opt.net && opt.gifts) gifts = createGifts({ ...opt.gifts, tell: (e, old) => bus.emit('gift', e, old) });
    if (zone && world.airdrop) await world.airdrop();   // vor dem Vorwärmen der Shader
    GA.trim(ids, 0); W.hits.length = W.dents.length = 0; W.resetProps(world.stack); fx.clear(); debris.clear(); feed(T, { cars, standings, arms, laps: opt.laps, damage: W.damage > 0 }); return cars.slice(0, n);
  }
  // Modell und Vorlage loslassen: wer das Auto noch kennt (Ton, Netz), hielte sonst je Rennen rund 17 MB fest; Maße bleiben lesbar
  const free = (c) => { const { box, wheels } = c.dims; c.model.free(); c.remove(); c.dims = { box, wheels }; c.model = null; };
  function end() { feed(T, null); if (gifts) gifts.clear(); gifts = null; flames.clear(); shields.clear(); if (zone) zone.clear(); if (arms) arms.clear(); if (arms || dressed) armsView.clear(); dressed = false; zone = arms = null; cars.forEach(free); cars = []; form = null; }
  function drop(c) { const i = cars.indexOf(c); if (i < 0) return; cars.splice(i, 1); free(c); }

  // heil zurück auf die Bahn, dorthin, wo gerade niemand kommt
  function revive(c) {
    const free = (x) => cars.every((o) => { if (o === c) return true; let d = c.loc.s - o.loc.s; if (d > T.length / 2) d -= T.length; if (d < -T.length / 2) d += T.length; return d < -8 || d > 40 || Math.abs(o.loc.q - x) > 2.6; });
    let q = clamp(c.loc.q, -3, 3); if (!free(q)) q = [-4, 4, 0].find(free) ?? q; c.repair(); c.model.heal(); c.place(c.loc.i, q); c.wreckT = 0; c.puff = 0; bus.emit('reset', c);
  }
  function reset(c) { if (!c || c.held || c.remote || clock < 0) return false; revive(c); c.held = true; c.wait = c.moved > 0 ? 1.2 : 0.3; return true; }

  // nach dem Laden beginnt der Countdown von vorn
  const rewind = () => { clock = opt.clock ? opt.clock() : -3.6; };
  const before = (dt) => { if (opt.clock) clock = opt.clock() - dt; };
  const after = () => { if (opt.clock) clock = opt.clock(); };
  function step(dt) {
    clock += dt; if (clock < 0) { const n = Math.ceil(-clock); if (n < count && n <= 3) { count = n; bus.emit('count', n); } } else if (count > 0) { count = 0; cars.forEach((c) => { c.held = false; }); bus.emit('go'); }
    if (zone) zone.step(clock, cars); if (gifts) gifts.step(clock, cars, zone); if (arms) arms.step(dt, clock, cars);
    for (const c of cars) {
      if (!c.remote) {
        if (c.wait > 0 && (c.wait -= dt) <= 0 && clock > 0) c.held = false; c.moved = c.speed > 3 ? c.moved + dt : c.moved;
        if (c.cur.y < c.loc.y - 5) { revive(c); c.held = true; c.wait = 0.8; }   // über die Planke hinaus abgestürzt
        if (c.over > 0.8 && !c.rolled && !c.dmg.wreck) { c.rolled = true; bus.emit('over', c, true); } else if (!c.over && c.rolled) { c.rolled = false; bus.emit('over', c, false); }
        if (c.over > 2.8 && !c.dmg.wreck) { revive(c); c.held = true; c.wait = 0.8; }   // liegt auf Dach oder Seite
        if (c.dmg.wreck) { if (!c.wreckT) bus.emit('wreck', c); c.wreckT += dt; if (c.wreckT > (arms ? 3.5 : 5)) { revive(c); c.held = true; c.wait = 0.8; } }
      }
      let d = c.loc.s - c.lastS; if (d > T.length / 2) d -= T.length; if (d < -T.length / 2) d += T.length; c.prog += d; c.lastS = c.loc.s;
      if (Math.abs(c.loc.q) > CUT) c.cut = true;
      const m = Math.floor(c.prog / MARK); if (m >= c.marks.length && m >= 0) { while (c.marks.length < m) c.marks.push(clock); c.marks.push(clock); }
      c.lapT = c.done ? c.last : c.lap > 0 ? Math.max(0, clock - c.t0) : 0;   // laufende Runde fürs Kombiinstrument
      const l = Math.floor(c.prog / T.length) + 1; if (l <= c.lap) continue; c.lap = l;
      const t = clock - clamp((c.prog - (l - 1) * T.length) / Math.max(1, c.fwd), 0, dt);   // Zeitpunkt der Linie zwischen zwei Schritten
      if (l > 1 && !c.done) { const lt = t - c.t0, rec = !c.best || lt < c.best; if (rec) c.best = lt; c.last = lt; bus.emit('lap', c, l - 1, lt, rec); if (c.mine && own && !c.perked && !arms) { learn(lt, l > 2, c); bus.emit('solo', c, lt, !!c.cut); } } c.perked = c.cut = false; c.t0 = t;
      if (l > opt.laps && !c.done && !c.remote) { c.done = t; bus.emit('finish', c, t, c.best); }
    }
  }
  const run = (dt, auto) => { for (const c of cars) if (!c.remote && (!c.mine || c.done || auto)) c.ai(dt, cars); };

  function order() {
    const l = [...cars].sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog)), o = net?.order?.(); if (!o) return l;
    return l.sort((a, b) => { const x = o.indexOf(a.uid), y = o.indexOf(b.uid); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
  }
  function standings() {
    const l = order(), a = l[0]; return l.map((c, k) => { let gap = 0; if (k) { if (a.done && c.done) gap = c.done - a.done; else { const m = Math.min(c.marks.length, a.marks.length) - 1; if (m >= 0) gap = Math.max(0, c.marks[m] - a.marks[m]); } } const behind = Math.floor((a.prog - c.prog) / T.length); return { c, uid: c.uid, name: c.name, car: c.kind, place: k + 1, lap: c.lap, time: c.done, best: c.best, gap, laps: a.done ? 0 : Math.max(0, behind), mine: c.mine }; });
  }
  const showroom = (c, on, own) => { if (c.model.shown === on) return; c.model.shown = on; armsView ||= createGunView({ T, scene: world.scene, fx }); c.model.gear?.free(); c.model.gear = on || own ? armsView.fit(c, !on) : null; };   // Waffe am Auto im Menü; own = Klasse mit Motoraufbau auch ohne Waffen
  return { begin, end, showroom, get form() { return form ||= opt.net && cars.length ? createForm(T, cars) : null; }, get zone() { return zone; }, get arms() { return arms; }, get gifts() { return gifts; }, show: (dt, cam) => { flames.show(dt, cars, cam); shields.show(dt, cars); }, second: (c) => !!(arms && c && arms.use(c)), showArms: (dt, cam, me) => { if (arms || dressed) armsView.show(dt, arms, cars, cam, me); }, use: (c) => { if (zone && c && !c.done) zone.use(c.slot); }, drop, rewind, revive, reset, before, step, after, run, order, standings, setNet: (n) => { net = n; }, get net() { return net; }, get cars() { return cars; }, get clock() { return clock; }, get opt() { return opt; } };
}

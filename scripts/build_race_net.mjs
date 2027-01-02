/* Race – Grenzwerte für den Mehrspieler-Server: node scripts/build_race_net.mjs [--check]
 * Schreibt race/net.json aus race/js/specs.js und race/js/track.js (dieselben Zahlen wie im Spiel): je Strecke Mittellinie und
 * Leitplanken, je Auto Klasse, Masse, Höchsttempo und die Rundenzeit, die niemand unterbieten kann. Der Dienst (race_srv/) zählt
 * damit Runden selbst und erkennt unmögliche Meldungen. Nach jeder Änderung an specs.js oder track.js neu ausführen
 * (scripts/race_dev.py macht das beim Start selbst); --check meldet nur, ob die Datei noch stimmt. */
import { readFileSync, writeFileSync } from 'node:fs';
import * as TR from '../race/js/track.js';
import { RULES, spots } from '../race/js/zone.js';
import { ARMS, NAMES, places } from '../race/js/guns.js';
import { SPECS } from '../race/js/specs.js';
import { CHOICE, rig, tyred } from '../race/js/tyres.js';
const out = new URL('../race/net.json', import.meta.url), r = (v, n = 2) => +v.toFixed(n);
const ids = TR.TRACKS ? Object.keys(TR.TRACKS) : ['forest'], tracks = {}, cars = {}, built = {};
for (const id of ids) {
  if (TR.TRACKS[id].base) { built[id] = TR.build(id); tracks[id] = { base: TR.TRACKS[id].base }; continue; }   // Regen: gleicher Verlauf
  const T = built[id] = TR.build(TR.TRACKS ? id : undefined), all = (f) => Array.from({ length: T.N }, (_, i) => r(f(i)));
  tracks[id] = { n: T.N, ds: T.ds, length: T.length, x: all((i) => T.X[i]), y: all((i) => T.Y[i]), z: all((i) => T.Z[i]), left: all((i) => T.rail(i, -1)), right: all((i) => T.rail(i, 1)), ...(T.def.only ? { only: T.def.only } : {}), spots: spots(T), arms: places(T).map((p) => [r(p.x), r(p.z)]) };
}
for (const [id, s0] of Object.entries(SPECS)) {
  const s = s0;
  // Höchsttempo: volle Leistung gegen Luft und Rollen in der Ebene
  const P = s.power * 735.5; let v = 10; while (v < 150 && P > (s.drag * v * v + 0.012 * s.mass * 9.81) * v) v += 0.1; if (s.vmax) v = Math.min(v, s.vmax);   // Begrenzer
  const lap = {};
  for (const t of ids) { if (built[t].like !== t) { lap[t] = lap[TR.TRACKS[t].base]; continue; } const T = built[t]; lap[t] = Math.min(...Object.keys(CHOICE).map((k) => best(T, rig(T, tyred(s0, k))))); }   // schnellste Reifen
  function best(T, s) { const L = TR.line(T, s.grip * 1.04, s.aero / s.mass / 9.81, (u) => Math.max(0.3, Math.min(s.grip * 8, P / (s.mass * Math.max(8, u))) - s.drag * u * u / s.mass), s.grip * 10, v, 1.7, Math.min(1, (s.loose || TR.LOOSE) * 1.05)); let sum = 0; for (const u of L.v) sum += T.ds / u; return r(sum * 0.92); }
  cars[id] = { cls: s.cls, name: s.name, mass: s.mass, power: s.power, colors: s.colors, vtop: r(v, 1), lap };
}
const txt = JSON.stringify({ zone: RULES, arms: { ...ARMS, names: NAMES }, tracks, cars }) + '\n';
if (process.argv.includes('--check')) { let old = ''; try { old = readFileSync(out, 'utf8'); } catch { /* fehlt */ } console.log(old === txt ? 'race/net.json stimmt' : 'race/net.json ist veraltet – node scripts/build_race_net.mjs'); process.exit(old === txt ? 0 : 1); }
writeFileSync(out, txt); for (const [id, c] of Object.entries(cars)) console.log(id.padEnd(8), c.cls.padEnd(8), (c.vtop * 3.6).toFixed(0).padStart(4) + ' km/h', JSON.stringify(c.lap));

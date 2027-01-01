/* Race – Siegerehrung der ersten drei: Autos auf der Zielgeraden, Kamerafahrt, Namen, Konfetti. Für die OBS-Quelle (stage.js) und das Spiel (lobby.js). Namen und Konfetti: podium-card.js
 *   lineup({ T, cars, top })             stellt die Autos auf (top = Autos in der Reihenfolge der Plätze), das übrige Feld steht dahinter → Blickpunkt. Vor ihren Autos jubeln die drei Fahrer (crew.js)
 *   dismiss()                            räumt die Jubelnden weg, die Fahrer sitzen wieder im Auto
 *   warm()                               lädt die Figuren, am besten schon während des Rennens
 *   shot({ T, cam, spot, t, low })       Kamera zur Zeit t (s seit Beginn), low = weiter weg und alles in der unteren Bildhälfte (oben links liegt das Spielfenster); ohne Bewegung bei prefers-reduced-motion
 *   mountGame(game) → { play(liste, weiter), stop(), on }    Ehrung im Spiel als überspringbarer Dialog; hängt sich von außen in die Kamera */
import * as THREE from 'three';
import { el, still } from './core.js';
import { folk, ready } from './folk.js';
import { figure, ready as figures, warm } from './crew.js';
export { warm };
import { card, LENGTH, winners } from './podium-card.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// Die drei Fahrer steigen aus und jubeln vor ihrem Auto; sind ihre Figuren noch nicht geladen, feiert die Boxencrew (folk.js)
let crew = null, out = []; const UP = new THREE.Vector3(0, 1, 0), MOVES = [['jump', 'win', 'fist', 'cheer'], ['cheer1', 'jump', 'clap', 'pump'], ['clap', 'pump', 'jump', 'cheer1']];
export const dismiss = () => { crew?.free(); crew = null; out.forEach((m) => m.leave?.(false)); out = []; };
// Platz neben der Nase des Autos, Blick zur Kamera; sd = Seite, dz = hinter der vorderen Kante
function spotAt(T, c, sd, dz) {
  const p = new THREE.Vector3(sd * (c.dims.wheels.FL.x + 0.62), 0, c.dims.box.z1 - dz).applyQuaternion(c.model.root.quaternion.set(c.cur.qx, c.cur.qy, c.cur.qz, c.cur.qw)).add(new THREE.Vector3(c.cur.x, c.cur.y, c.cur.z)), at = {}; T.locate(p.x, p.z, c.loc.i, at); p.y = T.surf(at.i, at.q); return { p, i: at.i };
}
function cheer(T, top) {
  dismiss(); const scene = top[0].model?.root.parent; if (!scene) return;
  if (figures()) {
    const l = top.map((c, k) => { const sd = -1, { p, i } = spotAt(T, c, sd, k ? 0.1 : -0.25), f = figure(c.cast || { who: 'man', tone: k }, MOVES[k], k * 1.7); f.root.position.copy(p); f.root.position.y += f.y; f.root.rotation.y = Math.atan2(T.TX[i], T.TZ[i]) + sd * 0.2; scene.add(f.root); f.tick(still ? 0.9 : k * 0.37); c.model.leave?.(true); out.push(c.model); return f; });
    let last = 0; crew = { tick(t) { const dt = Math.min(0.1, Math.max(0, t - last)); last = t; if (!still) l.forEach((f) => f.tick(dt)); }, free() { l.forEach((f) => { f.root.removeFromParent(); f.free(); }); } }; return;
  }
  if (!ready()) return; const l = [], S = new THREE.Vector3(1, 1, 1);
  top.forEach((c, k) => { for (const [sd, dz, act] of k ? [[k === 1 ? 1 : -1, 0.5, k === 1 ? ['cheer1', 'clap'] : ['clap', 'fist']]] : [[1, 0.1, ['win', 'cheer']], [-1, 0.25, ['fist', 'cheer']]]) { const { p, i } = spotAt(T, c, sd, dz); l.push({ m: new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(T.TZ[i], -T.TX[i]) + sd * 0.25), S), shirt: [0xe0a800, 0xc4c8d0, 0xa8642c][k], kind: 3, post: true, act }); } });
  const g = folk(l); scene.add(g); crew = { tick() {}, free() { g.removeFromParent(); g.traverse((o) => { if (o.isInstancedMesh) { o.geometry.dispose(); o.dispose(); } }); } };
}

export function lineup({ T, cars, top }) {
  const at = (m) => Math.round(m / T.ds), big = Math.max(...top.map((c) => c.dims.box.z1 - c.dims.box.z0)), tall = Math.max(...top.map((c) => c.dims.box.y1)), wide = Math.max(...top.map((c) => 2 * c.dims.wheels.FL.x)), side = clamp(wide + 1.5, 3.1, 4.2);
  const stand = (c, i, q) => { c.remote = false; c.wait = 0; c.wreckT = 0; c.repair(); if (c.model) c.model.heal(); c.place(i, q); c.held = true; c.boost = c.fleet = 0; c.shield = false; Object.assign(c.input, { steer: 0, throttle: 0 }); };
  // die Kamera schaut zurück: rechts auf der Bahn ist links im Bild, dort steht wie auf jedem Treppchen der Zweite
  top.forEach((c, k) => stand(c, at(8 - c.dims.box.z1 + big * 0.5 - (k ? 1.8 + k * 0.6 : 0)), k === 0 ? 0 : k === 1 ? side : -side));
  cars.filter((c) => !top.includes(c)).forEach((c, k) => stand(c, T.N - at(9 + big + Math.floor(k / 2) * (big + 5) + c.dims.box.z1), k % 2 ? 2.8 : -2.8));
  cheer(T, top); return { s: 8 + big * 0.5, big, tall, side };
}

export function shot({ T, cam, spot, t, low = false }) {
  crew?.tick(t);
  const k = still ? 0.3 : clamp(t / LENGTH, 0, 1), e = k * k * (3 - 2 * k), i = Math.round(spot.s / T.ds), tx = T.TX[i], tz = T.TZ[i], a = (e - 0.5) * 0.85, need = Math.max((spot.side * 2 + 3.2) * Math.max(1, 16 / 9 / cam.aspect), spot.tall * 4.4), D = need * 0.46 / Math.tan(17 * Math.PI / 180) / Math.max(1.35, cam.aspect * 0.95) + 0.6;
  const P = T.point(i - Math.round(spot.big * 0.25 / T.ds), 0), y = T.surf(i, 0), c = Math.cos(a), s = Math.sin(a), dx = tx * c - tz * s, dz = tz * c + tx * s; cam.fov = low ? 48.4 : 34; cam.updateProjectionMatrix();
  cam.position.set(P[0] + dx * (D + spot.big * 0.25), y + 0.9 + spot.tall * 0.55 + e * 0.5, P[2] + dz * (D + spot.big * 0.25)); cam.up.set(0, 1, 0); cam.lookAt(P[0], y + (low ? (D + spot.big * 0.25) * Math.tan(24.2 * Math.PI / 180) * 0.57 : spot.tall * 0.85), P[2]);
}

export function mountGame(game) {
  const api = window.__race, skip = el('button', { type: 'button', class: 'btn', text: 'Skip to results' }), dlg = el('dialog', { class: 'podium-d', 'aria-label': 'Podium' }), root = document.documentElement; let next = null, timer = 0, undo = null; const C = card(dlg, (id) => game.SPECS[id]?.name || id || ''); dlg.append(skip); document.body.append(dlg); skip.onclick = () => dlg.close();
  function done(go) { clearTimeout(timer); if (undo) undo(); undo = null; C.hide(); const f = next; next = null; root.classList.remove('podium-on'); if (go && f) f(); }
  dlg.addEventListener('close', () => done(true));   // Knopf, Escape oder Zeit um
  const P = {
    get on() { return !!undo; },
    stop() { next = null; if (dlg.open) dlg.close(); if (undo) done(false); },
    play(rows, then, all = true) {   // all = false: wer noch fährt, bleibt stehen, wo er ist, und fährt danach weiter
      const first = winners(rows); if (!first.length || undo || !api || game.state !== 'race') { then(); return; }
      const race = api.race, out = all ? [] : game.racers.filter((c) => !c.done), cars = game.racers.filter((c) => !out.includes(c)), top = first.map((r) => [r, cars.find((c) => c.uid === r.uid)]).filter((x) => x[1]); if (!top.length) { then(); return; }
      const step = race.step, cam = api.cam3, follow = cam.follow, view = cam.view; let t = 0; const spot = lineup({ T: game.T, cars, top: top.map((x) => x[1]) }); cam.set(0); cam.follow = (_, dt) => { t += dt; shot({ T: game.T, cam: api.cam, spot, t }); }; race.step = () => {}; out.forEach((c) => { c.held = true; }); undo = () => { dismiss(); cam.follow = follow; race.step = step; out.forEach((c) => { c.held = false; }); cam.set(view); };      // die Rennuhr steht so lange
      next = then; root.classList.add('podium-on'); C.show(top.map((x) => x[0])); dlg.showModal(); skip.focus(); timer = setTimeout(() => dlg.close(), LENGTH * 1000);
    }
  };
  // Einzelrennen: die Ergebnistafel wartet, bis die ersten drei da sind und niemand mehr auf die Aufstellung zurast; dauert es zu lange, kommt sie ohne Ehrung
  let watch = 0; const open = () => { clearInterval(watch); watch = 0; root.classList.remove('podium-wait'); const b = document.getElementById('rAgain'); if (!document.getElementById('results').hidden && !b.hidden) b.focus(); };
  game.on('state', (s) => { if (s === 'race') setTimeout(warm, 5000); if (s !== 'race' && s !== 'pause') { P.stop(); if (watch) open(); } });
  game.on('finish', (c) => {
    const race = api?.race; if (!race || race.opt.net || !c.mine || c !== game.me || watch || race.cars.length < 2) return; let n = 0; root.classList.add('podium-wait');
    watch = setInterval(() => {
      if (game.state !== 'race') return; if (n++ > 60) { open(); return; } const L = game.T.length, l = race.standings(), left = race.cars.filter((x) => !x.done);
      if (n < 8 || l.filter((r) => r.time).length < Math.min(3, l.length) || left.some((x) => L - x.loc.s < 450 || x.loc.s < 60)) return; clearInterval(watch); P.play(l, open, false);
    }, 250);
  });
  return P;
}

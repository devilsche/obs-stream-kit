/* Race – Siegerehrung der ersten drei: Autos auf der Zielgeraden, Kamerafahrt, Namen, Konfetti. Für die OBS-Quelle (stage.js, live.js) und das Spiel (lobby.js).
 *   winners(liste)                       aus Ergebniszeilen die ersten drei Gewerteten; [] = keine Ehrung (niemand im Ziel oder nur ein Auto am Start)
 *   lineup({ T, cars, top })             stellt die Autos auf (top = Autos in der Reihenfolge der Plätze), das übrige Feld steht dahinter → Blickpunkt. Neben den ersten dreien jubelt die Boxencrew
 *   dismiss()                            schickt die Crew wieder weg
 *   shot({ T, cam, spot, t })            Kamera zur Zeit t (s seit Beginn); ohne Bewegung bei prefers-reduced-motion
 *   card(eltern) → { show(liste), hide() }   Namen und Konfetti (podium.css). Das Konfetti läuft hinter einer Maske: am Bildrand ist es immer schon durchsichtig
 *   mountGame(game) → { play(liste, weiter), stop(), on }    Ehrung im Spiel als überspringbarer Dialog; hängt sich von außen in die Kamera */
import * as THREE from 'three';
import { el, still } from './core.js';
import { folk, ready } from './folk.js';
export const LENGTH = 9;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ORD = ['1st', '2nd', '3rd'];

export const winners = (list) => (list.length < 2 ? [] : list.filter((r) => r.place >= 1 && r.place <= 3 && r.time > 0).sort((a, b) => a.place - b.place).slice(0, 3));

// Boxencrew in den Lücken zwischen den Autos, im Overall in Gold, Silber und Bronze
let crew = null; export const dismiss = () => { crew?.removeFromParent(); crew?.traverse((o) => { if (o.isInstancedMesh) { o.geometry.dispose(); o.dispose(); } }); crew = null; };
function cheer(T, top) {
  dismiss(); const scene = top[0].model?.root.parent; if (!scene || !ready()) return; const l = [], S = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  top.forEach((c, k) => { const w = c.dims.wheels.FL.x + 0.62, front = c.dims.box.z1; for (const [sd, dz, act] of k ? [[k === 1 ? 1 : -1, 0.5, k === 1 ? ['cheer1', 'clap'] : ['clap', 'fist']]] : [[1, 0.1, ['win', 'cheer']], [-1, 0.25, ['fist', 'cheer']]]) {
    const p = new THREE.Vector3(sd * w, 0, front - dz).applyQuaternion(c.model.root.quaternion.set(c.cur.qx, c.cur.qy, c.cur.qz, c.cur.qw)).add(new THREE.Vector3(c.cur.x, c.cur.y, c.cur.z)), at = {}; T.locate(p.x, p.z, c.loc.i, at); const i = at.i; p.y = T.surf(i, at.q);
    l.push({ m: new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(T.TZ[i], -T.TX[i]) + sd * 0.25), S), shirt: [0xe0a800, 0xc4c8d0, 0xa8642c][k], kind: 3, post: true, act }); } });
  crew = folk(l); scene.add(crew);
}

export function lineup({ T, cars, top }) {
  const at = (m) => Math.round(m / T.ds), big = Math.max(...top.map((c) => c.dims.box.z1 - c.dims.box.z0)), tall = Math.max(...top.map((c) => c.dims.box.y1)), wide = Math.max(...top.map((c) => 2 * c.dims.wheels.FL.x)), side = clamp(wide + 1.5, 3.1, 4.2);
  const stand = (c, i, q) => { c.remote = false; c.wait = 0; c.wreckT = 0; c.repair(); if (c.model) c.model.heal(); c.place(i, q); c.held = true; Object.assign(c.input, { steer: 0, throttle: 0 }); };
  // die Kamera schaut zurück: rechts auf der Bahn ist links im Bild, dort steht wie auf jedem Treppchen der Zweite
  top.forEach((c, k) => stand(c, at(8 - c.dims.box.z1 + big * 0.5 - (k ? 1.8 + k * 0.6 : 0)), k === 0 ? 0 : k === 1 ? side : -side));
  cars.filter((c) => !top.includes(c)).forEach((c, k) => stand(c, T.N - at(9 + big + Math.floor(k / 2) * (big + 5) + c.dims.box.z1), k % 2 ? 2.8 : -2.8));
  cheer(T, top); return { s: 8 + big * 0.5, big, tall, side };
}

export function shot({ T, cam, spot, t }) {
  const k = still ? 0.3 : clamp(t / LENGTH, 0, 1), e = k * k * (3 - 2 * k), i = Math.round(spot.s / T.ds), tx = T.TX[i], tz = T.TZ[i], a = (e - 0.5) * 0.85, need = Math.max((spot.side * 2 + 3.2) * Math.max(1, 16 / 9 / cam.aspect), spot.tall * 4.4), D = need * 0.46 / Math.tan(17 * Math.PI / 180) / Math.max(1.35, cam.aspect * 0.95) + 0.6;
  const P = T.point(i - Math.round(spot.big * 0.25 / T.ds), 0), y = T.surf(i, 0), c = Math.cos(a), s = Math.sin(a), dx = tx * c - tz * s, dz = tz * c + tx * s; cam.fov = 34; cam.updateProjectionMatrix();
  cam.position.set(P[0] + dx * (D + spot.big * 0.25), y + 0.9 + spot.tall * 0.55 + e * 0.5, P[2] + dz * (D + spot.big * 0.25)); cam.up.set(0, 1, 0); cam.lookAt(P[0], y + spot.tall * 0.85, P[2]);
}

export function card(parent, names) {
  const list = el('ol'), sky = el('canvas', { class: 'confetti', width: 960, height: 540 }), box = el('section', { class: 'podium', 'aria-label': 'Podium' }, el('h2', { text: 'Podium' }), list); sky.setAttribute('aria-hidden', 'true'); parent.append(sky, box); let g = null, run = 0, bits = [], last = 0;
  const INK = ['#f2b705', '#ffd95e', '#8a4bb0', '#c79be0', '#ffffff'];
  const born = (b, y) => Object.assign(b, { x: Math.random() * 960, y, v: 70 + Math.random() * 70, w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, a: Math.random() * 7, r: 1 + Math.random() * 3, f: Math.random() * 7, c: INK[Math.floor(Math.random() * INK.length)] });
  function fall(now, id) {
    if (id !== run) return; const dt = Math.min(0.05, (now - last) / 1000) || 0.016; last = now; g.clearRect(0, 0, 960, 540);
    for (const b of bits) { b.y += b.v * dt; b.f += b.r * dt; b.a += b.r * 0.7 * dt; if (b.y > 552) born(b, -12); g.save(); g.translate(b.x + Math.sin(b.f) * 16, b.y); g.rotate(b.a); g.scale(1, Math.cos(b.f * 2.3)); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore(); }
    requestAnimationFrame((t) => fall(t, id));
  }
  return {
    box, show(rows) {
      list.replaceChildren(...rows.map((r) => el('li', { class: 'p' + r.place }, el('b', { text: ORD[r.place - 1] }), el('strong', { text: r.driver || r.name }), el('span', { text: names(r.car) })))); box.classList.add('on'); if (still) return;
      g ||= sky.getContext('2d'); const id = ++run; bits = Array.from({ length: 150 }, () => born({}, -12 - Math.random() * 600)); last = 0; sky.classList.add('on'); requestAnimationFrame((t) => fall(t, id));   // fällt von oben ins Bild, nichts erscheint mitten darin
    },
    hide() { box.classList.remove('on'); sky.classList.remove('on'); const id = run; setTimeout(() => { if (id === run && g) { run++; g.clearRect(0, 0, 960, 540); } }, 900); }
  };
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
  game.on('state', (s) => { if (s !== 'race' && s !== 'pause') { P.stop(); if (watch) open(); } });
  game.on('finish', (c) => {
    const race = api?.race; if (!race || race.opt.net || !c.mine || c !== game.me || watch || race.cars.length < 2) return; let n = 0; root.classList.add('podium-wait');
    watch = setInterval(() => {
      if (game.state !== 'race') return; if (n++ > 60) { open(); return; } const L = game.T.length, l = race.standings(), left = race.cars.filter((x) => !x.done);
      if (n < 8 || l.filter((r) => r.time).length < Math.min(3, l.length) || left.some((x) => L - x.loc.s < 450 || x.loc.s < 60)) return; clearInterval(watch); P.play(l, open, false);
    }, 250);
  });
  return P;
}

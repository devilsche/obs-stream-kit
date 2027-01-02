/* Race – Kamera: Verfolger (nah, weit), Haube, Cockpit, Ausstellung im Menü; dazu Umschauen und Rückblick.
 *   createCamera({ cam, T, input, post, seat }) → { follow(me, dt), show(stage, body, t), next(), set(n), jolt(v), cut(), view, cockpit, back }
 * Lange und hohe Fahrzeuge: Abstand, Höhe und Blickpunkt folgen den Maßen des Modells; Spec-Feld cam: [d, h, a] übersteuert (Abstand hinter der Mitte, Höhe, Blickhöhe). */
import * as THREE from 'three';
import { clamp, ease, still } from './core.js';
import { BORE } from './track.js';
const VIEWS = [{ chase: 1 }, { chase: 1, far: 1 }, { hood: 1 }, { cockpit: 1 }], Y1 = new THREE.Vector3(0, 1, 0);

// Verfolger: ein Pkw von 4,4 m Länge und 1,3 m Höhe steht 5,4 m vor der Kamera auf 1,75 m
export function chase(spec, box) { const tall = Math.max(0, box.y1 - 1.3), auto = [3.2 - box.z0 + tall * 1.7, 1.75 + tall * 1.25, 0.85 + tall * 0.6]; return spec.cam || auto; }

export function createCamera({ cam, T, input, post, seat, view = 0 }) {
  const cp = new THREE.Vector3(), ct = new THREE.Vector3(), dirv = new THREE.Vector3(0, 0, 1), vd = new THREE.Vector3(), tmp = new THREE.Vector3(), up = new THREE.Vector3(), L0 = {}, blur = post.opts.blur;
  let fov = 62, shake = 0, sq = 0, roll = 0, pushy = 0, ax = 0, lv = 0, snap = true, turnV = 0, turnH = 0, back = false, base = blur; const into = { x: 0, v: 0 };   // Blick in die Kurve

  // Tunnel: 0 = frei, 1 = Kamera muss unter das Gewölbe. Sie sinkt, bevor das Auto einfährt, und steigt erst, wenn sie selbst wieder draußen ist
  const soft = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  function bore(i, j) { const t = T.tunnel; if (!t) return 0; return soft(-45, -2, (Math.max(i, j) - t.a) * T.ds) * (1 - soft(3, 30, (Math.min(i, j) - t.b) * T.ds)); }

  // Umschauen: von außen ganz herum (Stick am Anschlag = 180°, zur Mitte hin feiner), im Cockpit nur so weit, wie ein Kopf sich dreht. Weich zur Seite, der Rückblick schneidet hart um. Während des Schwenks zeichnet die Bewegungsunschärfe nicht, sonst verwischt das ganze Bild
  function around(dt, V) {
    const l = input.look(), side = V.chase ? [1.55, Math.PI] : [1.2, 1.7], w = back || l.back ? 0 : l.key ? l.key * side[0] : l.x * side[1] * (V.chase ? 0.8 + 0.2 * Math.abs(l.x) : 1), k = 1 - Math.exp(-dt * 11), v0 = turnV, h0 = turnH;
    if (l.back !== back) { back = l.back; turnV = turnH = 0; post.cut(); if (V.cockpit) seat(!back); }
    turnV += (w - turnV) * k; turnH += (l.y * 0.5 - turnH) * k; if (Math.abs(turnV) < 1e-4) turnV = 0; if (Math.abs(turnH) < 1e-4) turnH = 0;
    const rate = dt > 0 ? (Math.abs(turnV - v0) + Math.abs(turnH - h0)) / dt : 0; post.opts.blur = base * clamp(1.15 - rate * 1.6, 0, 1);
  }

  function follow(me, dt) {
    if (snap) { into.x = me.v.steer; into.v = 0; } else ease(into, me.v.steer, 6.5, dt);   // der Kopf folgt dem Lenken weich, nicht starr
    const v = me.v, V = VIEWS[view], b = me.model.tpl.box, sp = me.speed, q = me.model.root.quaternion, k = clamp(sp / 85, 0, 1.1);
    const acc = dt > 0 ? clamp((me.fwd - lv) / dt, -20, 14) : ax; lv = me.fwd; ax += (acc - ax) * Math.min(1, dt * 5); shake = Math.max(0, shake - dt * 2.6); sq += dt * (18 + sp * 0.5); around(dt, V);
    const rough = me.air ? 0 : me.surf.reduce((s, x) => s + ([0, 0.5, 0.7, 1, 0.5, 0.7, 0.6, 0.35, 0.12][x] || 0), 0) / me.surf.length * Math.min(1, sp / 18), am = still ? 0 : (shake * 0.05 + rough * 0.012 + k * k * 0.0012) * (V.cockpit ? 0.12 : V.hood ? 0.4 : 1), nx = (Math.sin(sq * 2.1) + Math.sin(sq * 3.7)) * am, ny = (Math.sin(sq * 2.9 + 1) + Math.cos(sq * 4.3)) * am;
    let f;
    if (!V.chase && back) { // Rückblick von innen: freier Blick nach hinten von der Heckkante, nicht durch Kopfstütze und Rückwand
      cam.position.set(0, b.y0 + (b.y1 - b.y0) * 0.8, b.z0 - 0.06).applyQuaternion(q).add(tmp.set(v.x, v.y, v.z)); cam.up.set(0, 1, 0).applyQuaternion(q); cam.lookAt(tmp.set(0, -0.06, -1).applyQuaternion(q).multiplyScalar(20).add(cam.position)); f = 58;
    } else if (!V.chase) {
      tmp.set(...(V.cockpit ? me.spec.eye : (b.y1 > 1.8 ? [0, b.y0 + (b.y1 - b.y0) * 0.6, b.z1 + 0.06] : [0, b.y0 + (b.y1 - b.y0) * (b.y1 < 1.35 ? 0.83 : 0.76), b.z1 * (b.y1 < 1.35 ? 0.5 : 0.42)]))); if (V.hood && me.gun && b.y1 <= 1.8) { tmp.y = Math.max(tmp.y, me.gun[0] + 0.44); tmp.z = Math.min(tmp.z, me.gun[1] - 0.5); } tmp.applyQuaternion(q); cam.position.set(v.x, v.y, v.z).add(tmp); up.set(0, 1, 0).applyQuaternion(q);
      tmp.set((V.cockpit ? -0.02 : 0) - Math.sin(into.x) * (V.cockpit ? 0.55 : 0.25), (V.cockpit ? -0.13 - (me.spec.look || 0) : -0.05) - ax * 0.002, 1); if (turnV || turnH) { tmp.y += turnH; tmp.applyAxisAngle(Y1, -turnV); }
      tmp.applyQuaternion(q); cam.position.y += ny; cam.up.copy(up); if (still && me.uy < 0.7) cam.up.copy(Y1);   // reduzierte Bewegung: der Horizont rollt beim Überschlag nicht mit
      cam.lookAt(tmp.multiplyScalar(20).add(cam.position)); f = V.cockpit ? 62 + k * 7 : 62 + k * 20;
    } else {
      const [d0, h0, a0] = chase(me.spec, b), d = V.far ? d0 * 1.52 : d0, h = V.far ? h0 * 1.55 : h0;
      // Blickrichtung zwischen Nase und Fahrtrichtung: beim Driften sieht man, wohin es geht
      tmp.set(me.fx, 0, me.fz); if (me.uy < 0.4 && !snap) tmp.copy(dirv); if (sp > 4) tmp.lerp(up.set(me.cur.vx, 0, me.cur.vz).normalize().multiplyScalar(me.fwd < -1 ? -1 : 1), clamp((sp - 4) / 14, 0, 0.62)); tmp.normalize(); if (snap) { dirv.copy(tmp); pushy = 0; roll = 0; }
      dirv.lerp(tmp, 1 - Math.exp(-dt * (5.5 + k * 5))).normalize(); vd.copy(dirv).applyAxisAngle(Y1, back ? Math.PI : -turnV);
      pushy += (clamp(ax * 0.045, -0.75, 0.5) - pushy) * Math.min(1, dt * 4); const cs = back ? -1 : Math.cos(turnV), D = d + (b.z1 + b.z0) * (1 - cs) / 2 + pushy + k * 0.55 + 0.65, H = h - k * 0.32; roll += (clamp(-me.cur.wy * sp * 0.0011, -0.035, 0.035) - roll) * Math.min(1, dt * 4);
      // Bezugspunkt ist die Hinterachse: beim Einlenken schwenkt die Nase, das Heck bleibt im Bild stehen
      const az = me.dims.wheels.RL.z, rxx = v.x + me.fx * az, rzz = v.z + me.fz * az, D2 = D + az * cs;   // beim Herumschwenken bleibt der Abstand zum Auto, auch bei langen Fahrzeugen
       cp.set(rxx - vd.x * D2, v.y + H - turnH * 1.6, rzz - vd.z * D2);
      T.locate(cp.x, cp.z, me.loc.i, L0); const w = bore(L0.i, me.loc.i), wall = T.rail(L0.i, L0.q < 0 ? -1 : 1) - 0.35, lim = wall + (Math.min(wall, BORE.hw - 1) - wall) * w; if (Math.abs(L0.q) > lim) { const o = Math.sign(L0.q) * (Math.abs(L0.q) - lim); cp.x += T.TZ[L0.i] * o; cp.z -= T.TX[L0.i] * o; } if (w) { const q = Math.min(Math.abs(L0.q), lim) / BORE.hw, top = T.surf(L0.i, L0.q) + BORE.spring + (BORE.crown - BORE.spring) * Math.sqrt(1 - q * q) - 0.9; if (cp.y > top) cp.y += (top - cp.y) * w; }
      cp.y = Math.max(cp.y, T.surf(L0.i, L0.q) + 0.7);
      cam.position.set(cp.x + nx, cp.y + ny, cp.z); cam.up.set(0, 1, 0); const far = 5 - az * cs; ct.set(rxx + vd.x * far, v.y + a0 + turnH * 2.5, rzz + vd.z * far); cam.lookAt(ct); cam.rotateZ(still ? 0 : roll); f = 56 + k * 27;
    }
    fov = snap ? f : fov + (f - fov) * Math.min(1, dt * 4); cam.fov = fov; cam.updateProjectionMatrix(); snap = false;
  }

  // Ausstellung: das Fahrzeug steht zwischen den Spalten des Menüs, die Kamera kreist im passenden Abstand
  function show(model, b, t) {
    post.opts.blur = 0;
    const x = model.tpl.box, len = x.z1 - x.z0, wide = innerWidth > 1100 ? (innerWidth - 700) / innerWidth : 0.9, a = still ? 0.7 : 0.7 + t * 0.12; cam.fov = 34;
    const r = Math.max(4.4, (len * 0.5 + 0.35) / (Math.tan(cam.fov * Math.PI / 360) * cam.aspect * wide) + 0.7, x.y1 * 2.3), mid = (x.y0 + x.y1) / 2; cam.position.set(b.x + Math.sin(a) * r, b.y + Math.max(1.25, x.y1 * 0.95) + r * 0.03, b.z + Math.cos(a) * r); cam.up.set(0, 1, 0); cam.lookAt(ct.set(b.x, b.y + mid * 0.85, b.z)); cam.updateProjectionMatrix();
  }

  const api = {
    follow, show, jolt: (v) => { shake = Math.min(1.4, shake + v); }, cut() { snap = true; turnV = turnH = 0; post.cut(); }, get view() { return view; }, get cockpit() { return !!VIEWS[view].cockpit; }, get back() { return back; },
    get turn() { return turnV; }, set(n) { view = ((n % VIEWS.length) + VIEWS.length) % VIEWS.length; seat(api.cockpit); api.cut(); }, next() { api.set(view + 1); }, blur(x) { base = x; post.opts.blur = x; }
  }; return api;
}

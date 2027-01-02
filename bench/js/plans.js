/* Prüfstand – Abläufe je Auto. Ein- und Ausstieg kommen als Clip aus Pilot und werden in Stützpunkte zerlegt; Klettern und Stehen entstehen hier aus der gemessenen Karosserie.
 * Jeder Ablauf: { length, seat, end, hip, hand_l, hand_r, foot_l, foot_r: [[t, x, y, z]…], yaw, lean: [[t, Grad]…], grip_l, grip_r: [[t, 0–1]…], door: [[t, 0–1]…] } – Hüfte = Becken, Hände = Handgelenk, Füße = Knöchel. */
import { LIMBS, arr } from './rig.js';
export const ANKLE = 0.115, SCENES = [['exit', 'Get out, driver door'], ['enter', 'Get in, driver door'], ['bonnet', 'Climb onto the bonnet'], ['roof', 'Climb onto the roof'], ['stand', 'Stand on the roof'], ['hold', 'Hold on while the car drives'], ['down', 'Climb down from the roof'], ['jump', 'Jump off the roof']];
const r3 = (v) => Math.round(v * 1000) / 1000, key = (t, p) => [r3(t), ...p.map(r3)], smooth = (v) => { const u = Math.min(1, Math.max(0, v)); return u * u * (3 - 2 * u); };
const DOOR = { exit: (t) => smooth((t - 0.35) / 0.60) * (1 - smooth((t - 3.50) / 0.65)), enter: (t) => smooth((t - 0.50) / 0.65) * (1 - smooth((t - 3.30) / 0.60)) };   // wie carDoor() in Pilots walker.cpp

function fromClip(rig, car, id, what) {
  const clip = (what === 'exit' ? 'ExitCar' : 'EnterCar') + (id === 'uaz' ? '' : '_' + id), len = rig.clips[clip].duration, p = { clip, reverse: what === 'enter', length: r3(len), seat: car.shape.pilot, end: [car.shape.exit[0], r3(car.ground), car.shape.exit[2]], hip: [], yaw: [], lean: [], door: [] }; for (const n of LIMBS) p[n] = [];
  const n = Math.round(len / 0.1); for (let i = 0; i <= n; i++) { const t = (len * i) / n; rig.clip(clip, p.reverse ? len - t : t, p.seat); const [y, l] = rig.heading(); p.hip.push(key(t, arr(rig.at('pelvis')))); for (const k of LIMBS) p[k].push(key(t, arr(rig.at(k)))); p.yaw.push(key(t, [y])); p.lean.push(key(t, [l])); p.door.push(key(t, [DOOR[what](t)])); } return p;
}
/** Längsschnitt der Karosserie: Stoßstange, Haube, Dach als Trittflächen */
export function levels(shell, ground, lo, hi) {
  const prof = []; for (let z = hi[2] + 0.35; z > lo[2] - 0.3; z -= 0.02) { const l = [-0.16, 0, 0.16].map((x) => shell.top(x, z)).filter((v) => v !== null && v > ground + 0.12); prof.push([z, l.length > 1 ? Math.max(...l) : null]); }
  const y = (z) => { let b = null, d = 0.03; for (const [q, h] of prof) if (h !== null && Math.abs(q - z) < d) { d = Math.abs(q - z); b = h; } return b; }, solid = prof.filter((q) => q[1] !== null), front = solid[0][0], max = Math.max(...solid.map((q) => q[1])), roofFront = solid.find((q) => q[1] > max - 0.16)[0], roofBack = solid.filter((q) => q[1] > max - 0.2).at(-1)[0];
  let top = [], now = []; for (const q of solid) { if (q[0] > roofFront) continue; if (q[1] > max - 0.22) { now.push(q); if (now.length > top.length) top = now; } else now = []; } const open = top.length < 30 || roofFront - top[0][0] > 0.3;   // Rolldach oder offenes Auto: dort steht niemand
  let run = [], best = []; for (let i = 3; i < solid.length - 3; i++) { const [z, h] = solid[i]; if (z < roofFront + 0.1) break; const sl = Math.abs(solid[i - 3][1] - solid[i + 3][1]) / 0.12; if (sl < 0.45 && h > ground + 0.5) { run.push(solid[i]); if (run.length > best.length) best = run; } else run = []; }
  return { y, open, front, roofFront, roofBack, max, bonnet: best.length > 9 ? best : null, prof };
}
/** Tritte von vorn nach hinten: [z des Knöchels, Höhe der Fläche] */
function holds(L, ground, far) {
  const out = [[L.front + 0.5, ground]], add = (z, h) => out.push([z, h]), last = () => out.at(-1)[1]; const b = L.y(L.front - 0.05), c = L.y(L.front - 0.1); if (b !== null && b - ground < 0.78 && Math.abs(b - (c ?? b)) < 0.06 && !(L.bonnet && Math.abs(L.bonnet[0][1] - b) < 0.12)) add(L.front + 0.05, b);   // nur, wenn sie weit genug vorsteht
 
  const climb = (z, h) => { const far = out.at(-1)[0] - z; if (h - last() > 0.3 && out.length > 1 && far > 0.55) { const m = z + far * 0.45, v = L.y(m); if (v !== null && v > last() + 0.1 && v < h) add(m, v); } while (h - last() > 0.72) { const want = last() + Math.min(0.6, (h - last()) / 2); let best = null; for (const [q, v] of L.prof) if (v !== null && q > z && q < L.front && (best === null || Math.abs(v - want) < Math.abs(best[1] - want))) best = [q, v]; if (!best || best[1] - last() < 0.15) break; add(best[0] + 0.06, best[1]); } add(z, h); };
  if (L.bonnet) { const a = L.bonnet[Math.min(7, L.bonnet.length - 1)], e = L.bonnet.at(-1); climb(a[0], a[1]); if (a[0] - e[0] > 0.3) add(e[0] + 0.05, L.y(e[0] + 0.05) ?? e[1]); } if (far === 'bonnet') return out; const z = L.roofFront - 0.22; climb(z, L.y(z)); add(z - 0.4, L.y(z - 0.4)); return out;
}
/** Kletterer: beide Füße nacheinander auf jeden Tritt, Blick zum Heck. Die Hüfte bleibt in Reichweite beider Beine, Hände stützen sich auf die nächste erreichbare Fläche. */
function climb(shell, L, ground, far) {
  const H = holds(L, ground, far), p = { hip: [], yaw: [[0, 180]], lean: [], grip_l: [], grip_r: [] }; for (const n of LIMBS) p[n] = []; let t = 0; const at = { l: [0.12, H[0][1] + ANKLE, H[0][0]], r: [-0.12, H[0][1] + ANKLE, H[0][0]] };
  const hip = (w) => { const z = at.l[2] * w + at.r[2] * (1 - w), x = (at.l[0] * w + at.r[0] * (1 - w)) * 0.7; let y = Math.min(...['l', 'r'].map((s) => at[s][1] + Math.sqrt(Math.max(0.04, 0.80 ** 2 - (at[s][2] - z) ** 2 - (at[s][0] - x) ** 2)))); y = Math.min(y, Math.min(at.l[1], at.r[1]) + 0.80); return [x, y + 0.03, z]; };
  const put = (time, w, lean, h = hip(w)) => { p.hip.push(key(time, h)); p.lean.push([r3(time), r3(lean)]); return h; }, foot = (s, time) => p['foot_' + s].push(key(time, at[s]));
  const grip = (time, v) => { p.grip_l.push([r3(time), v]); p.grip_r.push([r3(time), v]); }, reach = (h, lean) => { const a = (lean * Math.PI) / 180, sy = h[1] + 0.42 * Math.cos(a), sz = h[2] - 0.42 * Math.sin(a); let best = null; for (let z = sz + 0.05; z > sz - 0.52; z -= 0.02) { const y = L.y(z); if (y === null) continue; const d = Math.hypot(y + 0.05 - sy, z - sz, 0.04); if (d < 0.52 && y > at.l[1] + 0.15 - ANKLE && (!best || y + (sz - z) * 0.6 > best[2])) best = [y + 0.05, z, y + (sz - z) * 0.6]; } return best; };
  foot('l', 0); foot('r', 0); put(0, 0.5, 2); grip(0, 0); t = 0.25;
  for (let i = 1; i < H.length; i++) {
    const [z, y] = H[i], rise = y - H[i - 1][1], lean = rise > 0.25 ? Math.min(42, 14 + rise * 42) : 6, swing = 0.5 + Math.max(0, rise) * 0.35, hold = rise > 0.25 ? reach(hip(0.5), lean) : null, from = t;
    if (hold) { put(t + 0.4, 0.45, lean); for (const [s, x] of [['l', 0.21], ['r', -0.21]]) { const v = [x, hold[0], hold[1]]; if (p['hand_' + s].length) p['hand_' + s].push(key(t - 0.01, p['hand_' + s].at(-1).slice(1))); p['hand_' + s].push(key(p['hand_' + s].length ? t : 0, v)); } grip(t, 0); grip(t + 0.42, 1); foot('l', t + 0.42); foot('r', t + 0.42); t += 0.46; }
    for (const s of ['l', 'r']) { const o = s === 'l' ? 'r' : 'l', w = s === 'l' ? 0.15 : 0.85; foot(s, t); put(t, w, lean); const a = at[s], b = [a[0], y + ANKLE, z]; if (rise > 0.1) p['foot_' + s].push(key(t + swing * 0.5, [a[0] * 1.2, b[1] + 0.05, a[2] + (b[2] - a[2]) * 0.15 + 0.04]), key(t + swing * 0.78, [a[0] * 1.15, b[1] + 0.09, a[2] + (b[2] - a[2]) * 0.7])); else p['foot_' + s].push(key(t + swing * 0.5, [a[0] * 1.1, Math.max(a[1], b[1]) + 0.09, (a[2] + b[2]) / 2])); at[s] = b; foot(s, t + swing); foot(o, t + swing); if (s === 'l') put(t + swing, 0.2, lean); else put(t + swing, 0.5, lean * 0.6); t += swing + 0.08; }
    if (hold) { grip(Math.max(from + 0.5, t - 0.4), 1); grip(t + 0.05, 0); } put(t + 0.12, 0.5, i === H.length - 1 ? 2 : 5); foot('l', t + 0.12); foot('r', t + 0.12); t += 0.2;
  }
  put(t + 0.4, 0.5, 1); for (const n of ['hand_l', 'hand_r']) if (!p[n].length) delete p[n]; return { ...p, length: r3(t + 0.4), seat: null, start: [0, r3(ground), r3(H[0][0])], end: [0, r3(H.at(-1)[1]), r3(H.at(-1)[0])], yaw: [[0, 180], [r3(t + 0.4), 180]] };
}
/** derselbe Ablauf rückwärts */
export const backwards = (p) => { const q = { ...p, start: p.end, end: p.start }; for (const k of Object.keys(p)) if (Array.isArray(p[k]) && Array.isArray(p[k][0])) q[k] = p[k].map(([t, ...v]) => [r3(p.length - t), ...v]).reverse(); return q; };
function stand(L, low) {
  const z = (L.roofFront + Math.max(L.roofBack, L.roofFront - 1.6)) / 2, a = low ? 0.19 : 0.13, f = [z + (low ? 0.17 : 0.03), z - (low ? 0.2 : 0.03)], y = f.map((q) => L.y(q) + ANKLE), len = 4, p = { length: len, seat: null, start: [0, r3(L.y(z)), r3(z)], end: [0, r3(L.y(z)), r3(z)], foot_l: [key(0, [-a, y[0], f[0]]), key(len, [-a, y[0], f[0]])], foot_r: [key(0, [a, y[1], f[1]]), key(len, [a, y[1], f[1]])], yaw: [[0, 0], [len, 0]] }, hy = Math.min(...y) + (low ? 0.3 : 0.8), sway = low ? 0.05 : 0.015;
  p.hip = [0, 1, 2, 3, 4].map((t) => key(t, [[0, sway, 0, -sway, 0][t], hy + (t % 2 ? 0.01 : 0), z - (low ? 0.1 : 0)])); p.lean = [[0, low ? 66 : 1], [len, low ? 66 : 1]]; if (low) { const hz = z + 0.4; for (const [n, x] of [['hand_l', -0.3], ['hand_r', 0.3]]) { const h = key(0, [x, (L.y(hz) ?? L.max) + 0.05, hz]); p[n] = [h, [len, ...h.slice(1)]]; } p.grip_l = [[0, 1], [len, 1]]; p.grip_r = [[0, 1], [len, 1]]; } return p;
}
/** Absprung zur Fahrerseite: in die Knie, Flug mit Erdbeschleunigung, Landung federt ab */
function jump(shell, L, ground, half) {
  const z = L.roofFront - 0.5; let edge = 0; for (let x = 0; x > -half; x -= 0.02) { const h = shell.top(x, z); if (h === null || h < L.y(z) - 0.14) break; edge = x; } const x0 = edge + 0.13, y0 = (shell.top(x0, z) ?? L.y(z)), x1 = -half - 0.75, up = 0.5, fall = (up * 2.2 + Math.sqrt((up * 2.2) ** 2 + 2 * 9.81 * (y0 - ground))) / 9.81, t0 = 0.9, t1 = t0 + fall, len = t1 + 1.1, p = { air: true, length: r3(len), seat: null, start: [r3(x0), r3(y0), r3(z)], end: [r3(x1), r3(ground), r3(z)], yaw: [[0, -90], [r3(len), -90]] };
  const fly = (u) => [x0 + (x1 - x0) * u, y0 + up * 2.2 * fall * u - 4.905 * (fall * u) ** 2]; for (const [n, d] of [['foot_l', -0.12], ['foot_r', 0.12]]) p[n] = [key(0, [x0, y0 + ANKLE, z + d]), key(t0, [x0, y0 + ANKLE, z + d]), ...[0.25, 0.5, 0.75].map((u) => { const [x, y] = fly(u); return key(t0 + fall * u, [x, y + ANKLE + 0.1, z + d]); }), key(t1, [x1, ground + ANKLE, z + d]), key(len, [x1, ground + ANKLE, z + d])];
  p.hip = [key(0, [x0, y0 + 0.9, z]), key(0.55, [x0 + 0.1, y0 + 0.62, z]), key(t0, [x0 - 0.08, y0 + 0.9, z]), ...[0.25, 0.5, 0.75].map((u) => { const [x, y] = fly(u); return key(t0 + fall * u, [x, y + 0.84, z]); }), key(t1, [x1 + 0.06, ground + 0.82, z]), key(t1 + 0.22, [x1 + 0.12, ground + 0.5, z]), key(len - 0.15, [x1, ground + 0.9, z]), key(len, [x1, ground + 0.9, z])]; p.lean = [[0, 2], [0.55, 34], [t0, 12], [t1, 14], [t1 + 0.22, 42], [len - 0.15, 3], [len, 2]].map(([t, v]) => [r3(t), v]); return p;
}
/** alle Abläufe eines Autos; was nicht geht, fehlt mit Begründung */
export function build(rig, car, id) {
  const { shape, ground, body } = car, L = (car.levels = levels(body, ground, shape.box_low, shape.box_high));
  const out = { exit: fromClip(rig, car, id, 'exit'), enter: fromClip(rig, car, id, 'enter') }; if (!L.open) { const up = climb(body, L, ground, 'roof'); Object.assign(out, { roof: up, down: backwards(up), stand: stand(L, false), hold: stand(L, true), jump: jump(body, L, ground, Math.abs(shape.box_low[0])) }); } if (L.bonnet) out.bonnet = climb(body, L, ground, 'bonnet'); return out;
}

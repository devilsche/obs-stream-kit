/* Prüfstand – misst einen Ablauf Bild für Bild: reicht der Arm, steht der Fuß auf etwas, geht ein Knochen durchs Blech, rutscht ein Fuß? */
import { LIMBS, arr, track } from './rig.js';
import { ANKLE } from './plans.js';
const NAME = { hand_l: 'Left hand', hand_r: 'Right hand', foot_l: 'Left foot', foot_r: 'Right foot' }, BONES = [['Left thigh', 'thigh_l', 'calf_l', 0.25, 1], ['Right thigh', 'thigh_r', 'calf_r', 0.25, 1], ['Left shin', 'calf_l', 'foot_l', 0, 0.9], ['Right shin', 'calf_r', 'foot_r', 0, 0.9], ['Left upper arm', 'upperarm_l', 'lowerarm_l', 0, 1], ['Right upper arm', 'upperarm_r', 'lowerarm_r', 0, 1], ['Left forearm', 'lowerarm_l', 'hand_l', 0, 0.85], ['Right forearm', 'lowerarm_r', 'hand_r', 0, 0.85], ['Back', 'spine_01', 'neck_01', 0, 1], ['Head', 'neck_01', 'head_leaf', 0, 1.6]];
/** car: { body, door, openDoor(v), toDoor(p), ground }. Rückgabe: Liste { what, kind, from, to, worst, cm } */
export function check(rig, car, p) {
  const found = new Map(), n = Math.round(p.length * 30), base = new Set(); let prev = null;
  const note = (what, kind, t, v, cm) => { const k = what + kind; let l = found.get(k); if (!l) found.set(k, (l = [])); const e = l.at(-1); if (e && t - e.to < 0.11) { e.to = t; if (v > e.v) { e.v = v; e.worst = t; } } else l.push({ what, kind, from: t, to: t, worst: t, v, cm }); };
  const sit = p.clip && !p.reverse ? 0 : p.clip ? n : -1, cross = (t) => { const out = [], open = p.door ? track(p.door, t)[0] : 0; for (const [name, a, b, u, w] of BONES) { const A = rig.at(a), B = rig.at(b), s = arr(A.clone().lerp(B, u)), e = arr(A.clone().lerp(B, w)), h = car.body.hit(s, e); if (h !== null) out.push([name, 'through the body', h]); if (car.door && car.door.hit(car.toDoor(s, open), car.toDoor(e, open)) !== null) out.push([name, 'through the door', 0]); } return out; };
  if (sit >= 0) { rig.pose(p, sit / 30); for (const c of cross(sit / 30)) base.add(c[0] + c[1]); }   // was schon beim Sitzen im Polster steckt, zählt nicht
  for (let i = 0; i <= n; i++) {
    const t = Math.min(p.length, i / 30), miss = rig.pose(p, t), now = {}; for (const k of LIMBS) { if (miss[k] > 0.01) note(NAME[k], 'out of reach', t, miss[k] * 100, true); now[k] = arr(rig.at(k)); }
    for (const [name, kind] of cross(t)) if (!base.has(name + kind)) note(name, kind, t, 0);
    for (const k of ['foot_l', 'foot_r']) { const g = now[k], v = prev ? Math.hypot(g[0] - prev[k][0], g[1] - prev[k][1], g[2] - prev[k][2]) * 30 : 0, yaw = (rig.heading()[0] * Math.PI) / 180, ball = [g[0] + Math.sin(yaw) * 0.13, g[2] + Math.cos(yaw) * 0.13], under = Math.max(car.ground, ...[[g[0], g[2]], ball, [(g[0] + ball[0]) / 2, (g[2] + ball[1]) / 2]].map(([x, z]) => car.body.top(x, z, g[1], g[1] - 0.6) ?? -9)), gap = g[1] - ANKLE - under; if (i && v < 0.02 && gap > 0.05 && !(p.clip && Math.abs(g[0]) < Math.abs(car.shape.box_low[0]))) note(NAME[k], 'stands on nothing', t, gap * 100, true); if (i && g[1] - ANKLE - car.ground < 0.02 && Math.hypot(g[0] - prev[k][0], g[2] - prev[k][2]) * 30 > 0.35) note(NAME[k], 'slides on the ground', t, v * 100 / 30, true); }
    if (prev) for (const k of LIMBS) { const v = Math.hypot(...[0, 1, 2].map((c) => now[k][c] - prev[k][c])) * 30; if (v > 5.5 && !p.air) note(NAME[k], 'moves too fast', t, v); } prev = now;
  }
  return [...found.values()].flat().filter((e) => e.to - e.from > 0.06 || e.kind !== 'through the body').sort((a, b) => a.from - b.from);
}

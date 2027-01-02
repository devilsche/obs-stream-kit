/* Prüfstand – Figur aus Pilot: Grundhaltung aus einem Clip, darüber Hüfte, Drehung, Neigung, Hände und Füße aus Stützpunkten (Gelenke per IK). */
import { Quaternion, Vector3 } from 'three';
const Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), q = new Quaternion(), q2 = new Quaternion(), rad = Math.PI / 180;
export const LIMBS = ['hand_l', 'hand_r', 'foot_l', 'foot_r'], LEG = 0.836, ARM = 0.557;
export const vec = (p) => new Vector3(p[0], p[1], -p[2]), arr = (v) => [v.x, v.y, -v.z];
/** Werte zur Zeit t zwischen den Stützpunkten: monotone kubische Kurve, dieselbe wie track() in Pilots exit_clips.py */
export function track(keys, t) {
  const n = keys.length; if (t <= keys[0][0]) return keys[0].slice(1); if (t >= keys[n - 1][0]) return keys[n - 1].slice(1); let k = 0; while (t > keys[k + 1][0]) k++;
  const sl = (i, c) => (keys[i + 1][c] - keys[i][c]) / Math.max(keys[i + 1][0] - keys[i][0], 1e-6), pace = (i, c) => { if (i === 0 || i === n - 1) return 0; const a = sl(i - 1, c), b = sl(i, c), h = keys[i][0] - keys[i - 1][0], g = keys[i + 1][0] - keys[i][0]; if (a * b <= 0) return 0; const v = 2 * g + h, w = g + 2 * h; return (v + w) / (v / a + w / b); };
  const h = Math.max(keys[k + 1][0] - keys[k][0], 1e-6), u = (t - keys[k][0]) / h; return keys[k].slice(1).map((a, i) => { const c = i + 1, b = keys[k + 1][c]; return a * (1 + 2 * u) * (1 - u) ** 2 + pace(k, c) * h * u * (1 - u) ** 2 + b * u * u * (3 - 2 * u) + pace(k + 1, c) * h * u * u * (u - 1); });
}
export class Rig {
  constructor(gltf) { this.root = gltf.scene; this.root.rotation.y = Math.PI; /* blickt im glb nach hinten */ this.clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c])); this.b = {}; this.root.traverse((o) => { if (o.isBone) this.b[o.name] = o; if (o.isMesh) o.frustumCulled = false; }); this.clip('Idle', 0, [0, 0, 0]); this.rest = { pelvis: this.#wq('pelvis'), foot_l: this.#wq('foot_l'), foot_r: this.#wq('foot_r') }; }
  #wq(n) { return this.b[n].getWorldQuaternion(new Quaternion()); }
  at(n) { return this.b[n].getWorldPosition(new Vector3()); }
  /** Haltung aus einem Clip, jedes Mal vollständig gesetzt (der AnimationMixer schreibt gleiche Werte nicht noch einmal und ließe unsere Verdrehungen stehen) */
  clip(name, t, origin) { const c = this.clips[name]; c.parts ??= c.tracks.map((k) => { const i = k.name.lastIndexOf('.'), o = this.root.getObjectByName(k.name.slice(0, i)); return o && [o[k.name.slice(i + 1)], k.createInterpolant()]; }).filter(Boolean); for (const [v, i] of c.parts) v.fromArray(i.evaluate(Math.min(t, c.duration))); this.root.position.copy(vec(origin)); this.root.updateMatrixWorld(true); }
  #set(b, world) { b.quaternion.copy(b.parent.getWorldQuaternion(q).invert()).multiply(world); b.updateMatrixWorld(true); }
  #turn(names, delta) { const w = names.map((n) => this.#wq(n).premultiply(delta)); names.forEach((n, i) => this.#set(this.b[n], w[i])); }
  /** zwei Knochen: Ende auf target, Gelenk in Richtung pole. Rückgabe: fehlende Länge in m */
  #ik(up, low, end, target, pole) {
    const a = this.at(up), b = this.at(low), c = this.at(end), la = a.distanceTo(b), lb = b.distanceTo(c), dir = target.clone().sub(a), want = dir.length(), d = Math.min(Math.max(want, Math.abs(la - lb) + 0.01), la + lb - 0.002); dir.normalize(); const side = pole.clone().addScaledVector(dir, -pole.dot(dir)); if (side.lengthSq() < 1e-6) side.copy(b).sub(a).addScaledVector(dir, -b.clone().sub(a).dot(dir)); side.normalize();
    const along = (la * la - lb * lb + d * d) / (2 * d), out = Math.sqrt(Math.max(0, la * la - along * along)), knee = a.clone().addScaledVector(dir, along).addScaledVector(side, out), goal = a.clone().addScaledVector(dir, d);
    this.#turn([up, 'fix_' + up], new Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(), knee.clone().sub(a).normalize())); const b2 = this.at(low), c2 = this.at(end); this.#turn([low, 'fix_' + low], new Quaternion().setFromUnitVectors(c2.sub(b2).normalize(), goal.clone().sub(b2).normalize())); return Math.max(0, want - (la + lb));
  }
  /** Blickrichtung und Neigung der Haltung, in Grad (Vorzeichen wie in Pilot: + = nach rechts, + = nach vorn) */
  heading() { const r = this.#wq('pelvis').multiply(this.rest.pelvis.clone().invert()), f = new Vector3(0, 0, -1).applyQuaternion(r), u = Y.clone().applyQuaternion(r), yaw = Math.atan2(f.x, -f.z); return [yaw / rad, Math.atan2(u.x * Math.sin(yaw) - u.z * Math.cos(yaw), u.y) / rad]; }
  /** Haltung des Ablaufs p zur Zeit t. Rückgabe: fehlende Länge je Hand und Fuß */
  pose(p, t) {
    const back = p.reverse ? p.length - t : t; if (p.clip) this.clip(p.clip, back, p.seat); else this.clip('Idle', 0, [0, 0, 0]);
    const keep = {}; for (const n of LIMBS) { const [u, l] = n.startsWith('hand') ? ['upperarm' + n.slice(4), 'lowerarm' + n.slice(4)] : ['thigh' + n.slice(4), 'calf' + n.slice(4)], a = this.at(u), c = this.at(n); keep[n] = { q: this.#wq(n), pole: this.at(l).sub(a.clone().add(c).multiplyScalar(0.5)), at: c }; }
    const [y0, l0] = p.clip ? this.heading() : [0, 0], y1 = p.yaw ? track(p.yaw, t)[0] : y0, l1 = p.lean ? track(p.lean, t)[0] : l0, pq = this.#wq('pelvis'), turn = (y, l) => new Quaternion().setFromAxisAngle(Y, -y * rad).multiply(q2.setFromAxisAngle(X, -l * rad));
    const delta = turn(y1, l1).multiply(turn(y0, l0).invert()), pel = this.b.pelvis, old = this.at('pelvis'), hip = p.hip ? vec(track(p.hip, t)) : old; this.#set(pel, pq.premultiply(delta)); pel.position.copy(pel.parent.worldToLocal(hip.clone())); pel.updateMatrixWorld(true);
    const miss = {}, face = new Quaternion().setFromAxisAngle(Y, -y1 * rad), ahead = new Vector3(0, 0, -1).applyQuaternion(face), right = new Vector3(1, 0, 0).applyQuaternion(face);
    for (const n of LIMBS) {
      const arm = n.startsWith('hand'), s = n.slice(4), up = (arm ? 'upperarm' : 'thigh') + s, low = (arm ? 'lowerarm' : 'calf') + s, out = s === '_l' ? -1 : 1; let goal = p[n] ? vec(track(p[n], t)) : null; const w = p['grip' + s] && arm ? track(p['grip' + s], t)[0] : 1; miss[n] = 0; if (!goal || w < 0.01) { if (!p.clip || arm) continue; goal = keep[n].at; } const now = this.at(n); if (w < 1) goal.lerp(now, 1 - w);
      const pole = p.clip ? keep[n].pole.applyQuaternion(delta) : arm ? right.clone().multiplyScalar(out * 0.7).addScaledVector(Y, -0.6).addScaledVector(ahead, -0.4) : ahead.clone().addScaledVector(right, out * 0.25).addScaledVector(Y, 0.2); miss[n] = this.#ik(up, low, n, goal, pole) * (w > 0.95 ? 1 : 0);
      if (p.clip) this.#set(this.b[n], keep[n].q.premultiply(delta)); else if (!arm) this.#set(this.b[n], this.rest[n].clone().premultiply(face)); else this.#palm(n, s, ahead, right.clone().multiplyScalar(-out), w);
    }
    return miss;
  }
  /** Handfläche nach unten, Finger nach vorn */
  #palm(n, s, ahead, side, w) { const o = this.at(n), f = this.at('middle_01' + s).sub(o).normalize(), k = this.at('index_01' + s).sub(this.at('pinky_01' + s)); const d = new Quaternion().setFromUnitVectors(f, ahead); k.applyQuaternion(d).addScaledVector(ahead, -k.dot(ahead)).normalize(); const a = Math.atan2(new Vector3().crossVectors(k, side).dot(ahead), k.dot(side)), now = this.#wq(n); this.#set(this.b[n], now.clone().slerp(now.clone().premultiply(d).premultiply(new Quaternion().setFromAxisAngle(ahead, a)), w)); }
}

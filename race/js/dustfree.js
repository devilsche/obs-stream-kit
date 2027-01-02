/* Race – Staub, Rauch und Feuer bleiben draußen. Wolken sind Flächen ohne Dicke: steht die Kamera im Auto, lägen sie sonst quer vor Tür, Armaturen und Lenkrad.
 *   cab(v, box, airy)  Lage und Kasten des eigenen Autos für dieses Bild, null = keins; airy = wie offen das Auto ist, in dem die Kamera sitzt (specs.js), OPEN gibt es weiter (rain.js)
 *   CAB, CABIN         Uniforms und GLSL: outside(p) rückt einen Punkt im Kameraraum auf seinem Sehstrahl bis vor die Außenhaut, solange die Kamera darin steht;
 *                      Lage und Größe im Bild bleiben gleich, nur die Tiefe ändert sich
 *   inCabin(l, x, y, z) → 0 … 1, wie frei ein Punkt von allen Innenräumen in l ist ({ v, box }) */
import * as THREE from 'three';
const Q = new THREE.Quaternion(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
export const CAB = { cabW: { value: new THREE.Matrix4() }, cabI: { value: new THREE.Matrix4() }, cabA: { value: new THREE.Vector3() }, cabB: { value: new THREE.Vector3() } };
export const OPEN = { value: 0 };
export function cab(v, box, airy = 0) {
  OPEN.value = v ? airy : 0;
  if (!v) { CAB.cabA.value.set(1, 1, 1); CAB.cabB.value.set(-1, -1, -1); return; }
  CAB.cabW.value.compose(P.set(v.x, v.y, v.z), Q.set(v.qx, v.qy, v.qz, v.qw), ONE); CAB.cabI.value.copy(CAB.cabW.value).invert(); CAB.cabA.value.set(-box.x - 0.12, box.y0 - 0.1, box.z0 - 0.1); CAB.cabB.value.set(box.x + 0.12, box.y1 + 0.1, box.z1 + 0.1);
}
export const CABIN = `uniform mat4 cabW, cabI; uniform vec3 cabA, cabB;
vec3 outside(vec3 p){ vec3 e = (cabI * vec4(cameraPosition, 1.)).xyz; if (p.z > -.05 || any(lessThan(e, cabA)) || any(greaterThan(e, cabB))) return p;
  vec3 d = p * mat3(viewMatrix * cabW); d += vec3(1e-5) * (step(0., d) * 2. - 1.); vec3 t = (mix(cabA, cabB, step(0., d)) - e) / d; return p * max(1., max(min(t.x, min(t.y, t.z)), -1.7 / p.z)); }
`;   // mindestens 1,7 m weit: Außenspiegel und A-Säule liegen näher; weiter weg schnitte die Straße neben dem Auto die Wolke ab
export function inCabin(l, x, y, z) {
  let k = 1; for (const { v, box: b } of l) {
    const dx = x - v.x, dy = y - v.y, dz = z - v.z; if (dx * dx + dy * dy + dz * dz > 60) continue; const { qx, qy, qz, qw } = v;   // in Autoachsen drehen
    const a = 2 * (qz * dy - qy * dz), c = 2 * (qx * dz - qz * dx), d = 2 * (qy * dx - qx * dy), X = dx + qw * a + (qz * c - qy * d), Y = dy + qw * c + (qx * d - qz * a), Z = dz + qw * d + (qy * a - qx * c), lo = b.y0 + 0.3;
    const o = Math.max(Math.abs(X) - b.x, lo - Y, Y - b.y1, b.z0 - Z, Z - b.z1); if (o < 0.35) k = Math.min(k, Math.max(0, o / 0.35)); } return k;
}
cab(null);

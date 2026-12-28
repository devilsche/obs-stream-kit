/* Race – Haltung des Fahrers: zwei Gelenke je Arm und Bein, aus Ziel und Knickrichtung berechnet. Wird im Spiel und beim
 * Bauen des Modells (scripts/build_race_driver.mjs) benutzt, damit beide dieselbe Haltung rechnen.
 * Autoachsen: +x links, +y oben, +z vorn; Meter. */
import * as THREE from 'three';
const V = () => new THREE.Vector3(), A = V(), B = V(), C = V(), M = new THREE.Matrix4();
// Drehung, die einen Knochen entlang d legt; h = Achse, um die das Gelenk knickt
export function frame(d, h, out = new THREE.Quaternion()) { A.copy(d).normalize(); B.copy(h).addScaledVector(A, -h.dot(A)).normalize(); C.crossVectors(A, B); return out.setFromRotationMatrix(M.makeBasis(A, B, C)); }
// Knick zwischen s und t (Längen a, b), pole = wohin Ellbogen oder Knie zeigen; liefert den Knick, t wird bei Bedarf herangeholt
const D = V(), P = V();
export function bend(s, t, a, b, pole, out = V()) {
  D.subVectors(t, s); let l = D.length(); D.divideScalar(l); const mx = (a + b) * 0.998; if (l > mx) { l = mx; t.copy(s).addScaledVector(D, l); }
  const x = (a * a - b * b + l * l) / (2 * l), y = Math.sqrt(Math.max(0, a * a - x * x)); P.copy(pole).addScaledVector(D, -pole.dot(D)).normalize(); return out.copy(s).addScaledVector(D, x).addScaledVector(P, y);
}
/* Hand am Lenkrad. w = Winkel auf dem Kranz (0 = links bzw. rechts außen, positiv = nach oben), sd = 1 links, -1 rechts.
 * Liefert die Lage des Handmodells: Ursprung = Mitte des Kranzes in der Faust, x = Kranz entlang (zum Zeigefinger), y = weg vom Handteller.
 * roll dreht die Faust um den Kranz, tilt kippt sie zum Unterarm hin. */
const O = V(), T = V(), N = V(), U = V(), L = V(), Y = V(), ZZ = V(), M2 = new THREE.Matrix4();
const TI = new THREE.Quaternion(), EY = new THREE.Vector3(0, 1, 0);
export function grip(c, axis, r, w, sd, roll, tilt, pos, quat) {
  N.copy(axis); L.set(1, 0, 0); U.crossVectors(L, N).negate(); if (U.y < 0) U.negate(); // U = im Lenkrad nach oben
  O.copy(L).multiplyScalar(sd * Math.cos(w)).addScaledVector(U, Math.sin(w)); T.copy(L).multiplyScalar(-sd * Math.sin(w)).addScaledVector(U, Math.cos(w)); pos.copy(c).addScaledVector(O, r);
  Y.copy(O).multiplyScalar(Math.cos(roll)).addScaledVector(N, Math.sin(roll)); ZZ.crossVectors(T, Y); quat.setFromRotationMatrix(M2.makeBasis(T, Y, ZZ)).multiply(TI.setFromAxisAngle(EY, sd * tilt)); return pos;
}

/* Race – Hilfslinie auf der Fahrbahn, richtet sich nach der eigenen Fahrt: sie beginnt beim Auto, in der Richtung, in die es gerade fährt, und führt weich auf
 * die schnelle Linie (ai.js ideal: außen anfahren, innen am Scheitel, nach außen tragen lassen). Gold = Tempo passt, rote Pfeile = dafür gerade zu schnell.
 * Wann gebremst werden muss, folgt aus dem eigenen Auto (limit): Grip, Abtrieb, Gewicht, Luftwiderstand, Reifen auf losem Boden, Gefälle, Schäden.
 * Durchscheinend, läuft in der Ferne aus. Nur im Einzelrennen (main.js), Settings → „Racing line“.
 *   createGuide({ T, scene }) → { show(car | null) }  jedes Bild aufrufen */
import * as THREE from 'three';
import { ideal } from './ai.js';
import { HALF, LOOSE } from './track.js';
const WIDE = 0.22, FAR = 220;   // halbe Breite, Sichtweite in m
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
/* Höchstes Tempo je Streckenpunkt, aus dem sich die nächste Kurve noch schaffen lässt. Gebremst wird, wie die Physik es hergibt (gemessen: 0,95 bis 1,1 × Haftung,
 * mit Abtrieb also bei hohem Tempo viel stärker), abzüglich dessen, was die Reifen gerade für die Kurve brauchen, und mit etwas Reserve */
export function limit(T, sp) {
  const { k } = ideal(T, sp), N = T.N, v = new Float64Array(N), at = (i) => (i % N + N) % N, w = Math.round(16 / T.ds), h = w * T.ds, down = sp.aero / sp.mass, drag = sp.drag / sp.mass, loose = (sp.loose || LOOSE) * (T.bump ? 0.94 : 1), mu = (i) => sp.grip * 0.97 * (1 - (1 - loose) * T.loose(i));
  for (let i = 0; i < N; i++) { const b = (T.Y[at(i + w)] - 2 * T.Y[i] + T.Y[at(i - w)]) / (h * h), c = Math.abs(k[i]) - mu(i) * (Math.min(0, b) + down); v[i] = c > 1e-5 ? Math.min(140, Math.sqrt(mu(i) * 9.81 / c)) : 140; }
  for (let n = 2 * N; n > 0; n--) { const i = at(n), u = v[at(n + 1)], cap = mu(i) * (9.81 + down * u * u), side = Math.min(1, Math.abs(k[i]) * u * u / cap), a = 0.92 * cap * Math.sqrt(1 - side * side) + drag * u * u + 9.81 * (T.Y[at(i + w)] - T.Y[at(i - w)]) / (2 * h); v[i] = Math.min(v[i], Math.sqrt(u * u + 2 * Math.max(0.5, a) * T.ds)); }
  return v;
}
export function createGuide({ T, scene }) {
  const N = T.N, S = T.bump ? 4 : 1, M = Math.ceil(FAR / T.ds), n = M * S + 1, P = new Float32Array(n * 6), U = new Float32Array(n * 6), F = new Float32Array(n * 2), A = [0, 0, 0]; let mesh = null, spec = null, L = null, V = null;
  function make() {
    const I = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('u', new THREE.BufferAttribute(U, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('f', new THREE.BufferAttribute(F, 1).setUsage(THREE.DynamicDrawUsage)); g.setIndex(I);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 u; attribute float f; varying vec3 v; varying float d, e; void main(){ v = u; e = f; vec4 p = modelViewMatrix * vec4(position, 1.); d = -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec3 v; varying float d, e; void main(){
        float b = smoothstep(.2, .6, v.z), x = abs(v.x), px = fwidth(v.y) / 2.4, t = abs(fract(v.y / 2.4 + x * .22) - .5), bar = mix(smoothstep(.27 + px, .27 - px, t), .54, smoothstep(.25, .8, px));
        float a = mix(.24, .55 * bar, b) * smoothstep(1., .8, x) * smoothstep(${FAR - 20}., ${FAR * 0.55}, d) * e;
        gl_FragColor = vec4(mix(vec3(1., .66, .04), vec3(1., .05, .03), b), a); }` });
    mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.name = 'guide'; scene.add(mesh);
  }
  const edge = (i, q) => { A[0] = T.X[i] - T.TZ[i] * q; A[1] = T.surf(i, q); A[2] = T.Z[i] + T.TX[i] * q; return A; };
  function show(car) {
    if (!car) { if (mesh) mesh.visible = false; return; } if (!mesh) make(); if (car.spec !== spec) { spec = car.spec; L = ideal(T, spec); V = limit(T, spec); } mesh.visible = true;
    const fit = 0.7 + 0.3 * Math.min(...car.dmg.wheel) - 0.25 * Math.max(...car.dmg.lost), i0 = car.loc.i, along = ((car.loc.s - i0 * T.ds + T.length * 1.5) % T.length) - T.length / 2, v = Math.max(0, car.fwd), s = car.cur, at = (i) => (i % N + N) % N, li = (i, f) => L.q[i] * (1 - f) + L.q[at(i + 1)] * f;
    // Abweichung von der schnellen Linie jetzt (e) und wie sie sich gerade ändert (g, je Meter): läuft als weicher Bogen auf null aus
    const way = Math.max(6, s.vx * T.TX[i0] + s.vz * T.TZ[i0]), g = clamp((-s.vx * T.TZ[i0] + s.vz * T.TX[i0]) / way, -0.25, 0.25) - (L.q[at(i0 + 1)] - L.q[at(i0 - 1)]) / (2 * T.ds), e = car.loc.q - L.q[i0], D = 24 + v * 1.3, lim = HALF - 0.9, rim = Math.max(lim, Math.abs(car.loc.q));
    const nose = car.dims.box.z1 + 0.4 + v * 0.05; for (let k = 0; k < n; k++) {   // erst ein Stück vor der Nase, sonst liegt sie bei Tempo unter oder hinter dem Auto
      const i = at(i0 + Math.floor(k / S)), f = (k % S) / S, j = at(i + 1), d = Math.max(0, k * T.ds / S - along), t = Math.min(1, d / D), h = e * (1 + 2 * t) * (1 - t) ** 2 + g * D * t * (1 - t) ** 2, r = rim + (lim - rim) * t, q = clamp(li(i, f) + h, -r, r);
      const hot = clamp((v / (fit * (V[i] * (1 - f) + V[j] * f)) - 1) / 0.06, 0, 1), rough = S > 1 && T.rough(i), c = k * 6;
      for (let o = 0; o < 6; o += 3) { const sd = o ? 1 : -1, w = q + sd * WIDE; let x, y, z; if (rough) { [x, y, z] = T.fine(i, f, w); y += 0.05; } else { const a = edge(i, w); x = a[0] * (1 - f); y = a[1] * (1 - f) + 0.02; z = a[2] * (1 - f); if (f) { const b = edge(j, w); x += b[0] * f; y += b[1] * f; z += b[2] * f; } }
        P[c + o] = x; P[c + o + 1] = y; P[c + o + 2] = z; U[c + o] = sd; U[c + o + 1] = (at(i0) + k / S) * T.ds; U[c + o + 2] = hot; F[k * 2 + (o ? 1 : 0)] = clamp((k * T.ds / S - along - nose) / 2.5, 0, 1); }
    }
    const G = mesh.geometry.attributes; G.position.needsUpdate = G.u.needsUpdate = G.f.needsUpdate = true;
  }
  return { show };
}

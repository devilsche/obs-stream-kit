/* Race – Hilfslinie auf der Fahrbahn: die schnelle Linie (außen anfahren, innen am Scheitel, nach außen tragen lassen) für das eigene Auto.
 * Gold = kein Bremsen nötig, rote Pfeile = bremsen. Durchscheinend, läuft in der Ferne aus. Nur im Einzelrennen (main.js), Settings → „Racing line“.
 *   createGuide({ T, scene }) → { show(spec | null) } */
import * as THREE from 'three';
import { swing } from './ai.js';
const WIDE = 0.22, FAR = 170;   // halbe Breite, Sichtweite in m
export function createGuide({ T, scene }) {
  let mesh = null, now = null; const N = T.N;
  function make() {
    const S = T.bump ? 4 : 1, n = N * S + 1, P = new Float32Array(n * 6), U = new Float32Array(n * 6), I = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('u', new THREE.BufferAttribute(U, 3)); g.setIndex(I);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 u; varying vec3 v; varying float d; void main(){ v = u; vec4 p = modelViewMatrix * vec4(position, 1.); d = -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec3 v; varying float d; void main(){
        float b = smoothstep(.3, .7, v.z), x = abs(v.x), px = fwidth(v.y) / 2.4, t = abs(fract(v.y / 2.4 + x * .22) - .5), bar = mix(smoothstep(.27 + px, .27 - px, t), .54, smoothstep(.25, .8, px));
        float a = mix(.24, .55 * bar, b) * smoothstep(1., .8, x) * smoothstep(${FAR}., ${FAR * 0.55}, d);
        gl_FragColor = vec4(mix(vec3(1., .66, .04), vec3(1., .05, .03), b), a); }` });
    mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.name = 'guide'; scene.add(mesh); return S;
  }
  function fill(spec, S) {
    const L = swing(T, spec), P = mesh.geometry.attributes.position, U = mesh.geometry.attributes.u, B = new Float32Array(N), at = (i) => (i + N) % N;
    for (let i = 0; i < N; i++) { const j = at(i + 1); B[i] = (L.v[i] ** 2 - L.v[j] ** 2) / (2 * T.ds) > 2.5 ? 1 : 0; }   // echtes Bremsen, kein Gaslupfen
    for (let k = 0; k <= N * S; k++) {
      const i = Math.floor(k / S) % N, f = (k % S) / S, j = at(i + 1), q = L.q[i] * (1 - f) + L.q[j] * f, b = (B[at(i - 1)] + B[i] + B[j]) / 3;
      for (const sd of [-1, 1]) { const w = q + sd * WIDE, n = k * 2 + (sd > 0 ? 1 : 0), p = S > 1 && T.rough(i) ? T.fine(i, f, w) : [0, 1, 2].map((c) => edge(i, w, c) * (1 - f) + edge(j, w, c) * f); P.setXYZ(n, p[0], p[1] + (S > 1 && T.rough(i) ? 0.05 : 0.02), p[2]); U.setXYZ(n, sd, k * T.ds / S, b); }
    }
    P.needsUpdate = U.needsUpdate = true;
  }
  const edge = (i, q, c) => (c === 0 ? T.X[i] - T.TZ[i] * q : c === 1 ? T.surf(i, q) : T.Z[i] + T.TX[i] * q); let S = 0;
  function show(spec) { if (spec === now) return; now = spec; if (!spec) { if (mesh) mesh.visible = false; return; } if (!mesh) S = make(); fill(spec, S); mesh.visible = true; }
  return { show };
}

/* Race – Einbauten der Lastwagen: gemeinsame Bausteine (Rahmen, Uhrenringe, Schalter, Düsen, runder Lenkradkranz) und die
 * Innenräume von Volvo FH Racing Truck (Tafel aus Carbon, Schalterfeld) und Ural-4320 (Sonnenblenden, Lenkrad).
 *   fhr(rim), ural(rim) → { body, steer } wie in fitout.js */
import * as THREE from 'three';
import { mat, skin, pic, slab } from './fitout.js';
import { frame } from './dash-aux.js';
const TAU = Math.PI * 2, F = '"DM Sans", Arial, sans-serif';
export const put = (to, g, m, x = 0, y = 0, z = 0, rx = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.x = rx; o.receiveShadow = true; to.add(o); return o; };
// Werkstoffe, je Innenraum einmal
export const stuff = () => ({ satin: mat({ color: 0x121315, roughness: 0.6 }), black: mat({ color: 0x0a0a0b, roughness: 0.42 }), chrome: mat({ color: 0xd9dce0, metalness: 1, roughness: 0.18 }), steel: mat({ color: 0x8d9196, metalness: 0.9, roughness: 0.34 }), red: mat({ color: 0xb01712, roughness: 0.35 }), pad: skin('plastic', 0x1a1b1d) });
export const poly = (P, r = 0) => { const s = new THREE.Shape(), n = P.length; P.forEach((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], q = (o) => { const l = Math.hypot(o[0] - p[0], o[1] - p[1]), k = Math.min(r, l / 2) / l; return [p[0] + (o[0] - p[0]) * k, p[1] + (o[1] - p[1]) * k]; }, u = q(a), v = q(b); s[i ? 'lineTo' : 'moveTo'](...u); s.quadraticCurveTo(p[0], p[1], ...v); }); s.closePath(); return s; };
export const hole = (s, x, y, r) => { const o = new THREE.Path(); o.absarc(x, y, r, 0, TAU, true); s.holes.push(o); return s; };
export const plate = (s, d = 0.003, b = 0.001) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 40 });
// Uhr: Becher bis zur Tafel und Ring vorn
export function ring(D, M, x, y, z, r, deep = 0.02, bright = false) { put(D, new THREE.CylinderGeometry(r * 1.07, r * 1.07, deep, 56, 1, true), M.black, x, y, z - deep / 2 + 0.002, Math.PI / 2).material = M.cup ||= mat({ color: 0x0b0b0c, roughness: 0.5, side: THREE.DoubleSide }); put(D, new THREE.TorusGeometry(r * 1.05, Math.max(0.0018, r * 0.055), 12, 64), bright ? M.chrome : M.satin, x, y, z + 0.002); }
export function toggle(D, M, x, y, z, up = true, guard = false) { // Kippschalter, wahlweise mit roter Sicherung
  put(D, new THREE.CylinderGeometry(0.0062, 0.0062, 0.003, 6), M.steel, x, y, z + 0.0015, Math.PI / 2); const l = put(D, new THREE.CylinderGeometry(0.0022, 0.0015, 0.017, 12), M.chrome, x, y + (up ? 0.004 : -0.004), z + 0.0095, Math.PI / 2 - (up ? 0.5 : -0.5)); l.castShadow = false;
  if (guard) for (const s of [-1, 1]) put(D, slab(0.0016, 0.024, 0.016, 0.003, 0.0006), M.red, x + s * 0.0075, y + 0.001, z + 0.008);
}
export function rocker(D, M, x, y, z, w = 0.019, h = 0.032, lit = 0) { put(D, slab(w, h, 0.004, 0.002, 0.001), M.satin, x, y, z + 0.001); const k = put(D, slab(w - 0.004, h - 0.005, 0.005, 0.002, 0.0012), M.black, x, y, z + 0.003); k.rotation.x = 0.13; if (lit) put(D, new THREE.PlaneGeometry(w * 0.34, 0.0022), new THREE.MeshBasicMaterial({ color: lit, fog: false }), x, y + h * 0.27, z + 0.0078); }
export function vent(D, M, x, y, z, r) { // runde Luftdüse mit Lamellen
  put(D, new THREE.CircleGeometry(r, 40), M.black, x, y, z + 0.001); put(D, new THREE.TorusGeometry(r, r * 0.13, 12, 48), M.satin, x, y, z + 0.004); for (let i = -2; i <= 2; i++) { const h = Math.sqrt(1 - (i * 0.34) ** 2) * r * 1.86; put(D, slab(h, r * 0.1, r * 0.22, 0.001, 0.0005), M.satin, x, y + i * r * 0.34, z + 0.005, 0.5); } put(D, slab(r * 0.16, r * 0.42, r * 0.2, 0.001, 0.0005), M.steel, x, y, z + 0.011);
}
export const label = (D, w, h, paint, x = 0, y = 0, z = 0, res = 1024, o = {}) => put(D, new THREE.PlaneGeometry(w, h), mat({ map: pic(res, Math.round(res * h / w), paint), roughness: 0.55, transparent: true, ...o }), x, y, z);
export const text = (x, t, X, Y, s, c = '#e8e8e4', w = 700) => { x.font = `${w} ${s}px ${F}`; x.fillStyle = c; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, X, Y); };
// runder Kranz über dem eckigen des Modells
export function wheelRim(rim, m, tube) { const W = new THREE.Group(); W.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), rim.ax); put(W, new THREE.TorusGeometry(rim.r, tube, 20, 112), m, 0, 0, rim.h); return W; }
const carbon = () => { const t = pic(64, 64, (x) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = (i + j) % 4 < 2, g = v ? x.createLinearGradient(i * 16, 0, i * 16 + 16, 0) : x.createLinearGradient(0, j * 16, 0, j * 16 + 16); g.addColorStop(0, v ? '#1b1d20' : '#0b0c0d'); g.addColorStop(0.5, v ? '#2d3034' : '#15171a'); g.addColorStop(1, v ? '#1b1d20' : '#0b0c0d'); x.fillStyle = g; x.fillRect(i * 16, j * 16, 16, 16); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 70); return mat({ map: t, color: 0xffffff, roughness: 0.38, metalness: 0.1 }); };   // ein Rapport = 14 mm (Form in Metern)

export function fhr(rim) {
  const body = new THREE.Group(), steer = new THREE.Group(), M = stuff(), C = carbon();
  // Tafel vor dem Blech des Modells, Löcher für die drei Uhren
  const D = frame([0.5905, 1.634, 2.1417], [0, 0.394, -0.919]); body.add(D);
  const s = poly([[-0.176, -0.09], [0.176, -0.09], [0.176, -0.002], [0.082, 0.09], [-0.082, 0.09], [-0.176, -0.002]], 0.016), U = [[0.0055, 0.0039, 0.0262, 0.066], [-0.1215, -0.0303, 0.0246, 0.031], [0.124, -0.0303, 0.0246, 0.031]]; for (const [x, y, , r] of U) hole(s, x, y, r * 1.08);
  put(D, plate(s, 0.004, 0.0012), C, 0, 0, 0.004); for (const [x, y, z, r] of U) ring(D, M, x, y, z, r, 0.024);
  for (const [x, y] of [[-0.162, -0.078], [0.162, -0.078], [-0.078, 0.079], [0.078, 0.079]]) put(D, new THREE.CylinderGeometry(0.0034, 0.0034, 0.002, 6), M.steel, x, y, 0.0102, Math.PI / 2);
  for (const [x, c] of [[-0.077, 0xc8180f], [0.0885, 0x1f9a3d]]) { put(D, new THREE.TorusGeometry(0.0052, 0.0013, 8, 24), M.steel, x, -0.073, 0.0095); put(D, new THREE.SphereGeometry(0.0048, 16, 10), mat({ color: c, roughness: 0.18, emissive: c, emissiveIntensity: 0.25 }), x, -0.073, 0.0082); }
  put(D, slab(0.158, 0.021, 0.02, 0.006, 0.0015), M.satin, 0.0055, 0.1015, 0.0155);   // Träger der Schaltlampen
  // Schalterfeld rechts daneben, zum Fahrer gedreht
  const E = frame([0.326, 1.606, 2.142], [0.24, 0.394, -0.887]); body.add(E); put(E, slab(0.178, 0.122, 0.03, 0.012, 0.002), M.satin, 0, 0, -0.012); put(E, plate(poly([[-0.085, -0.057], [0.085, -0.057], [0.085, 0.057], [-0.085, 0.057]], 0.01), 0.0015, 0.0008), C, 0, 0, 0.0035);
  const sw = [['IGN', 1], ['FUEL', 1], ['FAN', 1], ['LIGHT', 0], ['WIPER', 0], ['WATER', 1]], X = (i) => -0.0675 + i * 0.027; label(E, 0.17, 0.114, (x, w, h) => { const k = w / 0.17, P = (a, b) => [w / 2 + a * k, h / 2 - b * k]; sw.forEach(([t], i) => text(x, t, ...P(X(i), -0.013), 30)); text(x, 'START', ...P(0.013, 0.0475), 30); text(x, 'BRAKE', ...P(0.054, 0.0475), 30); }, 0, 0, 0.0062);
  sw.forEach(([, u], i) => toggle(E, M, X(i), -0.034, 0.006, !!u, i === 0)); ring(E, M, -0.0475, 0.024, 0.0105, 0.0245, 0.01);
  put(E, new THREE.CylinderGeometry(0.0125, 0.0125, 0.006, 32), M.steel, 0.013, 0.025, 0.008, Math.PI / 2); put(E, new THREE.CylinderGeometry(0.0095, 0.01, 0.008, 32), M.red, 0.013, 0.025, 0.0115, Math.PI / 2); const kn = put(E, new THREE.CylinderGeometry(0.0115, 0.0135, 0.016, 10), M.black, 0.054, 0.024, 0.0135, Math.PI / 2); put(E, slab(0.002, 0.012, 0.002, 0.0005, 0.0003), M.red, 0.054, 0.029, 0.0215); kn.castShadow = false;
  put(body, new THREE.CylinderGeometry(0.009, 0.009, 0.2, 16), M.steel, 0.39, 1.55, 2.185).rotation.z = 0.5;   // Strebe zum Käfig
  // Mittelstrebe des Käfigs: im Modell nur halb vorhanden und oben offen; ganzes Rohr darüber, mit Schelle und Platte an den oberen Holm
  const G = mat({ color: 0x5d6167, roughness: 0.6 }), a = new THREE.Vector3(0, 0.492, 0.87).normalize(), rod = (m, r, z0, z1) => { const o = put(body, new THREE.CylinderGeometry(r, r, (z1 - z0) / a.z, 32), m, 0, 1.985 + ((z0 + z1) / 2 - 1.862) * a.y / a.z, (z0 + z1) / 2); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a); };
  rod(G, 0.0378, 0.72, 2.02); rod(M.satin, 0.043, 1.94, 1.975); put(body, slab(0.15, 0.052, 0.012, 0.008, 0.002), M.satin, 0, 2.098, 2.012); put(body, slab(0.05, 0.03, 0.02, 0.005, 0.002), M.satin, 0.277, 2.083, 2.02);   // dazu der Fuß des Innenspiegels
  return { body, steer };
}

export function ural(rim) {
  const body = new THREE.Group(), steer = new THREE.Group(), M = stuff(), cloth = skin('leather', 0x23261f), bake = mat({ color: 0x101011, roughness: 0.3 });
  // Sonnenblenden, hochgeklappt unter dem Dach
  for (const s of [1, -1]) { const G = new THREE.Group(); G.position.set(s * 0.41, 2.503, 1.545); G.rotation.x = 0.16; body.add(G); put(G, slab(0.5, 0.15, 0.014, 0.03, 0.005), cloth, 0, 0, 0, Math.PI / 2); put(G, new THREE.CylinderGeometry(0.005, 0.005, 0.54, 14), M.steel, 0, 0.004, 0.082).rotation.z = Math.PI / 2; for (const k of [-1, 1]) put(G, slab(0.022, 0.03, 0.018, 0.004, 0.002), M.satin, k * 0.262, 0.008, 0.082); }
  body.scale.setScalar(0.94);   // Endmaß des Autos (real in race/cars.json)
  steer.add(wheelRim(rim, bake, 0.0165)); return { body, steer };
}

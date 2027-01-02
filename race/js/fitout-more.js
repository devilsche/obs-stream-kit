/* Race – Einbauten an den Instrumenten, die dem Modell fehlen oder dort unfertig sind:
 *   hotrod gebürstete Tafel über den alten Uhrenlöchern · ct680 runde Luftdüsen mit Lamellen · moon Blende um den Bildschirm
 *   t1low Doppelgehäuse für Ladedruck und Öl auf dem Brett · e36 runde Ringe statt der Achtecke · z350 Türöffner in der Griffmulde, Radio
 *   t1 Zierleisten, Lautsprecher und Radio auf dem lackierten Brett
 *   je Auto () → { body, steer } wie in fitout.js; die Zeiger liegen in DIALS (dash.js) */
import * as THREE from 'three';
import { mat, slab, pic, brushed } from './fitout.js';
import { put, stuff, ring, vent, plate } from './fitout-truck.js';
import { frame } from './dash-aux.js';
import { screen, txt } from './fitout-screens.js';
const TAU = Math.PI * 2, kit = (f) => () => { const body = new THREE.Group(), steer = new THREE.Group(); f(body, stuff(), steer); return { body, steer }; };
const rr = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -TAU / 4, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, TAU / 4); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, TAU / 4, TAU / 2); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, TAU / 2, TAU * 0.75); return s; };
// Radioanzeige: Text im Stil des Geräts, im Rennen laufende Werte (media.js, k: 'lcd')
export const lcd = (b, at, n, w, h, c, bg = '#0d0b08') => screen(b, at, n, w, h, (x, W, H) => { x.fillStyle = bg; x.fillRect(0, 0, W, H); txt(x, 'FM 98.2', W * 0.05, H * 0.54, H * 0.62, c, 700); txt(x, '14:32', W * 0.95, H * 0.54, H * 0.5, c, 600, 'right'); }, { live: { k: 'lcd', c, bg } });
export const hotrod = kit((b, M) => {
  const alu = mat({ map: pic(512, 128, brushed), color: 0xc9ccd1, metalness: 0.85, roughness: 0.38 }), D = frame([0.326, 1.0785, 0.2535], [0, 0.03, -1]); b.add(D);
  const p = put(D, plate(rr(0.352, 0.156, 0.03), 0.004, 0.0015), alu, 0, 0, 0); p.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? 6 : 3) + 0.5; });
  for (const x of [-0.062, 0.062]) ring(D, M, x, 0.0145, 0.0062, 0.0485, 0.004, true); for (const x of [-0.16, 0.16]) for (const y of [-0.062, 0.062]) put(D, new THREE.CylinderGeometry(0.0042, 0.0046, 0.003, 6), M.chrome, x, y, 0.0065, Math.PI / 2);
  for (const [x, c] of [[-0.03, 0x1f8f45], [0, 0xffb02a], [0.03, 0xc0271c]]) { put(D, new THREE.TorusGeometry(0.0062, 0.0014, 8, 28), M.chrome, x, -0.055, 0.0062); put(D, new THREE.SphereGeometry(0.0055, 16, 8, 0, TAU, 0, TAU / 4), mat({ color: c, roughness: 0.25, emissive: c, emissiveIntensity: 0.12 }), x, -0.055, 0.0055, Math.PI / 2); }
});
export const ct680 = kit((b, M) => { for (const [at, n] of [[[0.1195, 2.1755, 1.7275], [0.2, 0.44, -0.876]], [[0.7845, 2.1255, 1.7725], [0, 0.283, -0.959]]]) { const D = frame(at, n); b.add(D); vent(D, M, 0, 0, 0.003, 0.0385); } });
export const moon = kit((b, M) => { const D = frame([0.308, 0.9475, 0.5765], [0, 0, -1]); b.add(D); const s = rr(0.168, 0.104, 0.014); s.holes.push(new THREE.Path(rr(0.15, 0.086, 0.008).getPoints(12).reverse())); put(D, plate(s, 0.004, 0.0012), M.satin, 0, 0, -0.001); });
export const t1low = kit((b, M) => { const D = frame([-0.1, 1.128, 1.768], [0.24, 0.3, -0.92]); b.add(D);
  for (const x of [-0.034, 0.034]) { put(D, new THREE.CylinderGeometry(0.0305, 0.026, 0.045, 40), M.satin, x, 0, -0.0245, Math.PI / 2); put(D, new THREE.TorusGeometry(0.0295, 0.0026, 12, 48), M.chrome, x, 0, -0.001); }
  put(D, slab(0.05, 0.03, 0.03, 0.006, 0.003), M.satin, 0, -0.008, -0.026); const top = new THREE.Vector3(-0.1, 1.118, 1.79), h = top.y - 1.066; for (const dx of [-0.022, 0.022]) put(b, new THREE.CylinderGeometry(0.0065, 0.0065, h, 16), M.satin, top.x + dx, top.y - h / 2, top.z + 0.01); put(b, slab(0.085, 0.045, 0.006, 0.01, 0.002), M.satin, top.x, 1.0735, top.z + 0.012, -Math.PI / 2 + 0.22); });
export const e36 = (base) => () => { const o = base?.() || { body: new THREE.Group(), steer: new THREE.Group() }, M = stuff();
  for (const [x, y, r, ny] of [[0.4251, 0.8803, 0.044, 0.109], [0.3138, 0.881, 0.044, 0.136], [0.503, 0.862, 0.0262, 0.12], [0.2403, 0.8655, 0.0262, 0.12]]) { const D = frame([x, y, 0.4695], [0, ny, -1]); o.body.add(D); put(D, new THREE.RingGeometry(r * 1.0, r * 1.17, 64), M.black, 0, 0, 0.0022); put(D, new THREE.TorusGeometry(r * 1.035, r * 0.045, 12, 72), M.steel, 0, 0, 0.003); } lcd(o.body, [-0.0135, 0.783, 0.342], [0.11, 0.02, -0.994], 0.084, 0.019, '#ff5a3a'); return o; };
export const z350 = kit((b, M) => { const D = frame([0.6585, 0.748, 0.196], [-0.9, 0.4, 0.15]); b.add(D); put(D, slab(0.03, 0.052, 0.008, 0.012, 0.003), M.steel, 0, 0, 0.012); put(D, new THREE.CylinderGeometry(0.006, 0.006, 0.016, 16), M.satin, 0, 0.018, 0.004, Math.PI / 2); lcd(b, [-0.013, 0.6455, 0.338], [0, 0.457, -0.874], 0.092, 0.019, '#ff9a3a'); });
// Bulli T1: Zierleisten, Lautsprecherschlitze und Röhrenradio auf dem lackierten Brett (im Modell nur eine glatte Fläche)
export const t1 = kit((b, M) => { const D = frame([-0.17, 1.2265, 1.7835], [0, 0.77, -0.64]); b.add(D);
  for (const y of [-0.038, 0.04]) { put(D, slab(0.74, 0.0045, 0.004, 0.002, 0.001), M.chrome, 0, y, 0.002); }
  for (let i = -5; i <= 5; i++) put(D, slab(0.0035, 0.046 - Math.abs(i) * 0.003, 0.0012, 0.0016, 0.0003), M.black, 0.02 + i * 0.0085, 0.001, 0.001); put(D, new THREE.TorusGeometry(0.056, 0.0022, 10, 56), M.chrome, 0.02, 0.001, 0.001).scale.y = 0.55;
  const R = frame([0.05, 1.2265, 1.7835], [0, 0.77, -0.64]); b.add(R); put(R, slab(0.15, 0.052, 0.012, 0.008, 0.003), M.chrome, 0, 0, 0.004); put(R, slab(0.096, 0.036, 0.003, 0.004, 0.001), M.black, 0, 0, 0.0105); for (const s of [-1, 1]) { put(R, new THREE.CylinderGeometry(0.0095, 0.0105, 0.014, 28), mat({ color: 0xe9e2cd, roughness: 0.4 }), s * 0.061, 0, 0.017, Math.PI / 2); put(R, new THREE.TorusGeometry(0.0105, 0.0012, 8, 30), M.chrome, s * 0.061, 0, 0.0115); }
  lcd(b, [0.05, 1.2265 + 0.0125 * 0.77, 1.7835 - 0.0125 * 0.64], [0, 0.77, -0.64], 0.09, 0.03, '#3a2410', '#e9d7a2'); });

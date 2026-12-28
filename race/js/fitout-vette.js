/* Race – Einbauten für die Corvette Grand Sport: Instrumententräger mit sechs Uhren, Kontrollleuchten und Zündschloss,
 * Holzlenkrad mit gelochten Speichen. Das Modell hat dort nur ein grobes Bild und einen zwölfeckigen Kranz.
 *   vette(rim) → { body, steer } wie in fitout.js */
import * as THREE from 'three';
import { mat, skin, pic, gauge, brushed } from './fitout.js';
const TAU = Math.PI * 2;
export function vette(rim) {
  const body = new THREE.Group(), steer = new THREE.Group(), chrome = mat({ color: 0xdfe2e5, metalness: 1, roughness: 0.16 }), black = mat({ color: 0x0c0c0e, roughness: 0.42 }), plate = skin('plastic', 0x131315), alu = mat({ map: pic(512, 128, brushed), color: 0xffffff, metalness: 0.85, roughness: 0.34 }), wood = skin('wood', 0x7a3d1b, 0.18);
  const put = (g, m, x, y, z, to, rx = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.x = rx; o.receiveShadow = true; to.add(o); return o; };
  // Blickfeld des Fahrers: x nach rechts, y nach oben, z zu ihm hin
  const D = new THREE.Group(); D.position.set(0.302, 0.754, 0.0725); D.lookAt(0.302, 0.754 + 0.17, 0.0725 - 0.985); body.add(D);
  const s = new THREE.Shape(), rx = 0.199, ry = 0.139, cy = -0.07, lo = -0.112, a0 = Math.asin((lo - cy) / ry); for (let i = 0; i <= 48; i++) { const a = a0 + (Math.PI - 2 * a0) * i / 48; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rx, cy + Math.sin(a) * ry); } s.closePath();
  put(new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2 }), plate, 0, 0, 0.001, D);
  const ring = (x, y, r) => { put(new THREE.CylinderGeometry(r * 1.1, r * 1.1, 0.012, 48, 1, true), black, x, y, 0.009, D, Math.PI / 2); put(new THREE.TorusGeometry(r * 1.09, r > 0.03 ? 0.0032 : 0.0021, 12, 56), chrome, x, y, 0.0145, D); };
  for (const k of [-1, 1]) ring(k * 0.073, 0, 0.0525);
  for (const [n, m, red, at, x, y] of [['FUEL', ['E', 'F'], -1, 0.66, -0.169, -0.034], ['TEMP', ['C', 'H'], 4, 0.46, -0.125, -0.087], ['OIL', ['0', '80'], -1, 0.6, 0.169, -0.034], ['AMPS', ['-', '+'], -1, 0.54, 0.125, -0.087]]) { ring(x, y, 0.0205); put(new THREE.CircleGeometry(0.0212, 32), new THREE.MeshBasicMaterial({ map: gauge(n, m, red, at), color: 0xb0b0b0, fog: false }), x, y, 0.0062, D); }
  // Kontrollleuchten, Zündschloss
  for (const [x, y, c] of [[0, 0.048, 0xb3160f], [-0.0145, 0.034, 0x1c8a34], [0.0145, 0.034, 0x1c8a34]]) { put(new THREE.TorusGeometry(0.0045, 0.0011, 8, 24), chrome, x, y, 0.006, D); put(new THREE.SphereGeometry(0.0044, 16, 10), mat({ color: c, roughness: 0.15 }), x, y, 0.0045, D); }
  put(new THREE.CylinderGeometry(0.0105, 0.012, 0.007, 32), chrome, 0, -0.03, 0.008, D, Math.PI / 2); put(new THREE.BoxGeometry(0.0022, 0.012, 0.018), chrome, 0, -0.03, 0.018, D);
  // Lenkrad
  const W = new THREE.Group(), h = rim.h; W.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), rim.ax); steer.add(W); put(new THREE.TorusGeometry(rim.r, 0.0162, 18, 96), wood, 0, 0, h, W);
  for (const a of [-0.09, Math.PI + 0.09, Math.PI / 2]) { const g = new THREE.Group(); g.rotation.z = a; W.add(g); const s = new THREE.Shape(); s.moveTo(0.02, -0.02); s.lineTo(rim.r - 0.008, -0.0125); s.lineTo(rim.r - 0.008, 0.0125); s.lineTo(0.02, 0.02); const o = new THREE.Path(), e = rim.r - 0.032; o.moveTo(0.056, -0.0075); o.lineTo(e, -0.0048); o.absarc(e, 0, 0.0048, -TAU / 4, TAU / 4); o.lineTo(0.056, 0.0075); o.absarc(0.056, 0, 0.0075, TAU / 4, TAU * 0.75); s.holes.push(o); put(new THREE.ExtrudeGeometry(s, { depth: 0.0022, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 2, curveSegments: 16 }), alu, 0, 0, Math.max(h, 0) + 0.006, g); }
  put(new THREE.CylinderGeometry(0.037, 0.05, 0.13, 40), black, 0, 0, Math.max(h, 0) - 0.058, W, Math.PI / 2);
  // Rahmen hinter dem Innenspiegel
  { const r = new THREE.Shape(), a = 0.136, b = 0.036, q = 0.014; r.moveTo(-a + q, -b); r.lineTo(a - q, -b); r.quadraticCurveTo(a, -b, a, -b + q); r.lineTo(a, b - q); r.quadraticCurveTo(a, b, a - q, b); r.lineTo(-a + q, b); r.quadraticCurveTo(-a, b, -a, b - q); r.lineTo(-a, -b + q); r.quadraticCurveTo(-a, -b, -a + q, -b); const o = new THREE.Mesh(new THREE.ExtrudeGeometry(r, { depth: 0.006, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2 }), black); o.position.set(-0.002, 1.0562, -0.1512); o.lookAt(-0.002, 1.0562 - 0.25, -0.1512 - 0.97); body.add(o); }
  const flags = pic(256, 256, (x) => { x.fillStyle = '#0a0a0c'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#b9bcc0'; x.lineWidth = 5; x.beginPath(); x.arc(128, 128, 108, 0, TAU); x.stroke(); const flag = (sg, f) => { x.save(); x.translate(128, 176); x.rotate(sg * 0.62); x.fillStyle = '#d5d7da'; x.fillRect(-3, -104, 6, 116); x.translate(sg > 0 ? 3 : -71, -102); f(); x.restore(); }; flag(-1, () => { x.fillStyle = '#c4161c'; x.fillRect(0, 0, 68, 46); x.fillStyle = '#f2f2f2'; x.beginPath(); for (const [a, b] of [[12, 18], [24, 18], [24, 13], [44, 13], [44, 18], [58, 18], [54, 28], [44, 28], [44, 33], [24, 33], [24, 28], [8, 28]]) x.lineTo(a, b); x.fill(); }); flag(1, () => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4'; x.fillRect(i * 11.4, j * 11.5, 11.5, 11.6); } }); });
  put(new THREE.CylinderGeometry(0.036, 0.039, 0.016, 48), black, 0, 0, Math.max(h, 0) + 0.014, W, Math.PI / 2); put(new THREE.TorusGeometry(0.036, 0.0032, 10, 48), chrome, 0, 0, Math.max(h, 0) + 0.022, W); put(new THREE.CircleGeometry(0.0335, 40), mat({ map: flags, roughness: 0.25 }), 0, 0, Math.max(h, 0) + 0.0235, W);
  return { body, steer };
}

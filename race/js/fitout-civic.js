/* Race – Einbauten der Tuning-Klasse: Honda Civic Type R (das Modell bringt Armaturenbrett und Lenkrad ohne jede Beschriftung mit) – Radio,
 * Klimabedienung, Fassungen der Uhren, Titan-Schaltknauf, rotes Emblem als Guss, Tasten und Regler als Körper, Plakette; BMW E36 – Achsen der Zeiger vor den Uhren des Modells.
 *   civic(), e36() → { body, steer } wie in fitout.js */
import * as THREE from 'three';
import { mat, slab } from './fitout.js';
import { screen, txt } from './fitout-screens.js';
import { lcd } from './fitout-more.js';
const TAU = Math.PI * 2;
const at = (g, m, p, n, to) => { const o = new THREE.Mesh(g, m); o.position.set(...p); if (n) o.lookAt(p[0] + n[0], p[1] + n[1], p[2] + n[2]); o.receiveShadow = true; to.add(o); return o; };
// Emblem der Nabe: rotes Emaille in verchromter Fassung, das H als erhabener Guss mit Fasen (Maße in Metern, +z zum Fahrer)
function emblem() {
  const g = new THREE.Group(), chrome = mat({ color: 0xd4d7da, metalness: 1, roughness: 0.16 }), red = mat({ color: 0x8e0c12, metalness: 0.1, roughness: 0.2 }), W = 0.0165, H = 0.0135, put = (q, m, z) => { const o = new THREE.Mesh(q, m); o.position.z = z; g.add(o); };
  // Umriss: oben etwas breiter als unten, Ecken rund
  const plate = (k, P) => { const c = [[-W * 0.9, -H], [W * 0.9, -H], [W, H], [-W, H]].map(([x, y]) => new THREE.Vector2(x - Math.sign(x) * k, y - Math.sign(y) * k)), r = 0.0042 - k * 0.6; c.forEach((p, i) => { const a = c[(i + 3) % 4], b = c[(i + 1) % 4], s = p.clone().lerp(a, r / p.distanceTo(a)), f = p.clone().lerp(b, r / p.distanceTo(b)); if (i) P.lineTo(s.x, s.y); else P.moveTo(s.x, s.y); P.quadraticCurveTo(p.x, p.y, f.x, f.y); }); P.closePath(); return P; };
  const cast = (s, d, b) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 10 }), frame = plate(0.0004, new THREE.Shape()); frame.holes.push(plate(0.0022, new THREE.Path()));
  put(new THREE.ExtrudeGeometry(plate(0.0012, new THREE.Shape()), { depth: 0.0012, bevelEnabled: false, curveSegments: 10 }), red, 0); put(cast(frame, 0.0017, 0.0004), chrome, 0.0002);
  const h = new THREE.Shape(), R = [[0.0103, 0.0094], [0.0062, 0.0094], [0.0047, 0.0016], [-0.0047, 0.0016], [-0.0062, 0.0094], [-0.0103, 0.0094], [-0.0079, 0], [-0.0068, -0.0094], [-0.0028, -0.0094], [-0.0038, -0.0021], [0.0038, -0.0021], [0.0028, -0.0094], [0.0068, -0.0094], [0.0079, 0]]; R.forEach(([x, y], i) => (i ? h.lineTo(x, y) : h.moveTo(x, y))); put(cast(h, 0.0011, 0.00035), chrome, 0.0012); return g;
}
// Tafel nimmt Licht an (nur helle Schrift leuchtet nach), gemalte Tasten stehen als Körper vor; Rechtecke [x, y, b, h] in Bildpunkten der Leinwand
function raise(m, keys, lift = 0.0022) {
  const t = m.material.map, c = t.image, { width: w, height: h } = m.geometry.parameters, k = w / c.width, face = mat({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.5 }), side = mat({ color: 0x1d1f23, roughness: 0.55 }); m.material.dispose(); m.material = face;
  for (const [x, y, b, a] of keys) { const g = new THREE.PlaneGeometry((b - 6) * k, (a - 6) * k), u = g.attributes.uv, o = new THREE.Mesh(slab(b * k, a * k, lift, 0.0012, 0.0006), side), f = new THREE.Mesh(g, face); for (let i = 0; i < u.count; i++) u.setXY(i, (x + 3 + u.getX(i) * (b - 6)) / c.width, 1 - (y + 3 + (1 - u.getY(i)) * (a - 6)) / c.height); o.position.set((x + b / 2) * k - w / 2, h / 2 - (y + a / 2) * k, lift / 2); f.position.copy(o.position).setZ(lift + 0.00005); m.add(o, f); }
  return (x, y) => [x * k - w / 2, h / 2 - y * k];
}
export function civic() {
  const body = new THREE.Group(), steer = new THREE.Group(), N = [0, 0.448, -0.894], ring = mat({ color: 0xa9adb2, metalness: 0.95, roughness: 0.26 }), ti = mat({ color: 0xc3bcae, metalness: 0.95, roughness: 0.3 });
  // Radio mit Bandanzeige, Drehknopf und Stationstasten
  const radio = screen(body, [-0.0025, 0.7603, 0.4746], N, 0.188, 0.05, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#26282c'); g.addColorStop(1, '#101114'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = '#4a4d54'; x.lineWidth = 5; x.strokeRect(6, 6, w - 12, h - 12);
    x.fillStyle = '#07090c'; x.fillRect(230, 34, 540, 116); txt(x, 'FM1', 254, 66, 30, '#ff8a2a', 700); txt(x, '98.2 MHz', 254, 114, 56, '#ffb14a', 700); txt(x, '14:32', 748, 66, 30, '#ff8a2a', 700, 'right'); for (let i = 0; i < 14; i++) { x.fillStyle = i < 9 ? '#ff8a2a' : '#4a2a10'; x.fillRect(560 + i * 14, 132 - i * 3.2, 9, 8 + i * 3.2); }
    x.fillStyle = '#17181b'; x.strokeStyle = '#8d9196'; x.lineWidth = 6; x.beginPath(); x.arc(116, 118, 66, 0, TAU); x.fill(); x.stroke(); x.strokeStyle = '#ff8a2a'; x.beginPath(); x.moveTo(116, 112); x.lineTo(116, 62); x.stroke(); txt(x, 'VOL', 116, 216, 24, '#c9ccd1', 600, 'center'); txt(x, 'PUSH PWR', 116, 244, 17, '#8d9196', 600, 'center');
    for (let i = 0; i < 6; i++) { x.fillStyle = '#2f3238'; x.beginPath(); x.roundRect(232 + i * 91, 178, 82, 58, 8); x.fill(); txt(x, String(i + 1), 273 + i * 91, 208, 30, '#e6e8eb', 700, 'center'); } ['AM/FM', 'TAPE', 'SCAN'].forEach((t, i) => { x.fillStyle = '#2f3238'; x.beginPath(); x.roundRect(798, 34 + i * 70, 190, 58, 8); x.fill(); txt(x, t, 893, 64 + i * 70, 27, '#e6e8eb', 700, 'center'); });
  }, { glow: 0x9a9a9a });
  const spot = raise(radio, [...Array.from({ length: 6 }, (_, i) => [232 + i * 91, 178, 82, 58]), ...[0, 1, 2].map((i) => [798, 34 + i * 70, 190, 58])]), vol = new THREE.Group(), [vx, vy] = spot(116, 118); vol.position.set(vx, vy, 0); radio.add(vol);
  at(new THREE.LatheGeometry([[0.0122, 0], [0.0122, 0.0015], [0.0108, 0.0025], [0.0102, 0.0095], [0.0094, 0.0107], [0, 0.0109]].map(([r, z]) => new THREE.Vector2(r, z)), 48).rotateX(Math.PI / 2), mat({ color: 0x1b1c1f, roughness: 0.42, side: THREE.DoubleSide }), [0, 0, 0], null, vol); at(new THREE.TorusGeometry(0.0118, 0.0006, 8, 48), ring, [0, 0, 0.0018], null, vol); at(slab(0.0011, 0.006, 0.0008, 0.0004, 0.0002), mat({ color: 0xff8a2a, roughness: 0.5 }), [0, 0.0058, 0.0111], null, vol);
  // Klimabedienung: Tasten oben, zwei Schieber unten
  lcd(body, [-0.0003, 0.7678, 0.4777], N, 0.0985, 0.021, '#ffb14a', '#07090c');   // Senderanzeige läuft im Rennen mit
  const keys = screen(body, [-0.042, 0.7205, 0.4488], [0, 0.44, -0.898], 0.196, 0.02, (x, w, h) => { x.fillStyle = '#17181b'; x.fillRect(0, 0, w, h); ['A/C', 'FACE', 'BI', 'FEET', 'MIX', 'DEF', 'REAR'].forEach((t, i) => { x.fillStyle = '#2c2f35'; x.beginPath(); x.roundRect(12 + i * 145, 12, 132, h - 24, 10); x.fill(); txt(x, t, 78 + i * 145, h / 2 + 8, 32, '#e6e8eb', 700, 'center'); x.fillStyle = i === 0 || i === 5 ? '#ffb02a' : '#4b4e55'; x.fillRect(52 + i * 145, 22, 52, 7); }); }, { glow: 0x8c8c8c });
  raise(keys, Array.from({ length: 7 }, (_, i) => [12 + i * 145, 12, 132, keys.material.map.image.height - 24]), 0.0018);
  const slide = screen(body, [-0.042, 0.7012, 0.4345], [0, 0.4, -0.917], 0.18, 0.015, (x, w, h) => { x.fillStyle = '#101114'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(60, 0, 480, 0); g.addColorStop(0, '#2b7bd6'); g.addColorStop(1, '#d6342b'); x.fillStyle = g; x.fillRect(60, h / 2 - 7, 420, 14); x.fillStyle = '#d9dbde'; x.fillRect(560, h / 2 - 5, 400, 8); for (const X of [230, 720]) { x.fillStyle = '#e9ebee'; x.fillRect(X, 10, 26, h - 20); } txt(x, 'OFF', 530, h - 14, 20, '#c9ccd1', 700, 'center'); txt(x, 'HI', 984, h / 2, 24, '#c9ccd1', 700, 'center'); }, { glow: 0x8c8c8c });
  const on = raise(slide, []); for (const X of [243, 733]) at(slab(0.0052, 0.0125, 0.008, 0.0014, 0.0008), mat({ color: 0x25272b, roughness: 0.45 }), [...on(X, slide.material.map.image.height / 2), 0.004], null, slide);
  // Fassungen der Uhren
  const F = [0, 0.366, -0.931]; for (const [p, r] of [[[0.4239, 0.7985, 0.6545], 0.0368], [[0.3276, 0.808, 0.6565], 0.0452], [[0.2321, 0.7985, 0.6555], 0.0368]]) at(new THREE.TorusGeometry(r, 0.0017, 12, 72), ring, p, F, body);
  // Titan-Schaltknauf mit rotem Schaltschema
  const knob = new THREE.Group(); knob.position.set(-0.017, 0.548, 0.326); knob.rotation.x = -0.2; body.add(knob); at(new THREE.LatheGeometry([[0, -0.03], [0.0125, -0.03], [0.0145, -0.022], [0.0165, -0.006], [0.0245, 0.012], [0.0252, 0.02], [0.022, 0.0295], [0.013, 0.0345], [0, 0.0355]].map(([a, b]) => new THREE.Vector2(a, b)), 48), ti, [0, 0, 0], null, knob);
  // Plakette mit Fertigungsnummer, Emblem in der Nabe
  screen(body, [-0.151, 0.7222, 0.4508], [0, 0.44, -0.898], 0.03, 0.016, (x, w, h) => { x.fillStyle = '#b9bcc1'; x.fillRect(0, 0, w, h); x.strokeStyle = '#6d7076'; x.lineWidth = 12; x.strokeRect(20, 20, w - 40, h - 40); txt(x, 'TYPE R', w / 2, h * 0.4, 190, '#b3121a', 700, 'center'); txt(x, 'No. 01898', w / 2, h * 0.75, 100, '#26282c', 700, 'center'); }, { glow: 0x9a9a9a, res: 512 });
  const nn = new THREE.Vector3(0, 0.5, -0.866), e = new THREE.Vector3(0, 0.8365 - 0.81727, 0.3345 - 0.35358), E = emblem(); E.position.copy(e).addScaledVector(nn, 0.0006); E.lookAt(E.position.clone().add(nn)); steer.add(E);
  body.position.y = -0.0488;   // Karosserie nach dem Umbau tiefer
  const all = new THREE.Group(); all.add(body); return { body: all, steer };
}
export function e36() {
  const body = new THREE.Group(), cap = mat({ color: 0x141518, roughness: 0.45 });
  for (const p of [[0.4251, 0.8803, 0.4675], [0.3138, 0.881, 0.4675]]) at(new THREE.CylinderGeometry(0.0062, 0.007, 0.004, 32).rotateX(Math.PI / 2), cap, p, [0, 0.125, -0.992], body);
  return { body, steer: new THREE.Group() };
}

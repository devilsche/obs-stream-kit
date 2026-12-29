/* Race – Bild zu Redzone, Kisten auf der Straße, Ölspuren und Powerups (Regeln: zone.js). Zeichnet nur, was dort steht; alle sehen dasselbe zur selben Zeit.
 *   createZoneView({ T, scene, SUN, merge, mat, flat, paint, box, crate, canopy, puff, say }) → { show(dt, zone, clock, cars) , reset(), plane(zone, clock) }
 *   plane: Überflug, der gerade fällig ist, als [x, y, z, dx, dz, s bis zum Abwurf] | null */
import * as THREE from 'three';
const { sin, cos, min, max, abs, PI, random } = Math, HIGH = 105, OVER = 10.6;   // OVER = s vor dem Aufsetzen, zu denen das Flugzeug darüber ist
const GREY = [0.36, 0.33, 0.31], FIRE = [9, 3.6, 0.9], BLUE = [1.6, 4.2, 9];

export function createZoneView({ T, scene, SUN, merge, mat, flat, paint, box, crate, canopy, puff, say }) {
  const DUST = T.def.sand ? [0.62, 0.40, 0.24] : [0.40, 0.33, 0.25], RIM = T.def.sand ? [1, 1, 1] : [0.8, 0.95, 1.15];   // Erde statt Wüstensand
  const all = new Map(), L = {}, add = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; scene.add(o); return o; };
  const tar = flat.clone(), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 4, 1.4) });
  tar.onBeforeCompile = flat.onBeforeCompile; tar.customProgramCacheKey = flat.customProgramCacheKey; tar.roughness = 0.42; tar.envMapIntensity = 0.3;
  // Trichter: Die Fahrbahn ist eine geschlossene Fläche, die Tiefe entsteht im Shader. Jeder Bildpunkt verfolgt den Sehstrahl bis zur Kraterwand
  // (Paraboloid); darüber eine Asphaltkante, darunter Schotter und Erde. pit = Lage zur Mitte (x, z) und Halbmesser in Metern
  const pit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), base = flat.onBeforeCompile;
  pit.onBeforeCompile = (h, R) => {
    base.call(flat, h, R); h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pit; varying vec3 vPit, vEye;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPit = pit; vEye = (modelMatrix * vec4(position, 1.)).xyz;');
    h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPit, vEye; float pH(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); } float pN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(pH(i), pH(i+vec2(1,0)), f.x), mix(pH(i+vec2(0,1)), pH(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `float pR = vPit.z * 1.12, pD = vPit.z * .52; vec3 pV = normalize(vEye - cameraPosition), pS = vec3(${SUN.x.toFixed(4)}, ${SUN.y.toFixed(4)}, ${SUN.z.toFixed(4)});
        float qA = pD * dot(pV.xz, pV.xz) / (pR * pR), qB = 2. * pD * dot(vPit.xy, pV.xz) / (pR * pR) - pV.y, qC = pD * (dot(vPit.xy, vPit.xy) / (pR * pR) - 1.);
        float qT = qA < 1e-5 ? -qC / qB : (-qB + sqrt(max(0., qB * qB - 4. * qA * qC))) / (2. * qA); vec3 pP = vec3(vPit.x, 0., vPit.y) + pV * qT; float dep = -pP.y, ang = atan(pP.z, pP.x);
        float n1 = pN(pP.xz * 3. + vEye.y), n2 = pN(vec2(ang * 7., dep * 26.)), n3 = pN(pP.xz * 17.); vec3 pNo = normalize(vec3(-2. * pD * pP.x / (pR * pR), 1., -2. * pD * pP.z / (pR * pR)) + .5 * vec3(n3 - .5, 0., n2 - .5));
        vec3 pC = mix(vec3(.052, .05, .049), vec3(.20, .175, .15), step(.1 + .05 * n1, dep)); pC = mix(pC, vColor.rgb, smoothstep(.24, .42, dep + .12 * n1)); pC *= .62 + .55 * n3 + .25 * n2;
        vec2 pE = pP.xz + pS.xz / max(.05, pS.y) * dep; float lit = 1. - smoothstep(.9, 1.06, length(pE) / vPit.z); diffuseColor.rgb = pC * mix(.3, 1., lit) * (1. - .5 * dep / pD);`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(pNo, 0.)).xyz);'); };
  pit.customProgramCacheKey = () => 'pit' + flat.customProgramCacheKey();
  // Vorlagen stehen unsichtbar in der Szene, damit ihre Shader schon beim Laden übersetzt werden
  const dot = new THREE.PlaneGeometry(0.1, 0.1); dot.setAttribute('color', new THREE.BufferAttribute(new Float32Array(16).fill(1), 4)); dot.setAttribute('pit', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3)); for (const m of [flat, tar, pit, glow]) add(dot, m).visible = false;
  const open = () => { const w = 0x4a3a28, l = [box(0x2a2118, 1.5, 0.06, 1.5, 0, 0.1, 0)]; for (const s of [-1, 1]) l.push(box(0x6b5334, 1.7, 1.0, 0.09, 0, 0.55, s * 0.8), box(0x6b5334, 0.09, 1.0, 1.7, s * 0.8, 0.55, 0), box(w, 1.8, 0.1, 0.12, 0, 1.03, s * 0.86), box(w, 0.12, 0.1, 1.8, s * 0.86, 1.03, 0), box(w, 1.8, 0.1, 0.12, 0, 0.08, s * 0.86), box(w, 0.12, 0.1, 1.8, s * 0.86, 0.08, 0)); l.push(paint(new THREE.BoxGeometry(1.7, 0.1, 1.7).rotateX(1.15).translate(0, 0.75, -1.25), 0x7c6340)); return l; };
  const boxes = Array.from({ length: 26 }, () => ({ full: crate(), open: null, sail: null, n: -1 })), sails = Array.from({ length: 3 }, () => ({ m: canopy(), n: -1 })), husk = merge(open()); for (const b of boxes) { b.open = add(husk, mat); b.open.castShadow = true; b.open.visible = false; }
  const shell = merge([paint(new THREE.CylinderGeometry(0.22, 0.22, 1.5, 10), 0x3c4034), paint(new THREE.SphereGeometry(0.22, 10, 6).translate(0, -0.75, 0), 0x8c2a18), box(0x2a2c28, 0.8, 0.4, 0.05, 0, 0.8, 0), box(0x2a2c28, 0.05, 0.4, 0.8, 0, 0.8, 0)]), bombs = Array.from({ length: 5 }, () => { const m = add(shell, mat); m.visible = false; return m; });

  // Fleck auf der Fahrbahn: Ringe aus [Halbmesser, Höhe, [r, g, b, Deckkraft]], der Rand leicht gezackt
  const noise = (h, k) => 1 + 0.09 * sin(k * 2.1 + h.x) + 0.07 * sin(k * 3.7 + h.z * 1.3);
  function spot(h, rings, m, K = 28) {
    const P = [], C = [], I = [], D = []; rings.forEach(([f, y, c]) => { for (let k = 0; k < K; k++) { const a = k / K * 2 * PI, r = h.r * f * noise(h, a), x = h.x + cos(a) * r, z = h.z + sin(a) * r; T.locate(x, z, h.i, L); P.push(x, L.y + y + 0.02, z); D.push(x - h.x, z - h.z, h.r * 0.84); C.push(...c); } }); for (let r = 0; r + 1 < rings.length; r++) for (let k = 0; k < K; k++) { const n = (k + 1) % K, a = r * K + k, b = r * K + n, c = a + K, d = b + K; I.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('pit', new THREE.Float32BufferAttribute(D, 3)); g.setIndex(I); g.computeVertexNormals(); return add(g, m);
  }
  const drop = (m, own = true) => { scene.remove(m); if (own) m.geometry.dispose(); };
  function hole(h) {
    const b = [0.10, 0.068, 0.045].map((v, k) => v * RIM[k]), c = [0.21, 0.14, 0.088].map((v, k) => v * RIM[k]), m = [spot(h, [[0, 0, [...c, 1]], [0.5, 0, [...c, 1]], [0.86, 0, [...c, 1]]], pit), spot(h, [[0.85, 0, [0.035, 0.03, 0.026, 1]], [0.93, 0.06, [...b, 1]], [1, 0.11, [...c, 1]], [1.2, 0.07, [...b, 1]], [1.5, 0, [...c, 0.75]], [2.3, 0, [0.05, 0.04, 0.032, 0]]], flat)], l = [];
    for (let k = 0; k < 16; k++) { const s = sin(h.x * 7 + k * 12.9898) * 43758.5453, u = s - Math.floor(s), t = (u * 57) % 1, a = k * 0.393 + u * 0.3, r = h.r * (0.95 + t * 0.75), x = h.x + cos(a) * r, z = h.z + sin(a) * r, w = 0.12 + 0.2 * t; T.locate(x, z, h.i, L); l.push(paint(new THREE.BoxGeometry(w * 1.6, w * 0.6, w).rotateY(u * 6).rotateX(t - 0.5).translate(x, L.y + 0.06, z), k % 3 ? 0x34322f : 0x6d5138)); }   // Asphaltbrocken, ohne Wirkung aufs Auto
    const o = add(merge(l), mat); o.castShadow = true; m.push(o); return m;
  }
  const once = (k, f) => { if (!all.has(k)) all.set(k, f()); return all.get(k); }, gone = (k) => { const m = all.get(k); if (m) { [m].flat().forEach((x) => drop(x)); all.delete(k); } };

  function burst(h) {
    say('boom', h.x, h.y, h.z); for (let n = 0; n < 34; n++) { const a = random() * 6.28, s = 2 + random() * 10; if (n % 3) puff(h.x, h.y + 0.5, h.z, cos(a) * s, 5 + random() * 13, sin(a) * s, 1.8, 8.5, 1.9 + random(), n % 3 > 1 ? DUST : GREY, 0.7); else puff(h.x, h.y + 1, h.z, cos(a) * s * 0.5, 4 + random() * 6, sin(a) * s * 0.5, 2.2, 6.5, 0.35 + random() * 0.35, FIRE, 0.9, 1); }
  }
  function reset() { for (const k of [...all.keys()]) gone(k); for (const b of boxes) { b.n = -1; b.full.visible = b.open.visible = false; } for (const s of sails) { s.n = -1; s.m.visible = false; } for (const b of bombs) b.visible = false; }

  let used = null;
  function show(dt, zone, clock, cars) {
    if (zone !== used) { reset(); used = zone; } if (!zone) return;
    let b = 0; for (const r of zone.reds) {
      for (const [k, h] of r.hits.entries()) { const u = h.at - clock; if (u > 0 && u < 1.5 && b < bombs.length) { const m = bombs[b++]; m.visible = true; m.position.set(h.x + u * 22, h.y + u * 78 + 0.4, h.z + u * 9); m.rotation.set(0.12, 0, -0.27); } if (u <= 0) once(`h${r.n}.${k}`, () => { if (u > -1) burst(h); return hole(h); }); }
    }
    for (; b < bombs.length; b++) bombs[b].visible = false; for (const k of all.keys()) if (k[0] === 'h' && !zone.reds.some((r) => k.startsWith(`h${r.n}.`))) gone(k);
    let n = 0; for (const c of zone.crates.values()) {
      const o = boxes[n++], u = c.at - clock; if (!o) break; const turn = Math.atan2(T.TX[c.i], T.TZ[c.i]); let s = sails.find((x) => x.n === c.n); if (o.n !== c.n) { o.n = c.n; o.full.visible = o.open.visible = false; o.smoke = 0; o.said = u <= 0; }
      if (u > OVER) continue; const h = u <= 0 ? 0 : u < 8.8 ? 9.6 * u : min(HIGH - 3, 84.5 + (u - 8.8) * 11), sw = u > 0 ? 0.12 * sin(clock * 1.7 + c.n) * min(1, u) : 0; o.full.visible = !c.open; o.open.visible = c.open; const m = c.open ? o.open : o.full; m.position.set(c.x, c.y + h, c.z); m.rotation.set(sw, turn, sw * 0.6);
      if (u > -5 && !s && (s = sails.find((x) => x.n < 0))) s.n = c.n; if (s) { const f = min(1, max(0, -u / 2.4)), op = min(1, max(0, (OVER - 0.8 - u) / 1.1)); s.m.visible = u > -5 && op > 0.02; s.m.position.set(c.x, c.y + h + (u < 0 ? 0.35 : 0), c.z); s.m.rotation.set(sw + f * 1.5, turn + (c.q > 0 ? -1.57 : 1.57), sw * 0.6); s.m.scale.set(0.15 + 0.85 * op, (0.4 + 0.6 * op) * (1 - 0.55 * f), 0.15 + 0.85 * op); if (u <= -5) { s.n = -1; s.m.visible = false; } }
      if (u <= 0 && !o.said) { o.said = true; say('land', c.x, c.y, c.z); for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * PI; puff(c.x + cos(a), c.y + 0.4, c.z + sin(a), cos(a) * 4.5, 1, sin(a) * 4.5, 1.6, 6, 1.8, DUST, 0.5); } }
      const near = cars.some((x) => abs(x.v.x - c.x) + abs(x.v.z - c.z) < 420); if (!c.open && u < 8 && near && (o.smoke -= dt) < 0) { o.smoke = 0.24; puff(c.x, c.y + h + 1.6, c.z, 1 + random() - 0.5, 3.4, random() - 0.5, 1, 7, 5, [0.62, 0.12, 0.07], 0.5); }
    }
    for (const o of zone.oils) once('o' + o.e, () => spot(o, [[0, 0, [0.012, 0.011, 0.016, 0.96]], [0.7, 0, [0.012, 0.011, 0.016, 0.95]], [1, 0, [0.03, 0.025, 0.04, 0.6]], [1.2, 0, [0.03, 0.025, 0.04, 0]]], tar)); for (const k of all.keys()) if (k[0] === 'o' && !zone.oils.some((o) => 'o' + o.e === k)) gone(k);
    for (const c of cars) { if (!(c.boost || c.fleet) || (c.flame = (c.flame || 0) - dt) > 0) continue; c.flame = 0.03; const v = c.v, l = c.dims.box.z0 - 0.15; const e = (c.side = -(c.side || 1)) * 0.45; puff(v.x + c.fx * l + c.rx * e, v.y + 0.36, v.z + c.fz * l + c.rz * e, c.cur.vx * 0.9, 0.2, c.cur.vz * 0.9, 0.22, 0.6, 0.12, c.boost ? FIRE : BLUE, 0.5, 1); }
  }
  function plane(zone, clock) { if (!zone) return null; for (const c of zone.crates.values()) { const u = c.at - OVER - clock; if (u < 9 && u > -9) { const a = Math.atan2(T.TX[c.i], T.TZ[c.i]) + (c.n % 2 ? 0.4 : -0.4); return [c.x, c.y + HIGH, c.z, sin(a), cos(a), -u]; } } return null; }
  return { show, reset, plane, get list() { return all; } };
}

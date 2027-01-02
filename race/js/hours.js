/* Race – Abendrot, Nacht und Winter. Die Strecken beschreiben ihren Sonnentag; hier wird daraus dieselbe Landschaft zu einer anderen Stunde (world.js bei T.dusk, T.night, T.snow).
 *   dusk(S), night(S), winter(S)   ändern den Himmel sky einer Strecke wie overcast() · heavens(S), glow(S)   Himmelsbild und Umgebungsbild dazu
 *   createBeams(scene, n)          Scheinwerfer: n Lichtkegel für die Autos, die der Kamera am nächsten sind → { set(Autos, Kamera) }; Zahl und Art stehen fest, sonst müssten alle Shader neu übersetzt werden
 *   BEAMS, BEAMU                   dieselben Kegel für eigene Shader (Bäume, Gras): vec3 beams(Weltpunkt)
 *   SNOWY                          GLSL: Schneedecke auf Fahrbahn und Gelände (braucht vn(), vW, far, up = Anteil nach oben) */
import * as THREE from 'three';
import { noise, smooth } from './track.js';
import { overcast } from './overcast.js';
const num = (l) => l.map(Number), txt = (l, k) => num(l).map((x, i) => String(+(x * (k[i] ?? k)).toFixed(4))), to = (s, y) => { const [x, , z] = s.toArray ? s.toArray() : s, l = Math.hypot(x, z), c = Math.sqrt(1 - y * y); return [x / l * c, y, z / l * c]; };
const lit = (S, sun, amb) => ({ leaf: [txt([5.6, 5.6, 5.6], sun), txt([1.5, 1.6, 1.8], amb)], blade: [txt([5.2, 5.2, 5.2], sun), txt([1.3, 1.45, 1.65], amb), S.blade[2], S.blade[3]] });
const RISE = 'smoothstep(-.03, .05, n.y)';
export function dusk(S) {
  const sun = to(S.sun, 0.105), d = sun.map((x) => x.toFixed(4)).join(', ');
  return Object.assign(S, { hour: 'dusk', sun, warm: ['1.15', '.50', '.20'], fog: [0.36, 0.28, 0.33], density: S.density * 1.5, light: 0xff9050, power: 4.4, env: 1.5, cap: 9, grade: '', rise: RISE,
    disc: `{ float sd = max(dot(n, vec3(${d})), 0.); c += vec3(1., .46, .16) * (pow(sd, 2200.) * 16. + pow(sd, 90.) * .55 + pow(sd, 9.) * .16); }`, air: S.air && { ...S.air, mist: S.air.mist * 1.4, rays: S.air.rays * 1.3, light: [1.0, 0.52, 0.24] }, ...lit(S, [0.82, 0.40, 0.17], [0.52, 0.42, 0.52]) });
}
export function night(S) {
  const sun = to(S.sun, 0.62), d = sun.map((x) => x.toFixed(4)).join(', ');
  return Object.assign(S, { hour: 'night', sun, warm: ['.030', '.036', '.058'], fog: [0.018, 0.026, 0.050], density: S.density * 1.25, light: 0x9db8ec, power: 1.0, env: 1.9, cap: 9, grade: '', rise: RISE, bloom: [0.34, 0.6, 1.0], air: undefined,
    // Mond mit Hof und Sterne; Sterne sitzen in einem Würfelgitter und flimmern nicht, weil jeder mindestens einen Bildpunkt groß ist
    disc: `{ float sd = dot(n, vec3(${d})), mo = smoothstep(.99982, .99987, sd); vec3 mq = (n - vec3(${d})) * 62.; float mn = .78 + .22 * sin(mq.x * 2.3 + 1.3 * sin(mq.y * 3.1)) * sin(mq.z * 2.9 + mq.y); c = mix(c, vec3(1.9, 1.95, 2.05) * mn, mo); c += vec3(.35, .42, .60) * (pow(max(sd, 0.), 900.) * .35 + pow(max(sd, 0.), 40.) * .035);
      vec3 q = n * 120., ce = floor(q), fr = fract(q) - .5; float h = fract(sin(dot(ce, vec3(127.1, 311.7, 74.7))) * 43758.5453), px = max(length(fwidth(q)) * .8, .07); vec3 of = (vec3(h, fract(h * 57.3), fract(h * 91.7)) - .5) * .5; float cl = dot(c, vec3(.33)); c += mix(vec3(1., .84, .68), vec3(.72, .84, 1.), fract(h * 33.)) * step(.965, h) * (.25 + 1.6 * pow(fract(h * 311.), 6.)) * smoothstep(px, 0., length(fr - of)) * (.07 / px) * smoothstep(.02, .22, n.y) * smoothstep(.055, .02, cl) * (1. - mo); }`,
    ...lit(S, [0.070, 0.088, 0.135], [0.055, 0.075, 0.125]) });
}
export function winter(S) {
  const tone = [0.66, 0.71, 0.78]; overcast(S);
  return Object.assign(S, { hour: 'snow', tone, warm: tone.map(String), fog: tone.map((x) => x * 0.97), density: 0.0026, light: 0xe8f0fa, power: 1.5, env: 1, rise: 'smoothstep(.02, .36, n.y)', blade: [txt([1.1, 1.15, 1.2], 1), txt([1.7, 1.8, 1.95], 1), ['3.2', '3.4', '3.7'], ['4.2', '4.4', '4.7']], dry: '.12' });
}
const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
// Farbe des Himmels in Richtung (az zur Sonne: 1 = hin, 0 = weg; up = Sinus der Höhe)
function shadeOf(S, az, up) {
  if (S.hour === 'night') return mix(mix([0.020, 0.029, 0.054], [0.0055, 0.0095, 0.023], smooth(0, 0.45, up)), [0.030, 0.038, 0.062], 0.35 * az * smooth(0.3, 0, up));
  const w = az * az, low = mix([0.40, 0.27, 0.34], [0.98, 0.44, 0.14], w), mid = mix([0.25, 0.23, 0.36], [0.62, 0.38, 0.30], w), top = [0.055, 0.095, 0.215];
  return up < 0.16 ? mix(low, mid, smooth(0, 0.16, up)) : mix(mid, top, smooth(0.16, 0.85, up));
}
export function heavens(S, W = 1024, H = 600) {
  const d = new Uint8Array(W * H * 4), n8 = S.hour === 'night', srgb = (x) => 255 * (x < 0.0031308 ? x * 12.92 : 1.055 * Math.pow(Math.min(1, x), 1 / 2.4) - 0.055), sa = Math.atan2(S.sun[2], S.sun[0]);
  for (let y = 0; y < H; y++) { const el = (y + 0.5) / H * (Math.PI * 1200 / 2048) - Math.PI * (1200 / 2048 - 0.5), up = Math.max(0, Math.sin(el)), far = 1 / (up + 0.1);
    for (let x = 0; x < W; x++) { const a = (x / W - 0.5) * 2 * Math.PI, az = 0.5 + 0.5 * Math.cos(a - sa), u = Math.cos(a) * Math.cos(el) * far, v = Math.sin(a) * Math.cos(el) * far; let c = shadeOf(S, az, up);
      // Schleierwolken, in Zugrichtung gestreckt; abends von unten angeleuchtet
      const f = noise(u * 0.55 + 20, v * 1.5 + 50) * 0.5 + noise(u * 1.3 + 3, v * 3.4 + 8) * 0.3 + noise(u * 3.1 + 9, v * 7.3 + 4) * 0.2, k = smooth(0.50, 0.78, f) * smooth(0.015, 0.14, up) * (1 - 0.35 * up);
      c = mix(c, n8 ? [0.021, 0.027, 0.043] : mix([0.30, 0.20, 0.27], mix([0.95, 0.36, 0.20], [1, 0.62, 0.34], smooth(0.62, 0.85, f)), 0.25 + 0.75 * az * az), k * (n8 ? 0.7 : 0.8));
      const o = (x + y * W) * 4, j = noise(x * 1.7, y * 1.7) - 0.5; for (let i = 0; i < 3; i++) d[o + i] = Math.max(0, Math.min(255, Math.round(srgb(c[i]) + j))); d[o + 3] = 255; } }
  const t = new THREE.DataTexture(d, W, H); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export function glow(S) {
  const W = 128, H = 64, d = new Float32Array(W * H * 4), sa = Math.atan2(S.sun[2], S.sun[0]), g = S.hour === 'night' ? [0.010, 0.012, 0.018] : [0.11, 0.085, 0.085];
  for (let y = 0; y < H; y++) { const s = Math.sin(((y + 0.5) / H - 0.5) * Math.PI); for (let x = 0; x < W; x++) { const a = ((x + 0.5) / W - 0.5) * 2 * Math.PI, c = s > 0 ? shadeOf(S, 0.5 + 0.5 * Math.cos(a - sa), s) : g, o = (x + y * W) * 4; for (let i = 0; i < 3; i++) d[o + i] = c[i] * 1.35; d[o + 3] = 1; } }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/* ---------- Scheinwerfer ---------- */
const MAX = 6, REACH = 95, COLOR = [1, 0.93, 0.80], POWER = 72, WIDE = 0.66;
export const BEAMU = { bmP: { value: Array.from({ length: MAX }, () => new THREE.Vector4(0, -999, 0, 0)) }, bmD: { value: Array.from({ length: MAX }, () => new THREE.Vector3(0, 0, 1)) } };
export const BEAMS = `uniform vec4 bmP[${MAX}]; uniform vec3 bmD[${MAX}]; vec3 beams(vec3 p){ float s = 0.; for (int k = 0; k < ${MAX}; k++) { if (bmP[k].w <= 0.) continue; vec3 d = p - bmP[k].xyz; float l = length(d); if (l > ${REACH}.) continue; float w = l / ${REACH}.; w = 1. - w * w * w * w; s += bmP[k].w * smoothstep(${Math.cos(WIDE).toFixed(4)}, ${Math.cos(WIDE * 0.35).toFixed(4)}, dot(d / l, bmD[k])) * w * w / max(l, 4.); } return s * vec3(${COLOR.join(', ')}); }\n`;
// Wo ein Auto seine Scheinwerfer trägt: die Mitte der klaren Gläser vorn links und rechts, einmal je Modell aus den Netzen gelesen
const seen = new WeakMap();
function lamps(m) {
  let L = seen.get(m.tpl); if (L) return L; const b = m.tpl.box, v = new THREE.Vector3(), S = [0, 1].map(() => [0, 0, 0, 0]), inv = m.root.matrixWorld.clone().invert(), M = new THREE.Matrix4();
  m.root.getObjectByName('lod0')?.traverse((o) => { if (!o.isMesh || o.userData.role !== 'clear') return; M.multiplyMatrices(inv, o.matrixWorld); const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); if (v.z < b.z1 - 0.75 || Math.abs(v.x) < b.x * 0.35 || v.y > b.y0 + (b.y1 - b.y0) * 0.72) continue; const s = S[v.x > 0 ? 1 : 0]; s[0] += v.x; s[1] += v.y; s[2] = s[3]++ ? Math.max(s[2], v.z) : v.z; } });
  const ok = S.every((s) => s[3] > 5); L = S.map((s, k) => (ok ? [s[0] / s[3], s[1] / s[3], s[2] + 0.02] : [(k ? 1 : -1) * b.x * 0.68, b.y0 + Math.min(0.95, (b.y1 - b.y0) * 0.45), b.z1 + 0.02])); L.glow = ok; seen.set(m.tpl, L); return L;
}
export function createBeams(scene, n) {
  const L = Array.from({ length: Math.min(MAX, n) }, () => { const l = new THREE.SpotLight(new THREE.Color(...COLOR), 0, REACH, WIDE, 0.8, 1); l.position.set(0, -999, 0); scene.add(l, l.target); return l; }), p = new THREE.Vector3(), f = new THREE.Vector3(), q = new THREE.Vector3(), order = [];
  // Lichtpunkt auf jedem Scheinwerferglas, am hellsten von vorn
  const G = 32, pos = new Float32Array(G * 3), dir = new Float32Array(G * 3), g = new THREE.BufferGeometry(), A = (a) => new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', A(pos)); g.setAttribute('dir', A(dir)); g.setDrawRange(0, 0);
  const halo = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 dir; varying float vK; void main(){ vec3 e = cameraPosition - position; float d = length(e), c = dot(e / d, dir); vK = smoothstep(.05, .95, c); vec4 m = viewMatrix * vec4(position + e / d * .12, 1.); gl_Position = projectionMatrix * m; gl_PointSize = vK > 0. ? clamp(projectionMatrix[1][1] * 420. * (.34 + .5 * vK) / max(d, .5), 5., 340.) : 0.; }',
    fragmentShader: `varying float vK; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float a = exp(-r * r * 26.) * 5. + pow(1. - r, 3.) * .5; gl_FragColor = vec4(vec3(${COLOR.join(', ')}) * a * vK, 1.); }` })); halo.frustumCulled = false; halo.renderOrder = 7; halo.name = 'halo'; scene.add(halo);
  return { set(cars, cam, show) {
    scene.environmentIntensity = show ? 12 : 1.9;   // im Menü steht das Auto im hellen Licht, sonst sähe man Farbe und Form nicht
    order.length = 0; for (const c of cars) { const m = c.model || c; if (m.root.visible && m.root.parent === scene) order.push([m.root.position.distanceToSquared(cam.position), m, !!c.dmg?.wreck]); } order.sort((a, b) => a[0] - b[0]); let h = 0;
    for (const [, m, off] of order) { if (off || h > G - 2) continue; const l = lamps(m); if (!l.glow) continue; f.set(0, 0, 1).applyQuaternion(m.root.quaternion); for (const x of l) { q.set(...x).applyQuaternion(m.root.quaternion).add(m.root.position).toArray(pos, h * 3); f.toArray(dir, h++ * 3); } }
    g.setDrawRange(0, h); g.attributes.position.needsUpdate = g.attributes.dir.needsUpdate = true;
    L.forEach((l, k) => { const o = order[k], P = BEAMU.bmP.value[k]; if (!o || o[2]) { l.intensity = 0; P.w = 0; return; } const m = o[1], e = lamps(m)[0]; f.set(0, -0.05, 1).normalize().applyQuaternion(m.root.quaternion); p.set(0, e[1], e[2] + 0.1).applyQuaternion(m.root.quaternion).add(m.root.position);
      l.position.copy(p); l.target.position.copy(p).add(f); l.target.updateMatrixWorld(); l.updateMatrixWorld(); 
      // dicht vor dem Kühler fährt einer: der fängt das Licht ab, sonst strahlte es ohne Schatten durch ihn hindurch bis ins Cockpit
      let gap = 30; for (const u of order) if (u[1] !== m) { q.copy(u[1].root.position).sub(p); const a = q.dot(f), side = q.addScaledVector(f, -a).length(); if (a > 0 && a < gap && side < 1.6 + a * (k ? 0.42 : 0.1)) gap = a; } const want = POWER * (k ? Math.min(1, Math.max(0.06, (gap - 3) / 24)) : Math.min(1, 0.45 + gap / 22));   // die Kegel gehen durch Blech: wer dicht hinter einem anderen fährt, blendet ab. Das Auto an der Kamera (k = 0) behält sein Licht
      m.beam = m.beam ? m.beam + (want - m.beam) * 0.12 : want; l.intensity = m.beam; P.set(p.x, p.y, p.z, m.beam); BEAMU.bmD.value[k].copy(f); });
  } };
}

/* ---------- Schnee ---------- */
// Fahrbahn und Randstein (vA = q, s): festgefahrener Schnee, in den Spuren nasser Belag, Eisplatten aus demselben Feld wie die Pfützen (puddles.js); up = wie weit die Fläche nach oben zeigt
export const SNOWY = (road, L, half) => `{ float s1 = vn(vW.xz * .35), s2 = vn(vW.xz * 1.9), s3 = vn(vW.xz * 7.3); vec3 sw = vec3(.74, .79, .87) * (.88 + .10 * s1 + .07 * s2 + .05 * s3);
  ${road ? `float q = vA.x, ln = vA.z * .8, t1 = (abs(q - ln) - .82) / .34, tk = max(exp(-t1 * t1), .65 * exp(-pow((abs(q) - 2.6) / 1.5, 2.))) * smoothstep(.15, .5, vn(vec2(vA.y * .05, q * .7)) * .7 + s1 * .3), ic = smoothstep(.36, .56, texture2D(pond, vec2(vA.y / ${L}, (q / ${half} + 1.) * .5)).r + .12 * (s2 - .5)) * (1. - smoothstep(${half} - .25, ${half} + .1, abs(q)));
    float cv = clamp(1.02 - .72 * tk + .30 * (s2 - .5) + .2 * (s3 - .5), .06, 1.); col = mix(col * vec3(.62, .66, .72), sw * mix(.80, 1., smoothstep(2., 6., abs(q))), cv); ro = mix(.62, .93, cv); nm *= 1. - .6 * cv; nm.xy += (vec2(vn(vW.xz * 5.1 + .2), vn(vW.zx * 5.1 + 3.)) - .5) * .35 * cv * smoothstep(40., 8., far);
    col = mix(col, vec3(.20, .27, .33) * (.8 + .4 * s2), ic * .86); ro = mix(ro, .07, ic); nm *= 1. - ic;`
  : `float cv = smoothstep(.45, .72, up + .22 * (s1 - .5) + .14 * (s2 - .5)); col = mix(col, sw, cv); ro = mix(ro, .95, cv); nm *= 1. - .8 * cv; nm.xy += (vec2(vn(vW.xz * 1.1 + .2), vn(vW.zx * 1.1 + 3.)) - .5) * .5 * cv * smoothstep(60., 10., far);`}
  col += vec3(.8, .9, 1.) * step(.985, h2(floor(vW.xz * 46.))) * smoothstep(7., 2., far) * .35; }`;

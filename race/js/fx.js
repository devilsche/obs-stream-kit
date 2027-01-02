/* Race – Reifenqualm, Staub, Funken und Reifenspuren. Alles in festen Ringpuffern, es wächst nichts. */
import * as THREE from 'three';
import { BEAMS, BEAMU } from './hours.js';
import { FAR, FARLIT, shade } from './shade.js';
import { blot } from './track.js';
import { TYRES, isGravel } from './tyres.js';
import { createBlast } from './blast.js';
import { CAB, CABIN, inCabin } from './dustfree.js';
/** sun: Richtung zur Sonne; dann leuchtet Staub im Gegenlicht und bleibt im Schatten dunkel (Strecken mit „air“) */
export function createFx(scene, T, sun) {
  const rough = !!T?.bump, N = rough ? 1700 : T?.def.dirt || T?.wet ? 1100 : 420, pos = new Float32Array(N * 3), a = new Float32Array(N * 4), col = new Float32Array(N * 3), P = []; for (let i = 0; i < N; i++) P.push({ life: 0 }); let head = 0;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('a', new THREE.BufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('col', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { hh: { value: 700 }, ...CAB, ...(T?.night ? BEAMU : {}), ...(sun ? { farMap: FAR.farMap, farM: FAR.farM, sun: { value: new THREE.Vector3(sun.x, sun.y, sun.z) } } : {}) }, vertexShader: (T?.night ? BEAMS : '') + (sun ? FARLIT + 'uniform vec3 sun; ' : '') + CABIN + 'attribute vec4 a; attribute vec3 col; varying vec4 vA; varying vec3 vC; uniform float hh; void main(){ vA = a; vC = col; ' + (sun ? 'float gl = pow(max(dot(normalize(position - cameraPosition), sun), 0.), 5.), li = farLit(position + vec3(0., 1., 0.)); vC *= mix(vec3(.50, .56, .66), vec3(1.10, 1.02, .90) + vec3(1.5, 1.12, .68) * gl, li); ' : '') + (T?.night ? 'vec3 bl = beams(position) * .05; vC *= vec3(.05, .06, .085) + bl / (1. + bl * 1.6); ' : '') + 'vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * vec4(outside(p.xyz * (1. - min(.6, a.x * .4 / length(p.xyz)))), 1.); gl_PointSize = a.y > 0. ? min(420., a.x * hh / max(.4, -p.z)) * smoothstep(.6, 2.2, -p.z) : 0.; }',
    fragmentShader: `varying vec4 vA; varying vec3 vC; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec2 u = gl_PointCoord - .5; float r = length(u) * 2.; if (r > 1.) discard; float c = cos(vA.z), s = sin(vA.z); u = mat2(c, s, -s, c) * u; float d = n(u * 4. + vA.z * 9.) * .6 + n(u * 9. + vA.z) * .4; float al = smoothstep(1., .15, r) * smoothstep(.12, .75, d + (1. - r) * .35) * vA.y; gl_FragColor = vec4(vC * (1. + .25 * (.5 - gl_PointCoord.y)), al); }` });
  const blast = T ? createBlast({ T, scene, sun }) : null, pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  function puff(x, y, z, vx, vy, vz, size, grow, life, alpha, c, fall = 0) { const p = P[head]; head = (head + 1) % N; Object.assign(p, { x, y, z, vx, vy, vz, size, grow, life, max: life, alpha, r: Math.random() * 6.28, w: (Math.random() - 0.5) * 1.4, c, fall }); }
  // (die Wolke rückt für die Tiefe ein Stück zur Kamera, sonst schneidet der Boden sie gerade ab)
  // Funken: kurze Striche in Flugrichtung
  const S = 360, sp = new Float32Array(S * 6), sc = new Float32Array(S * 6), Q = []; for (let i = 0; i < S; i++) Q.push({ life: 0 }); let sh = 0; const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3).setUsage(THREE.DynamicDrawUsage));
  const sl = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); sl.frustumCulled = false; scene.add(sl);
  function sparks(x, y, z, vx, vy, vz, n) { for (let i = 0; i < n; i++) { const q = Q[sh]; sh = (sh + 1) % S; q.x = x; q.y = y; q.z = z; q.vx = vx * 0.7 + (Math.random() - 0.5) * 7; q.vy = Math.random() * 4.5; q.vz = vz * 0.7 + (Math.random() - 0.5) * 7; q.life = 0.25 + Math.random() * 0.45; } }
  // Steine von den Reifen: echte kleine Körper, fliegen im Bogen und springen einmal auf
  const SN = rough ? 140 : 0, B = Array.from({ length: SN }, () => ({ life: 0 })), M4 = new THREE.Matrix4(), PV = new THREE.Vector3(), SV = new THREE.Vector3(), QV = new THREE.Quaternion(), EV = new THREE.Euler(), NIL = new THREE.Matrix4().makeScale(0, 0, 0); let bh = 0, flying = false, rocks = null;
  if (SN) { rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), shade(new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.95, flatShading: true })), SN); for (let i = 0; i < SN; i++) rocks.setMatrixAt(i, NIL); rocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); rocks.frustumCulled = false; scene.add(rocks); }
  function stone(x, y, z, vx, vy, vz) { const q = B[bh]; bh = (bh + 1) % SN; Object.assign(q, { x, y, z, vx, vy, vz, y0: y - 0.03, s: 0.012 + 0.03 * Math.random() ** 2, r: Math.random() * 6, w: 10 + Math.random() * 25, life: 1.4 }); }
  function hail(dt) { if (!SN) return; let any = false; for (let i = 0; i < SN; i++) { const q = B[i]; if (q.life <= 0) continue; any = true; q.life -= dt; if (q.life <= 0) { rocks.setMatrixAt(i, NIL); continue; } q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.r += q.w * dt; if (q.y < q.y0 && q.vy < 0) { q.y = q.y0; q.vy *= -0.3; q.vx *= 0.5; q.vz *= 0.5; q.w *= 0.5; } const s = q.s * Math.min(1, q.life * 5); rocks.setMatrixAt(i, M4.compose(PV.set(q.x, q.y, q.z), QV.setFromEuler(EV.set(q.r, q.r * 0.7, 0)), SV.set(s, s * 0.75, s))); } if (any || flying) rocks.instanceMatrix.needsUpdate = true; flying = any; }
  // Reifenspuren: ein Band aus Vierecken, die ältesten werden überschrieben
  const K = 4000, kp = new Float32Array(K * 12), ka = new Float32Array(K * 4), ki = []; for (let i = 0; i < K; i++) ki.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); let kh = 0, dirty = false; const kg = new THREE.BufferGeometry();
  const kt = new Float32Array(K * 12), ktA = new THREE.BufferAttribute(kt, 3).setUsage(THREE.DynamicDrawUsage), kpA = new THREE.BufferAttribute(kp, 3).setUsage(THREE.DynamicDrawUsage), kaA = new THREE.BufferAttribute(ka, 1).setUsage(THREE.DynamicDrawUsage); kg.setAttribute('position', kpA); kg.setAttribute('al', kaA); kg.setAttribute('t', ktA); kg.setIndex(ki);
  const kmesh = new THREE.Mesh(kg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide, vertexShader: 'attribute float al; attribute vec3 t; varying float v; varying vec3 vT; void main(){ v = al; vT = t; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying float v; varying vec3 vT;
    void main(){ float a = 1., x = vT.x, s = vT.y, k = floor(vT.z + .5), px = fwidth(s) + fwidth(x) * .08;
      if (k > 2.5) { vec2 g = abs(fract(vec2(x * 1.5 + .5, s / .11 + .5 * step(.33, abs(x)))) - .5); a = mix(1.25 * step(g.x, .38) * step(g.y, .33), .62, smoothstep(.02, .07, px)); }
      else if (k > 1.5) { float b = abs(fract((s + abs(x) * .055) / .085 + .5 * step(0., x)) - .5), m = step(.10, abs(x)); a = mix(1.3 * step(b, .27) * m, .60, smoothstep(.015, .055, px)); }
      else if (k > .5) a = mix(.35 + .8 * step(.13, abs(fract(x * 2. + .5) - .5)), .92, smoothstep(.02, .09, fwidth(x) * .1 + px));
      gl_FragColor = vec4(.012, .012, .014, v * a * smoothstep(1., .93, abs(x))); }` })); kmesh.frustumCulled = false; kmesh.renderOrder = 1; scene.add(kmesh);
  const last = new Map();
  function skid(key, x, y, z, rx, rz, w, al, tr = 0) {
    const l = last.get(key); if (al < 0.03) { last.delete(key); return; } if (!l) { last.set(key, [x, y, z, rx, rz, al]); return; } const d = Math.hypot(x - l[0], z - l[2]); if (d < 0.35) return; if (d > 4) { last.set(key, [x, y, z, rx, rz, al]); return; }
    const o = kh * 12, h = w / 2; kp.set([l[0] - l[3] * h, l[1], l[2] - l[4] * h, l[0] + l[3] * h, l[1], l[2] + l[4] * h, x - rx * h, y, z - rz * h, x + rx * h, y, z + rz * h], o); ka.set([l[5], l[5], al, al], kh * 4); const u = (l[6] || 0) % 11, e = u + d; l[6] = e; kt.set([-1, u, tr, 1, u, tr, -1, e, tr, 1, e, tr], o); ktA.addUpdateRange(o, 12); kpA.addUpdateRange(o, 12); kaA.addUpdateRange(kh * 4, 4); kh = (kh + 1) % K; last.set(key, [x, y, z, rx, rz, al, e]); dirty = true;
  }
  const SMOKE = [0.78, 0.8, 0.84], DUST = [0.42, 0.35, 0.25], GRASS = T?.def.sand ? [0.60, 0.40, 0.25] : [0.2, 0.21, 0.1], CLOUD = T?.def.dust || [0.66, 0.45, 0.29], SPRAY = [0.62, 0.60, 0.55], MIST = [0.60, 0.65, 0.70], POWDER = [0.74, 0.79, 0.86], MUD = [0.12, 0.085, 0.055], G = {}; let acc = 0;
  // Aufstandspunkte je Rad, einmal aus den Maßen: [z, seitlicher Versatz, Spurbreite, Kennung]. Doppelachse = zwei Räder hintereinander,
  // Zwillingsreifen (Rad deutlich breiter als das gelenkte) = zwei Spuren nebeneinander
  const feet = new WeakMap(); function spots(d) {
    let f = feet.get(d); if (f) return f; const W = d.wheels; f = ['FL', 'FR', 'RL', 'RR'].map((k, n) => { const w = W[k], two = n > 1 && w.w > W.FL.w * 1.5, zs = n > 1 && d.twin?.[k] ? d.twin[k].map((t) => t[1]) : [w.z]; return zs.flatMap((z, a) => (two ? [-1, 1] : [0]).map((o, b) => [z, o * w.w * 0.255, two ? w.w * 0.42 : w.w * 0.8, n + (a ? 'b' : '') + (b ? 'i' : '')])); });
    feet.set(d, f); return f;
  }
  const at = { x: 0, y: 0, z: 0 }; function spot(v, x, y, z) { const { qx, qy, qz, qw } = v, a = 2 * (qy * z - qz * y), b = 2 * (qz * x - qx * z), c = 2 * (qx * y - qy * x); at.x = v.x + x + qw * a + qy * c - qz * b; at.y = v.y + y + qw * b + qz * a - qx * c; at.z = v.z + z + qw * c + qx * b - qy * a; return at; }   // Punkt in Autoachsen → Welt
  function car(c, v, dt, key) {
    const W = c.dims.wheels, s = c.cur, S4 = spots(c.dims); ['FL', 'FR', 'RL', 'RR'].forEach((k, n) => {
      const w = W[k], L = S4[n], low = c.attach[n] - v.susp[n] - w.r, pick = L[L.length > 1 ? Math.floor(Math.random() * L.length) : 0], fat = Math.max(1, Math.min(1.7, w.w / 0.36)), { x, y, z } = spot(v, w.x + pick[1], low, pick[0]), more = c.dims.twin && n > 1 ? 1.6 : 1, sl = c.wheels[n].HasContact() ? c.slip[n] : 0, sf = c.surf[n];
      const tr = (TYRES[c.spec.tyre] || TYRES.road).tread, mark = c.dmg.lost[n] ? 0 : T.snow ? (c.speed > 2 && !c.air && sf !== 8 ? 0.14 + Math.min(0.2, c.slide[n]) : 0) : T.wet && (sf < 2 || sf === 8) ? 0 : sf < 2 ? Math.min(0.55, c.slide[n] * 1.5) : c.speed > 2 && sl >= 0 && !c.air ? [0, 0, 0.28, 0.32, 0.26, 0.34, 0.55, 0.30, 0][sf] : 0; for (const [fz, fo, fw, id] of L) { const p = spot(v, w.x + fo, low, fz); skid(key + id, p.x, p.y + 0.025, p.z, c.rx, c.rz, fw, mark, sf < 2 ? Math.min(1, tr) : tr); }
      // Qualm erst, wenn der Reifen länger wirklich rutscht: er muss sich dabei erst aufheizen
      const sk = c.slide[n], H = c.heat || (c.heat = [0, 0, 0, 0]); H[n] = Math.max(0, Math.min(1, H[n] + (sf < 2 && sl > 0 ? sk * (T.snow ? 0 : T.wet ? 1.1 : 3.4) : 0) * dt - dt * 0.9)); const hot = Math.max(0, H[n] - 0.35) * 1.5 * Math.min(1, sk * 3);
      if (sf < 2 && hot > 0.05 && Math.random() < dt * 60 * more * Math.min(1, hot * 1.6)) puff(x, y + 0.15, z, s.vx * 0.22 + Math.random() - 0.5, 0.5 + Math.random() * 0.6, s.vz * 0.22 + Math.random() - 0.5, 0.5 * fat, 2.6 * fat, 0.9 + Math.random() * 0.7, Math.min(0.32, hot * 0.4), SMOKE);
      // Nasse Fahrbahn: die Räder ziehen eine Fahne aus feinem Wasserstaub hoch, in Pfützen schlägt es seitlich weg
      if (T.wet && (sf < 2 || sf === 8) && c.speed > 7 && !c.air && !T.under(c.loc.i)) {
        const R = Math.random, v0 = Math.min(1, (c.speed - 7) / 45), pond = sf === 8, sd = w.x > 0 ? 1 : -1;
        if (R() < dt * more * (n > 1 ? 34 : 13) * (0.3 + v0)) puff(x, y + 0.2, z, s.vx * 0.42 + (R() - 0.5) * 2, 0.7 + R() * 1.6 * (0.4 + v0), s.vz * 0.42 + (R() - 0.5) * 2, 0.45 * fat, (1.8 + 3.2 * v0) * fat, 0.55 + R() * 0.8 * (0.5 + v0), 0.05 + 0.17 * v0, MIST);
        if (pond) for (let i = Math.min(4, Math.ceil(dt * 60 * c.speed * 0.09)); i > 0; i--) { const o = sd * (1.5 + R() * 4.5) * Math.min(1, c.speed / 20); puff(x, y + 0.05, z, s.vx * 0.5 - c.rx * o + (R() - 0.5), 1.6 + R() * Math.min(4.6, c.speed * 0.16), s.vz * 0.5 - c.rz * o + (R() - 0.5), 0.12, 1.5, 0.3 + R() * 0.3, 0.2, MIST, 9); }
      }
      // Schnee: Pulver hinter den Rädern, mehr beim Rutschen und im Tiefschnee; sonst keine Fahnen und Steine
      if (T.snow) {
        const R = Math.random, v0 = Math.min(1, c.speed / 40), deep = sf > 1 && sf !== 8; if (c.speed > 4 && !c.air && !T.under(c.loc.i) && R() < dt * more * (n > 1 ? 30 : 11) * (0.25 + v0 + 1.6 * sk) * (deep ? 1.7 : 1)) puff(x, y + 0.12, z, s.vx * 0.3 + (R() - 0.5) * 2, 0.5 + R() * 1.4 * (0.5 + v0), s.vz * 0.3 + (R() - 0.5) * 2, 0.4 * fat, (1.5 + 2.6 * v0) * fat, 0.6 + R() * 1.1, Math.min(0.42, 0.10 + 0.14 * v0 + 0.3 * sk + (deep ? 0.1 : 0)), POWDER);
        return;
      }
      // Schotterfahrbahn: lange Fahne, die hinter dem Auto stehen bleibt; loser Rand wirft mehr Steine, Matsch und Wasserlöcher spritzen
      if (sf === 8) { /* schon oben */ } else if ((isGravel(sf) || sf === 6) && rough && c.speed > 3 && !c.air) {
        const wet = sf === 6, edge = sf === 5 ? 2.2 : 1, R = Math.random, sd = w.x > 0 ? 1 : -1; let ink = SPRAY; if (wet) { T.locate(x, z, c.loc.i, G); if (T.def.patches?.list.some((p) => Math.abs(G.s - p[0]) < p[2] * 1.3 && blot(p, G.s, G.q) < 1.1)) ink = MUD; }
        if (wet) { for (let i = Math.min(5, Math.ceil(dt * 60 * c.speed * 0.14)); i > 0; i--) { const o = sd * (1.2 + R() * 3.4) * Math.min(1, c.speed / 14); puff(x, y + 0.05, z, s.vx * 0.45 + c.rx * -o + (R() - 0.5), 1.4 + R() * Math.min(4.2, c.speed * 0.22), s.vz * 0.45 + c.rz * -o + (R() - 0.5), 0.10, ink === MUD ? 0.7 : 1.5, 0.45 + R() * 0.35, ink === MUD ? 0.8 : 0.5, ink, 9); } if (ink === MUD && R() < dt * c.speed * 0.5) stone(x, y + 0.05, z, s.vx * 0.3 + (R() - 0.5) * 5, 2 + R() * 4, s.vz * 0.3 + (R() - 0.5) * 5); }
        else { if (Math.random() < dt * edge * Math.min(16, c.speed * (n > 1 ? 0.35 : 0.12) * (1 + 2.5 * sk))) stone(x, y + 0.05, z, s.vx * 0.35 + (R() - 0.5) * 4, 1.2 + R() * 3.6, s.vz * 0.35 + (R() - 0.5) * 4);
          if (!T.wet && R() < dt * more * Math.sqrt(edge) * Math.min(30, c.speed * (n > 1 ? 0.85 : 0.3) * (1 + sk))) puff(x, y + 0.15, z, s.vx * 0.13 + (R() - 0.5) * 1.8, 0.4 + R() * 1.1, s.vz * 0.13 + (R() - 0.5) * 1.8, 0.6 * fat, (2.0 + c.speed * 0.05) * fat, 1.8 + R() * 2.6, Math.min(0.46, 0.13 + c.speed * 0.009), CLOUD); }
      } else if (isGravel(sf)) { if (!T.wet && c.speed > 5 && !c.air && Math.random() < dt * more * Math.min(26, c.speed * (n > 1 ? 0.75 : 0.3) * (1 + sk))) puff(x, y + 0.15, z, s.vx * 0.16 + (Math.random() - 0.5) * 1.6, 0.5 + Math.random() * 1.1, s.vz * 0.16 + (Math.random() - 0.5) * 1.6, 0.6 * fat, (2.2 + c.speed * 0.045) * fat, 1.3 + Math.random() * 1.9, Math.min(0.5, 0.16 + c.speed * 0.009), CLOUD); }
      else if (sf >= 2 && !T.wet && c.speed > 4 && !c.air && Math.random() < dt * more * Math.min(55, c.speed * (sf === 3 ? 1.8 : sf === 7 ? 1.3 : 0.8))) puff(x, y + 0.1, z, s.vx * 0.3 + Math.random() - 0.5, 0.6 + Math.random() * 1.4, s.vz * 0.3 + Math.random() - 0.5, 0.4 * fat, (sf === 3 ? 3 : sf === 7 ? 2.6 : 1.6) * fat, 0.7 + Math.random() * 0.8, sf === 3 ? 0.42 : sf === 7 ? 0.36 : 0.22, sf === 3 ? DUST : GRASS);
    });
    // Motorschaden: erst Dampf, dann dunkler Rauch; ein abgerissenes Rad lässt die Ecke funkend schleifen
    const dm = c.dmg, e = dm.zone[c.spec.mid ? 1 : 0], bad = dm.wreck ? 1 : Math.max(0, e - 0.4) * 1.5; if (bad > 0.02 && Math.random() < dt * 60 * (0.25 + bad * 0.6)) { const b = c.dims.box, z = c.spec.mid ? b.z0 + 0.9 : b.z1 - 0.7, g = dm.wreck ? 0.12 : 0.75 - bad * 0.5; puff(v.x + c.fx * z + (Math.random() - 0.5) * 0.5, v.y + b.y0 + (b.y1 - b.y0) * 0.62, v.z + c.fz * z + (Math.random() - 0.5) * 0.5, s.vx * 0.35, 1.3 + Math.random(), s.vz * 0.35, 0.5, dm.wreck ? 2 : 1.5, 1.4 + Math.random() * 1.2, 0.2 + bad * 0.3, [g, g, g * 1.02]); }
    for (let n = 0; n < 4; n++) if (dm.lost[n] && c.speed > 3 && !c.air && Math.random() < dt * 50) { const w = W[['FL', 'FR', 'RL', 'RR'][n]], L = S4[n], p = spot(v, w.x, 0.08, L[Math.floor(Math.random() * L.length)][0]); sparks(p.x, p.y, p.z, s.vx, 0, s.vz, 2); }
  }
  const inside = [];   // Autos in der Nähe: in ihnen wird Staub unsichtbar
  function update(dt, h, cam, cars = []) {
    inside.length = 0; for (const c of cars) if (c.v && Math.hypot(c.v.x - cam.position.x, c.v.z - cam.position.z) < 45) inside.push({ v: c.v, box: c.dims.box });
    blast?.update(dt, cam);
    m.uniforms.hh.value = h / (2 * Math.tan(cam.fov * Math.PI / 360)); for (let i = 0; i < N; i++) { const p = P[i]; if (p.life <= 0) { a[i * 4 + 1] = 0; continue; } p.life -= dt; const d = Math.exp(-1.6 * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt; p.r += p.w * dt; const t = Math.max(0, p.life / p.max); pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; a[i * 4] = p.size; a[i * 4 + 1] = p.alpha * t * Math.min(1, (1 - t) * 8) * inCabin(inside, p.x, p.y, p.z); a[i * 4 + 2] = p.r; col.set(p.c, i * 3); } thin(cam, h);
    hail(dt); for (const k of ['position', 'a', 'col']) g.attributes[k].needsUpdate = true;
    for (let i = 0; i < S; i++) { const q = Q[i], o = i * 6; if (q.life <= 0) { sc.fill(0, o, o + 6); continue; } q.life -= dt; q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const b = Math.min(1, q.life * 4) * 5; sp[o] = q.x; sp[o + 1] = q.y; sp[o + 2] = q.z; sp[o + 3] = q.x - q.vx * 0.02; sp[o + 4] = q.y - q.vy * 0.02; sp[o + 5] = q.z - q.vz * 0.02; sc[o] = b; sc[o + 1] = b * 0.62; sc[o + 2] = b * 0.22; sc[o + 3] = b * 0.5; sc[o + 4] = b * 0.2; sc[o + 5] = 0; }
    sg.attributes.position.needsUpdate = sg.attributes.color.needsUpdate = true; if (dirty) { kpA.needsUpdate = kaA.needsUpdate = ktA.needsUpdate = true; dirty = false; }
  }
  // Reifenspuren im Umkreis weg: dort ist keine Fahrbahn mehr
  function wipe(x, z, r) { let n = 0; for (let k = 0; k < K; k++) { const o = k * 12; if (ka[k * 4] + ka[k * 4 + 2] > 0 && Math.hypot((kp[o] + kp[o + 9]) / 2 - x, (kp[o + 2] + kp[o + 11]) / 2 - z) < r) { ka.fill(0, k * 4, k * 4 + 4); n++; } } if (n) { kaA.clearUpdateRanges(); dirty = true; } }
  const clear = () => { blast?.clear(); P.forEach((p) => p.life = 0); B.forEach((q, i) => { q.life = 0; rocks.setMatrixAt(i, NIL); }); if (rocks) rocks.instanceMatrix.needsUpdate = true; Q.forEach((q) => q.life = 0); ka.fill(0); kaA.clearUpdateRanges(); kaA.needsUpdate = true; last.clear(); };
  /* Sicht: Hinter einem ganzen Feld auf Schotter liegen hundert Wolken übereinander, das Auto stünde im Nichts. load = wie dicht der Staub das Bild im Mittel zudeckt
   * (Deckkraft mal Fläche); über VEIL werden alle nahen Wolken gemeinsam dünner. Eine einzelne Fahne bleibt, wie sie ist, ferne Fahnen auch. */
  const VEIL = 0.3; let clear1 = 1; const dir = new THREE.Vector3();
  function thin(cam, h) {
    cam.getWorldDirection(dir); const e = cam.matrixWorld.elements, x = e[12], y = e[13], z = e[14], f = 0.5 / Math.tan(cam.fov * Math.PI / 360), big = 420 / Math.max(300, h); let load = 0;
    for (let i = 0; i < N; i++) { if (!a[i * 4 + 1]) continue; const d = (pos[i * 3] - x) * dir.x + (pos[i * 3 + 1] - y) * dir.y + (pos[i * 3 + 2] - z) * dir.z; if (d < 0.8 || d > 90) continue; const r = Math.hypot(pos[i * 3] - x, pos[i * 3 + 1] - y, pos[i * 3 + 2] - z); if (d < r * 0.6) continue; const w = Math.min(big, a[i * 4] * f / d); load += w * w * a[i * 4 + 1]; }
    load *= 0.4 / cam.aspect; const k = Math.min(1, VEIL / Math.max(load, 1e-3)); clear1 += (k - clear1) * (k < clear1 ? 0.25 : 0.04); if (clear1 > 0.99) return;
    for (let i = 0; i < N; i++) { if (!a[i * 4 + 1]) continue; const d = Math.hypot(pos[i * 3] - x, pos[i * 3 + 1] - y, pos[i * 3 + 2] - z), far = Math.min(1, Math.max(0, (d - 60) / 60)); a[i * 4 + 1] *= clear1 + (1 - clear1) * far; }
  }
  return { get veil() { return clear1; }, car, sparks, puff, update, wipe, clear, DUST, blast };
}

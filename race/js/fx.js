/* Race – Reifenqualm, Staub, Funken und Reifenspuren. Alles in festen Ringpuffern, es wächst nichts. */
import * as THREE from 'three';
export function createFx(scene, T) {
  const N = T?.def.dirt ? 1100 : 420, pos = new Float32Array(N * 3), a = new Float32Array(N * 4), col = new Float32Array(N * 3), P = []; for (let i = 0; i < N; i++) P.push({ life: 0 }); let head = 0;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('a', new THREE.BufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('col', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { hh: { value: 700 } }, vertexShader: 'attribute vec4 a; attribute vec3 col; varying vec4 vA; varying vec3 vC; uniform float hh; void main(){ vA = a; vC = col; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * vec4(p.xyz * (1. - min(.6, a.x * .4 / length(p.xyz))), 1.); gl_PointSize = a.y > 0. ? min(420., a.x * hh / max(.4, -p.z)) * smoothstep(.6, 2.2, -p.z) : 0.; }',
    fragmentShader: `varying vec4 vA; varying vec3 vC; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec2 u = gl_PointCoord - .5; float r = length(u) * 2.; if (r > 1.) discard; float c = cos(vA.z), s = sin(vA.z); u = mat2(c, s, -s, c) * u; float d = n(u * 4. + vA.z * 9.) * .6 + n(u * 9. + vA.z) * .4; float al = smoothstep(1., .15, r) * smoothstep(.12, .75, d + (1. - r) * .35) * vA.y; gl_FragColor = vec4(vC * (1. + .25 * (.5 - gl_PointCoord.y)), al); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  function puff(x, y, z, vx, vy, vz, size, grow, life, alpha, c) { const p = P[head]; head = (head + 1) % N; Object.assign(p, { x, y, z, vx, vy, vz, size, grow, life, max: life, alpha, r: Math.random() * 6.28, w: (Math.random() - 0.5) * 1.4, c }); }
  // (die Wolke rückt für die Tiefe ein Stück zur Kamera, sonst schneidet der Boden sie gerade ab)
  // Funken: kurze Striche in Flugrichtung
  const S = 160, sp = new Float32Array(S * 6), sc = new Float32Array(S * 6), Q = []; for (let i = 0; i < S; i++) Q.push({ life: 0 }); let sh = 0; const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3).setUsage(THREE.DynamicDrawUsage));
  const sl = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); sl.frustumCulled = false; scene.add(sl);
  function sparks(x, y, z, vx, vy, vz, n) { for (let i = 0; i < n; i++) { const q = Q[sh]; sh = (sh + 1) % S; q.x = x; q.y = y; q.z = z; q.vx = vx * 0.7 + (Math.random() - 0.5) * 7; q.vy = Math.random() * 4.5; q.vz = vz * 0.7 + (Math.random() - 0.5) * 7; q.life = 0.25 + Math.random() * 0.45; } }
  // Reifenspuren: ein Band aus Vierecken, die ältesten werden überschrieben
  const K = 4000, kp = new Float32Array(K * 12), ka = new Float32Array(K * 4), ki = []; for (let i = 0; i < K; i++) ki.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); let kh = 0, dirty = false; const kg = new THREE.BufferGeometry();
  const kpA = new THREE.BufferAttribute(kp, 3).setUsage(THREE.DynamicDrawUsage), kaA = new THREE.BufferAttribute(ka, 1).setUsage(THREE.DynamicDrawUsage); kg.setAttribute('position', kpA); kg.setAttribute('al', kaA); kg.setIndex(ki);
  const kmesh = new THREE.Mesh(kg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide, vertexShader: 'attribute float al; varying float v; void main(){ v = al; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor = vec4(.012, .012, .014, v); }' })); kmesh.frustumCulled = false; kmesh.renderOrder = 1; scene.add(kmesh);
  const last = new Map();
  function skid(key, x, y, z, rx, rz, w, al) {
    const l = last.get(key); if (al < 0.03) { last.delete(key); return; } if (!l) { last.set(key, [x, y, z, rx, rz, al]); return; } const d = Math.hypot(x - l[0], z - l[2]); if (d < 0.35) return; if (d > 4) { last.set(key, [x, y, z, rx, rz, al]); return; }
    const o = kh * 12, h = w / 2; kp.set([l[0] - l[3] * h, l[1], l[2] - l[4] * h, l[0] + l[3] * h, l[1], l[2] + l[4] * h, x - rx * h, y, z - rz * h, x + rx * h, y, z + rz * h], o); ka.set([l[5], l[5], al, al], kh * 4); kpA.addUpdateRange(o, 12); kaA.addUpdateRange(kh * 4, 4); kh = (kh + 1) % K; last.set(key, [x, y, z, rx, rz, al]); dirty = true;
  }
  const SMOKE = [0.78, 0.8, 0.84], DUST = [0.42, 0.35, 0.25], GRASS = T?.def.sand ? [0.60, 0.40, 0.25] : [0.2, 0.21, 0.1], CLOUD = T?.def.dust || [0.66, 0.45, 0.29]; let acc = 0;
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
      const mark = c.dmg.lost[n] ? 0 : sf < 2 ? Math.min(0.55, c.slide[n] * 1.5) : c.speed > 2 && sl >= 0 && !c.air ? 0.28 : 0; for (const [fz, fo, fw, id] of L) { const p = spot(v, w.x + fo, low, fz); skid(key + id, p.x, p.y + 0.025, p.z, c.rx, c.rz, fw, mark); }
      // Qualm erst, wenn der Reifen länger wirklich rutscht: er muss sich dabei erst aufheizen
      const sk = c.slide[n], H = c.heat || (c.heat = [0, 0, 0, 0]); H[n] = Math.max(0, Math.min(1, H[n] + (sf < 2 && sl > 0 ? sk * 3.4 : 0) * dt - dt * 0.9)); const hot = Math.max(0, H[n] - 0.35) * 1.5 * Math.min(1, sk * 3);
      if (sf < 2 && hot > 0.05 && Math.random() < dt * 60 * more * Math.min(1, hot * 1.6)) puff(x, y + 0.15, z, s.vx * 0.22 + Math.random() - 0.5, 0.5 + Math.random() * 0.6, s.vz * 0.22 + Math.random() - 0.5, 0.5 * fat, 2.6 * fat, 0.9 + Math.random() * 0.7, Math.min(0.32, hot * 0.4), SMOKE);
      // Schotterfahrbahn: lange Fahne, die hinter dem Auto stehen bleibt
      if (sf === 4) { if (c.speed > 5 && !c.air && Math.random() < dt * more * Math.min(26, c.speed * (n > 1 ? 0.75 : 0.3) * (1 + sk))) puff(x, y + 0.15, z, s.vx * 0.16 + (Math.random() - 0.5) * 1.6, 0.5 + Math.random() * 1.1, s.vz * 0.16 + (Math.random() - 0.5) * 1.6, 0.6 * fat, (2.2 + c.speed * 0.045) * fat, 1.3 + Math.random() * 1.9, Math.min(0.5, 0.16 + c.speed * 0.009), CLOUD); }
      else if (sf >= 2 && c.speed > 4 && !c.air && Math.random() < dt * more * Math.min(55, c.speed * (sf === 3 ? 1.8 : 0.8))) puff(x, y + 0.1, z, s.vx * 0.3 + Math.random() - 0.5, 0.6 + Math.random() * 1.4, s.vz * 0.3 + Math.random() - 0.5, 0.4 * fat, (sf === 3 ? 3 : 1.6) * fat, 0.7 + Math.random() * 0.8, sf === 3 ? 0.42 : 0.22, sf === 3 ? DUST : GRASS);
    });
    // Motorschaden: erst Dampf, dann dunkler Rauch; ein abgerissenes Rad lässt die Ecke funkend schleifen
    const dm = c.dmg, e = dm.zone[c.spec.mid ? 1 : 0], bad = dm.wreck ? 1 : Math.max(0, e - 0.4) * 1.5; if (bad > 0.02 && Math.random() < dt * 60 * (0.25 + bad * 0.6)) { const b = c.dims.box, z = c.spec.mid ? b.z0 + 0.9 : b.z1 - 0.7, g = dm.wreck ? 0.12 : 0.75 - bad * 0.5; puff(v.x + c.fx * z + (Math.random() - 0.5) * 0.5, v.y + b.y0 + (b.y1 - b.y0) * 0.62, v.z + c.fz * z + (Math.random() - 0.5) * 0.5, s.vx * 0.35, 1.3 + Math.random(), s.vz * 0.35, 0.5, dm.wreck ? 2 : 1.5, 1.4 + Math.random() * 1.2, 0.2 + bad * 0.3, [g, g, g * 1.02]); }
    for (let n = 0; n < 4; n++) if (dm.lost[n] && c.speed > 3 && !c.air && Math.random() < dt * 50) { const w = W[['FL', 'FR', 'RL', 'RR'][n]], L = S4[n], p = spot(v, w.x, 0.08, L[Math.floor(Math.random() * L.length)][0]); sparks(p.x, p.y, p.z, s.vx, 0, s.vz, 2); }
  }
  function update(dt, h, cam) {
    m.uniforms.hh.value = h / (2 * Math.tan(cam.fov * Math.PI / 360)); for (let i = 0; i < N; i++) { const p = P[i]; if (p.life <= 0) { a[i * 4 + 1] = 0; continue; } p.life -= dt; const d = Math.exp(-1.6 * dt); p.vx *= d; p.vz *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt; p.r += p.w * dt; const t = Math.max(0, p.life / p.max); pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; a[i * 4] = p.size; a[i * 4 + 1] = p.alpha * t * Math.min(1, (1 - t) * 8); a[i * 4 + 2] = p.r; col.set(p.c, i * 3); }
    for (const k of ['position', 'a', 'col']) g.attributes[k].needsUpdate = true;
    for (let i = 0; i < S; i++) { const q = Q[i], o = i * 6; if (q.life <= 0) { sc.fill(0, o, o + 6); continue; } q.life -= dt; q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const b = Math.min(1, q.life * 4) * 5; sp[o] = q.x; sp[o + 1] = q.y; sp[o + 2] = q.z; sp[o + 3] = q.x - q.vx * 0.02; sp[o + 4] = q.y - q.vy * 0.02; sp[o + 5] = q.z - q.vz * 0.02; sc[o] = b; sc[o + 1] = b * 0.62; sc[o + 2] = b * 0.22; sc[o + 3] = b * 0.5; sc[o + 4] = b * 0.2; sc[o + 5] = 0; }
    sg.attributes.position.needsUpdate = sg.attributes.color.needsUpdate = true; if (dirty) { kpA.needsUpdate = kaA.needsUpdate = true; dirty = false; }
  }
  const clear = () => { P.forEach((p) => p.life = 0); Q.forEach((q) => q.life = 0); ka.fill(0); kaA.clearUpdateRanges(); kaA.needsUpdate = true; last.clear(); };
  return { car, sparks, puff, update, clear, DUST };
}

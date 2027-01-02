/* Race – Luft am „Ridge pass“: Pollen im Sonnenlicht, unter Bäumen fallende Nadeln. Ein Kasten voller Teilchen wandert mit der Kamera; am Kastenrand und dicht vor der
 * Linse sind sie durchsichtig, im Auto gibt es keine (dustfree.js). Bei prefers-reduced-motion, abends, nachts und im Winter entfällt alles.
 *   air(kit, wald) → { tune(dt, cam, dunkel) }   wald(x, z) → 0..1 = Bäume an diesem Ort */
import { still } from '../core.js';
import { CAB } from '../dustfree.js';
export function air({ THREE, scene, rand, time, FARLIT, FAR, SUN, rich, renderer, hour }, wald) {
  if (still || !rich || hour) return { tune() {} };
  const r = rand(911), n = rich > 1 ? 2400 : 1200, q = new Float32Array(n * 4), k = new Float32Array(n), BOX = 18; for (let i = 0; i < n; i++) { q.set([r(), r(), r(), r()], i * 4); k[i] = i % 3 ? 0 : 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('q', new THREE.BufferAttribute(q, 4)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
  const uni = { time, hh: { value: 900 }, amt: { value: new THREE.Vector2(1, 0) }, sun: { value: new THREE.Vector3(...(Array.isArray(SUN) ? SUN : [SUN.x, SUN.y, SUN.z])).normalize() }, farMap: FAR.farMap, farM: FAR.farM, ...CAB };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: uni, vertexShader: `${FARLIT} uniform mat4 cabI; uniform vec3 cabA, cabB; attribute vec4 q; attribute float k; uniform float time, hh; uniform vec2 amt; uniform vec3 sun; varying vec4 vC; varying vec3 vR; void main(){ float t = time, w = q.w * 6.2831;
      vec3 b = q.xyz * ${BOX.toFixed(1)}, d = mix(vec3(t * .35 + .5 * sin(t * .5 + w), .25 * sin(t * .37 + w * 3.), t * .16 + .5 * cos(t * .43 + w)), vec3(t * .3 + .28 * sin(t * 2.1 + w), -t * (.55 + .35 * q.w), .28 * cos(t * 1.7 + w)), k);
      vec3 p = mod(b + d - cameraPosition, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)}; float far = length(p); vec3 dir = p / max(far, .01); p += cameraPosition; float lit = farLit(p), back = pow(max(dot(dir, sun), 0.), 5.);
      vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float px = mix(.026 + .022 * q.w, .07, k) * hh / max(.1, -mv.z), low = mix(2.2, 3.2, k); gl_PointSize = clamp(px, low, 22.);
      float a = smoothstep(${(BOX / 2).toFixed(1)}, ${(BOX * 0.3).toFixed(1)}, far) * smoothstep(.7, 2., -mv.z) * min(1., px / low + .25); vec3 c = mix(vec3(1.25, 1.12, .70) * (.45 + 2.2 * back), vec3(.42, .30, .13), k) * mix(.30, 1., lit); vC = vec4(c, a * mix(amt.x * (.38 + .55 * lit), amt.y * .9, k)); vec3 e = (cabI * vec4(p, 1.)).xyz; if (all(greaterThan(e, cabA)) && all(lessThan(e, cabB))) vC.a = 0.; vR = vec3(k, w + t * (1.2 + 2. * q.w), .5 + .5 * sin(t * 3. + w)); }`,
  fragmentShader: `varying vec4 vC; varying vec3 vR; void main(){ vec2 u = gl_PointCoord - .5; float r = length(u) * 2., c = cos(vR.y), s = sin(vR.y); vec2 v = mat2(c, s, -s, c) * u; float a = mix(smoothstep(1., .15, r), smoothstep(.13, .05, abs(v.y)) * smoothstep(.5, .4, abs(v.x)) * (.5 + .5 * vR.z), vR.x) * vC.a; if (a < .004) discard; gl_FragColor = vec4(vC.rgb, a); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts); const size = new THREE.Vector2(), old = new THREE.Vector3(); let v = 0, w = 0, next = 0, want = 0;
  return { pts, tune(dt, cam, dark) {   // schnelle Fahrt: einzelne Punkte würden nur flimmern
    renderer.getDrawingBufferSize(size); uni.hh.value = size.y / (2 * Math.tan(cam.fov * Math.PI / 360)); const s = dt > 0 ? old.distanceTo(cam.position) / dt : 0; old.copy(cam.position); v += (Math.min(60, s) - v) * Math.min(1, dt * 3); if ((next -= dt) < 0) { next = 0.3; want = wald(cam.position.x, cam.position.z); } w += (want - w) * Math.min(1, dt * 1.5);
    const calm = (1 - Math.min(0.75, v / 60)) * (1 - dark); uni.amt.value.set(calm, calm * w); pts.visible = calm > 0.02; } };
}

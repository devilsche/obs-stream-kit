/* Race – alles, was steht: Himmel, Licht, Fahrbahn, Auslauf, Gelände, Leitplanken, Wald, Gebäude. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { HALF, KERB, noise } from './track.js';
import { patch, shade, bake, link, FAR, FARLIT } from './shade.js';

export const SUN = new THREE.Vector3(0.553, 0.743, 0.377).normalize();
const FOG = new THREE.Color(0.50, 0.60, 0.74), CH = 32;
const rand = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

export async function createWorld(renderer, T, best, opts) {
  patch(); const idealQ = best.q;
  const scene = new THREE.Scene(), tl = new THREE.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = async (u, srgb, rep = true) => { const t = await tl.loadAsync(u); t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [asD, asN, asR, grD, gvD, gvN, flD, meD, sky, hdr, fir, firN, leaf, leafN, fir2, fir2N, plants, props] = await Promise.all([
    tex('assets/textures/track/asphalt_track_diff_1k.jpg', 1), tex('assets/textures/track/asphalt_track_nor_gl_1k.jpg'), tex('assets/textures/track/asphalt_track_rough_1k.jpg'),
    tex('assets/textures/track/grass_lawn_diff_1k.jpg', 1), tex('assets/textures/track/gravel_diff_1k.jpg', 1), tex('assets/textures/track/gravel_nor_gl_1k.jpg'), tex('assets/floor.jpg', 1), tex('assets/meadow.jpg', 1),
    tex('assets/sky.jpg', 1), new HDRLoader().loadAsync('assets/sky.hdr'), tex('assets/fir.webp', 1, false), tex('assets/fir_n.webp', 0, false), tex('assets/leaf.webp', 1, false), tex('assets/leaf_n.webp', 0, false), tex('assets/fir2.webp', 1, false), tex('assets/fir2_n.webp', 0, false), tex('assets/plants.webp', 1, false), new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/props.glb')]);

  /* Licht: die Sonne steckt als Richtungslicht in der Szene, im Umgebungsbild wird sie gekappt */
  { const d = hdr.image.data, max = THREE.DataUtils.toHalfFloat(14); if (d instanceof Uint16Array) for (let i = 0; i < d.length; i++) if (d[i] > max && (i & 3) !== 3) d[i] = max; }
  hdr.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(hdr).texture; pm.dispose(); hdr.dispose();
  scene.environment = env; scene.environmentIntensity = 0.95; scene.fog = new THREE.FogExp2(FOG, 0.00085);
  const sun = new THREE.DirectionalLight(0xfff1de, 4.3); sun.castShadow = true; sun.shadow.mapSize.set(opts.shadow, opts.shadow); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  const SR = 62; Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 10, far: 420 }); scene.add(sun, sun.target);
  const sx = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN).normalize(), sy = new THREE.Vector3().crossVectors(SUN, sx);
  function follow(p) {  // Schattenbereich in ganzen Schatten-Pixeln verschieben, sonst flimmern die Kanten
    const u = 2 * SR / opts.shadow, a = Math.round(p.dot(sx) / u) * u, b = Math.round(p.dot(sy) / u) * u, c = p.dot(SUN);
    sun.target.position.set(0, 0, 0).addScaledVector(sx, a).addScaledVector(sy, b).addScaledVector(SUN, c); sun.position.copy(sun.target.position).addScaledVector(SUN, 200); link(sun); dome.position.copy(p);
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24, 0, Math.PI * 2, 0, Math.PI * 1200 / 2048), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { m: { value: sky }, f: { value: FOG } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform sampler2D m; uniform vec3 f; void main(){ vec3 n = normalize(d); vec2 u = vec2(atan(n.z, n.x) / 6.2831853 + .5, asin(clamp(n.y, -1., 1.)) / 3.14159265 + .5);
      vec3 c = textureGrad(m, vec2(u.x, (u.y - (1. - 1200./2048.)) / (1200./2048.)), vec2(0.), vec2(0.)).rgb; c = c * c * .55 + c * .75; c += vec3(1., .93, .8) * pow(max(dot(n, vec3(${SUN.x}, ${SUN.y}, ${SUN.z})), 0.), 900.) * 14.;
      gl_FragColor = vec4(mix(f, c, smoothstep(-.02, .16, n.y)), 1.); }`
  })); dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);

  /* ---------- Bänder entlang der Strecke ---------- */
  const N = T.N, rows = Math.ceil(N / CH);
  // Querlinie an Punkt i; liefert je Punkt [q, y-Zugabe]. attr a = (q, s, Ideallinie, Kies)
  function band(cross, mat, o = {}) {
    for (let r = 0; r < rows; r++) {
      const i0 = r * CH, i1 = Math.min(N, i0 + CH), P = [], A = [], I = []; let w = 0;
      for (let i = i0; i <= i1; i++) { const k = i % N, c = cross(k); w = c.length; for (const [q, h] of c) { P.push(T.X[k] - T.TZ[k] * q, T.surf(k, q) + (h || 0), T.Z[k] + T.TX[k] * q); A.push(q, i * T.ds, idealQ[k], o.w ? o.w(k) : T.gravel(k, q < 0 ? -1 : 1)); } }
      for (let i = 0; i < i1 - i0; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; I.push(a, b, c, b, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = !!o.cast; scene.add(m);
    }
  }
  const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`;
  // Material mit Texturen nach Weltkoordinaten und eigener Farbrechnung; body setzt vec3 col, float ro, vec3 nm
  function ground(body, uni, o = {}) {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o }); m.defines = { USE_UV: '' };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 a; varying vec4 vA; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = a; vW = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vA; varying vec3 vW; ${Object.keys(uni).map((k) => `uniform sampler2D ${k};`).join('')} ${NOISE} vec3 gCol; float gRo; vec3 gN;`)
        .replace('#include <map_fragment>', `{ vec3 col = vec3(.5); float ro = 1.; vec3 nm = vec3(0., 0., 1.); float far = length(cameraPosition - vW); ${body}\n gCol = col; gRo = ro; gN = nm; } diffuseColor.rgb = gCol;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRo;')
        .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(gN.x, 0., gN.y, 0.)).xyz);');
    };
    m.customProgramCacheKey = () => body.length + body.slice(0, 40); return shade(m);
  }
  const road = ground(`
    float q = vA.x, s = vA.y; vec2 u = vW.xz / 3.6; vec3 d1 = texture2D(asD, u).rgb, d2 = texture2D(asD, u * .23 + .37).rgb; col = mix(d1, d2, .35); col = mix(vec3(dot(col, vec3(.33))), col, .5) * vec3(1.72, 1.72, 1.70);
    float big = vn(vW.xz * .07), mid = vn(vW.xz * vec2(.6)); col *= .84 + .3 * big; ro = mix(.72, .98, texture2D(asR, u).r) - .05 * big;
    // gummierte Ideallinie: zwei Spuren, unregelmäßig
    float dq = q - vA.z, lane = exp(-pow((abs(dq) - .78) / .42, 2.)) * .8 + exp(-dq * dq / 5.) * .5; lane *= .65 + .5 * vn(vec2(s * .05, q * .6)); col *= 1. - .42 * lane; ro -= .05 * lane;
    // Fugen und geflickte Stellen
    float seam = smoothstep(.03, .0, abs(q + .15 + .04 * sin(s * .3))); col *= 1. - .22 * seam; float pt = step(.86, h2(vec2(floor(s / 22.), floor(q / 3.2)))); col *= 1. - .16 * pt; ro -= .06 * pt;
    // Risse: Zellgrenzen, nur stellenweise; daneben mit Teer vergossene Nähte
    vec2 cw = vW.xz * .55 + vec2(vn(vW.xz * 1.3), vn(vW.zx * 1.3 + 7.)) * .9, ci = floor(cw), cf = fract(cw); float c1 = 9., c2 = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 o = vec2(a, b), h = vec2(h2(ci + o), h2(ci + o + 31.)); float dd = length(o + h - cf); if (dd < c1) { c2 = c1; c1 = dd; } else c2 = min(c2, dd); }
    float old = smoothstep(.56, .74, vn(vW.xz * .055 + 3.) * .7 + vn(vW.xz * .21) * .3), cr = (1. - smoothstep(.0, .02 + fwidth(cw.x), c2 - c1)) * old * smoothstep(70., 25., far); col *= 1. - .55 * cr; float tar = (1. - smoothstep(.05, .09, abs(fract(s / 47. + .0035 * vn(vec2(q * 1.4, floor(s / 47.) * 9.))) - .5) * 47.)) * step(.45, h2(vec2(floor(s / 47.), 5.))); col = mix(col, vec3(.035), tar * .7); ro -= .04 * tar;
    // Bremsspuren vor den Kurven: Paare dunkler Striche
    float bz = vA.w, tr = 0.; for (int k = 0; k < 3; k++) { float o = float(k), c0 = vA.z + (h2(vec2(floor(s / 34.) + o, o * 3.)) - .5) * 3.4, st = smoothstep(.0, .12, fract(s / 34. + o * .33)) * smoothstep(1., .8, fract(s / 34. + o * .33)); tr = max(tr, (1. - smoothstep(.07, .13, abs(abs(q - c0) - .76))) * st * step(.35, h2(vec2(floor(s / 34. + o * .33), o + 9.)))); } col *= 1. - .5 * tr * bz * (.6 + .4 * vn(vec2(s * 1.5, q * 9.)));
    // Linien: Rand, Start/Ziel, Startplätze
    float wear = .82 + .18 * step(.32, vn(vW.xz * 7.)), aa = fwidth(q) + .01, ed = smoothstep(.09 + aa, .09, abs(abs(q) - ${(HALF - 0.28).toFixed(2)})); float L = ${T.length.toFixed(3)}, e = mod(s, L); e = e > L * .5 ? e - L : e;
    float fin = step(abs(e), 1.) * step(abs(q), ${(HALF - 0.3).toFixed(2)}); vec3 chk = vec3(mod(floor(q / .5) + floor((e + 1.) / .5), 2.));
    float g = -e - 6.5, slot = mod(g, 10.), qs = mod(floor(g / 10.), 2.) < .5 ? -2.6 : 2.6, inb = step(0., g) * step(g, 79.); float gl = inb * step(abs(q - qs), 1.25) * (smoothstep(.1, .06, abs(slot)) + step(slot, 1.6) * smoothstep(.1, .06, abs(abs(q - qs) - 1.2)));
    float pw = max(ed, gl) * wear; col = mix(col, vec3(.74), pw * .92); ro = mix(ro, .55, pw); col = mix(col, chk * .78 + .03, fin * wear);
    float dust = smoothstep(4.6, 6.5, abs(q)) * vn(vW.xz * .4); col = mix(col, vec3(.30, .27, .21), dust * .3);
    vec3 n = texture2D(asN, u).xyz * 2. - 1.; nm = vec3(n.xy * .55 * (1. - .4 * lane) * smoothstep(90., 20., far), 0.);`, { asD: { value: asD }, asN: { value: asN }, asR: { value: asR } });
  const kerb = ground(`
    float s = vA.y, t = (abs(vA.x) - ${HALF}) / ${KERB}; float k = mod(floor(s / 1.6), 2.); vec2 u = vW.xz / 1.4; float dirt = vn(vW.xz * 2.1) * .5 + vn(vW.xz * .5) * .5;
    col = mix(vec3(.72, .70, .66), vec3(.50, .035, .03), k) * (.62 + .5 * texture2D(asD, u).r * 2.); col = mix(col, vec3(.16, .15, .13), smoothstep(.42, .85, dirt) * .55 + smoothstep(.72, 1., t) * .4); ro = .62; float rib = sin(s * 12.); nm = vec3(texture2D(asN, u).xy - .5, 0.) * .5;`, { asD: { value: asD }, asN: { value: asN } });
  // Rasen nah an der Bahn, Wiese dahinter, Waldboden unter Bäumen; unter dichtem Gras dunkler, dort stehen die Halme
  const GRASS = `
    float b1 = vn(vW.xz * .045), b2 = vn(vW.xz * .23), b3 = vn(vW.xz * 1.7); vec3 g1 = texture2D(grD, vW.xz / 2.3).rgb, g2 = texture2D(grD, vW.zx / 9.7 + .3).rgb, m1 = texture2D(meD, vW.xz / 4.1).rgb, m2 = texture2D(meD, vW.zx / 15.3 + .1).rgb;
    vec3 lawn = mix(g1, g2, .4) * mix(vec3(1.35, .78, .7), vec3(1.9, .88, .75), smoothstep(.3, .8, b1 * .6 + b2 * .4)); vec3 mead = mix(m1, m2, .4); mead = mix(vec3(dot(mead, vec3(.33))), mead, .8) * vec3(.23, .36, .12);
    vec3 gr = mix(lawn, mead, .1 + .3 * smoothstep(.45, .85, b2 * .6 + b3 * .4)); gr *= (.74 + .36 * b2) * vec3(.80, 1.14, .62);`;
  const verge = ground(GRASS + `
    float qa = abs(vA.x); vec3 v1 = texture2D(gvD, vW.xz / 2.6).rgb, v2 = texture2D(gvD, vW.xz / 9.1 + .4).rgb; vec3 gv = mix(v1, v2, .4); gv = mix(vec3(dot(gv, vec3(.33))), gv, .45) * vec3(1.62, 1.48, 1.24); float gh = dot(v1, vec3(.33)) * 1.6;
    float edge = smoothstep(.44, .56, vA.w + (b2 - .5) * .5 + (gh - .4) * .25) * smoothstep(${(HALF + KERB + 1.9).toFixed(1)}, ${(HALF + KERB + 2.2).toFixed(1)}, qa + (b2 - .5) * 1.6 + (b3 - .5) * .5);
    float mow = .94 + .1 * step(.5, fract(vA.y / 14.)); col = mix(gr * mow, gv, edge); float bare = smoothstep(${(HALF + KERB + 0.9).toFixed(1)}, ${(HALF + KERB).toFixed(1)}, qa - b2 * .5); col = mix(col, vec3(.12, .10, .06) * (.7 + b2 * .6), bare * .45 * (1. - edge)); ro = .97;
    vec3 n = texture2D(gvN, vW.xz / 2.6).xyz * 2. - 1.; nm = vec3(n.xy * .9 * edge * smoothstep(80., 15., far), 0.);`, { grD: { value: grD }, meD: { value: meD }, gvD: { value: gvD }, gvN: { value: gvN } });
  const land = ground(GRASS + `
    vec3 f1 = texture2D(flD, vW.xz / 4.3).rgb, f2 = texture2D(flD, vW.zx / 14. + .2).rgb; vec3 fo = mix(f1, f2, .45); fo = mix(vec3(dot(fo, vec3(.33))), fo, .7) * vec3(.19, .20, .10); vec3 wild = mix(gr, mead, .5) * vec3(.62, .92, .5); col = mix(wild, fo, smoothstep(.28, .62, vA.w + (b2 - .5) * .5)); col *= mix(1., .8, smoothstep(120., 420., far)); ro = 1.;`, { grD: { value: grD }, meD: { value: meD }, flD: { value: flD } });
  const R = HALF, K = KERB, prof = [0, 0.05, 0.05 * Math.sin(Math.PI * 0.75), 0];
  band(() => [[-R, 0], [-4.2, 0], [-1.6, 0], [1.6, 0], [4.2, 0], [R, 0]], road, { w: (k) => { let b = 0; for (let j = -10; j <= 10; j++) { const a = (k + j + N) % N, c = (a + 4) % N; b += Math.max(0, best.v[a] - best.v[c]) / 21; } return Math.min(1, b * 0.9); } });
  band(() => [[-R - K, -0.06], [-R - K * 0.8, 0], [-R - K * 0.4, 0], [-R, 0.004]], kerb); band(() => [[R, 0.004], [R + K * 0.4, 0], [R + K * 0.8, 0], [R + K, -0.06]], kerb);
  band((i) => { const e = T.rail(i, -1) + 2.6, a = R + K - 0.05; return [[-e, -0.02], [-(a + (e - a) * 0.66), 0], [-(a + (e - a) * 0.33), 0], [-a, 0]]; }, verge);
  band((i) => { const e = T.rail(i, 1) + 2.6, a = R + K - 0.05; return [[a, 0], [a + (e - a) * 0.33, 0], [a + (e - a) * 0.66, 0], [e, -0.02]]; }, verge);

  /* ---------- Gelände ---------- */
  const [bx0, bz0, bx1, bz1] = T.bounds, PAD = 460, C = 8, forest = (x, z) => noise(x * 0.012 + 40, z * 0.012 + 9) * 0.65 + noise(x * 0.04, z * 0.04) * 0.35, loc = {};
  { const nx = Math.ceil((bx1 - bx0 + PAD * 2) / C), nz = Math.ceil((bz1 - bz0 + PAD * 2) / C), H = new Float32Array((nx + 1) * (nz + 1)), A = new Float32Array(H.length);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = bx0 - PAD + i * C, z = bz0 - PAD + j * C, k = j * (nx + 1) + i; H[k] = T.ground(x, z); T.locate(x, z, -1, loc); const a = Math.hypot(x - T.X[loc.i], z - T.Z[loc.i]), e = T.rail(loc.i, loc.q < 0 ? -1 : 1); if (a < e + C * 0.9) H[k] -= 0.9; A[k] = Math.min(1, Math.max(0, (a - e - 5) / 14)) * (0.45 + forest(x, z)); }
    const S = 24; for (let cj = 0; cj < nz; cj += S) for (let ci = 0; ci < nx; ci += S) {
      const w = Math.min(S, nx - ci), h = Math.min(S, nz - cj), P = [], Q = [], B = [], I = [], at = (i, j) => H[Math.min(nz, Math.max(0, j)) * (nx + 1) + Math.min(nx, Math.max(0, i))];
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const a = ci + i, b = cj + j; P.push(bx0 - PAD + a * C, at(a, b), bz0 - PAD + b * C); const dx = at(a - 1, b) - at(a + 1, b), dz = at(a, b - 1) - at(a, b + 1), l = Math.hypot(dx, 2 * C, dz); Q.push(dx / l, 2 * C / l, dz / l); B.push(0, 0, 0, A[b * (nx + 1) + a]); }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, c = a + w + 1; I.push(a, c, a + 1, a + 1, c, c + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(B, 4)); g.setIndex(I); const m = new THREE.Mesh(g, land); m.receiveShadow = true; scene.add(m);
    } }

  /* ---------- Leitplanken ---------- */
  const steel = shade(new THREE.MeshStandardMaterial({ color: 0x9aa0a4, metalness: 0.85, roughness: 0.42, side: THREE.DoubleSide })), post = shade(new THREE.MeshStandardMaterial({ color: 0x6d7276, metalness: 0.7, roughness: 0.6 }));
  const W = [[0.05, 0.42], [-0.03, 0.46], [-0.03, 0.54], [0.05, 0.58], [0.05, 0.62], [-0.03, 0.66], [-0.03, 0.74], [0.05, 0.78]], pm4 = [];
  for (const sd of [-1, 1]) for (let r = 0; r < rows; r++) {
    const i0 = r * CH, i1 = Math.min(N, i0 + CH), P = [], I = [];
    for (let i = i0; i <= i1; i++) { const k = i % N, q = T.rail(k, sd); for (const up of [0, 0.42]) for (const [d, y] of W) { const e = sd * (q + d); P.push(T.X[k] - T.TZ[k] * e, T.surf(k, e) + y + up, T.Z[k] + T.TX[k] * e); }
      if (i % 2 === 0 && i < i1) { const e = sd * (q + 0.14), m = new THREE.Matrix4().makeRotationY(Math.atan2(T.TX[k], T.TZ[k])); m.setPosition(T.X[k] - T.TZ[k] * e, T.surf(k, e) + 0.55, T.Z[k] + T.TX[k] * e); pm4.push(m); } }
    for (let i = 0; i < i1 - i0; i++) for (const o of [0, 8]) for (let j = 0; j < 7; j++) { const a = i * 16 + o + j, c = a + 16; I.push(a, a + 1, c, a + 1, c + 1, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, steel); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  function inst(geo, mat, list, cast = true, cell = 160) {   // Instanzen nach Feldern gruppiert, damit die Kamera ganze Felder auslassen kann
    const by = new Map(); for (const m of list) { const k = Math.floor(m.elements[12] / cell) + ',' + Math.floor(m.elements[14] / cell); if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
    for (const l of by.values()) { const o = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((m, i) => o.setMatrixAt(i, m)); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); scene.add(o); }
  }
  inst(new THREE.BoxGeometry(0.09, 1.35, 0.12), post, pm4);

  /* ---------- Wald: Bilder aus acht Richtungen, zur Kamera gedreht ---------- */
  const time = { value: 0 }, soft = opts.msaa > 0;
  function trees(map, nmap, list, w, h, foot, tint) {
    const by = new Map(), cell = 130; for (const t of list) { const k = Math.floor(t[0] / cell) + ',' + Math.floor(t[2] / cell); if (!by.has(k)) by.set(k, []); by.get(k).push(t); }
    const VERT = (sun) => `attribute vec4 t; attribute vec2 r; varying vec2 vU; varying float vL; varying float vD; varying float vY, vS; uniform float time; ${sun ? '' : FARLIT}
      void main(){ vec3 c = t.xyz; vec3 e = ${sun ? `c + vec3(${SUN.x}, ${SUN.y}, ${SUN.z}) * 100.` : 'cameraPosition'}; vec2 d = normalize(e.xz - c.xz); vec3 side = vec3(d.y, 0., -d.x);
        float an = atan(d.x, d.y) + r.x; float k = mod(floor(an / 6.2831853 * 8. + .5), 8.); vec2 cellv = vec2(mod(k, 4.), 1. - floor(k / 4.)); vU = (cellv + vec2(uv.x, uv.y)) / vec2(4., 2.);
        float sway = sin(time * 1.3 + r.x * 7. + c.x * .1) * .012 * uv.y * uv.y; vec3 p = c + side * ((uv.x - .5) * ${w.toFixed(2)} + sway * 6.) * t.w + vec3(0., (uv.y - ${foot.toFixed(3)}) * ${h.toFixed(2)} * t.w, 0.); vL = r.y; vY = uv.y; ${sun ? 'vS = 1.;' : `vS = farLit(c + vec3(0., ${(h * 0.72).toFixed(2)} * t.w, 0.) + vec3(${SUN.x}, ${SUN.y}, ${SUN.z}) * ${(w * 0.75).toFixed(2)} * t.w);`}
        vec4 mv = viewMatrix * vec4(p, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: soft, uniforms: { farMap: FAR.farMap, farM: FAR.farM, m: { value: map }, n: { value: nmap }, f: { value: FOG }, time, ts: { value: new THREE.Vector2(map.image.width, map.image.height) } }, vertexShader: VERT(false),
      fragmentShader: `uniform sampler2D m, n; uniform vec3 f; uniform vec2 ts; varying vec2 vU; varying float vL, vD, vY, vS;
        void main(){ vec4 c = texture2D(m, vU); vec2 dx = dFdx(vU * ts), dy = dFdy(vU * ts); float lod = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)))); float ca = c.a * (1. + lod * .2); ${soft ? 'ca = clamp((ca - .5) / max(fwidth(ca), .08) + .5, 0., 1.); if (ca < .06) discard;' : 'if (ca < .5) discard;'}
          vec3 k = texture2D(n, vU).xyz * 2. - 1.; vec3 s = normalize((viewMatrix * vec4(${SUN.x}, ${SUN.y}, ${SUN.z}, 0.)).xyz); vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
          float d = clamp(dot(normalize(k), s) * .6 + .4, 0., 1.), au = .5 + .5 * dot(k, up), oc = mix(.45, 1., smoothstep(.05, .8, vY)); vec3 al = c.rgb * vec3(${tint}) * vL;
          vec3 o = al / 3.14159 * (vec3(5.6, 5.2, 4.5) * d * oc * mix(.25, 1., vS) + vec3(1.7, 2., 2.4) * (.45 + .55 * au) * oc) + al * vec3(.18, .2, .05) * pow(max(dot(-s, vec3(0., 0., 1.)), 0.), 2.);
          float fo = 1. - exp(-vD * vD * .00085 * .00085); gl_FragColor = vec4(mix(o, f, fo), ${soft ? 'ca' : '1.'}); }` });
    const dep = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { m: { value: map }, time }, vertexShader: VERT(true), fragmentShader: 'uniform sampler2D m; varying vec2 vU; void main(){ if (texture2D(m, vU).a < .4) discard; gl_FragColor = vec4(gl_FragCoord.z); }' });
    for (const l of by.values()) {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = l.length;
      const a = new Float32Array(l.length * 4), b = new Float32Array(l.length * 2), box = new THREE.Box3(); l.forEach((t, i) => { a.set([t[0], t[1], t[2], t[3]], i * 4); b.set([t[4], t[5]], i * 2); box.expandByPoint(new THREE.Vector3(t[0], t[1] + h * t[3] * 0.5, t[2])); });
      g.setAttribute('t', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('r', new THREE.InstancedBufferAttribute(b, 2)); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += h * 1.6;
      const o = new THREE.Mesh(g, mat); o.customDepthMaterial = dep; o.castShadow = true; scene.add(o);
    }
  }
  const rnd = rand(77), firs = [], firs2 = [], leaves = [], free = (x, z) => { T.locate(x, z, -1, loc); const s = loc.i, inPaddock = (s < 75 || s > N - 60) && ((loc.q > 0 && loc.q < 62) || (loc.q < 0 && loc.q > -48 && (s < 60 || s > N - 20))); return !inPaddock && Math.hypot(x - T.X[loc.i], z - T.Z[loc.i]) - T.rail(loc.i, loc.q < 0 ? -1 : 1); };
  const step = opts.trees; for (let x = bx0 - 300; x < bx1 + 300; x += step) for (let z = bz0 - 300; z < bz1 + 300; z += step) {
    const px = x + (rnd() - 0.5) * step * 0.95, pz = z + (rnd() - 0.5) * step * 0.95, d = free(px, pz); if (d === false || d < 5.5) continue; const f = forest(px, pz), edge = d < 26; if (f < (edge ? 0.4 : 0.31) - Math.min(0.1, d / 900)) continue; if (d > 150 && rnd() < 0.3) continue;
    const y = T.ground(px, pz) - 0.15, big = 1.1 + rnd() * 1.15 + (d > 40 ? 0.35 : 0); const kind = rnd(); if (kind < 0.8) (kind < 0.45 ? firs : firs2).push([px, y, pz, big, rnd() * 6.28, 0.85 + rnd() * 0.5]); else leaves.push([px, y - 1.6, pz, 1.7 + rnd() * 1.1, rnd() * 6.28, 0.85 + rnd() * 0.5]);
    if (d < 45) { if (rnd() < 0.6) leaves.push([px + rnd() * 5 - 2.5, y - 3.3, pz + rnd() * 5 - 2.5, 1.05 + rnd() * 0.5, rnd() * 6.28, 0.7 + rnd() * 0.45]);
      if (rnd() < 0.55) { const a = px + rnd() * 7 - 3.5, b = pz + rnd() * 7 - 3.5; if (free(a, b) > 4) (rnd() < 0.5 ? firs : firs2).push([a, T.ground(a, b) - 0.08, b, 0.16 + rnd() * 0.3, rnd() * 6.28, 0.8 + rnd() * 0.5]); } }
  }
  trees(fir, firN, firs, 5.38, 10.76, 0.008, '1.25, 1.42, 1.0'); trees(fir2, fir2N, firs2, 4.35, 8.71, 0.008, '1.32, 1.42, .92'); trees(leaf, leafN, leaves, 4.56, 4.56, 0, '.92, .84, .62');

  /* ---------- Gras, Wiese und Unterholz: gekreuzte Karten aus einem Atlas, Dichte nach Entfernung ---------- */
  if (opts.grass) {
    const P = [], U = [], B = []; for (let q = 0; q < 2; q++) { const c = q ? 0 : 0.5, s2 = q ? 0.5 : 0; P.push(-c, 0, -s2, c, 0, s2, -c, 1, -s2, c, 1, s2); U.push(0, 0, 1, 0, 0, 1, 1, 1); const o = q * 4; B.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const pa = new THREE.Float32BufferAttribute(P, 3), ua = new THREE.Float32BufferAttribute(U, 2), far = opts.msaa > 2 ? 150 : 110, near2 = { value: far };
    // t = Ort + Zufall, k = Feld im Atlas, Breite, Höhe, Helligkeit
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: soft, uniforms: { farMap: FAR.farMap, farM: FAR.farM, m: { value: plants }, time, f: { value: FOG }, R: near2 },
      vertexShader: `attribute vec4 t, k; varying vec2 vU; varying float vH, vD, vS, vB, vR; uniform float time, R; ${FARLIT}
        void main(){ float a = t.w * 6.2831, d = distance(cameraPosition, t.xyz); vec3 p = position; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz * k.y * (1. + .5 * smoothstep(25., 70., d)); float gr = 1. - smoothstep(R * .62, R * (.72 + .28 * fract(t.w * 7.)), d); p.y *= k.z * gr; float sw = (sin(time * 1.9 + t.x * .35 + t.z * .2) + .5 * sin(time * 4.3 + t.x)) * .05 * k.z; p.x += sw * uv.y; p.z += sw * .6 * uv.y;
          vH = uv.y; vU = (vec2(mod(k.x, 4.), 1. - floor(k.x / 4.)) + vec2(uv.x * .98 + .01, uv.y * .985 + .008)) / vec2(4., 2.); vS = farLit(t.xyz + vec3(0., .25, 0.)); vB = k.w; vR = fract(t.w * 13.); vec4 mv = viewMatrix * vec4(t.xyz + p, 1.); vD = -mv.z; gl_Position = gr <= .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D m; uniform vec3 f; varying vec2 vU; varying float vH, vD, vS, vB, vR; void main(){ vec4 c = texture2D(m, vU); vec2 q = fwidth(vU) * vec2(2048., 1024.); float ca = c.a * (1. + .13 * max(0., log2(max(q.x, q.y)))); ${soft ? 'ca = clamp((ca - .42) / max(fwidth(ca), .1) + .5, 0., 1.); if (ca < .06) discard;' : 'if (ca < .42) discard;'}
          vec3 al = c.rgb * mix(vec3(.44, .56, .5), vec3(.70, .64, .55), vR) * vB; float ao = mix(.5, 1.05, smoothstep(0., .6, vH)); vec3 s = (viewMatrix * vec4(${SUN.x}, ${SUN.y}, ${SUN.z}, 0.)).xyz; float back = pow(max(-s.z, 0.), 3.); vec3 o = al / 3.14159 * (vec3(5., 4.7, 4.) * vS * (.72 + .55 * back) + vec3(1.35, 1.6, 1.9)) * ao; gl_FragColor = vec4(mix(o, f, 1. - exp(-vD * vD * 7.2e-7)), ${soft ? 'ca' : '1.'}); }` });
    const RW = 16, dens = opts.msaa > 2 ? 1 : 0.6;
    for (let r = 0; r * RW < N; r++) { const l = [], c0 = (r * RW + RW / 2) % N, put = (i, q, u, cell, w, h, b) => { const x = T.X[i] - T.TZ[i] * q + T.TX[i] * u, z = T.Z[i] + T.TX[i] * q + T.TZ[i] * u, e = T.rail(i, q < 0 ? -1 : 1); l.push([x, (Math.abs(q) < e + 2.4 ? T.surf(i, q) : T.ground(x, z)) - 0.02, z, Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, cell, w, h, b]); };
      for (const sd of [-1, 1]) { const e0 = T.rail(c0, sd), a0 = HALF + KERB + 0.12, L = RW * T.ds; const pit = (i) => { const n = i < N / 2 ? i : i - N; return sd > 0 ? n > -62 && n < 77 : n > -22 && n < 62; };
        for (let n = 0; n < (e0 - a0 + 0.6) * L * 9 * dens; n++) { const i = (r * RW + Math.floor(rnd() * RW)) % N, e = T.rail(i, sd), a = a0 + rnd() * (e + 0.6 - a0), u = rnd() * T.ds, gv = T.gravel(i, sd) > 0.42 && a > HALF + KERB + 1.9 && a < e - 0.5; if (gv) continue; const t = Math.min(1, (a - a0) / 4), rail = Math.max(0, 1 - Math.abs(a - e) / 0.7), h = 0.2 + 0.14 * t + 0.3 * rail * rnd() + 0.1 * rnd(); put(i, sd * a, u, rail > 0.4 && rnd() < 0.5 ? 1 : 0, 0.8 + rnd() * 0.45, h, 0.85 + rnd() * 0.3); }
        for (let n = 0; n < 17 * L * 3.4 * dens; n++) { const i = (r * RW + Math.floor(rnd() * RW)) % N; if (pit(i)) continue; const e = T.rail(i, sd), d = Math.pow(rnd(), 1.5) * 17, a = e + 0.5 + d, wood = d / 17, g = rnd(); if (T.locate(T.X[i] - T.TZ[i] * sd * a, T.Z[i] + T.TX[i] * sd * a, -1, loc) && Math.abs(loc.q) < T.rail(loc.i, loc.q < 0 ? -1 : 1) + 0.3) continue;
          if (wood > 0.35 && g < 0.1) put(i, sd * a, rnd() * T.ds, 3 + Math.floor(rnd() * 2), 0.8 + rnd() * 0.5, 0.8 + rnd() * 0.4, 0.42 + rnd() * 0.25); else if (g > 0.965) put(i, sd * a, rnd() * T.ds, 5 + Math.floor(rnd() * 2), 1.6 + rnd(), 1.5 + rnd() * 0.9, 0.9); else put(i, sd * a, rnd() * T.ds, g < 0.62 ? 1 : 2, 0.7 + rnd() * 0.6, (0.34 + rnd() * 0.42) * (1 - wood * 0.35), 0.74 + rnd() * 0.36); } }
      if (!l.length) continue; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      const g = new THREE.InstancedBufferGeometry(), A = new Float32Array(l.length * 4), K4 = new Float32Array(l.length * 4), bx = new THREE.Box3(), v = new THREE.Vector3(); l.forEach((x, i) => { A.set(x.slice(0, 4), i * 4); K4.set(x.slice(4), i * 4); bx.expandByPoint(v.set(x[0], x[1], x[2])); }); g.setAttribute('position', pa); g.setAttribute('uv', ua); g.setIndex(B); g.instanceCount = l.length; g.setAttribute('t', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('k', new THREE.InstancedBufferAttribute(K4, 4)); g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 2;
      const m = new THREE.Mesh(g, mat); m.userData = { near: far, n: l.length }; scene.add(m); near.push(m); }
  }

  /* ---------- Felsen, Stümpfe, liegende Stämme am Waldrand ---------- */
  { const list = {}; props.scene.updateMatrixWorld(true); const M4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), add = (n, x, z, s, sink) => { e4.set((rnd() - 0.5) * 0.24, rnd() * 6.28, (rnd() - 0.5) * 0.24); (list[n] ??= []).push(new THREE.Matrix4().compose(new THREE.Vector3(x, T.ground(x, z) - sink * s, z), q4.setFromEuler(e4), new THREE.Vector3(s, s, s))); };
    for (let n = 0; n < 900; n++) { const i = Math.floor(rnd() * N), sd = rnd() < 0.5 ? -1 : 1, a = T.rail(i, sd) + 3.4 + Math.pow(rnd(), 1.6) * 34, x = T.X[i] - T.TZ[i] * sd * a, z = T.Z[i] + T.TX[i] * sd * a, d = free(x, z); if (d === false || d < 3.2) continue; const k = rnd(); if (k < 0.62) add('rock' + Math.floor(rnd() * 4), x, z, 0.16 + Math.pow(rnd(), 3) * 0.85, 0.3); else if (k < 0.8) add('stump', x, z, 0.5 + rnd() * 0.4, 0.06); else add('trunk', x, z, 1 + rnd() * 0.9, 0.03); }
    for (const n in list) { const o = props.scene.getObjectByName(n); let g = null, m = null; o.traverse((c) => { if (c.isMesh) { g = c.geometry.clone().applyMatrix4(c.matrixWorld); m = c.material; } }); m.roughness = 0.95; m.metalness = 0; inst(g, shade(m), list[n], true, 220); } }

  /* ---------- Berge am Horizont ---------- */
  { const P = [], C3 = [], I = [], c = new THREE.Color(), SEG = 180, cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2; [[980, 70, 0.62], [1500, 150, 0.8], [2100, 260, 0.9]].forEach(([rad, high, fo], k) => { const o = P.length / 3; for (let i = 0; i <= SEG; i++) { const a = i / SEG * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), h = high * (0.35 + 0.65 * noise(x * 3.1 + k * 9 + 20, z * 3.1 + 20)) + high * 0.22 * noise(x * 13 + 40, z * 13 + k * 5 + 40) + 5 * noise(x * 90 + 99, z * 90 + 99); P.push(cx + x * rad, -40, cz + z * rad, cx + x * rad, h, cz + z * rad); c.setRGB(0.045, 0.075, 0.035).lerp(FOG, fo); C3.push(FOG.r, FOG.g, FOG.b, c.r, c.g, c.b); if (i < SEG) I.push(o + i * 2, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2 + 2); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C3, 3)); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; m.renderOrder = -5; scene.add(m); }

  /* ---------- Start und Ziel: Brücke, Boxen, Tribüne, Tafeln ---------- */
  const box = (w, h, d, x, y, z, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(x, y, z); return g; };
  const place = (geos, mat, i, q, dy = 0) => { const g = mergeGeometries(geos), m = new THREE.Mesh(g, mat), k = ((i % N) + N) % N; m.position.set(T.X[k] - T.TZ[k] * q, T.Y[k] + dy, T.Z[k] + T.TX[k] * q); m.rotation.y = Math.atan2(T.TX[k], T.TZ[k]); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };   // lokal: +z Fahrtrichtung, −x rechts
  const mt = (c, r, m = 0, o) => shade(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o })), dark = mt(0x1b1d21, 0.6, 0.3), conc = mt(0x9d9a93, 0.9), white = mt(0xd9dadc, 0.5), glass = mt(0x0d1418, 0.06, 0.9), purple = mt(0x4a1f63, 0.45), gold = mt(0xe0a408, 0.4, 0.2);
  function sign(text, w, h, bg, fg) { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = fg; x.font = `800 ${c.height * 0.62}px "DM Sans", Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, c.width / 2, c.height * 0.53, c.width * 0.94); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return shade(new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 })); }
  const rl = T.rail(0, 1) + 1.2, ll = T.rail(0, -1) + 1.2; place([box(0.5, 7.4, 0.5, -rl, 3.7, 0), box(0.5, 7.4, 0.5, ll, 3.7, 0), box(rl + ll + 0.5, 0.25, 0.9, (ll - rl) / 2, 7.3, 0), box(rl + ll + 0.5, 0.25, 0.9, (ll - rl) / 2, 5.7, 0)], dark, 0, 0);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(rl + ll - 1, 1.4), sign('START  /  FINISH', rl + ll - 1, 1.4, '#3f1a55', '#f2b705')); banner.rotation.y = Math.PI; const bh = new THREE.Group(); bh.add(banner); bh.position.set(T.X[0] - (ll - rl) * 0 , T.Y[0] + 6.5, T.Z[0] - 0.48); bh.position.x += (ll - rl) / 2; scene.add(bh); banner.castShadow = true;
  { const L = 150, q = T.rail(20, 1) + 17, g = [], gl = [], wh = [], pu = []; for (let n = 0; n < 15; n++) { const z = -L / 2 + 5 + n * 10; g.push(box(8, 0.4, 10, 0, 4.2, z), box(0.5, 4.2, 0.5, 4.2, 2.1, z - 5)); gl.push(box(0.2, 3.4, 8.8, 3, 1.75, z), box(0.2, 2.3, 9.4, 3.4, 5.9, z)); wh.push(box(7.6, 3.4, 0.3, -0.4, 5.9, z - 5)); } g.push(box(10, 0.5, L + 2, 0.4, 7.4, 0), box(0.4, 7, L, -4, 3.5, 0)); pu.push(box(0.15, 0.7, L + 2, 5.45, 7.4, 0)); place(g, conc, 20, q); place(gl, glass, 20, q); place(wh, white, 20, q); place(pu, purple, 20, q); place([box(12, 0.12, L + 30, 11, 0.0, 0)], mt(0x3a3b3d, 0.92), 20, q, 0.02); }
  { const L = 96, q = -(T.rail(25, -1) + 15), st = [], seats = [], cols = [0x4a2a5c, 0x9fa1a6, 0xa07a20, 0x1f2126, 0x6b2222, 0x2f4468, 0x7a7166, 0x38423a, 0xb8b2a6], r2 = rand(5); for (let n = 0; n < 12; n++) st.push(box(0.9, 0.5 + n * 0.55, L, 5 - 10 + 10 - n * 0.9 - 5 + 0, (0.5 + n * 0.55) / 2, 0)); // steigt von der Strecke weg an
    const flip = (g) => { g.forEach((x) => x.rotateY(Math.PI)); return g; }; place(flip(st), conc, 25, q); place(flip([box(13, 0.3, L + 3, -5.2, 11.4, 0), ...[-1, -0.5, 0, 0.5, 1].map((k) => box(0.35, 11.4, 0.35, -10.6, 5.7, k * L / 2))]), dark, 25, q);
    const pg = mergeGeometries([new THREE.CapsuleGeometry(0.2, 0.42, 3, 7).translate(0, 0.42, 0), new THREE.SphereGeometry(0.13, 8, 6).translate(0, 0.98, 0)]); const crowd = new THREE.InstancedMesh(pg, mt(0xffffff, 0.9), 1500), M = new THREE.Matrix4(), col = new THREE.Color(), k = 25, ry = Math.atan2(T.TX[k], T.TZ[k]); let n = 0;
    for (let row = 0; row < 12 && n < 1500; row++) for (let s = 0; s < 150 && n < 1500; s++) { if (r2() < 0.22) continue; const lx = row * 0.9, lz = (s / 150 - 0.5) * (L - 2), qq = q - lx, a = qq; M.makeScale(1, 0.9 + r2() * 0.2, 1); M.setPosition(T.X[k] - T.TZ[k] * a + T.TX[k] * lz, T.Y[k] + 0.5 + row * 0.55, T.Z[k] + T.TX[k] * a + T.TZ[k] * lz); crowd.setMatrixAt(n, M); col.setHex(cols[Math.floor(r2() * cols.length)]); crowd.setColorAt(n++, col); }
    crowd.count = n; crowd.computeBoundingSphere(); crowd.receiveShadow = true; scene.add(crowd); }
  // Brems- und Kurventafeln: vor jeder engen Kurve 100 und 50, außen Pfeile
  { const mats = { 100: sign('100', 1.2, 0.8, '#e9e9ea', '#14151a'), 50: sign('50', 1.2, 0.8, '#e9e9ea', '#14151a'), a: sign('\u276F\u276F\u276F', 2.4, 0.8, '#b01218', '#ffffff'), b: sign('\u276E\u276E\u276E', 2.4, 0.8, '#b01218', '#ffffff') }; let i = 0;
    const put = (m, w, i2, sd) => { const k = ((i2 % N) + N) % N, q = sd * (T.rail(k, sd) + 0.9), o = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.8), m); o.position.set(T.X[k] - T.TZ[k] * q, T.surf(k, q) + 1.75, T.Z[k] + T.TX[k] * q); o.rotation.y = Math.atan2(T.TX[k], T.TZ[k]) + Math.PI; o.castShadow = true; scene.add(o); const p = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, 0.06), dark); p.position.copy(o.position); p.position.y -= 0.32; p.rotation.y = o.rotation.y; p.translateZ(-0.05); scene.add(p); };
    while (i < N) { if (Math.abs(T.K[i]) > 0.009) { let e = i, pk = i; while (Math.abs(T.K[e % N]) > 0.007 && e < i + 120) { if (Math.abs(T.K[e % N]) > Math.abs(T.K[pk % N])) pk = e; e++; } const sd = T.K[i] > 0 ? -1 : 1; put(mats[100], 1.2, i - 50, sd); put(mats[50], 1.2, i - 25, sd); for (let n = 0; n < 4; n++) put(sd < 0 ? mats.a : mats.b, 2.4, pk - 4 + n * 7, sd); i = e + 30; } else i++; } }

  // ein Reifenstapel an seine Lage aus der Physik (x, y, z = Schwerpunkt)
  const sM = new THREE.Matrix4(), sP = new THREE.Vector3(), sQ = new THREE.Quaternion(), sR = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1), sY = new THREE.Vector3(0, 1, 0);
  function stack(o, x, y, z, qx, qy, qz, qw) { sQ.set(qx, qy, qz, qw); sP.set(0, -0.44, 0).applyQuaternion(sQ); sP.x += x; sP.y += y; sP.z += z; sQ.multiply(sR.setFromAxisAngle(sY, o.s.r)); o.s.mesh.setMatrixAt(o.s.n, sM.compose(sP, sQ, s1)); o.s.mesh.instanceMatrix.needsUpdate = true; }
  /* ---------- Streckenrand: Werbebanden, Reifenstapel, Fangzaun, Streckenposten ---------- */
  { const ads = [['FOREST GP', '#3f1a55', '#f2b705'], ['GRIP LAB', '#e8e8ea', '#b01218'], ['KERB KINGS', '#b01218', '#ffffff'], ['VOLTRA', '#0f2d52', '#7fd4ff'], ['NORDTAL', '#14432a', '#f3f3f5'], ['OAK + IRON', '#1a1b1f', '#e0a408']].map((a) => sign(a[0], 6, 0.95, a[1], a[2])), geo = new THREE.PlaneGeometry(5.7, 0.95), sets = ads.map(() => []), back = [], up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
    for (let i = 4, n = 0; i < N; i += 3) { for (const sd of [-1, 1]) { const zone = (i < 150 || i > N - 90) || Math.abs(T.K[i]) > 0.011 && T.K[i] * sd < 0; if (!zone) continue; const a = sd * (T.rail(i, sd) + 0.42), y = T.surf(i, a) + 1.62, ry = Math.atan2(T.TX[i], T.TZ[i]) + (sd > 0 ? Math.PI / 2 : -Math.PI / 2); q.setFromAxisAngle(up, ry); const p = new THREE.Vector3(T.X[i] - T.TZ[i] * a, y, T.Z[i] + T.TX[i] * a); sets[Math.floor(n / 3) % ads.length].push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1))); back.push(new THREE.Matrix4().compose(p.clone().addScaledVector(new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), -0.05), q, new THREE.Vector3(1, 1, 1))); } n++; }
    sets.forEach((l, k) => l.length && inst(geo, ads[k], l, false, 260)); inst(new THREE.BoxGeometry(5.72, 0.98, 0.06), dark, back, true, 260);
    // Reifenstapel außen in den engen Kurven, vor der Leitplanke
    const prof = [new THREE.Vector2(0.12, 0)]; for (let k = 0; k < 4; k++) for (const [x, y] of [[0.26, 0.01], [0.32, 0.05], [0.32, 0.17], [0.26, 0.21]]) prof.push(new THREE.Vector2(x, k * 0.22 + y)); prof.push(new THREE.Vector2(0.12, 0.88)); const tyre = new THREE.LatheGeometry(prof, 12);
    [0x17181a, 0xb3201c, 0xd6d6d2].forEach((c, k) => { const by = new Map(), m = mt(c, 0.85); T.stacks.forEach((o) => { if (o.c !== k) return; const key = Math.floor(o.x / 120) + ',' + Math.floor(o.z / 120); if (!by.has(key)) by.set(key, []); by.get(key).push(o); }); for (const l of by.values()) { const h = new THREE.InstancedMesh(tyre, m, l.length); l.forEach((o, n) => { o.mesh = h; o.n = n; stack({ s: o }, o.x, o.y + 0.44, o.z, 0, 0, 0, 1); }); h.castShadow = h.receiveShadow = true; h.computeBoundingSphere(); h.boundingSphere.radius += 12; scene.add(h); } });
    // Fangzaun an Start/Ziel und in den Kurven
    const wc = document.createElement('canvas'); wc.width = wc.height = 64; const x = wc.getContext('2d'); x.strokeStyle = '#c9cdd0'; x.lineWidth = 3; for (const [a, b, c, d] of [[0, 32, 32, 0], [32, 0, 64, 32], [64, 32, 32, 64], [32, 64, 0, 32]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); } const wt = new THREE.CanvasTexture(wc); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.colorSpace = THREE.SRGBColorSpace; wt.anisotropy = aniso;
    const wire = shade(new THREE.MeshStandardMaterial({ map: wt, transparent: true, depthWrite: false, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.5 })), poles = []; for (const sd of [-1, 1]) for (let r = 0; r < N; r += 16) { const P = [], U = [], I = []; let n = 0; for (let i = r; i <= Math.min(N, r + 16); i++) { const k = i % N; if (!((k < 150 || k > N - 90) || Math.abs(T.K[k]) > 0.011 && T.K[k] * sd < 0)) { n = 0; continue; } const a = sd * (T.rail(k, sd) + 0.95), y = T.surf(k, a); P.push(T.X[k] - T.TZ[k] * a, y + 0.6, T.Z[k] + T.TX[k] * a, T.X[k] - T.TZ[k] * a, y + 3.7, T.Z[k] + T.TX[k] * a); U.push(i * T.ds / 0.16, 0, i * T.ds / 0.16, 19); const o = P.length / 3; if (n++) I.push(o - 4, o - 2, o - 3, o - 2, o - 1, o - 3); if (i % 2 === 0 && i < r + 16) poles.push(new THREE.Matrix4().makeTranslation(P[P.length - 6], y + 1.85, P[P.length - 4])); } if (!I.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, wire); m.renderOrder = 1; scene.add(m); } inst(new THREE.CylinderGeometry(0.045, 0.045, 3.8, 6), post, poles, true, 220);
    // Posten: Hütte mit Dach, zwei Leute in Orange, Flaggenmast
    const orange = mt(0xe2641a, 0.8), skin = mt(0xb98463, 0.8), man = (dx, dz) => [new THREE.CapsuleGeometry(0.19, 0.62, 3, 8).translate(dx, 1.12, dz), box(0.13, 0.8, 0.15, dx - 0.1, 0.4, dz), box(0.13, 0.8, 0.15, dx + 0.1, 0.4, dz)];
    for (let i = 95; i < N - 60; i += 178) { const sd = T.K[i] > 0 ? -1 : 1, a = sd * (T.rail(i, sd) + 3.1); if (T.locate(T.X[i] - T.TZ[i] * a, T.Z[i] + T.TX[i] * a, -1, loc) && Math.abs(loc.q) < T.rail(loc.i, loc.q < 0 ? -1 : 1) + 1.5) continue; const dy = T.surf(i, a) - T.Y[i] - 0.05, f = -sd; place([box(2.2, 0.1, 2.2, 0, 2.5, 0), box(0.1, 2.5, 0.1, -1, 1.25, -1), box(0.1, 2.5, 0.1, 1, 1.25, -1), box(0.1, 2.5, 0.1, -1, 1.25, 1), box(0.1, 2.5, 0.1, 1, 1.25, 1), box(0.07, 3.6, 0.07, 1.5, 1.8, 1.4)], white, i, a, dy); place([...man(0.2 * f, -0.4), ...man(-0.3 * f, 0.7), box(0.02, 0.6, 0.85, 1.5, 3.2, 1.85)], orange, i, a, dy); place([new THREE.SphereGeometry(0.12, 10, 8).translate(0.2 * f, 1.78, -0.4), new THREE.SphereGeometry(0.12, 10, 8).translate(-0.3 * f, 1.78, 0.7)], skin, i, a, dy); }
  }

  /* ---------- Fernschatten einmal rechnen ---------- */
  const farBytes = bake(renderer, scene, sun, new THREE.Box3(new THREE.Vector3(bx0 - 70, -12, bz0 - 70), new THREE.Vector3(bx1 + 70, 48, bz1 + 70)), opts.far || 4096);
  const v = new THREE.Vector3(); let nt = 0;
  function update(dt, cam, focus) { time.value += dt; follow(focus); if ((nt -= dt) < 0) { nt = 0.2; for (const m of near) { const d = v.copy(m.geometry.boundingSphere.center).distanceTo(cam.position) - m.geometry.boundingSphere.radius; m.visible = d < m.userData.near; m.geometry.instanceCount = Math.ceil(m.userData.n * (d < 25 ? 1 : d < 60 ? 0.6 : 0.3)); } } }
  return { scene, sun, update, stack, trees: firs.length + firs2.length + leaves.length, plants: near.reduce((a, m) => a + m.userData.n, 0), farBytes };
}
const near = [];

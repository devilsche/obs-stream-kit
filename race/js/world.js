/* Race – alles, was steht: Himmel, Licht, Fahrbahn, Auslauf, Gelände, Leitplanken, Wald, Gebäude. */
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { HALF, KERB, noise } from './track.js';
import { createStand } from './stand.js';
import { createScenery, ZONES } from './scenery.js';
import { patch, haze, shade, bake, link, FAR, FARLIT } from './shade.js';

export const SUN = new THREE.Vector3(0.553, 0.743, 0.377).normalize();
const FOG = new THREE.Color(0.50, 0.60, 0.74), CH = 32;
const rand = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

export async function createWorld(renderer, T, best, opts) {
  patch(SUN); const idealQ = best.q, HAZE = haze(SUN), rich = opts.msaa > 2 ? 2 : opts.grass ? 1 : 0; try { await document.fonts.load('800 40px "DM Sans"'); } catch { /* Ersatzschrift */ }
  // Beim Aufbau wird zehntausendfach weit abseits gesucht: alle Punkte durchgehen ist dort viel schneller als die Feldsuche (gleiches Ergebnis)
  const nearest = T.nearest; T.nearest = (x, z, hint) => { if (hint >= 0) return nearest(x, z, hint); let b = 0, bd = 1e18; const X = T.X, Z = T.Z, n = T.N; for (let i = 0; i < n; i++) { const a = X[i] - x, c = Z[i] - z, d = a * a + c * c; if (d < bd) { bd = d; b = i; } } return b; };
  const scene = new THREE.Scene(), tl = new THREE.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = async (u, srgb, rep = true) => { const t = await tl.loadAsync(u); t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [asD, asN, asR, tuD, tuN, peD, peN, liD, liN, meD, sky, hdr, fir, firN, leaf, leafN, fir2, fir2N, plants, props, pit] = await Promise.all([
    tex('assets/textures/track/asphalt_track_diff_1k.jpg', 1), tex('assets/textures/track/asphalt_track_nor_gl_1k.jpg'), tex('assets/textures/track/asphalt_track_rough_1k.jpg'),
    tex('assets/turf.webp', 1), tex('assets/turf_n.webp'), tex('assets/pebbles.webp', 1), tex('assets/pebbles_n.webp'), tex('assets/litter.webp', 1), tex('assets/litter_n.webp'), tex('assets/meadow.jpg', 1),
    tex('assets/sky.jpg', 1), new HDRLoader().loadAsync('assets/sky.hdr'), tex('assets/fir.webp', 1, false), tex('assets/fir_n.webp', 0, false), tex('assets/leaf.webp', 1, false), tex('assets/leaf_n.webp', 0, false), tex('assets/fir2.webp', 1, false), tex('assets/fir2_n.webp', 0, false), tex('assets/plants.webp', 1, false), new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/props.glb'), new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/pit.glb')]);

  for (const [t, n] of [[tuD, 4], [liD, 4], [peD, 4], [meD, 2], [tuN, 2], [liN, 2], [peN, 2]]) t.anisotropy = Math.min(aniso, n);   // Boden: viele Lagen, dort zählt jede Abtastung

  sky.generateMipmaps = false; sky.minFilter = THREE.LinearFilter;   // der Himmel liest nur die oberste Stufe

  /* Licht: die Sonne steckt als Richtungslicht in der Szene, im Umgebungsbild wird sie gekappt */
  { const d = hdr.image.data, max = THREE.DataUtils.toHalfFloat(14); if (d instanceof Uint16Array) for (let i = 0; i < d.length; i++) if (d[i] > max && (i & 3) !== 3) d[i] = max; }
  hdr.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(hdr).texture; pm.dispose(); hdr.dispose();
  scene.environment = env; scene.environmentIntensity = 0.95; scene.fog = new THREE.FogExp2(FOG, 0.00085);
  const sun = new THREE.DirectionalLight(0xffeed6, 4.5); sun.castShadow = true; sun.shadow.mapSize.set(opts.shadow, opts.shadow); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  const SR = 62; Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 10, far: 420 }); scene.add(sun, sun.target);
  const sx = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN).normalize(), sy = new THREE.Vector3().crossVectors(SUN, sx);
  function follow(p) {  // Schattenbereich in ganzen Schatten-Pixeln verschieben, sonst flimmern die Kanten
    const u = 2 * SR / opts.shadow, a = Math.round(p.dot(sx) / u) * u, b = Math.round(p.dot(sy) / u) * u, c = p.dot(SUN);
    sun.target.position.set(0, 0, 0).addScaledVector(sx, a).addScaledVector(sy, b).addScaledVector(SUN, c); sun.position.copy(sun.target.position).addScaledVector(SUN, 200); link(sun); dome.position.copy(p);
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24, 0, Math.PI * 2, 0, Math.PI * 1200 / 2048), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { m: { value: sky }, f: { value: FOG } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .999999; }',
    fragmentShader: `varying vec3 d; uniform sampler2D m; uniform vec3 f; void main(){ vec3 n = normalize(d); vec2 u = vec2(atan(n.z, n.x) / 6.2831853 + .5, asin(clamp(n.y, -1., 1.)) / 3.14159265 + .5);
      vec3 c = textureGrad(m, vec2(u.x, (u.y - (1. - 1200./2048.)) / (1200./2048.)), vec2(0.), vec2(0.)).rgb; c = c * c * .5 + c * .8; c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, .84) * vec3(1.03, 1.02, .97); vec2 az = normalize(n.xz), sa = normalize(vec2(${SUN.x}, ${SUN.z})); float hz = max(dot(az, sa), 0.); vec3 hf = mix(f, vec3(.86, .74, .58), .62 * hz * hz * hz); c += vec3(1., .93, .8) * pow(max(dot(n, vec3(${SUN.x}, ${SUN.y}, ${SUN.z})), 0.), 900.) * 14.;
      gl_FragColor = vec4(mix(hf, c, smoothstep(-.02, .2, n.y) * .94 + .06 * smoothstep(.2, .5, n.y)), 1.); }`
  })); dome.renderOrder = 10;   // nach allem Undurchsichtigen, so wird nur gerechnet, was wirklich Himmel ist
   dome.frustumCulled = false; scene.add(dome);

  // Gelände, wie es gezeigt wird: hinter Boxen und Tribüne eingeebnet
  const pad = {}, soften = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function gnd(x, z) { const y = T.ground(x, z); if (Math.abs(x) > 95 || z < -180 || z > 220) return y; T.locate(x, z, -1, pad); const n = pad.i < T.N / 2 ? pad.i : pad.i - T.N, a = Math.abs(pad.q); if (n < -80 || n > 100 || a > 90) return y; const w = soften(-80, -52, n) * (1 - soften(78, 100, n)) * soften(13, 17, a) * (1 - soften(pad.q > 0 ? 50 : 36, 88, a)); return y + (T.Y[pad.i] - 0.12 - y) * w; }

  /* ---------- Bänder entlang der Strecke ---------- */
  const N = T.N, rows = Math.ceil(N / CH);
  // Querlinie an Punkt i; liefert je Punkt [q, y-Zugabe]. attr a = (q, s, Ideallinie, Kies)
  function band(cross, mat, o = {}) {
    for (let r = 0; r < rows; r++) {
      const i0 = r * CH, i1 = Math.min(N, i0 + CH), P = [], A = [], I = []; let w = 0;
      for (let i = i0; i <= i1; i++) { const k = i % N, c = cross(k); w = c.length; for (const [q, h] of c) { P.push(T.X[k] - T.TZ[k] * q, T.surf(k, q) + (h || 0), T.Z[k] + T.TX[k] * q); A.push(q, i * T.ds, idealQ[k], o.w ? o.w(k) : T.gravel(k, q < 0 ? -1 : 1)); } }
      for (let i = 0; i < i1 - i0; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; I.push(a, b, c, b, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = !!o.cast; m.renderOrder = 1; scene.add(m);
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
    float q = vA.x, s = vA.y; vec2 u = vW.xz / 3.6; vec3 d1 = texture2D(asD, u).rgb, d2 = texture2D(asD, u * .23 + .37).rgb; col = mix(d1, d2, .35); col = mix(vec3(dot(col, vec3(.33))), col, .32) * vec3(1.86, 1.88, 1.92);
    // Bauabschnitte: jüngerer Belag dunkler, alter ausgeblichen; Fertigerbahnen quer dazu
    float sec = floor(s / 210.), sf = fract(s / 210.) * 210.; float tone = mix(h2(vec2(sec - 1., 3.)), h2(vec2(sec, 3.)), smoothstep(0., .25, sf - .12 * sin(q * 9.))); col *= .8 + .36 * tone; col *= 1. + .07 * (h2(vec2(floor((q + 6.5) / 4.33), sec)) - .5); col *= 1. - .35 * smoothstep(.22, .0, abs(sf - .1)) * step(1., sec);
    float big = vn(vW.xz * .07), mid = vn(vW.xz * vec2(.6)); col *= .84 + .3 * big; ro = mix(.72, .98, texture2D(asR, u).r) - .05 * big;
    // gummierte Ideallinie: zwei Spuren, unregelmäßig
    float dq = q - vA.z, lane = exp(-pow((abs(dq) - .78) / .42, 2.)) * .8 + exp(-dq * dq / 5.) * .5; lane *= .65 + .5 * vn(vec2(s * .05, q * .6)); col *= 1. - .42 * lane; ro -= .05 * lane;
    // Fugen und geflickte Stellen
    float seam = smoothstep(.03, .0, abs(q + .15 + .04 * sin(s * .3))); col *= 1. - .22 * seam; // Flicken: gesägte Rechtecke mit vergossener Kante
    vec2 pc = vec2(floor(s / 26.), floor((q + 6.5) / 4.4)), pr = vec2(fract(s / 26.) * 26., fract((q + 6.5) / 4.4) * 4.4); float ph = h2(pc + 11.); vec2 pl = vec2(3. + 7. * h2(pc + 1.), 1.1 + 2.4 * h2(pc + 2.)), p0 = (vec2(26., 4.4) - pl) * vec2(h2(pc + 4.), h2(pc + 5.)), pd = min(pr - p0, p0 + pl - pr); float pe = min(pd.x, pd.y), pt = step(.8, ph) * smoothstep(0., .02, pe); col *= 1. - pt * (.10 + .22 * h2(pc + 7.)); col = mix(col, vec3(.03), step(.8, ph) * smoothstep(.07 + fwidth(pe), .03, abs(pe)) * .6); ro -= .06 * pt;
    // Risse: Zellgrenzen, nur stellenweise; daneben mit Teer vergossene Nähte
    float old = far > 70. ? 0. : smoothstep(.56, .74, vn(vW.xz * .055 + 3.) * .7 + vn(vW.xz * .21) * .3), cr = 0., cfw = fwidth(vW.x) * .55; if (old > 0.) { vec2 cw = vW.xz * .55 + vec2(vn(vW.xz * 1.3), vn(vW.zx * 1.3 + 7.)) * .9, ci = floor(cw), cf = fract(cw); float c1 = 9., c2 = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 o = vec2(a, b), h = vec2(h2(ci + o), h2(ci + o + 31.)); float dd = length(o + h - cf); if (dd < c1) { c2 = c1; c1 = dd; } else c2 = min(c2, dd); }
    cr = (1. - smoothstep(.0, .02 + cfw, c2 - c1)) * old * smoothstep(70., 25., far); } col *= 1. - .34 * cr; float tar = (1. - smoothstep(.05, .09, abs(fract(s / 47. + .0035 * vn(vec2(q * 1.4, floor(s / 47.) * 9.))) - .5) * 47.)) * step(.45, h2(vec2(floor(s / 47.), 5.))); col = mix(col, vec3(.035), tar * .7); ro -= .04 * tar;
    // Bremsspuren vor den Kurven: Paare dunkler Striche
    float bz = vA.w, tr = 0.; if (bz > .02) for (int k = 0; k < 3; k++) { float o = float(k), c0 = vA.z + (h2(vec2(floor(s / 34.) + o, o * 3.)) - .5) * 3.4, st = smoothstep(.0, .12, fract(s / 34. + o * .33)) * smoothstep(1., .8, fract(s / 34. + o * .33)); tr = max(tr, (1. - smoothstep(.07, .13, abs(abs(q - c0) - .76))) * st * step(.35, h2(vec2(floor(s / 34. + o * .33), o + 9.)))); } col *= 1. - .55 * tr * bz * (.6 + .4 * vn(vec2(s * 1.5, q * 9.)));
    // Gummiabrieb sammelt sich neben der Linie
    if (far < 45.) { float mb = smoothstep(2.2, 4., abs(dq)) * smoothstep(6.4, 5., abs(q)); col = mix(col, vec3(.035), mb * .5 * step(.80, vn(vW.xz * 17.)) * smoothstep(.35, .7, vn(vec2(s * .09, q * .8))) * smoothstep(45., 12., far)); }
    // Linien: Rand, Start/Ziel, Startplätze
    float wear = .82 + .18 * step(.32, vn(vW.xz * 7.)), aa = fwidth(q) + .01, ed = smoothstep(.09 + aa, .09, abs(abs(q) - ${(HALF - 0.28).toFixed(2)})); float L = ${T.length.toFixed(3)}, e = mod(s, L); e = e > L * .5 ? e - L : e;
    float fin = step(abs(e), 1.) * step(abs(q), ${(HALF - 0.3).toFixed(2)}); vec3 chk = vec3(mod(floor(q / .5) + floor((e + 1.) / .5), 2.));
    float g = -e - 6.5, slot = mod(g, 10.), qs = mod(floor(g / 10.), 2.) < .5 ? -2.6 : 2.6, inb = step(0., g) * step(g, 79.); // Startplätze: nur Haltelinie mit kurzen Winkeln, passt für Auto wie Lastwagen
    float gl = inb * step(abs(q - qs), 1.55) * min(1., smoothstep(.12, .08, abs(slot - .1)) + step(slot, .75) * smoothstep(.1, .06, abs(abs(q - qs) - 1.47)));
    float pw = max(ed, gl) * wear; col = mix(col, vec3(.62), pw * .92); ro = mix(ro, .55, pw); col = mix(col, chk * .78 + .03, fin * wear);
    float dust = smoothstep(4.6, 6.5, abs(q)) * vn(vW.xz * .4); col = mix(col, vec3(.30, .27, .21), dust * .3);
    vec3 n = texture2D(asN, u).xyz * 2. - 1.; nm = vec3(n.xy * .55 * (1. - .4 * lane) * smoothstep(90., 20., far), 0.);`, { asD: { value: asD }, asN: { value: asN }, asR: { value: asR } });
  const kerb = ground(`
    float s = vA.y, t = (abs(vA.x) - ${HALF}) / ${KERB}, p = s / 1.6, fw = fwidth(p) + .004; float k = clamp((abs(fract(p * .5) - .5) - .25) / fw + .5, 0., 1.); vec2 u = vW.xz / 1.4; float g = dot(texture2D(asD, u).rgb, vec3(.33)) * 3.;
    float n1 = vn(vW.xz * 2.1), n2 = vn(vec2(s * .35, t * 5.)), n3 = vn(vW.xz * 31.) * .6 + vn(vW.xz * 13.) * .4; col = mix(vec3(.56, .55, .515), vec3(.42, .04, .032), k) * (.66 + .36 * g);
    // abgeplatzte Farbe, Fugen der Betonsteine, Gummi längs überfahrener Bahnen (stärker, wo die Ideallinie nah ist), Erde außen
    col = mix(col, vec3(.27, .26, .24) * (.6 + g * .5), smoothstep(.66, .8, n3 * .6 + n1 * .5) * .6); float jt = abs(fract(p) - .5) * 1.6; col *= 1. - .45 * smoothstep(.79 - fwidth(s), .795, jt);
    float side = vA.x < 0. ? -1. : 1., use = smoothstep(4.2, 1.6, abs(vA.x - vA.z)); float rub = smoothstep(.4, .85, n2) * (1. - .7 * t) * (.35 + .65 * use); col = mix(col, vec3(.045, .043, .042), rub * .78); col = mix(col, vec3(.12, .105, .07), smoothstep(.7, 1.05, t + (n1 - .5) * .4) * .7); ro = mix(.7, .55, rub);
    nm = vec3((texture2D(asN, u).xy - .5) * .9, 0.) * smoothstep(60., 15., far); nm.xy += vec2(sin(s * 15.7) * .10) * smoothstep(40., 10., far);`, { asD: { value: asD }, asN: { value: asN } });
  // Rasen nah an der Bahn, Wiese dahinter, Waldboden unter Bäumen; unter dichtem Gras dunkler, dort stehen die Halme
  const GRASS = `
    float b0 = vn(vW.xz * .013), b1 = vn(vW.xz * .045 + 5.), b2 = vn(vW.xz * .23), b3 = vn(vW.xz * 1.1); mat2 r2 = mat2(.8, .6, -.6, .8); float fa = smoothstep(14., 70., far), fb = smoothstep(60., 220., far);
    vec3 t1 = texture2D(tuD, vW.xz / 1.7).rgb, t2 = texture2D(tuD, r2 * vW.xz / 5.3).rgb, t3 = texture2D(tuD, vW.zx / 23.).rgb; vec3 turf = mix(mix(t1, t2, .3 + .3 * fa), t3, .35 * fb + .1);
    // Farbinseln: satt, gelblich, ausgetrocknet
    vec3 hue = mix(vec3(1.15, 1.5, 1.7), vec3(1.75, 1.66, 1.7), smoothstep(.3, .75, b1 * .55 + b2 * .45)); hue = mix(hue, vec3(3.1, 2.1, 2.5), smoothstep(.58, .82, b0 * .45 + b2 * .3 + b3 * .3) * .5); vec3 gr = turf * hue * (.8 + .4 * b3) * (.86 + .3 * b0) * (.6 + .4 * min(2., dot(t2, vec3(11.))));
    vec3 m1 = texture2D(meD, vW.xz / 3.1).rgb, m2 = texture2D(meD, r2 * vW.zx / 13.7).rgb; vec3 mead = mix(m1, m2, .35); mead = mix(vec3(dot(mead, vec3(.33))), mead, .9) * mead * vec3(1.05, 1.25, .8); vec2 gn = (texture2D(tuN, vW.xz / 1.7).xy * 2. - 1.) * vec2(1., -1.);`;
  const verge = ground(GRASS + `
    float qa = abs(vA.x); vec3 v1 = texture2D(peD, vW.xz / 1.5).rgb, v2 = texture2D(peD, r2 * vW.xz / 4.7).rgb; vec3 pn = texture2D(peN, vW.xz / 1.5).xyz * 2. - 1.; vec3 gv = mix(v1, v2, .4); float gh = dot(v1, vec3(.33)) * 3.;
    // Kiesbett: geharkte Rillen, helle und staubige Stellen, Erde am Rand
    float rk = sin(qa * 15. + b2 * 5. + sin(vA.y * .21) * 1.3), rf = smoothstep(55., 12., far); gv *= vec3(.86, .82, .74) * (.62 + .4 * b2) * (1. + .13 * rk * rf); gv = mix(gv, vec3(.27, .20, .13), smoothstep(.55, .9, b1 * .6 + b3 * .4) * .5);
    float gw = vA.w + (b2 - .5) * .34 + (b3 - .5) * .2 + (gh - .8) * .22; float edge = smoothstep(.47, .53, gw) * smoothstep(${(HALF + KERB + 1.9).toFixed(1)}, ${(HALF + KERB + 2.1).toFixed(1)}, qa + (b2 - .5) * 1.5 + (b3 - .5) * .6 + (gh - .8) * .25);
    float tl = dot(t1, vec3(8.)); vec3 so = mix(vec3(.060, .043, .026), vec3(.105, .080, .050), b3) * (.25 + .95 * gh * gh); so = mix(so, texture2D(meD, vW.zx / 2.1).rgb * vec3(.30, .27, .22), smoothstep(.4, .7, b2) * .6); col = mix(gr, mead, .16 + .22 * smoothstep(.5, .8, b2)); col *= .95 + .09 * step(.5, fract(vA.y / 14.));
    // Trittstellen und Erde am Randstein, wo das Gras nicht hält; Räder schleifen dort Kies und Dreck mit
    float bare = smoothstep(${(HALF + KERB + 0.45).toFixed(2)}, ${(HALF + KERB).toFixed(2)}, qa + (b3 - .5) * .8 - b2 * .3), wo = smoothstep(.70, .9, b2 * .5 + b3 * .5) * .8; float bm = smoothstep(.34, .62, max(bare * 1.05, wo) - (tl - .75) * .55); col = mix(col, so, bm * (1. - edge)); float ring = smoothstep(.40, .49, gw) * (1. - edge) * step(.2, vA.w); col = mix(col, so * 1.15, smoothstep(.3, .6, ring - (tl - .75) * .5) * .9);
    col = mix(col, gv, edge); ro = .96; nm = vec3(mix(gn * .8 * (1. - bare * .5), pn.xy * vec2(1., -1.) * 1.25 + vec2(cos(qa * 15.) * .0), edge) * smoothstep(70., 12., far), 0.);`, { tuD: { value: tuD }, tuN: { value: tuN }, meD: { value: meD }, peD: { value: peD }, peN: { value: peN } });
  const land = ground(GRASS + `
    vec3 f1 = texture2D(liD, vW.xz / 2.6).rgb, f2 = texture2D(liD, r2 * vW.zx / 8.9).rgb, f3 = texture2D(liD, vW.xz / 37.).rgb; vec2 fn = (texture2D(liN, vW.xz / 2.6).xy * 2. - 1.) * vec2(1., -1.); float fh = dot(f1, vec3(.33)) * 3.;
    // Laub und Nadeln, dazwischen Moos; draußen Wiese, Übergang nach Höhe der Textur
    vec3 fo = mix(mix(f1, f2, .35 + .2 * fa), f3, .2 + .25 * fb); fo = mix(vec3(dot(fo, vec3(.33))), fo, .74) * vec3(.62, .66, .60) * (.62 + .5 * b2); fo = mix(fo, gr * vec3(.82, 1.05, .8), smoothstep(.48, .7, b2 * .5 + b3 * .28 + b1 * .3) * .85);
    vec3 wild = mix(gr, mead * vec3(.8, .95, .7), .16 + .2 * smoothstep(.35, .7, b1)) * (.74 + .4 * b2); float k = smoothstep(.36, .52, vA.w + (b2 - .5) * .45 + (b3 - .5) * .2 + (fh - .5) * .12); col = mix(wild, fo, k);
    // unter dichtem Wald und in der Ferne wirkt der Boden wie Unterwuchs: dunkler, fleckig
    float cl = vn(vW.xz * .55) * .6 + vn(vW.xz * 1.9) * .4; col = mix(col, vec3(.030, .050, .016) * (.5 + 1.3 * cl), smoothstep(.25, .8, vA.w) * (.25 + .5 * smoothstep(30., 160., far))); col *= mix(1., .42 + .95 * cl, smoothstep(35., 130., far)); ro = 1.; nm = vec3(mix(gn * .8, fn * 1.1, k) * smoothstep(60., 10., far), 0.);`, { tuD: { value: tuD }, tuN: { value: tuN }, meD: { value: meD }, liD: { value: liD }, liN: { value: liN } });
  // Berge: Wald auf Hängen und Kuppen, von derselben Sonne beschienen
  const peaks = ground(`
    float a = vn(vW.xz * .006), t = vn(vW.xz * .085) * .55 + vn(vW.xz * .21) * .45, c = vn(vW.xz * .011 + 30.) * .7 + vn(vW.xz * .05) * .3; col = mix(vec3(.012, .024, .010), vec3(.058, .088, .030), t * t * 1.3) * (.75 + .5 * a); col = mix(col, vec3(.115, .135, .048) * (.8 + .3 * t), smoothstep(.70, .74, c) * .85); col = mix(col, vec3(.20, .19, .17) * (.6 + .6 * t), smoothstep(210., 300., vW.y + t * 60.)); ro = 1.; nm = vec3((t - .5) * 1.1, (vn(vW.zx * .13) - .5) * 1.1, 0.);`, {});
  const R = HALF, K = KERB, prof = [0, 0.05, 0.05 * Math.sin(Math.PI * 0.75), 0];
  band(() => [[-R, 0], [-4.2, 0], [-1.6, 0], [1.6, 0], [4.2, 0], [R, 0]], road, { w: (k) => { let b = 0; for (let j = -10; j <= 10; j++) { const a = (k + j + N) % N, c = (a + 4) % N; b += Math.max(0, best.v[a] - best.v[c]) / 21; } return Math.min(1, b * 0.9); } });
  band(() => [[-R - K, -0.06], [-R - K * 0.8, 0], [-R - K * 0.4, 0], [-R, 0.004]], kerb); band(() => [[R, 0.004], [R + K * 0.4, 0], [R + K * 0.8, 0], [R + K, -0.06]], kerb);
  band((i) => { const e = T.rail(i, -1) + 2.6, a = R + K - 0.05; return [[-e, -0.02], [-(a + (e - a) * 0.66), 0], [-(a + (e - a) * 0.33), 0], [-a, 0]]; }, verge);
  band((i) => { const e = T.rail(i, 1) + 2.6, a = R + K - 0.05; return [[a, 0], [a + (e - a) * 0.33, 0], [a + (e - a) * 0.66, 0], [e, -0.02]]; }, verge);

  /* ---------- Gelände ---------- */
  const [bx0, bz0, bx1, bz1] = T.bounds, PAD = 460, C = 8, forest = (x, z) => noise(x * 0.012 + 40, z * 0.012 + 9) * 0.65 + noise(x * 0.04, z * 0.04) * 0.35, loc = {};
  { const nx = Math.ceil((bx1 - bx0 + PAD * 2) / C), nz = Math.ceil((bz1 - bz0 + PAD * 2) / C), H = new Float32Array((nx + 1) * (nz + 1)), A = new Float32Array(H.length);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = bx0 - PAD + i * C, z = bz0 - PAD + j * C, k = j * (nx + 1) + i; H[k] = gnd(x, z); T.locate(x, z, -1, loc); const a = Math.hypot(x - T.X[loc.i], z - T.Z[loc.i]), e = T.rail(loc.i, loc.q < 0 ? -1 : 1); if (a < e + C * 0.9) H[k] -= 0.9; A[k] = Math.min(1, Math.max(0, (a - e - 5) / 14)) * (0.45 + forest(x, z)); }
    const S = 24; for (let cj = 0; cj < nz; cj += S) for (let ci = 0; ci < nx; ci += S) {
      const w = Math.min(S, nx - ci), h = Math.min(S, nz - cj), P = [], Q = [], B = [], I = [], at = (i, j) => H[Math.min(nz, Math.max(0, j)) * (nx + 1) + Math.min(nx, Math.max(0, i))];
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const a = ci + i, b = cj + j; P.push(bx0 - PAD + a * C, at(a, b), bz0 - PAD + b * C); const dx = at(a - 1, b) - at(a + 1, b), dz = at(a, b - 1) - at(a, b + 1), l = Math.hypot(dx, 2 * C, dz); Q.push(dx / l, 2 * C / l, dz / l); B.push(0, 0, 0, A[b * (nx + 1) + a]); }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, c = a + w + 1; I.push(a, c, a + 1, a + 1, c, c + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(B, 4)); g.setIndex(I); const m = new THREE.Mesh(g, land); m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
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
  const small = [];   // Kleinzeug: ab dieser Entfernung weglassen
  function inst(geo, mat, list, cast = true, cell = 160, far = 0) {   // Instanzen nach Feldern gruppiert, damit die Kamera ganze Felder auslassen kann
    const by = new Map(); for (const m of list) { const k = Math.floor(m.elements[12] / cell) + ',' + Math.floor(m.elements[14] / cell); if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
    for (const l of by.values()) { const o = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((m, i) => o.setMatrixAt(i, m)); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); scene.add(o); if (far) small.push([o, far]); }
  }
  inst(new THREE.BoxGeometry(0.09, 1.35, 0.12), post, pm4);

  /* ---------- Wald: Bilder aus acht Richtungen, zur Kamera gedreht ---------- */
  const time = { value: 0 }, soft = opts.msaa > 0;
  function trees(map, nmap, list, w, h, foot, tint) {
    const by = new Map(), cell = 200; for (const t of list) { const k = Math.floor(t[0] / cell) + ',' + Math.floor(t[2] / cell); if (!by.has(k)) by.set(k, []); by.get(k).push(t); }
    const VERT = (sun) => `attribute vec4 t; attribute vec2 r; varying vec2 vU, vU2, vT; varying float vL, vM, vD, vY, vS, vF; varying vec3 vV; uniform float time; ${sun ? '' : FARLIT}
      void main(){ vec3 c = t.xyz; vec3 e = ${sun ? `c + vec3(${SUN.x}, ${SUN.y}, ${SUN.z}) * 100.` : 'cameraPosition'}; vec2 d = normalize(e.xz - c.xz); vec3 side = vec3(d.y, 0., -d.x);
        // zwei benachbarte Ansichten überblenden (kein Umspringen beim Vorbeifahren), jeder zweite Baum gespiegelt
        vec2 z = fract(sin(vec2(dot(c.xz, vec2(12.9898, 78.233)), dot(c.xz, vec2(39.35, 11.13)))) * 43758.5453); vF = z.x * 7. - floor(z.x * 7.) > .5 ? -1. : 1.; float an = (atan(d.x, d.y) + r.x) / 6.2831853 * 8. * vF, k0 = floor(an); vM = smoothstep(.32, .68, an - k0); float k = mod(k0 + 16., 8.), k1 = mod(k0 + 17., 8.); vec2 cu = vec2(vF < 0. ? 1. - uv.x : uv.x, uv.y); vU = (vec2(mod(k, 4.), 1. - floor(k / 4.)) + cu) / vec2(4., 2.); vU2 = (vec2(mod(k1, 4.), 1. - floor(k1 / 4.)) + cu) / vec2(4., 2.);
        float sway = sin(time * 1.3 + r.x * 7. + c.x * .1) * .012 * uv.y * uv.y; vec3 p = c + side * ((uv.x - .5) * ${w.toFixed(2)} + sway * 6.) * t.w * (.86 + .28 * z.x) + vec3(0., (uv.y - ${foot.toFixed(3)}) * ${h.toFixed(2)} * t.w * (.9 + .22 * z.y), 0.); vL = r.y; vY = uv.y; vT = z; ${sun ? 'vS = 1.;' : `vS = farLit(c + vec3(0., ${(h * 0.72).toFixed(2)} * t.w, 0.) + vec3(${SUN.x}, ${SUN.y}, ${SUN.z}) * ${(w * 0.75).toFixed(2)} * t.w);`}
        vec4 mv = viewMatrix * vec4(p, 1.); vD = -mv.z; vV = mv.xyz; gl_Position = projectionMatrix * mv; }`;
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: soft, uniforms: { farMap: FAR.farMap, farM: FAR.farM, m: { value: map }, n: { value: nmap }, f: { value: FOG }, time, ts: { value: new THREE.Vector2(map.image.width, map.image.height) } }, vertexShader: VERT(false),
      fragmentShader: `uniform sampler2D m, n; uniform vec3 f; uniform vec2 ts; varying vec2 vU, vU2, vT; varying float vL, vM, vD, vY, vS, vF; varying vec3 vV; ${HAZE}
        void main(){ vec2 gx = dFdx(vU), gy = dFdy(vU); vec4 c1 = vec4(0.), c2 = vec4(0.); if (vM < .99) c1 = textureGrad(m, vU, gx, gy); if (vM > .01) c2 = textureGrad(m, vU2, gx, gy); vec4 c = vec4(mix(c1.rgb * c1.a, c2.rgb * c2.a, vM) / max(mix(c1.a, c2.a, vM), .001), mix(c1.a, c2.a, vM)); if (vM > .01 && vM < .99) c.a = max(c.a, min(1., max(c1.a * (1. - vM), c2.a * vM) * 1.7)); vec2 dx = dFdx(vU * ts), dy = dFdy(vU * ts); float lod = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)))); float ca = c.a * (1. + lod * .2); ${soft ? 'ca = clamp((ca - .5) / max(fwidth(ca), .08) + .5, 0., 1.); if (ca < .06) discard;' : 'if (ca < .5) discard;'}
          vec3 k = textureGrad(n, vM < .5 ? vU : vU2, gx, gy).xyz * 2. - 1.; k.x *= vF; vec3 s = normalize((viewMatrix * vec4(${SUN.x}, ${SUN.y}, ${SUN.z}, 0.)).xyz); vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
          float d = clamp(dot(normalize(k), s) * .6 + .4, 0., 1.), au = .5 + .5 * dot(k, up), oc = mix(.45, 1., smoothstep(.05, .8, vY)); vec3 al = c.rgb * vec3(${tint}) * vL * mix(vec3(1.16, 1.02, .72), vec3(.86, 1.02, 1.12), vT.y) * mix(.92, 1.12, vT.x);
          vec3 o = al / 3.14159 * (vec3(5.6, 5.2, 4.5) * d * oc * mix(.25, 1., vS) + vec3(1.7, 2., 2.4) * (.45 + .55 * au) * oc) + al * vec3(.18, .2, .05) * pow(max(dot(-s, vec3(0., 0., 1.)), 0.), 2.);
          float fo = 1. - exp(-vD * vD * .00085 * .00085); gl_FragColor = vec4(mix(o, haze(f, vV), fo), ${soft ? 'ca' : '1.'}); }` });
    const dep = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { m: { value: map }, time }, vertexShader: VERT(true), fragmentShader: 'uniform sampler2D m; varying vec2 vU, vU2; varying float vM; void main(){ if (texture2D(m, vM < .5 ? vU : vU2).a < .4) discard; gl_FragColor = vec4(gl_FragCoord.z); }' });
    for (const l of by.values()) {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = l.length;
      const a = new Float32Array(l.length * 4), b = new Float32Array(l.length * 2), box = new THREE.Box3(); l.forEach((t, i) => { a.set([t[0], t[1], t[2], t[3]], i * 4); b.set([t[4], t[5]], i * 2); box.expandByPoint(new THREE.Vector3(t[0], t[1] + h * t[3] * 0.5, t[2])); });
      g.setAttribute('t', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('r', new THREE.InstancedBufferAttribute(b, 2)); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += h * 1.6;
      const o = new THREE.Mesh(g, mat); o.customDepthMaterial = dep; o.castShadow = true; o.renderOrder = 2; scene.add(o);   // Reihenfolge: Bauten und Autos, Boden, dann Wald; was verdeckt ist, wird nicht erst teuer gerechnet (rund 5 ms auf kleiner Grafik)
    }
  }
  const rnd = rand(77), firs = [], firs2 = [], leaves = [], free = (x, z) => { T.locate(x, z, -1, loc); const s = loc.i, inPaddock = (s < 80 || s > N - 60) && ((loc.q > 0 && loc.q < 46) || (loc.q < 0 && loc.q > -48 && (s < 60 || s > N - 20))); const zone = ZONES.some((o) => (loc.q > 0 ? 1 : -1) === o.sd && Math.abs(s - o.i) < o.n && Math.abs(loc.q) < T.rail(s, o.sd) + o.deep); return !inPaddock && !zone && Math.hypot(x - T.X[loc.i], z - T.Z[loc.i]) - T.rail(loc.i, loc.q < 0 ? -1 : 1); };
  const step = opts.trees; for (let x = bx0 - 440; x < bx1 + 440; x += step) for (let z = bz0 - 440; z < bz1 + 440; z += step) {
    const px = x + (rnd() - 0.5) * step * 0.95, pz = z + (rnd() - 0.5) * step * 0.95, d = free(px, pz); if (d === false || d < 5.5) continue; const f = forest(px, pz), edge = d < 26; if (f < (edge ? 0.4 : 0.31) - Math.min(0.1, d / 900)) continue; if (d > 130 && rnd() < (d > 260 ? 0.55 : 0.38)) continue;
    const y = gnd(px, pz) - 0.15, big = 1.1 + rnd() * 1.15 + (d > 40 ? 0.35 : 0); const kind = rnd(); if (kind < 0.8) (kind < 0.45 ? firs : firs2).push([px, y, pz, big, rnd() * 6.28, 0.85 + rnd() * 0.5]); else leaves.push([px, y - 1.6, pz, 1.7 + rnd() * 1.1, rnd() * 6.28, 0.85 + rnd() * 0.5]);
    if (d < 45) { if (rnd() < 0.6) leaves.push([px + rnd() * 5 - 2.5, y - 3.3, pz + rnd() * 5 - 2.5, 1.05 + rnd() * 0.5, rnd() * 6.28, 0.7 + rnd() * 0.45]);
      if (rnd() < 0.55) { const a = px + rnd() * 7 - 3.5, b = pz + rnd() * 7 - 3.5; if (free(a, b) > 4) (rnd() < 0.5 ? firs : firs2).push([a, gnd(a, b) - 0.08, b, 0.16 + rnd() * 0.3, rnd() * 6.28, 0.8 + rnd() * 0.5]); } }
  }
  trees(fir, firN, firs, 5.38, 10.76, 0.008, '1.25, 1.42, 1.0'); trees(fir2, fir2N, firs2, 4.35, 8.71, 0.008, '1.32, 1.42, .92'); trees(leaf, leafN, leaves, 4.56, 4.56, 0, '.92, .84, .62');

  /* ---------- Gras, Wiese und Unterholz: gekreuzte Karten aus einem Atlas, Dichte nach Entfernung ---------- */
  if (opts.grass) {
    const P = [], U = [], B = []; for (let q = 0; q < 2; q++) { const c = q ? 0 : 0.5, s2 = q ? 0.5 : 0; P.push(-c, 0, -s2, c, 0, s2, -c, 1, -s2, c, 1, s2); U.push(0, 0, 1, 0, 0, 1, 1, 1); const o = q * 4; B.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const pa = new THREE.Float32BufferAttribute(P, 3), ua = new THREE.Float32BufferAttribute(U, 2), far = opts.msaa > 2 ? 150 : 110, near2 = { value: far };
    // t = Ort + Zufall, k = Feld im Atlas, Breite, Höhe, Helligkeit
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: soft, uniforms: { farMap: FAR.farMap, farM: FAR.farM, m: { value: plants }, time, f: { value: FOG }, R: near2 },
      vertexShader: `attribute vec4 t, k; varying vec2 vU; varying vec3 vV; varying float vH, vD, vS, vB, vR; uniform float time, R; ${FARLIT}
        void main(){ float a = t.w * 6.2831, d = distance(cameraPosition, t.xyz), kx = floor(k.x), rk = fract(k.x), lim = d < 60. ? mix(1.12, .62, smoothstep(20., 60., d)) : mix(.62, .3, smoothstep(60., 100., d)); vec3 p = position; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz * k.y * (1. + .9 * smoothstep(18., 65., d)); float gr = 1. - smoothstep(R * .62, R * (.72 + .28 * fract(t.w * 7.)), d); gr *= 1. - smoothstep(lim - .12, lim, rk); p.y *= k.z * gr; float ln = t.w * 91.; p.xz += vec2(cos(ln), sin(ln)) * uv.y * k.z * gr * (.18 + .5 * fract(t.w * 31.)); float sw = (sin(time * 1.9 + t.x * .35 + t.z * .2) + .5 * sin(time * 4.3 + t.x)) * .05 * k.z; p.x += sw * uv.y; p.z += sw * .6 * uv.y;
          vH = uv.y; vU = (vec2(mod(kx, 4.), 1. - floor(kx / 4.)) + vec2(uv.x * .98 + .01, uv.y * .985 + .008)) / vec2(4., 2.); vS = farLit(t.xyz + vec3(0., .25, 0.)); vB = k.w; vR = fract(t.w * 13.); vec4 mv = viewMatrix * vec4(t.xyz + p, 1.); vD = -mv.z; vV = mv.xyz; gl_Position = gr <= .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D m; uniform vec3 f; varying vec2 vU; varying vec3 vV; varying float vH, vD, vS, vB, vR; ${HAZE} void main(){ vec4 c = texture2D(m, vU); { float bl = fract(sin(floor(vU.x * 300.) * 12.9898 + floor(vR * 97.)) * 43758.5453) * .26; c.a *= smoothstep(bl - .03, bl + .05, vH); }   // Halme beginnen verschieden hoch, sonst zeichnet sich die Unterkante als Linie ab
          vec2 q = fwidth(vU) * vec2(2048., 1024.); float ca = c.a * (1. + .13 * max(0., log2(max(q.x, q.y)))); ${soft ? 'ca = clamp((ca - .42) / max(fwidth(ca), .1) + .5, 0., 1.); if (ca < .06) discard;' : 'if (ca < .42) discard;'}
          vec3 al = c.rgb * mix(vec3(.38, .50, .62), vec3(.60, .57, .66), vR) * vB; float ao = mix(.62, 1.08, smoothstep(0., .6, vH)); vec3 s = (viewMatrix * vec4(${SUN.x}, ${SUN.y}, ${SUN.z}, 0.)).xyz; float back = pow(max(-s.z, 0.), 3.); vec3 o = al / 3.14159 * (vec3(5., 4.7, 4.) * vS * (.72 + .55 * back) + vec3(1.35, 1.6, 1.9)) * ao; gl_FragColor = vec4(mix(o, haze(f, vV), 1. - exp(-vD * vD * 7.2e-7)), ${soft ? 'ca' : '1.'}); }` });
    const RW = 16, dens = opts.msaa > 2 ? 1 : 0.6;
    for (let r = 0; r * RW < N; r++) { const l = [], c0 = (r * RW + RW / 2) % N, put = (i, q, u, cell, w, h, b) => { const x = T.X[i] - T.TZ[i] * q + T.TX[i] * u, z = T.Z[i] + T.TX[i] * q + T.TZ[i] * u, e = T.rail(i, q < 0 ? -1 : 1); l.push([x, (Math.abs(q) < e + 2.4 ? T.surf(i, q) : gnd(x, z)) - 0.02, z, Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, cell, w, h, b]); };
      for (const sd of [-1, 1]) { const e0 = T.rail(c0, sd), a0 = HALF + KERB + 0.12, L = RW * T.ds; const pit = (i) => { const n = i < N / 2 ? i : i - N; return sd > 0 ? n > -62 && n < 77 : n > -22 && n < 62; };
        for (let n = 0; n < (e0 - a0 + 0.6) * L * 11.5 * dens; n++) { const i = (r * RW + Math.floor(rnd() * RW)) % N, e = T.rail(i, sd), a = a0 + rnd() * (e + 0.6 - a0), u = rnd() * T.ds, gv = T.gravel(i, sd) > 0.42 && a > HALF + KERB + 1.9 && a < e - 0.5; if (gv) continue; const t = Math.min(1, (a - a0) / 4), rail = Math.max(0, 1 - Math.abs(a - e) / 0.7), h = 0.26 + 0.1 * t + 0.3 * rail * rnd() + 0.1 * rnd(); put(i, sd * a, u, rail > 0.4 && rnd() < 0.5 ? 1 : 0, 0.46 + rnd() * 0.4, h, 0.85 + rnd() * 0.3); }
        for (let n = 0; n < 17 * L * 3.4 * dens; n++) { const i = (r * RW + Math.floor(rnd() * RW)) % N; if (pit(i)) continue; const e = T.rail(i, sd), d = Math.pow(rnd(), 1.5) * 17, a = e + 0.5 + d, wood = d / 17, g = rnd(); if (T.locate(T.X[i] - T.TZ[i] * sd * a, T.Z[i] + T.TX[i] * sd * a, -1, loc) && Math.abs(loc.q) < T.rail(loc.i, loc.q < 0 ? -1 : 1) + 0.3) continue;
          if (wood > 0.35 && g < 0.1) put(i, sd * a, rnd() * T.ds, 3 + Math.floor(rnd() * 2), 0.8 + rnd() * 0.5, 0.8 + rnd() * 0.4, 0.42 + rnd() * 0.25); else if (g > 0.965) put(i, sd * a, rnd() * T.ds, 5 + Math.floor(rnd() * 2), 1.6 + rnd(), 1.5 + rnd() * 0.9, 0.9); else put(i, sd * a, rnd() * T.ds, g < 0.62 ? 1 : 2, 0.7 + rnd() * 0.6, (0.34 + rnd() * 0.42) * (1 - wood * 0.35), 0.74 + rnd() * 0.36); }
      // Farn, Sträucher und hohe Halme weiter hinein in den Wald
        for (let n = 0; n < 40 * L * 0.3 * dens; n++) { const i = (r * RW + Math.floor(rnd() * RW)) % N; if (pit(i)) continue; const a = T.rail(i, sd) + 12 + rnd() * 40, x = T.X[i] - T.TZ[i] * sd * a, z = T.Z[i] + T.TX[i] * sd * a, d = free(x, z); if (d === false || d < 6) continue; const g = rnd(), wood = forest(x, z) > 0.4; if (wood ? g < 0.6 : g < 0.12) put(i, sd * a, 0, 3 + Math.floor(rnd() * 2), 1 + rnd() * 0.8, 0.8 + rnd() * 0.6, 0.45 + rnd() * 0.3); else if (g > 0.8) put(i, sd * a, 0, 5 + Math.floor(rnd() * 2), 1.8 + rnd() * 1.4, 1.5 + rnd() * 1.3, 0.8); else put(i, sd * a, 0, 1 + Math.floor(rnd() * 2), 1.1 + rnd() * 0.8, 0.4 + rnd() * 0.5, 0.7 + rnd() * 0.35); } }
      if (!l.length) continue; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      const g = new THREE.InstancedBufferGeometry(), A = new Float32Array(l.length * 4), K4 = new Float32Array(l.length * 4), bx = new THREE.Box3(), v = new THREE.Vector3(); l.forEach((x, i) => { A.set(x.slice(0, 4), i * 4); K4.set(x.slice(4), i * 4); K4[i * 4] += i / l.length * 0.98;   // Nachkommateil = Rang: entfernte Büschel wachsen einzeln heraus statt schlagartig
        bx.expandByPoint(v.set(x[0], x[1], x[2])); }); g.setAttribute('position', pa); g.setAttribute('uv', ua); g.setIndex(B); g.instanceCount = l.length; g.setAttribute('t', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('k', new THREE.InstancedBufferAttribute(K4, 4)); g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 2;
      const m = new THREE.Mesh(g, mat); m.userData = { near: far, n: l.length }; scene.add(m); near.push(m); }
  }

  /* ---------- Felsen, Stümpfe, liegende Stämme am Waldrand ---------- */
  { const list = {}; props.scene.updateMatrixWorld(true); const M4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), add = (n, x, z, s, sink) => { e4.set((rnd() - 0.5) * 0.24, rnd() * 6.28, (rnd() - 0.5) * 0.24); (list[n] ??= []).push(new THREE.Matrix4().compose(new THREE.Vector3(x, gnd(x, z) - sink * s, z), q4.setFromEuler(e4), new THREE.Vector3(s, s, s))); };
    for (let n = 0; n < 900; n++) { const i = Math.floor(rnd() * N), sd = rnd() < 0.5 ? -1 : 1, a = T.rail(i, sd) + 3.4 + Math.pow(rnd(), 1.6) * 34, x = T.X[i] - T.TZ[i] * sd * a, z = T.Z[i] + T.TX[i] * sd * a, d = free(x, z); if (d === false || d < 3.2) continue; const k = rnd(); if (k < 0.62) add('rock' + Math.floor(rnd() * 4), x, z, 0.16 + Math.pow(rnd(), 3) * 0.85, 0.3); else if (k < 0.8) add('stump', x, z, 0.5 + rnd() * 0.4, 0.06); else add('trunk', x, z, 1 + rnd() * 0.9, 0.03); }
    for (const n in list) { const o = props.scene.getObjectByName(n); let g = null, m = null; o.traverse((c) => { if (c.isMesh) { g = c.geometry.clone().applyMatrix4(c.matrixWorld); m = c.material; } }); m.roughness = 0.95; m.metalness = 0; m.roughnessMap = m.metalnessMap = m.aoMap = null; inst(g, shade(m), list[n], true, 220, 200); } }

  /* ---------- Berge am Horizont: Kranz aus Hügeln, schließt am Rand des Geländes an ---------- */
  { const SEG = rich ? 420 : 240, cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, hx = (bx1 - bx0) / 2 + PAD - 12, hz = (bz1 - bz0) / 2 + PAD - 12, OFF = [-14, 40, 110, 190, 280, 380, 500, 640, 800, 980, 1180, 1420, 1700], P = [], A = [], I = [], w = OFF.length;
    for (let i = 0; i <= SEG; i++) { const a = (i % SEG) / SEG * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), rb = Math.min(hx / Math.max(1e-6, Math.abs(c)), hz / Math.max(1e-6, Math.abs(s))), edge = gnd(cx + c * rb * 0.995, cz + s * rb * 0.995); OFF.forEach((o, j) => { const d = rb + o * (1 + rb / 2600), x = cx + c * d, z = cz + s * d, u = Math.max(0, o) / 1700, rg = 1 - Math.abs(noise(x * 0.0019 + 70, z * 0.0019 + 70) * 2 - 1), h = 10 + 330 * Math.pow(u, 0.8) * (0.25 + 0.75 * rg * rg) + 60 * u * noise(x * 0.009 + 9, z * 0.009 + 9) + 7 * noise(x * 0.11, z * 0.11), k = soften(0, 210, o); P.push(x, j ? edge * (1 - k) + h * k : edge - 3, z); A.push(0, 0, 0, 0); if (i < SEG && j < w - 1) { const p = i * w + j; I.push(p, p + 1, p + w, p + 1, p + w + 1, p + w); } }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals(); peaks.side = THREE.DoubleSide; const m = new THREE.Mesh(g, peaks); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); }

  /* ---------- Tribüne; alles Übrige am Streckenrand steht in scenery.js ---------- */
  const mt = (c, r, m = 0, o) => shade(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o }));
  function sign(text, w, h, bg, fg) { const c = document.createElement('canvas'); c.width = w > h * 2 ? 1024 : 256; c.height = Math.round(c.width * h / w); const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = fg; x.font = `800 ${c.height * 0.62}px "DM Sans", Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, c.width / 2, c.height * 0.53, c.width * 0.94); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return shade(new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 })); }
  const stand = createStand(T, 25, -(T.rail(25, -1) + 15), { mt, sign, rand }); scene.add(stand);
  const scenery = createScenery({ T, scene, gnd, glb: pit, asphalt: asD, aniso, rand, q: { people: [0.55, 0.8, 1][rich] } });
  const home = (i) => i < T.after + 14 || i > N - T.before - 8;   // die ganze Zielgerade bekommt Banden und Fangzaun
  // ein Reifenstapel an seine Lage aus der Physik (x, y, z = Schwerpunkt)
  const sM = new THREE.Matrix4(), sP = new THREE.Vector3(), sQ = new THREE.Quaternion(), sR = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1), sY = new THREE.Vector3(0, 1, 0);
  function stack(o, x, y, z, qx, qy, qz, qw) { sQ.set(qx, qy, qz, qw); sP.set(0, -0.44, 0).applyQuaternion(sQ); sP.x += x; sP.y += y; sP.z += z; sQ.multiply(sR.setFromAxisAngle(sY, o.s.r)); o.s.mesh.setMatrixAt(o.s.n, sM.compose(sP, sQ, s1)); o.s.mesh.instanceMatrix.needsUpdate = true; }
  /* ---------- Streckenrand: Reifenstapel, Fangzaun ---------- */
  {
    // Reifenstapel außen in den engen Kurven, vor der Leitplanke
    const prof = [new THREE.Vector2(0.12, 0)]; for (let k = 0; k < 4; k++) for (const [x, y] of [[0.26, 0.01], [0.32, 0.05], [0.32, 0.17], [0.26, 0.21]]) prof.push(new THREE.Vector2(x, k * 0.22 + y)); prof.push(new THREE.Vector2(0.12, 0.88)); const tyre = new THREE.LatheGeometry(prof, 12);
    [0x17181a, 0xb3201c, 0xd6d6d2].forEach((c, k) => { const by = new Map(), m = mt(c, 0.85); T.stacks.forEach((o) => { if (o.c !== k) return; const key = Math.floor(o.x / 120) + ',' + Math.floor(o.z / 120); if (!by.has(key)) by.set(key, []); by.get(key).push(o); }); for (const l of by.values()) { const h = new THREE.InstancedMesh(tyre, m, l.length); l.forEach((o, n) => { o.mesh = h; o.n = n; stack({ s: o }, o.x, o.y + 0.44, o.z, 0, 0, 0, 1); }); h.castShadow = h.receiveShadow = true; h.computeBoundingSphere(); h.boundingSphere.radius += 12; scene.add(h); } });
    // Fangzaun an Start/Ziel und in den Kurven
    const wc = document.createElement('canvas'); wc.width = wc.height = 64; const x = wc.getContext('2d'); x.strokeStyle = '#c9cdd0'; x.lineWidth = 3; for (const [a, b, c, d] of [[0, 32, 32, 0], [32, 0, 64, 32], [64, 32, 32, 64], [32, 64, 0, 32]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); } const wt = new THREE.CanvasTexture(wc); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.colorSpace = THREE.SRGBColorSpace; wt.anisotropy = aniso;
    const wire = shade(new THREE.MeshStandardMaterial({ map: wt, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, metalness: 0.6, roughness: 0.5 })), poles = []; for (const sd of [-1, 1]) for (let r = 0; r < N; r += 16) { const P = [], U = [], I = []; let n = 0; for (let i = r; i <= Math.min(N, r + 16); i++) { const k = i % N; if (!(home(k) || Math.abs(T.K[k]) > 0.011 && T.K[k] * sd < 0)) { n = 0; continue; } const a = sd * (T.rail(k, sd) + 0.95), y = T.surf(k, a); P.push(T.X[k] - T.TZ[k] * a, y + 0.6, T.Z[k] + T.TX[k] * a, T.X[k] - T.TZ[k] * a, y + 3.7, T.Z[k] + T.TX[k] * a); U.push(i * T.ds / 0.16, 0, i * T.ds / 0.16, 19); const o = P.length / 3; if (n++) I.push(o - 4, o - 2, o - 3, o - 2, o - 1, o - 3); if (i % 2 === 0 && i < r + 16) poles.push(new THREE.Matrix4().makeTranslation(P[P.length - 6], y + 1.85, P[P.length - 4])); } if (!I.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, wire); m.renderOrder = 1; scene.add(m); } inst(new THREE.CylinderGeometry(0.045, 0.045, 3.8, 6), post, poles, true, 220);
  }

  T.nearest = nearest;
  /* ---------- Fernschatten einmal rechnen ---------- */
  const farBytes = bake(renderer, scene, sun, new THREE.Box3(new THREE.Vector3(bx0 - 70, -12, bz0 - 70), new THREE.Vector3(bx1 + 70, 48, bz1 + 70)), opts.far || 4096);
  const v = new THREE.Vector3(); let nt = 0;
  function update(dt, cam, focus) { time.value += dt; follow(focus); scenery.update(dt, cam); stand.userData.lod(stand.position.distanceTo(cam.position)); if ((nt -= dt) < 0) { nt = 0.2; for (const [o, f] of small) o.visible = o.boundingSphere.center.distanceTo(cam.position) - o.boundingSphere.radius < f; for (const m of near) { const d = v.copy(m.geometry.boundingSphere.center).distanceTo(cam.position) - m.geometry.boundingSphere.radius; m.visible = d < m.userData.near; m.geometry.instanceCount = Math.ceil(m.userData.n * Math.min(1, (d < 38 ? 1 : d < 78 ? 1.12 - 0.5 * soften(20, 60, d - 18) : 0.62 - 0.32 * soften(60, 100, d - 18)))); } } }
  return { scene, sun, update, stack, trees: firs.length + firs2.length + leaves.length, plants: near.reduce((a, m) => a + m.userData.n, 0), farBytes };
}
const near = [];

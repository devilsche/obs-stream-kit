/* Race – alles, was steht. Hier der Kern, den jede Strecke nutzt: Himmel, Licht, Fahrbahn, Randsteine, Leitplanken, Bausteine für Bäume und Gras,
 * Tribüne, Streckenrand, Fernschatten. Was eine Strecke ausmacht (Boden, Pflanzen, Fernsicht, Bauten), steht in tracks/<id>-world.js und wird erst beim
 * Laden dieser Strecke geholt.
 *   createWorld(renderer, T, best, opts) → { scene, sun, SUN, update(dt, cam, focus), stack, eye() (Belichtung, 1 = Tageslicht), inside(p) (0…1 im Tunnel), trees, plants, farBytes }
 *   tracks/<id>-world.js: export const sky = { sun, warm, fog, density, light, power, env, dome, hdr, cap }, load({ tex, glb }) → Dateien, yard(T) → gnd(x, z), tube?(T) (Tunnel fürs Licht), build(kit) → { trees, box, stand, scenery, update?, eye?, inside? } */
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { HALF, KERB, blotGL } from './track.js';
import { createStand } from './stand.js';
import { createScenery } from './scenery.js';
import { open } from './billboards.js';
import { ready, setFolk } from './folk.js';
import { breathe } from './core.js';
import { WET, clouds, dull, foggy, overcast } from './overcast.js';
import { createRain } from './rain.js';
import { BEAMS, BEAMU, SNOWY, createBeams, dusk, glow, heavens, night, winter } from './hours.js';
import { TIME, WX } from './weather.js';
import { patch, haze, veil, shade, bake, link, FAR, FARLIT } from './shade.js';

const CH = 64, rand = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const soften = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, v3 = (a) => `vec3(${a.join(', ')})`;

// Nächster Streckenpunkt ohne Anhaltspunkt, genau wie beim Absuchen aller Punkte. Wer um d weiter weg ist als der beste Punkt bisher, kann die nächsten d Meter der Strecke
// überspringen; angefangen wird beim letzten Ergebnis, denn beim Bauen der Landschaft liegen aufeinanderfolgende Fragen meist dicht beieinander
export function finder({ X, Z, N }) {
  let step = 0, last = 0; for (let i = 1; i < N; i++) step = Math.max(step, Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1])); step *= 1.0001;
  return (x, z) => {
    let b = last, bd = (X[b] - x) ** 2 + (Z[b] - z) ** 2, bs = Math.sqrt(bd);
    for (let i = 0; i < N;) { const a = X[i] - x, c = Z[i] - z, d = a * a + c * c; if (d < bd || d === bd && i < b) { bd = d; b = i; bs = Math.sqrt(d); i++; } else i += Math.max(1, Math.floor((Math.sqrt(d) - bs) / step)); }
    return (last = b);
  };
}

// Was nie bewegt wird, rechnet seine Lage nicht in jedem Bild neu aus (das sind über tausend Netze)
export const fixed = (o) => { o.updateMatrix(); o.updateMatrixWorld(true); o.matrixAutoUpdate = false; return o; };

export async function createWorld(renderer, T, best, opts) {
  WX.wet = T.wet; WX.night = T.night;   // vor dem ersten Auto
  const look = await import(`./tracks/${T.base}-world.js`), grey = T.wet || T.fog || T.snow, hour = T.dusk || T.night, S = (T.wet ? overcast : T.fog ? foggy : T.dusk ? dusk : T.night ? night : T.snow ? winter : (s) => s)(look.sky), SUN = new THREE.Vector3(...S.sun).normalize(), FOG = new THREE.Color(...S.fog), WARM = S.warm.map((x) => String(x)).join(', ');
  patch(SUN, WARM, look.tube?.(T), T.wet ? look.mist : null); const idealQ = best.q, HAZE = haze(SUN, WARM), rich = opts.msaa > 2 ? 2 : opts.grass ? 1 : 0; try { await document.fonts.load('800 40px "DM Sans"'); } catch { /* Ersatzschrift */ }
  // Beim Aufbau wird zehntausendfach weit abseits gesucht: alle Punkte durchgehen ist dort viel schneller als die Feldsuche (gleiches Ergebnis)
  const nearest = T.nearest, near0 = finder(T); T.nearest = (x, z, hint) => hint >= 0 ? nearest(x, z, hint) : near0(x, z);
  const scene = new THREE.Scene(), tl = new THREE.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = async (u, srgb, rep = true) => { const t = await tl.loadAsync(u); t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const glb = (u) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(u);
  const guests = ready() ? null : glb('assets/folk.glb').then(setFolk).catch((e) => console.warn('Ohne Zuschauerfiguren:', e));   // dann stehen dort die einfachen Figuren
  const [guest, asD, asN, asR, sky, hdr, files] = await Promise.all([opts.early ? opts.early().catch((e) => { console.warn('Vorab-Auto:', e.message); return null; }) : null,
    tex('assets/textures/track/asphalt_track_diff_1k.jpg', 1), tex('assets/textures/track/asphalt_track_nor_gl_1k.jpg'), tex('assets/textures/track/asphalt_track_rough_1k.jpg'),
    grey ? clouds(S.tone) : hour ? heavens(S) : tex(S.dome, 1), grey ? dull(S.tone) : hour ? glow(S) : new HDRLoader().loadAsync(S.hdr), look.load({ tex, glb, aniso, rich })]);

  const step = async (k) => { if (opts.step) { opts.step(k); await breathe(0); } };   // Fortschritt für den Ladebalken, mit Luft zum Zeichnen
  await step(0);
  sky.generateMipmaps = false; sky.minFilter = THREE.LinearFilter;   // der Himmel liest nur die oberste Stufe

  /* Licht: die Sonne steckt als Richtungslicht in der Szene, im Umgebungsbild wird sie gekappt */
  { const d = hdr.image.data, max = THREE.DataUtils.toHalfFloat(S.cap); if (d instanceof Uint16Array) for (let i = 0; i < d.length; i++) if (d[i] > max && (i & 3) !== 3) d[i] = max; }
  hdr.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(hdr).texture; pm.dispose(); hdr.dispose();
  scene.environment = env; scene.environmentIntensity = S.env; scene.fog = new THREE.FogExp2(FOG, S.density);
  const sun = new THREE.DirectionalLight(S.light, S.power); sun.castShadow = true; sun.shadow.mapSize.set(opts.shadow, opts.shadow); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  let SR = 62; Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 10, far: 420 }); scene.add(sun, sun.target); const beams = T.night ? createBeams(scene, [2, 4, 6][rich]) : null, LAMP = T.night ? BEAMS : '', lampU = T.night ? BEAMU : {}, lampAt = (k) => (T.night ? `o += al / 3.14159 * beams(cameraPosition + (vec4(vV, 0.) * viewMatrix).xyz) * ${k};` : '');
  const sx = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN).normalize(), sy = new THREE.Vector3().crossVectors(SUN, sx);
  function follow(p, r = 62) {  // Schattenbereich in ganzen Schatten-Pixeln verschieben, sonst flimmern die Kanten; r = halbe Kantenlänge in Metern, kleiner = schärfer
    if (r !== SR) { SR = r; Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r }); sun.shadow.camera.updateProjectionMatrix(); }
    const u = 2 * SR / opts.shadow, a = Math.round(p.dot(sx) / u) * u, b = Math.round(p.dot(sy) / u) * u, c = p.dot(SUN);
    sun.target.position.set(0, 0, 0).addScaledVector(sx, a).addScaledVector(sy, b).addScaledVector(SUN, c); sun.position.copy(sun.target.position).addScaledVector(SUN, 200); link(sun); dome.position.copy(p);
  }
  // Shader schon jetzt in Auftrag geben: der Treiber baut sie nebenher, während hier noch gerechnet wird. Ziel und Licht müssen dabei stimmen, sonst
  // entstehen andere Fassungen als später im Bild (post.js rendert linear in einen Puffer). Jeder Aufruf nimmt nur, was neu dazugekommen ist
  const kt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), kc = new THREE.PerspectiveCamera(), kick = (o) => { veil(o, T.wet && look.mist); renderer.setRenderTarget(kt); try { renderer.compile(o, kc, scene); } finally { renderer.setRenderTarget(null); } };
  if (guest) kick(guest);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24, 0, Math.PI * 2, 0, Math.PI * 1200 / 2048), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { m: { value: sky }, f: { value: FOG } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .999999; }',
    fragmentShader: `varying vec3 d; uniform sampler2D m; uniform vec3 f; void main(){ vec3 n = normalize(d); vec2 u = vec2(atan(n.z, n.x) / 6.2831853 + .5, asin(clamp(n.y, -1., 1.)) / 3.14159265 + .5);
      vec3 c = textureGrad(m, vec2(u.x, (u.y - (1. - 1200./2048.)) / (1200./2048.)), vec2(0.), vec2(0.)).rgb; ${S.grade} vec2 az = normalize(n.xz), sa = normalize(vec2(${SUN.x}, ${SUN.z})); float hz = max(dot(az, sa), 0.); vec3 hf = mix(f, vec3(${WARM}), .62 * hz * hz * hz); ${S.disc}
      gl_FragColor = vec4(mix(hf, c, ${S.rise}), 1.); }`
  })); dome.renderOrder = 10;   // nach allem Undurchsichtigen, so wird nur gerechnet, was wirklich Himmel ist
   dome.frustumCulled = false; scene.add(dome);

  // Gelände, wie es gezeigt wird (eingeebnete Plätze an Boxen und Tribüne)
  const gnd = look.yard(T);

  /* ---------- Bänder entlang der Strecke ---------- */
  const N = T.N, rows = Math.ceil(N / CH);
  // Querlinie an Punkt i; liefert je Punkt [q, y-Zugabe]. attr a = (q, s, Ideallinie, Kies)
  function band(cross, mat, o = {}) {
    for (let r = 0; r < rows; r++) {
      const i0 = r * CH, i1 = Math.min(N, i0 + CH), P = [], A = [], I = []; let w = 0;
      // Schotter mit Relief: feines Netz wie in der Physik (T.fine); a.w = Höhe in dm (Loch −, Wall +) für den Shader
      let fine = false; if (o.fine && T.bump) for (let i = i0; i < i1; i++) fine ||= T.rough(i); if (fine) {
        const C = T.cols.filter((q) => q >= o.fine[0] && q <= o.fine[1]), S = T.sub; w = C.length; for (let n = 0; n <= (i1 - i0) * S; n++) { const i = i0 + Math.floor(n / S), f = n % S / S, k = i % N, m = (k + 1) % N; for (const q of C) { const p = T.fine(i, f, q), s = (i + f) * T.ds; P.push(...p); A.push(q, s, idealQ[k] * (1 - f) + idealQ[m] * f, T.loose(k) > 0 ? T.bump((k + f) * T.ds, q) * 10 : o.w ? 0 : T.gravel(k, q < 0 ? -1 : 1)); } }
        for (let i = 0; i < (i1 - i0) * S; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; I.push(a, b, c, b, d, c); }
      } else for (let i = i0; i <= i1; i++) { const k = i % N, c = cross(k); w = c.length; for (const [q, h] of c) { P.push(T.X[k] - T.TZ[k] * q, T.surf(k, q) + (h || 0), T.Z[k] + T.TX[k] * q); A.push(q, i * T.ds, idealQ[k], o.w ? o.w(k) : T.gravel(k, q < 0 ? -1 : 1)); } }
      if (!fine) for (let i = 0; i < i1 - i0; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; I.push(a, b, c, b, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals(); if (fine) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const x = n.getX(i) * 1.9, y = n.getY(i), z = n.getZ(i) * 1.9, l = Math.hypot(x, y, z); n.setXYZ(i, x / l, y / l, z / l); } }   // Relief im Licht betonen
     
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = !!o.cast; m.renderOrder = 1; scene.add(fixed(m));
    }
  }
  const time = { value: 0 };
  const PL = T.pools(), pond = PL && { value: Object.assign(new THREE.DataTexture(PL.data, PL.w, PL.h, THREE.RGFormat), { wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true }) };
  const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }${T.def.patches ? blotGL('blot', T.def.patches.list) : ''}`;
  // Material mit Texturen nach Weltkoordinaten und eigener Farbrechnung; body setzt vec3 col, float ro, vec3 nm
  // deep: Material für ferne Berge; body darf dann gWn (Weltnormale, w = Anteil) und gSh (Anteil Sonnenlicht) setzen und time lesen
  // Regen: gate = wie nass (GLSL). Fahrbahn und Randstein: vA = (q, s); Pfützen aus puddles.js, der Alphawert sagt post.js, wie stark sich die Umgebung spiegelt
  const DAMP = `{ vec4 pw = texture2D(pond, vec2(vA.y / ${T.length.toFixed(3)}, (vA.x / ${HALF.toFixed(2)} + 1.) * .5)); float wt = pw.g, n0 = vn(vW.xz * 1.7), edge = 1. - smoothstep(${(HALF - 0.25).toFixed(2)}, ${(HALF + 0.1).toFixed(2)}, abs(vA.x)), pd = smoothstep(.36, .60, pw.r + .22 * (n0 - .5)) * edge;
      float film = wt * (.50 + .24 * vn(vW.xz * .23) + .16 * vn(vec2(vA.y * .06, vA.x * 1.1))), run = wt * smoothstep(.55, .8, vn(vec2(vA.y * .9, vA.x * 2.6 - time * .5))) * smoothstep(40., 8., far) * .1; gWet = max(film * .62 + run, pd);
      col *= mix(1., .50, film); col = mix(col, col * vec3(.42, .43, .44), pd); ro = mix(ro, .30, film); ro = mix(ro, .03, pd); nm *= 1. - .55 * film; nm = mix(nm, vec3(0.), pd);
      if (far < 26.) nm.xy += ringe(vW.xz, time) * (.16 * pd + .035 * wt) * smoothstep(26., 9., far);
      // aufspritzende Tropfen, nur ganz nah
      if (far < 11.) { vec2 dc = floor(vW.xz * 7.), df = fract(vW.xz * 7.) - .5; float dt = time * 5. + h2(dc) * 9., fw = fwidth(vW.x) * 7.; col += vec3(.22) * wt * step(.975, h2(dc + floor(dt))) * smoothstep(.30 + fw, .08, length(df)) * (1. - fract(dt)) * smoothstep(11., 4., far); } }`;
  // torn = Fassung für herausgesprengte Stücke (crater-view.js): der Belag bleibt an der Platte kleben, rest = alter Ort der Ecke
  function ground(body, uni, { deep, damp, rest, ...o } = {}) {
    const body0 = body, uni0 = uni; let twin = null;
    if (T.wet) { if (!deep) body += damp ? DAMP : '\n { float wf = .8 + .2 * vn(vW.xz * .3); col *= mix(1., .66, wf); ro = mix(ro, ro * .62, wf); }'; if (damp) uni = { ...uni, pond }; }
    if (T.snow) { if (deep) body += ` { float up = clamp(mix(normalize((vec4(normalize(vNormal), 0.) * viewMatrix).xyz).y, gWn.y, gWn.w), 0., 1.); ${SNOWY(false)} }`; else body += damp ? SNOWY(true, T.length.toFixed(3), HALF.toFixed(2)) : ` { float up = normalize((vec4(normalize(vNormal), 0.) * viewMatrix).xyz).y; ${SNOWY(false)} }`; if (damp) uni = { ...uni, pond }; }
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o }); m.defines = { USE_UV: '' };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni, deep || damp && T.wet ? { time } : {});
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 a; varying vec4 vA; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = a; vW = ' + (rest ? 'rest;' : '(modelMatrix * vec4(position, 1.)).xyz;')); if (rest) s.vertexShader = s.vertexShader.replace('attribute vec4 a;', 'attribute vec4 a; attribute vec3 rest;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vA; varying vec3 vW; ${Object.keys(uni).map((k) => `uniform sampler2D ${k};`).join('')} ${NOISE} vec3 gCol; float gRo; vec3 gN;${deep ? ' uniform float time; vec4 gWn = vec4(0.); float gSh = 1.;' : damp && T.wet ? ` uniform float time; float gWet = 0.; ${WET}` : ''}`)
        .replace('#include <map_fragment>', `{ vec3 col = vec3(.5); float ro = 1.; vec3 nm = vec3(0., 0., 1.); float far = length(cameraPosition - vW); ${body}\n gCol = col; gRo = ro; gN = nm; } diffuseColor.rgb = gCol;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRo;')
        .replace('#include <normal_fragment_maps>', (deep ? 'normal = normalize(mix(normal, (viewMatrix * vec4(gWn.xyz, 0.)).xyz, gWn.w));\n' : '') + 'normal = normalize(normal + (viewMatrix * vec4(gN.x, 0., gN.y, 0.)).xyz);');
      if (damp && T.wet) s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 1. + .9 * gWet;');
      if (deep) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nreflectedLight.directDiffuse *= gSh; reflectedLight.directSpecular *= gSh;');
    };
    if (!rest) m.userData.torn = () => (twin ||= ground(body0, uni0, { deep, damp, rest: true, ...o }));
    m.customProgramCacheKey = () => (rest ? 'lose' : '') + (damp ? 'nass' : '') + body.length + body.slice(0, 40); return shade(m);
  }
  const more = look.road?.(files), moreK = look.kerb?.(files);   // Eigenes der Strecke obendrauf (Schotter, Sand auf dem Asphalt)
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
    vec3 n = texture2D(asN, u).xyz * 2. - 1.; nm = vec3(n.xy * .55 * (1. - .4 * lane) * smoothstep(90., 20., far), 0.);${more?.body || ''}`, { asD: { value: asD }, asN: { value: asN }, asR: { value: asR }, ...more?.uni }, { damp: true });
  const kerb = ground(`
    float s = vA.y, t = (abs(vA.x) - ${HALF}) / ${KERB}, p = s / 1.6, fw = fwidth(p) + .004; float k = clamp((abs(fract(p * .5) - .5) - .25) / fw + .5, 0., 1.); vec2 u = vW.xz / 1.4; float g = dot(texture2D(asD, u).rgb, vec3(.33)) * 3.;
    float n1 = vn(vW.xz * 2.1), n2 = vn(vec2(s * .35, t * 5.)), n3 = vn(vW.xz * 31.) * .6 + vn(vW.xz * 13.) * .4; col = mix(vec3(.56, .55, .515), vec3(.42, .04, .032), k) * (.66 + .36 * g);
    // abgeplatzte Farbe, Fugen der Betonsteine, Gummi längs überfahrener Bahnen (stärker, wo die Ideallinie nah ist), Erde außen
    col = mix(col, vec3(.27, .26, .24) * (.6 + g * .5), smoothstep(.66, .8, n3 * .6 + n1 * .5) * .6); float jt = abs(fract(p) - .5) * 1.6; col *= 1. - .45 * smoothstep(.79 - fwidth(s), .795, jt);
    float side = vA.x < 0. ? -1. : 1., use = smoothstep(4.2, 1.6, abs(vA.x - vA.z)); float rub = smoothstep(.4, .85, n2) * (1. - .7 * t) * (.35 + .65 * use); col = mix(col, vec3(.045, .043, .042), rub * .78); col = mix(col, vec3(.12, .105, .07), smoothstep(.7, 1.05, t + (n1 - .5) * .4) * .7); ro = mix(.7, .55, rub);
    nm = vec3((texture2D(asN, u).xy - .5) * .9, 0.) * smoothstep(60., 15., far); nm.xy += vec2(sin(s * 15.7) * .10) * smoothstep(40., 10., far);${moreK?.body || ''}`, { asD: { value: asD }, asN: { value: asN }, ...moreK?.uni }, { damp: true });
  const R = HALF, K = KERB, prof = [0, 0.05, 0.05 * Math.sin(Math.PI * 0.75), 0];
  band(() => [[-R, 0], [-4.2, 0], [-1.6, 0], [1.6, 0], [4.2, 0], [R, 0]], road, { fine: [-R, R], w: (k) => { let b = 0; for (let j = -10; j <= 10; j++) { const a = (k + j + N) % N, c = (a + 4) % N; b += Math.max(0, best.v[a] - best.v[c]) / 21; } return Math.min(1, b * 0.9); } });
  band(() => [[-R - K, -0.06], [-R - K * 0.8, 0], [-R - K * 0.4, 0], [-R, 0.004]], kerb, { fine: [-R - K, -R] }); band(() => [[R, 0.004], [R + K * 0.4, 0], [R + K * 0.8, 0], [R + K, -0.06]], kerb, { fine: [R, R + K] });
  const [bx0, bz0, bx1, bz1] = T.bounds, loc = {};

  /* ---------- Leitplanken ---------- */
  const steel = shade(new THREE.MeshStandardMaterial({ color: 0x9aa0a4, metalness: 0.85, roughness: 0.42, side: THREE.DoubleSide })), post = shade(new THREE.MeshStandardMaterial({ color: 0x6d7276, metalness: 0.7, roughness: 0.6 }));
  const W = [[0.05, 0.42], [-0.03, 0.46], [-0.03, 0.54], [0.05, 0.58], [0.05, 0.62], [-0.03, 0.66], [-0.03, 0.74], [0.05, 0.78]], pm4 = [];
  for (const sd of [-1, 1]) for (let r = 0; r < rows; r++) {
    const i0 = r * CH, i1 = Math.min(N, i0 + CH), P = [], I = [];
    for (let i = i0; i <= i1; i++) { const k = i % N, q = T.rail(k, sd); for (const up of [0, 0.42]) for (const [d, y] of W) { const e = sd * (q + d); P.push(T.X[k] - T.TZ[k] * e, T.surf(k, e) + y + up, T.Z[k] + T.TX[k] * e); }
      if (i % 2 === 0 && i < i1 && !T.wall(k, sd)) { const e = sd * (q + 0.14), m = new THREE.Matrix4().makeRotationY(Math.atan2(T.TX[k], T.TZ[k])); m.setPosition(T.X[k] - T.TZ[k] * e, T.surf(k, e) + 0.55, T.Z[k] + T.TX[k] * e); pm4.push(m); } }
    for (let i = 0; i < i1 - i0; i++) if (!T.wall(i0 + i, sd)) for (const o of [0, 8]) for (let j = 0; j < 7; j++) { const a = i * 16 + o + j, c = a + 16; I.push(a, a + 1, c, a + 1, c + 1, c); }
    if (!I.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, steel); m.castShadow = m.receiveShadow = true; scene.add(fixed(m));
  }
  const seen = open(T, look.ADS);   // Sicht auf die Reklametafeln frei halten
  const small = [];   // Kleinzeug: ab dieser Entfernung weglassen
  function inst(geo, mat, list, cast = true, cell = 160, far = 0) {   // Instanzen nach Feldern gruppiert, damit die Kamera ganze Felder auslassen kann
    const by = new Map(); for (const m of list) { if (cast && !seen(m.elements[12], m.elements[14])) continue; const k = Math.floor(m.elements[12] / cell) + ',' + Math.floor(m.elements[14] / cell); if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
    for (const l of by.values()) { const o = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((m, i) => o.setMatrixAt(i, m)); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); scene.add(fixed(o)); if (far) small.push([o, far]); }
  }
  inst(new THREE.BoxGeometry(0.09, 1.35, 0.12), post, pm4);

  /* ---------- Bäume: Bilder aus acht Richtungen, zur Kamera gedreht ---------- */
  const soft = opts.msaa > 0;
  function trees(map, nmap, list, w, h, foot, tint, up = 0) {   // up: Schattenprobe höher ansetzen (kleine Büsche liegen sonst in der groben Fernkarte im Boden)
      // list: [x, y, z, Größe, Drehung, Helligkeit]
    const by = new Map(), cell = 200; for (const t of list) { if (!seen(t[0], t[2])) continue; const k = Math.floor(t[0] / cell) + ',' + Math.floor(t[2] / cell); if (!by.has(k)) by.set(k, []); by.get(k).push(t); }
    const VERT = (sun) => `attribute vec4 t; attribute vec2 r; varying vec2 vU, vU2, vT; varying float vL, vM, vD, vY, vS, vF; varying vec3 vV; uniform float time; ${sun ? '' : FARLIT}
      void main(){ vec3 c = t.xyz; vec3 e = ${sun ? `c + vec3(${SUN.x}, ${SUN.y}, ${SUN.z}) * 100.` : 'cameraPosition'}; vec2 d = normalize(e.xz - c.xz); vec3 side = vec3(d.y, 0., -d.x);
        // zwei benachbarte Ansichten überblenden (kein Umspringen beim Vorbeifahren), jeder zweite Baum gespiegelt
        vec2 z = fract(sin(vec2(dot(c.xz, vec2(12.9898, 78.233)), dot(c.xz, vec2(39.35, 11.13)))) * 43758.5453); vF = z.x * 7. - floor(z.x * 7.) > .5 ? -1. : 1.; float an = (atan(d.x, d.y) + r.x) / 6.2831853 * 8. * vF, k0 = floor(an); vM = smoothstep(.32, .68, an - k0); float k = mod(k0 + 16., 8.), k1 = mod(k0 + 17., 8.); vec2 cu = vec2(vF < 0. ? 1. - uv.x : uv.x, uv.y); vU = (vec2(mod(k, 4.), 1. - floor(k / 4.)) + cu) / vec2(4., 2.); vU2 = (vec2(mod(k1, 4.), 1. - floor(k1 / 4.)) + cu) / vec2(4., 2.);
        float sway = sin(time * 1.3 + r.x * 7. + c.x * .1) * .012 * uv.y * uv.y; vec3 p = c + side * ((uv.x - .5) * ${w.toFixed(2)} + sway * 6.) * t.w * (.86 + .28 * z.x) + vec3(0., (uv.y - ${foot.toFixed(3)}) * ${h.toFixed(2)} * t.w * (.9 + .22 * z.y), 0.); vL = r.y; vY = uv.y; vT = z; ${sun ? 'vS = 1.;' : `vS = farLit(c + vec3(0., ${(h * 0.72).toFixed(2)} * t.w + ${up.toFixed(2)}, 0.) + vec3(${SUN.x}, ${SUN.y}, ${SUN.z}) * ${(w * 0.75).toFixed(2)} * t.w);`}
        vec4 mv = viewMatrix * vec4(p, 1.); vD = -mv.z; vV = mv.xyz; gl_Position = projectionMatrix * mv; }`;
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: soft, uniforms: { ...lampU, farMap: FAR.farMap, farM: FAR.farM, m: { value: map }, n: { value: nmap }, f: { value: FOG }, time, ts: { value: new THREE.Vector2(map.image.width, map.image.height) } }, vertexShader: VERT(false),
      fragmentShader: `uniform sampler2D m, n; uniform vec3 f; uniform vec2 ts; varying vec2 vU, vU2, vT; varying float vL, vM, vD, vY, vS, vF; varying vec3 vV; ${LAMP}${HAZE}
        void main(){ vec2 gx = dFdx(vU), gy = dFdy(vU); vec4 c1 = vec4(0.), c2 = vec4(0.); if (vM < .99) c1 = textureGrad(m, vU, gx, gy); if (vM > .01) c2 = textureGrad(m, vU2, gx, gy); vec4 c = vec4(mix(c1.rgb * c1.a, c2.rgb * c2.a, vM) / max(mix(c1.a, c2.a, vM), .001), mix(c1.a, c2.a, vM)); if (vM > .01 && vM < .99) c.a = max(c.a, min(1., max(c1.a * (1. - vM), c2.a * vM) * 1.7)); vec2 dx = dFdx(vU * ts), dy = dFdy(vU * ts); float lod = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)))); float ca = c.a * (1. + lod * .2); ${soft ? 'ca = clamp((ca - .5) / max(fwidth(ca), .08) + .5, 0., 1.); if (ca < .06) discard;' : 'if (ca < .5) discard;'}
          vec3 k = textureGrad(n, vM < .5 ? vU : vU2, gx, gy).xyz * 2. - 1.; k.x *= vF; vec3 s = normalize((viewMatrix * vec4(${SUN.x}, ${SUN.y}, ${SUN.z}, 0.)).xyz); vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
          float d = clamp(dot(normalize(k), s) * .6 + .4, 0., 1.), au = .5 + .5 * dot(k, up), oc = mix(.45, 1., smoothstep(.05, .8, vY)); vec3 al = c.rgb * vec3(${tint}) * vL * mix(vec3(1.16, 1.02, .72), vec3(.86, 1.02, 1.12), vT.y) * mix(.92, 1.12, vT.x); ${T.snow ? 'al = mix(al, vec3(.74, .80, .88), smoothstep(.02, .55, dot(k, up) + .35 * (c.g - .25) + .18 * (vT.x - .5)) * .88);' : ''}
          vec3 o = al / 3.14159 * (${v3(S.leaf[0])} * d * oc * mix(.25, 1., vS) + ${v3(S.leaf[1])} * (.45 + .55 * au) * oc) + al * vec3(.18, .2, .05) * pow(max(dot(-s, vec3(0., 0., 1.)), 0.), 2.)${T.night ? ' * .01' : ''}; ${lampAt('oc')}
          float fo = 1. - exp(-vD * vD * ${(S.density ** 2).toExponential(4)}); gl_FragColor = vec4(mix(o, haze(f, vV), fo), ${soft ? 'ca' : '1.'}); }` });
    const dep = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { m: { value: map }, time }, vertexShader: VERT(true), fragmentShader: 'uniform sampler2D m; varying vec2 vU, vU2; varying float vM; void main(){ if (texture2D(m, vM < .5 ? vU : vU2).a < .4) discard; gl_FragColor = vec4(gl_FragCoord.z); }' });
    for (const l of by.values()) {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = l.length;
      const a = new Float32Array(l.length * 4), b = new Float32Array(l.length * 2), box = new THREE.Box3(); l.forEach((t, i) => { a.set([t[0], t[1], t[2], t[3]], i * 4); b.set([t[4], t[5]], i * 2); box.expandByPoint(new THREE.Vector3(t[0], t[1] + h * t[3] * 0.5, t[2])); });
      g.setAttribute('t', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('r', new THREE.InstancedBufferAttribute(b, 2)); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += h * 1.6;
      const o = new THREE.Mesh(g, mat); o.customDepthMaterial = dep; o.castShadow = true; o.renderOrder = 2; scene.add(fixed(o));   // Reihenfolge: Bauten und Autos, Boden, dann Wald; was verdeckt ist, wird nicht erst teuer gerechnet (rund 5 ms auf kleiner Grafik)
    }
  }

  /* ---------- Gras und Kraut: gekreuzte Karten aus einem Atlas (4 × 2 Felder) ---------- */
  function cards(map, RW, far) {
    const P = [], U = [], B = []; for (let q = 0; q < 2; q++) { const c = q ? 0 : 0.5, s2 = q ? 0.5 : 0; P.push(-c, 0, -s2, c, 0, s2, -c, 1, -s2, c, 1, s2); U.push(0, 0, 1, 0, 0, 1, 1, 1); const o = q * 4; B.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const pa = new THREE.Float32BufferAttribute(P, 3), ua = new THREE.Float32BufferAttribute(U, 2), near2 = { value: far };
    // t = Ort + Zufall, k = Feld im Atlas, Breite, Höhe, Helligkeit
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: soft, uniforms: { ...lampU, farMap: FAR.farMap, farM: FAR.farM, m: { value: map }, time, f: { value: FOG }, R: near2 },
      vertexShader: `attribute vec4 t, k; varying vec2 vU; varying vec3 vV; varying float vH, vD, vS, vB, vR; uniform float time, R; ${FARLIT}
        void main(){ float a = t.w * 6.2831, d = distance(cameraPosition, t.xyz), kx = floor(k.x), rk = fract(k.x), lim = d < 60. ? mix(1.12, .62, smoothstep(20., 60., d)) : mix(.62, .3, smoothstep(60., 100., d)); vec3 p = position; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz * k.y * (1. + .9 * smoothstep(18., 65., d)); float gr = 1. - smoothstep(R * .62, R * (.72 + .28 * fract(t.w * 7.)), d); gr *= 1. - smoothstep(lim - .12, lim, rk); p.y *= k.z * gr; float ln = t.w * 91.; p.xz += vec2(cos(ln), sin(ln)) * uv.y * k.z * gr * (.18 + .5 * fract(t.w * 31.)); float sw = (sin(time * 1.9 + t.x * .35 + t.z * .2) + .5 * sin(time * 4.3 + t.x)) * .05 * k.z; p.x += sw * uv.y; p.z += sw * .6 * uv.y;
          vH = uv.y; vU = (vec2(mod(kx, 4.), 1. - floor(kx / 4.)) + vec2(uv.x * .98 + .01, uv.y * .985 + .008)) / vec2(4., 2.); vS = farLit(t.xyz + vec3(0., .25, 0.)); vB = k.w; vR = fract(t.w * 13.); vec4 mv = viewMatrix * vec4(t.xyz + p, 1.); vD = -mv.z; vV = mv.xyz; gl_Position = gr <= .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D m; uniform vec3 f; varying vec2 vU; varying vec3 vV; varying float vH, vD, vS, vB, vR; ${LAMP}${HAZE} void main(){ vec4 c = texture2D(m, vU); { float bl = fract(sin(floor(vU.x * 300.) * 12.9898 + floor(vR * 97.)) * 43758.5453) * .26; c.a *= smoothstep(bl - .03, bl + .05, vH); }   // Halme beginnen verschieden hoch, sonst zeichnet sich die Unterkante als Linie ab
          vec2 q = fwidth(vU) * vec2(2048., 1024.); float ca = c.a * (1. + .13 * max(0., log2(max(q.x, q.y)))); ${soft ? 'ca = clamp((ca - .42) / max(fwidth(ca), .1) + .5, 0., 1.); if (ca < .06) discard;' : 'if (ca < .42) discard;'}
          vec3 al = ${S.dry ? `mix(vec3(dot(c.rgb, vec3(.3, .59, .11))), c.rgb, ${S.dry})` : 'c.rgb'} * mix(${v3(S.blade[2])}, ${v3(S.blade[3])}, vR) * vB; float ao = mix(.62, 1.08, smoothstep(0., .6, vH)); vec3 s = (viewMatrix * vec4(${SUN.x}, ${SUN.y}, ${SUN.z}, 0.)).xyz; float back = pow(max(-s.z, 0.), 3.); vec3 o = al / 3.14159 * (${v3(S.blade[0])} * vS * (.72 + .55 * back) + ${v3(S.blade[1])}) * ao; ${lampAt('ao')} gl_FragColor = vec4(mix(o, haze(f, vV), 1. - exp(-vD * vD * ${(S.density ** 2).toExponential(4)})), ${soft ? 'ca' : '1.'}); }` });
    // l = Liste [x, y, z, Zufall, Feld, Breite, Höhe, Helligkeit]; je Aufruf ein Netz
    return (l, rnd) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      const g = new THREE.InstancedBufferGeometry(), A = new Float32Array(l.length * 4), K4 = new Float32Array(l.length * 4), bx = new THREE.Box3(), v = new THREE.Vector3(); l.forEach((x, i) => { A.set(x.slice(0, 4), i * 4); K4.set(x.slice(4), i * 4); K4[i * 4] += i / l.length * 0.98;   // Nachkommateil = Rang: entfernte Büschel wachsen einzeln heraus statt schlagartig
        bx.expandByPoint(v.set(x[0], x[1], x[2])); }); g.setAttribute('position', pa); g.setAttribute('uv', ua); g.setIndex(B); g.instanceCount = l.length; g.setAttribute('t', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('k', new THREE.InstancedBufferAttribute(K4, 4)); g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 2;
      const m = new THREE.Mesh(g, mat); m.userData = { near: far, n: l.length }; scene.add(fixed(m)); near.push(m); };
  }

  const mt = (c, r, m = 0, o) => shade(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o }));
  function sign(text, w, h, bg, fg) { const c = document.createElement('canvas'); c.width = w > h * 2 ? 1024 : 256; c.height = Math.round(c.width * h / w); const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = fg; x.font = `800 ${c.height * 0.62}px "DM Sans", Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, c.width / 2, c.height * 0.53, c.width * 0.94); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return shade(new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 })); }
  const near = [], home = (i) => i < T.after + 14 || i > N - T.before - 8;   // die ganze Zielgerade bekommt Banden und Fangzaun
  const kit = { wet: T.wet, hour: S.hour, sky2: S, THREE, renderer, T, N, CH, rows, scene, opts, rich, soft, time, best, files, tex, aniso, sky, SUN, FOG, HAZE, WARM, NOISE, FAR, FARLIT, asD, asN, asR, steel, post, loc, gnd, home, rand, soften, shade, fixed, band, ground, inst, trees, cards, mt, sign, near, small };
  kick(scene); await step(0.15); const own = await look.build(kit); kick(scene); await step(0.65);

  /* ---------- Tribüne; alles Übrige am Streckenrand steht in scenery.js ---------- */
  await guests;
  const stand = createStand(T, own.stand.i, own.stand.q, { mt, sign, rand, title: own.stand.title, tone: own.stand.tone }); scene.add(stand);
  await step(0.72); const scenery = await createScenery({ T, scene, gnd, asphalt: asD, aniso, rand, q: { people: [0.55, 0.8, 1][rich] }, plan: own.scenery, kit });
  await step(0.88);
  // ein Reifenstapel an seine Lage aus der Physik (x, y, z = Schwerpunkt)
  const sM = new THREE.Matrix4(), sP = new THREE.Vector3(), sQ = new THREE.Quaternion(), sR = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1), sY = new THREE.Vector3(0, 1, 0);
  function stack(o, x, y, z, qx, qy, qz, qw) { sQ.set(qx, qy, qz, qw); sP.set(0, -0.44, 0).applyQuaternion(sQ); sP.x += x; sP.y += y; sP.z += z; sQ.multiply(sR.setFromAxisAngle(sY, o.s.r)); o.s.mesh.setMatrixAt(o.s.n, sM.compose(sP, sQ, s1)); o.s.mesh.instanceMatrix.needsUpdate = true; }
  /* ---------- Streckenrand: Reifenstapel, Fangzaun ---------- */
  {
    // Reifenstapel außen in den engen Kurven, vor der Leitplanke
    const prof = [new THREE.Vector2(0.12, 0)]; for (let k = 0; k < 4; k++) for (const [x, y] of [[0.26, 0.01], [0.32, 0.05], [0.32, 0.17], [0.26, 0.21]]) prof.push(new THREE.Vector2(x, k * 0.22 + y)); prof.push(new THREE.Vector2(0.12, 0.88)); const tyre = new THREE.LatheGeometry(prof, 12);
    [0x17181a, 0xb3201c, 0xd6d6d2].forEach((c, k) => { const by = new Map(), m = mt(c, 0.85); T.stacks.forEach((o) => { if (o.c !== k) return; const key = Math.floor(o.x / 120) + ',' + Math.floor(o.z / 120); if (!by.has(key)) by.set(key, []); by.get(key).push(o); }); for (const l of by.values()) { const h = new THREE.InstancedMesh(tyre, m, l.length); l.forEach((o, n) => { o.mesh = h; o.n = n; stack({ s: o }, o.x, o.y + 0.44, o.z, 0, 0, 0, 1); }); h.castShadow = h.receiveShadow = true; h.computeBoundingSphere(); h.boundingSphere.radius += 12; scene.add(fixed(h)); } });
    // Fangzaun an Start/Ziel und in den Kurven
    const wc = document.createElement('canvas'); wc.width = wc.height = 64; const x = wc.getContext('2d'); x.strokeStyle = '#c9cdd0'; x.lineWidth = 3; for (const [a, b, c, d] of [[0, 32, 32, 0], [32, 0, 64, 32], [64, 32, 32, 64], [32, 64, 0, 32]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); } const wt = new THREE.CanvasTexture(wc); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.colorSpace = THREE.SRGBColorSpace; wt.anisotropy = aniso;
    const wire = shade(new THREE.MeshStandardMaterial({ map: wt, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, metalness: 0.6, roughness: 0.5 })), poles = []; for (const sd of [-1, 1]) for (let r = 0; r < N; r += 16) { const P = [], U = [], I = []; let n = 0; for (let i = r; i <= Math.min(N, r + 16); i++) { const k = i % N; if (T.under(k) || !(home(k) || !T.def.wild && Math.abs(T.K[k]) > 0.011 && T.K[k] * sd < 0)) { n = 0; continue; } const a = sd * (T.rail(k, sd) + 0.95), y = T.surf(k, a); P.push(T.X[k] - T.TZ[k] * a, y + 0.6, T.Z[k] + T.TX[k] * a, T.X[k] - T.TZ[k] * a, y + 3.7, T.Z[k] + T.TX[k] * a); U.push(i * T.ds / 0.16, 0, i * T.ds / 0.16, 19); const o = P.length / 3; if (n++) I.push(o - 4, o - 2, o - 3, o - 2, o - 1, o - 3); if (i % 2 === 0 && i < r + 16) poles.push(new THREE.Matrix4().makeTranslation(P[P.length - 6], y + 1.85, P[P.length - 4])); } if (!I.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, wire); m.renderOrder = 1; scene.add(fixed(m)); } inst(new THREE.CylinderGeometry(0.045, 0.045, 3.8, 6), post, poles, true, 220);
  }

  T.nearest = nearest;
  kick(scene); kt.dispose();
  /* ---------- Fernschatten einmal rechnen ---------- */
  // Erst kurz vor dem ersten Bild (post.js warm), wenn alle Shader fertig sind: hier würde der Aufruf hinter der ganzen Warteschlange stehen und die Seite sekundenlang
  // anhalten. Bis dahin dazugekommene Autos und Effekte gehören nicht in den festen Schatten
  const far = opts.far || 4096, farBytes = far * far * 4, land = new Set(scene.children); scene.userData.finish = () => {
    delete scene.userData.finish; const off = scene.children.filter((o) => !land.has(o) && o.visible), at = [sun.position.clone(), sun.target.position.clone()]; off.forEach((o) => { o.visible = false; });
    bake(renderer, scene, sun, new THREE.Box3(new THREE.Vector3(bx0 - 70, own.box[0], bz0 - 70), new THREE.Vector3(bx1 + 70, own.box[1], bz1 + 70)), far); own.after?.(renderer);   // was das fertige Bild der Landschaft braucht (Spiegelung im See)
    off.forEach((o) => { o.visible = true; }); sun.position.copy(at[0]); sun.target.position.copy(at[1]); link(sun);
  };
  const v = new THREE.Vector3(), rain = T.wet || T.snow ? createRain({ T, scene, rich, tone: S.tone, snow: T.snow }) : null; let nt = 0;
  function update(dt, cam, focus, reach) { time.value += dt; TIME.value = time.value; follow(focus, reach); rain?.update(dt, cam, T.tunnel ? own.inside?.(cam.position) || 0 : 0); scenery.update(dt, cam); own.update?.(dt, cam); stand.userData.lod(stand.position.distanceTo(cam.position), cam.position); if ((nt -= dt) < 0) { nt = 0.2; for (const [o, f] of small) o.visible = o.boundingSphere.center.distanceTo(cam.position) - o.boundingSphere.radius < f; for (const m of near) { const d = v.copy(m.geometry.boundingSphere.center).distanceTo(cam.position) - m.geometry.boundingSphere.radius; m.visible = d < m.userData.near; m.geometry.instanceCount = Math.ceil(m.userData.n * Math.min(1, (d < 38 ? 1 : d < 78 ? 1.12 - 0.5 * soften(20, 60, d - 18) : 0.62 - 0.32 * soften(60, 100, d - 18)))); } } }
  // Flugzeug, Kisten und Redzone der PUBG-Klasse: „Dustline“ hat sie schon in ihrer Schau, sonst entstehen sie beim ersten solchen Rennen
  let show = own.show; async function airdrop() {
    if (show) return; const [{ createShow }, { mergeGeometries }, { cargo }, box] = await Promise.all([import('./tracks/dustline-show.js'), import('three/addons/utils/BufferGeometryUtils.js'), import('./tracks/village.js'), glb('models/village.glb').catch((e) => { console.warn('Einfache Kisten:', e); return null; })]); if (show) return;
    show = createShow({ T, scene, gnd, cargo: cargo(box, shade), merge: mergeGeometries, SUN, plain: true, mat: shade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })), flat: shade(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })) }); show.prime();
  }
  show?.prime?.(); veil(scene, T.wet && look.mist);
  return { scene, sun, SUN, wet: T.wet, hour: S.hour, beams: (cars, cam, show) => beams?.set(cars, cam, show), ads: scenery.ads, get life() { return own.life; }, air: S.air && { ...S.air, sun: SUN, fog: FOG, warm: S.warm.map(Number) }, bloom: S.bloom, update, stack, airdrop, eye: own.eye || (() => 1), inside: own.inside || (() => 0), get show() { return show; }, get homes() { return own.homes; }, trees: own.trees, plants: near.reduce((a, m) => a + m.userData.n, 0), farBytes };
}

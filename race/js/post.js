/* Race – Bildnachbearbeitung in einem festen Satz Puffer: Szene (HDR, MSAA) → Bewegungsunschärfe → Leuchten → Tonwerte.
 * Die Unschärfe kennt die Bewegung der Kamera und die jedes Autos: das eigene Auto bleibt scharf, die Straße zieht. Räder werden nach ihrer Lage
 * erkannt (sie reichen unter die Karosserie, sonst verwischt ihr unterer Rand mit der Straße) und verwischen auf ihrer Kreisbahn. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FAR, FARLIT } from './shade.js';
import { linked } from './linkage.js';
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', MAX = 6, WH = 6, STORM_R = '230., 95., 210.';   // Halbachsen wie STORM in tracks/dustline-show.js: quer, hoch, längs

// Warten, bis der Treiber alle bestellten Shader fertig hat, ohne die Seite anzuhalten: jede andere Anfrage an die Grafikkarte (Größe ändern, zeichnen) stünde so lange still
export async function settle(R, max = 20000, tell = null) { const t = performance.now(), open = () => R.info.programs.reduce((n, p) => n + !p.isReady(), 0), all = tell ? open() : 0; for (let n; (n = open()) && performance.now() - t < max;) { if (tell) tell(1 - n / Math.max(all, n)); await new Promise((r) => setTimeout(r, 25)); } }

export function createPost(R, opts) {
  const HF = THREE.HalfFloatType; let w = 0, h = 0, rt, mb;
  const box = { r: Array.from({ length: MAX }, () => new THREE.Vector4(2, 2, -2, -2)), c: [], b: [], i: [], p: [], m: [], wc: [], wa: [], wt: new Array(MAX).fill(0), wo: Array.from({ length: MAX }, () => new THREE.Vector2()) }; for (let k = 0; k < MAX * WH; k++) { box.wc.push(new THREE.Vector4()); box.wa.push(new THREE.Vector4()); } for (let k = 0; k < MAX; k++) box.m.push(new THREE.Matrix4()); for (let k = 0; k < MAX; k++) { box.c.push(new THREE.Vector3()); box.b.push(new THREE.Vector3()); box.i.push(new THREE.Matrix4()); box.p.push(new THREE.Matrix4()); }
  const blur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { S: opts.blurSamples }, uniforms: { t: { value: null }, d: { value: null }, iVP: { value: new THREE.Matrix4() }, pVP: { value: new THREE.Matrix4() }, n: { value: 0 }, rc: { value: box.r }, bc: { value: box.c }, bb: { value: box.b }, bi: { value: box.i }, bp: { value: box.p }, bm: { value: box.m }, wc: { value: box.wc }, wa: { value: box.wa }, wt: { value: box.wt }, wo: { value: box.wo }, ck: { value: 0 }, amt: { value: 1 }, asp: { value: 1 }, fr: { value: 0 }, eyeP: { value: new THREE.Vector3() }, sk: { value: new THREE.Vector4() }, sc: { value: new THREE.Vector3() }, st: { value: new THREE.Vector3(0, 0, 1) }, ray: { value: null }, mi: { value: new THREE.Vector4() }, mc: { value: new THREE.Vector3() }, ms: { value: new THREE.Vector3() }, sunD: { value: new THREE.Vector3(0, 1, 0) }, cVP: { value: new THREE.Matrix4() } }, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform sampler2D ray; uniform vec4 mi; uniform vec3 mc, ms, sunD; uniform vec3 eyeP, sc, st; uniform vec4 sk; uniform sampler2D t, d; uniform mat4 iVP, pVP, bi[${MAX}], bp[${MAX}], bm[${MAX}]; uniform vec4 wc[${MAX * WH}], wa[${MAX * WH}]; uniform vec4 rc[${MAX}]; uniform vec3 bc[${MAX}], bb[${MAX}]; uniform float wt[${MAX}], ck; uniform vec2 wo[${MAX}]; uniform int n; uniform float amt, asp, fr;
      vec3 world(vec2 u){ float z = texture2D(d, u).r; vec4 p = iVP * vec4(vec3(u, z) * 2. - 1., 1.); return p.xyz / p.w; }
      // Räder (außen knapp, da sitzt der Kotflügel; innen weiter, damit der Blick durch die Felge dazugehört): wc = Mitte und Halbmesser, wa = Achse (x, z), halbe Breite, Drehwinkel des Bildes
      // wo = äußerste Kante der Räder und wie weit „hinter der Felge“ noch zum Rad zählt (bei freistehenden Rädern fast nichts, dort sitzen Federn und Lenker); ck = Cockpit: das eigene Auto (Nummer 0) bleibt scharf
      bool on(vec4 c, vec4 w, vec3 l, float deep){ vec3 q = l - c.xyz; if (dot(q.yz, q.yz) > c.w * c.w * 1.1) return false; vec3 a = vec3(w.x, 0., w.y); float x = dot(q, a), o = c.x < 0. ? -x : x; return o < w.z + .008 && o > -w.z - deep && length(q - a * x) < c.w + .004; }
      int wheel(int k, vec3 l){ if (l.y > wt[k]) return -1; for (int j = k * ${WH}; j < (k + 1) * ${WH}; j++) { if (wc[j].w <= 0.) break; if (on(wc[j], wa[j], l, wo[k].y)) return j; } return -1; }
      int who(vec3 p, out vec3 l){ for (int k = 0; k < ${MAX}; k++) { if (k >= n) break; l = (bi[k] * vec4(p, 1.)).xyz; vec3 q = l - bc[k]; if (abs(q.x) > max(bb[k].x, wo[k].x) || abs(q.z) > bb[k].z || q.y > bb[k].y || q.y < -bb[k].y - .6) continue; if (q.y > -bb[k].y && abs(q.x) < bb[k].x) return k; if (wheel(k, l) >= 0) return k; } return -1; }
      // rc = Rechteck jedes Autos im Bild: wer in keinem liegt, gehört zu keinem Auto und spart die ganze Suche
      bool near1(vec2 u){ for (int k = 0; k < ${MAX}; k++) { if (k >= n) break; if (all(greaterThanEqual(u, rc[k].xy)) && all(lessThanEqual(u, rc[k].zw))) return true; } return false; }
      // Sandsturm (Strecke „Dustline“): Staubkörper als Ellipsoid, Weg des Sehstrahls darin bis zur Szene; der Staub kreist um die senkrechte Achse durch die Mitte und steigt dabei; sk = Stärke, Zeit, –, –
      float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
      // Luft (Strecken mit „air“): Dunst nimmt mit der Höhe ab, Strahlen kommen fertig aus dem kleinen Bild ray; mi = Dichte, Grund, Höhe, an
      vec3 airy(vec3 c, vec3 p){
        #ifdef AIR
        vec3 r = p - eyeP; float len = length(r); r /= len; len = min(len, 2600.); float k = r.y / mi.z; k = abs(k) < 1e-5 ? 1e-5 : k; float m = 1. - exp(-mi.x * exp(-max(eyeP.y - mi.y, 0.) / mi.z) * (1. - exp(-clamp(k * len, -8., 30.))) / k); c = mix(c, mix(mc, ms, pow(max(dot(r, sunD), 0.), 5.) * .7), clamp(m, 0., .8) * mi.w); c += texture2D(ray, v).rgb * mi.w;
        #endif
        return c; }
      vec3 storm(vec3 c, vec3 p){ c = airy(c, p); if (sk.x < .01) return c; vec3 r = p - eyeP; float len = length(r); r /= len; vec3 sd = vec3(st.z, 0., -st.x), R = vec3(${STORM_R}), o = eyeP - sc, a = vec3(dot(o, sd), o.y, dot(o, st)) / R, b = vec3(dot(r, sd), r.y, dot(r, st)) / R; float A = dot(b, b), B = dot(a, b), C = dot(a, a) - 1., D = B * B - A * C; if (D <= 0.) return c; D = sqrt(D); float t0 = max(0., (-B - D) / A), t1 = min(len, (-B + D) / A); if (t1 <= t0) return c;
        float dl = min(t1 - t0, 190.) / 7., j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453), tr = 1.; vec3 s = vec3(0.);
        for (int k = 0; k < 7; k++) { float z = t0 + (float(k) + j) * dl; vec3 w = eyeP + r * z, e = a + b * z; float out1 = 1. - dot(e, e); vec3 g = w - sc; float an = sk.y * .085; vec3 m = vec3(g.x * cos(an) - g.z * sin(an), g.y - sk.y * 3.2, g.x * sin(an) + g.z * cos(an)) * .017; float n = n3(m) * .55 + n3(m * 2.3 + 5.) * .28 + n3(m * 5.1 + 9.) * .17, de = smoothstep(0., .34, out1 + (n - .62) * .85) * (.35 + 1.1 * n) * .034, q = 1. - exp(-de * dl); vec3 col = mix(vec3(.15, .072, .034), vec3(.66, .38, .19), clamp(e.y * .75 + n * 1.5 - .52, 0., 1.)); s += tr * q * col; tr *= 1. - q; }
        return mix(c, c * tr + s, sk.x); }
      // Nasse Fahrbahn (Alphawert 1…1,9 aus world.js): der gespiegelte Sehstrahl sucht im fertigen Bild, was sich dort spiegelt; ohne Treffer bleibt der Himmel aus der Umgebungskarte
      #ifdef WETR
      uniform mat4 cVP;
      vec3 shine(vec3 c, vec3 p, float a){ float k = (a - 1.) / .9; if (k < .05 || a > 2.) return c; vec3 V = p - eyeP; float len = length(V); V /= len; if (len > 160. || V.y > -.004) return c; float j = fract(sin(dot(gl_FragCoord.xy + fr, vec2(12.9898, 78.233))) * 43758.5453), rough = (1. - smoothstep(.45, .95, k)) * .016 + .003;
        vec3 N = normalize(vec3((n3(p * 9.) - .5) * rough * 1.6, 1., (n3(p * 9. + 40.) - .5) * rough * 1.6)), R = reflect(V, N); R.y = abs(R.y) + (j - .5) * rough * 1.5; float F = .03 + .97 * pow(1. - max(dot(-V, N), 0.), 3.4), z = .12 + .2 * j, was = 0.; vec2 u = v; bool hit = false;
        for (int i = 0; i < 30; i++) { vec3 q = p + R * z; vec4 o = cVP * vec4(q, 1.); if (o.w <= 0.) break; vec3 s = o.xyz / o.w * .5 + .5; if (min(s.x, s.y) < 0. || max(s.x, s.y) > 1.) break; if (texture2D(d, s.xy).r < s.z) { float gap = distance(eyeP, q) - distance(eyeP, world(s.xy)); if (gap < .5 + (z - was) * 1.8) {
            float lo = was, hi = z; for (int b = 0; b < 4; b++) { float m = .5 * (lo + hi); vec4 o2 = cVP * vec4(p + R * m, 1.); vec3 s2 = o2.xyz / o2.w * .5 + .5; if (texture2D(d, s2.xy).r < s2.z) { hi = m; s = s2; } else lo = m; } u = s.xy; hit = true; break; } }
          was = z; z *= 1.19; z += .10; if (z > 190.) break; }
        if (!hit) return c; vec2 e = min(u, 1. - u); float keep = smoothstep(0., .07, e.x) * smoothstep(0., .05, e.y); return mix(c, min(texture2D(t, u).rgb, vec3(3.)), clamp(F * (.5 + .5 * k) * keep, 0., .85)); }
      #endif
      #ifdef WETR
      #define SHINE(x) shine(x, p, c.a)
      #else
      #define SHINE(x) (x)
      #endif
      void main(){ vec3 p = world(v), l = vec3(0.); int me = near1(v) ? who(p, l) : -1; vec3 q = p; for (int k = 0; k < ${MAX}; k++) if (k == me) q = (bp[k] * vec4(l, 1.)).xyz;
        vec4 o = pVP * vec4(q, 1.); vec2 e = (v - (o.xy / o.w * .5 + .5)) * amt; bool own = me == 0 && ck > .5; if (o.w <= 0. || own) e = vec2(0.); float m = length(e * vec2(asp, 1.)); e *= min(1., .055 / max(m, 1e-5));
        vec4 c = texture2D(t, v); int wi = me < 0 || own ? -1 : wheel(me, l); float deep = .28; for (int k = 0; k < ${MAX}; k++) if (k == me) deep = wo[k].y;
        if (wi >= 0 && abs(wa[wi].w) > .02) { // Rad: Proben auf der Kreisbahn um die Achse
          mat4 M = bm[me], I = bi[me]; vec4 C = wc[wi], A = wa[wi]; vec3 a = vec3(wa[wi].x, 0., wa[wi].y), q = l - wc[wi].xyz; float x = dot(q, a); vec3 h = q - a * x, g = cross(a, h); float j = fract(sin(dot(gl_FragCoord.xy + fr, vec2(12.9898, 78.233))) * 43758.5453) - .5, w = 1.; vec3 s = c.rgb;
          for (int k = 0; k < S; k++) { float f = (float(k) + .5 + j) / float(S) - .5, b = wa[wi].w * f; vec4 o2 = M * vec4(wc[wi].xyz + a * x + h * cos(b) + g * sin(b), 1.); vec2 u = o2.xy / o2.w * .5 + .5 + e * f; if (!on(C, A, (I * vec4(world(u), 1.)).xyz, deep)) continue; s += min(texture2D(t, u).rgb, vec3(24.)); w += 1.; }
          gl_FragColor = vec4(storm(s / w, p), 1.); return; }
        if (m < .0012 || c.a > 2.) {   // c.a > 2: Reklametafel (billboards.js), bleibt lesbar
          gl_FragColor = vec4(storm(SHINE(c.rgb), p), 1.); return; }
        float j = fract(sin(dot(gl_FragCoord.xy + fr, vec2(12.9898, 78.233))) * 43758.5453) - .5; vec3 s = c.rgb; float w = 1.;
        for (int k = 0; k < S; k++) { vec2 u = v + e * ((float(k) + .5 + j) / float(S) - .5); vec3 l2; int a = near1(u) ? who(world(u), l2) : -1; if (a != me) continue; vec4 b = texture2D(t, u); if (b.a > 2.) continue; s += min(b.rgb, vec3(24.)); w += 1.; }
        gl_FragColor = vec4(storm(SHINE(s / w), p), 1.); }` });
  const out = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, ex: { value: 0.98 }, px: { value: new THREE.Vector2() }, hit: { value: 0 }, sh: { value: 0.22 } }, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform sampler2D t; uniform float ex, hit, sh; uniform vec2 px;
      vec3 aces(vec3 c){ const mat3 a = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777), b = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602); c = a * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(b * c, 0., 1.); }
      vec3 g(vec2 u){ return aces(texture2D(t, u).rgb * ex / .6); }
      void main(){ vec2 c = v - .5; float ca = hit * .006; vec3 o = g(v); if (ca > 0.) { o.r = g(v + c * ca).r; o.b = g(v - c * ca).b; }
        vec3 n = (g(v + vec2(px.x, 0.)) + g(v - vec2(px.x, 0.)) + g(v + vec2(0., px.y)) + g(v - vec2(0., px.y))) * .25; o = clamp(o + (o - n) * sh, 0., 1.);
        o = mix(vec3(dot(o, vec3(.2126, .7152, .0722))), o, 1.1); o *= 1. - .26 * smoothstep(.25, .85, dot(c, c) * 1.9); gl_FragColor = vec4(mix(o * 12.92, 1.055 * pow(o, vec3(1. / 2.4)) - .055, step(.0031308, o)), 1.); }` });
  // Sonnenstrahlen: der Sehstrahl fragt unterwegs die Schattenkarte der Strecke ab; kleines Bild, danach weichgezogen
  const RD = 0.4, beam = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { farMap: FAR.farMap, farM: FAR.farM, d: { value: null }, iVP: blur.uniforms.iVP, eyeP: blur.uniforms.eyeP, sunD: blur.uniforms.sunD, li: { value: new THREE.Vector3() }, fr: blur.uniforms.fr }, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform sampler2D d; uniform mat4 iVP; uniform vec3 eyeP, sunD, li; uniform float fr; ${FARLIT}
      void main(){ vec4 q = iVP * vec4(vec3(v, texture2D(d, v).r) * 2. - 1., 1.); vec3 r = q.xyz / q.w - eyeP; float len = length(r); r /= len; len = min(len, 150.); float mu = dot(r, sunD), ph = .10 + 2.2 * pow(max(mu, 0.), 7.), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 0.; if (mu < -.2) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
        for (int k = 0; k < 14; k++) { float z = len * (float(k) + j) / 14.; s += farLit(eyeP + r * z) * exp(-z * .012); } gl_FragColor = vec4(li * ph * smoothstep(-.2, .1, mu) * s * len / 14., 1.); }` });
  const soft = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: 'varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 s = vec3(0.); for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) s += texture2D(t, v + (vec2(x, y) - .5) * px).rgb; gl_FragColor = vec4(s / 16., 1.); }' });
  const qr = new FullScreenQuad(beam), qs = new FullScreenQuad(soft); let r1, r2, air = null;
  /** Luft und Leuchten der Strecke (sky.air, sky.bloom in <Strecke>-world.js); auf kleiner Grafik aus */
  function look(world) {
    if (world.wet && opts.bloom) { blur.defines.WETR = 1; blur.needsUpdate = true; }
    if (world.bloom && bloom) [bloom.strength, bloom.radius, bloom.threshold] = world.bloom; if (!world.air || !opts.bloom) return;
    air = world.air; const u = blur.uniforms; blur.defines.AIR = 1; blur.needsUpdate = true; u.sunD.value.set(...(air.sun.toArray ? air.sun.toArray() : air.sun)).normalize(); u.mi.value.set(air.mist, air.base, air.high, 1); u.mc.value.set(air.fog.r, air.fog.g, air.fog.b); u.ms.value.set(...air.warm); beam.uniforms.li.value.set(...air.light).multiplyScalar(air.rays); first = true;
  }
  const qb = new FullScreenQuad(blur), qo = new FullScreenQuad(out), bloom = opts.bloom ? new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.5, 1.6) : null;
  // Die Bildschirm-Shader zuerst in Auftrag geben: der große (Bewegungsunschärfe) wäre sonst der letzte in der Schlange und hielte das erste Bild auf
  { const t = new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false }), sc = new THREE.Scene(), c = new THREE.Camera(), g = new THREE.PlaneGeometry(2, 2).deleteAttribute('normal'), add = (l) => { sc.clear(); for (const m of l) sc.add(new THREE.Mesh(g, m)); };
    add([blur, ...(bloom ? [bloom.materialHighPassFilter, ...bloom.separableBlurMaterials, bloom.compositeMaterial, bloom.blendMaterial] : [])]); R.setRenderTarget(t); R.compile(sc, c); add([out]); R.setRenderTarget(null); R.compile(sc, c); t.dispose(); g.dispose(); }
  const q4 = new THREE.Vector4(), pVP = new THREE.Matrix4(), VP = new THREE.Matrix4(); let first = true, fr = 0;
  function size(W, H) {
    if (W === w && H === h) return; w = W; h = H; if (rt) { rt.depthTexture.dispose(); rt.dispose(); mb.dispose(); }
    rt = new THREE.WebGLRenderTarget(w, h, { type: HF, samples: opts.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); mb = new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false });
    if (r1) { r1.dispose(); r2.dispose(); } const a = Math.ceil(w * RD), b = Math.ceil(h * RD); r1 = new THREE.WebGLRenderTarget(a, b, { type: HF, depthBuffer: false }); r2 = r1.clone(); soft.uniforms.px.value.set(1 / a, 1 / b);
    if (bloom) bloom.setSize(w, h); out.uniforms.px.value.set(1 / w, 1 / h); blur.uniforms.asp.value = w / h; first = true;
  }
  // Vorwärmen hinter dem Ladebild: Shader hängen vom Ziel ab (linearer Puffer, nicht Bildschirm), darum hier und nicht mit R.compileAsync allein.
  // Danach alles einmal ohne Sichtprüfung zeichnen: Schatten-Shader, Texturen und Netze liegen dann schon auf der Grafikkarte. Beim ersten Zeichnen stellt der Treiber
  // jeden Shader erst wirklich fertig, das kostet am meisten; deshalb in Portionen mit wenigen neuen Materialien (über eine eigene Ebene), dazwischen lebt die Seite.
  // tell(0…1) meldet den Fortschritt
  const STEP = 11, NEW = 3, PART = 60;
  async function warm(scene, cam, tell) {
    if (!rt) { await R.compileAsync(scene, cam); scene.userData.finish?.(); return; }
    R.setRenderTarget(rt); let p; try { p = R.compileAsync(scene, cam); } finally { R.setRenderTarget(null); } await settle(R, 20000, tell && ((k) => tell(0.35 * k))); await p; scene.userData.finish?.();
    const all = [], lit = []; scene.traverseVisible((o) => { if (o.isLight) lit.push(o); else if (o.isMesh || o.isPoints || o.isLine || o.isSprite) all.push(o); });
    const by = new Map(); for (const o of all) { const k = [o.material].flat()[0]; if (!by.has(k)) by.set(k, []); by.get(k).push(o); } lit.forEach((o) => o.layers.enable(STEP));
    const parts = []; let part = null, mats = 0; for (const l of by.values()) for (let i = 0; i < l.length; i += PART) { if (!part || mats >= NEW || part.length >= PART) { parts.push(part = []); mats = 0; } mats++; part.push(...l.slice(i, i + PART)); }
    try {
      for (let i = 0; i < parts.length; i++) {
        const off = [], mask = cam.layers.mask; for (const o of parts[i]) { o.layers.enable(STEP); if (o.frustumCulled) { off.push(o); o.frustumCulled = false; } }
        cam.layers.set(STEP); try { R.setRenderTarget(rt); R.render(scene, cam); } finally { R.setRenderTarget(null); cam.layers.mask = mask; off.forEach((o) => { o.frustumCulled = true; }); parts[i].forEach((o) => o.layers.disable(STEP)); }
        tell?.(0.35 + 0.65 * (i + 1) / parts.length); await new Promise((r) => setTimeout(r));
      }
    } finally { lit.forEach((o) => o.layers.disable(STEP)); }
  }
  // Fertige Shader behalten: three wirft sie mit dem letzten Material weg, das nächste Auto braucht aber fast dieselben, und neu übersetzen hält das Bild bis zu Sekunden an
  let held = 0; const keep = () => { const l = R.info.programs; if (l.length === held) return; for (const p of l) if (!p.held) { p.held = true; p.usedTimes++; } held = l.length; };
  // Shader eines Autos übersetzen, bevor es ins Bild kommt (Lichter und Nebel von scene); das Bild läuft dabei weiter
  async function ready(obj, scene, cam, ok = () => true) {
    const order = (o) => { R.setRenderTarget(rt || null); try { return R.compileAsync(o, cam, scene); } finally { R.setRenderTarget(null); } }, seen = new Set(), list = []; obj.traverse((o) => { if (o.isMesh && !o.children.length && !seen.has(o.material)) { seen.add(o.material); list.push(o); } });
    for (const o of list) { const n = R.info.programs.length, p = order(o); keep(); if (R.info.programs.length > n) { await p; await frame(); } else p.catch(() => {}); if (!ok()) return; }   // einzeln bestellen: alle auf einmal hielten das Bild an
    const p = order(obj); keep(); await p; if (ok()) await breakin(obj, scene, cam, ok);
  }
  // Der Treiber stellt einen Shader erst beim ersten Zeichnen wirklich fertig. Damit das beim Tausch nicht alles in ein Bild fällt, steht das Auto vorher für alle
  // Kameras unsichtbar (keine Ebene) in der Szene und zeichnet je Bild ein Netz mit neuem Shader; seine Bilder gehen ebenso einzeln auf die Grafikkarte
  const drawn = new WeakSet(), frame = () => new Promise((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r); }); });
  async function breakin(obj, scene, cam, ok) {
    const masks = [], todo = [], pics = new Set(), prog = (m) => R.properties.get(m).currentProgram;
    obj.traverse((o) => { masks.push([o, o.layers.mask]); o.layers.mask = 0; }); scene.add(obj);
    obj.traverseVisible((o) => { if (!o.isMesh) return; for (const m of [o.material].flat()) { const g = prog(m); if (g && !drawn.has(g)) { drawn.add(g); todo.push([o, g]); } for (const k in m) if (m[k]?.isTexture && m[k].image && !m[k].isRenderTargetTexture && R.properties.get(m[k]).__version !== m[k].version) pics.add(m[k]); } });
    let n = 0;
    try {
      for (const t of pics) { await frame(); if (!ok()) return; R.initTexture(t); }
      for (; n < todo.length; n++) {
        await frame(); if (!ok()) return; const o = todo[n][0], mask = cam.layers.mask, cull = o.frustumCulled, auto = R.shadowMap.autoUpdate, lit = []; scene.traverseVisible((l) => { if (l.isLight) { lit.push([l, l.layers.mask]); l.layers.enable(STEP); } });
        o.layers.set(STEP); o.frustumCulled = false; cam.layers.set(STEP); R.shadowMap.autoUpdate = false;
        try { R.setRenderTarget(rt); R.render(scene, cam); } finally { R.setRenderTarget(null); R.shadowMap.autoUpdate = auto; cam.layers.mask = mask; o.layers.mask = 0; o.frustumCulled = cull; lit.forEach(([l, v]) => { l.layers.mask = v; }); }
      }
    } finally { for (; n < todo.length; n++) drawn.delete(todo[n][1]); scene.remove(obj); for (const [o, v] of masks) o.layers.mask = v; }
  }
  function render(scene, cam, cars, dt, hit) {
    keep();
    R.setRenderTarget(rt); R.clear(); R.render(scene, cam); VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const u = blur.uniforms; if (first) pVP.copy(VP);
    u.t.value = rt.texture; u.d.value = rt.depthTexture; u.iVP.value.copy(VP).invert(); u.cVP.value.copy(VP); cam.getWorldPosition(u.eyeP.value); u.pVP.value.copy(pVP); u.n.value = Math.min(MAX, cars.length); u.fr.value = (fr = (fr + 7.3) % 91);
    // Verschlusszeit unabhängig von der Bildrate: immer die Bewegung von rund 1/75 s
    u.amt.value = first ? 0 : Math.min(1.6, (1 / 75) / Math.max(dt, 0.004)) * opts.blur; u.ck.value = opts.sharp ? 1 : 0;
    cars.slice(0, MAX).forEach((c, k) => { const b = c.tpl.box; box.c[k].set(0, (b.y1 + b.y0) / 2 + 0.03, (b.z0 + b.z1) / 2); box.b[k].set(b.x + 0.08, (b.y1 - b.y0) / 2 + 0.1, (b.z1 - b.z0) / 2 + 0.1); box.i[k].copy(c.now).invert(); box.p[k].copy(c.prev); box.m[k].multiplyMatrices(VP, c.now);
      box.wt[k] = -9; box.wo[k].set(0, linked(c.tpl.id) ? 0.03 : 0.28); for (let j = 0; j < WH; j++) { const s = c.spin?.[j], i = k * WH + j; if (!s) { box.wc[i].w = 0; break; } box.wc[i].set(s.x, s.y, s.z, s.r); box.wt[k] = Math.max(box.wt[k], s.y + s.r + 0.01); box.wo[k].x = Math.max(box.wo[k].x, Math.abs(s.x) + s.w + Math.abs(s.az) * s.r + 0.03); box.wa[i].set(s.ax, s.az, s.w, Math.max(-1.15, Math.min(1.15, s.turn * u.amt.value))); }
      // Rechteck im Bild: acht Ecken des größten Kastens, den who() prüft; steht eine hinter der Kamera, gilt das ganze Bild
      const R4 = box.r[k].set(9, 9, -9, -9), X = Math.max(box.b[k].x, box.wo[k].x); for (let j = 0; j < 8; j++) { q4.set((j & 1 ? X : -X), box.c[k].y + (j & 2 ? box.b[k].y : -box.b[k].y - 0.6), box.c[k].z + (j & 4 ? box.b[k].z : -box.b[k].z), 1).applyMatrix4(box.m[k]); if (q4.w < 0.05) { R4.set(-1, -1, 2, 2); break; } const x = q4.x / q4.w * 0.5 + 0.5, y = q4.y / q4.w * 0.5 + 0.5; R4.set(Math.min(R4.x, x), Math.min(R4.y, y), Math.max(R4.z, x), Math.max(R4.w, y)); } });
    const mist = air && !scene.userData.plate; u.mi.value.w = mist ? 1 : 0;   // Vorschau einer anderen Strecke (plate.js): ihr Bild hat keine Tiefe, der Dunst der geladenen läge als weiße Wand davor
    if (mist) { beam.uniforms.d.value = rt.depthTexture; R.setRenderTarget(r1); qr.render(R); soft.uniforms.t.value = r1.texture; R.setRenderTarget(r2); qs.render(R); u.ray.value = r2.texture; }
    R.setRenderTarget(mb); qb.render(R); if (bloom) bloom.render(R, null, mb, dt, false); pVP.copy(VP); first = false;
    out.uniforms.t.value = mb.texture; out.uniforms.hit.value = hit; R.setRenderTarget(null); qo.render(R);
  }
  const bytes = () => w * h * (8 * (opts.msaa || 1) + 4 * (opts.msaa || 1) + 8 + 4 + 8 + (bloom ? 8 * 0.7 * 2 : 0));
  function storm(s, dt) { const k = blur.uniforms; k.sk.value.x = s ? s.k : 0; k.sk.value.y = (k.sk.value.y + dt) % 900; if (s) { k.sc.value.copy(s.c); k.st.value.copy(s.t); } }
  return { size, render, warm, ready, look, bytes, storm, eye: (k) => { out.uniforms.ex.value = 0.98 * k; }, cut: () => { first = true; }, opts };
}

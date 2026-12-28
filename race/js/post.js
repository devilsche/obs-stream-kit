/* Race – Bildnachbearbeitung in einem festen Satz Puffer: Szene (HDR, MSAA) → Bewegungsunschärfe → Leuchten → Tonwerte.
 * Die Unschärfe kennt die Bewegung der Kamera und die jedes Autos: das eigene Auto bleibt scharf, die Straße zieht. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', MAX = 6;

export function createPost(R, opts) {
  const HF = THREE.HalfFloatType; let w = 0, h = 0, rt, mb;
  const box = { c: [], b: [], i: [], p: [] }; for (let k = 0; k < MAX; k++) { box.c.push(new THREE.Vector3()); box.b.push(new THREE.Vector3()); box.i.push(new THREE.Matrix4()); box.p.push(new THREE.Matrix4()); }
  const blur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { S: opts.blurSamples }, uniforms: { t: { value: null }, d: { value: null }, iVP: { value: new THREE.Matrix4() }, pVP: { value: new THREE.Matrix4() }, n: { value: 0 }, bc: { value: box.c }, bb: { value: box.b }, bi: { value: box.i }, bp: { value: box.p }, amt: { value: 1 }, asp: { value: 1 }, fr: { value: 0 } }, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform sampler2D t, d; uniform mat4 iVP, pVP, bi[${MAX}], bp[${MAX}]; uniform vec3 bc[${MAX}], bb[${MAX}]; uniform int n; uniform float amt, asp, fr;
      vec3 world(vec2 u){ float z = texture2D(d, u).r; vec4 p = iVP * vec4(vec3(u, z) * 2. - 1., 1.); return p.xyz / p.w; }
      int who(vec3 p, out vec3 l){ for (int k = 0; k < ${MAX}; k++) { if (k >= n) break; l = (bi[k] * vec4(p, 1.)).xyz; if (all(lessThan(abs(l - bc[k]), bb[k]))) return k; } return -1; }
      void main(){ vec3 p = world(v), l; int me = who(p, l); vec3 q = p; for (int k = 0; k < ${MAX}; k++) if (k == me) q = (bp[k] * vec4(l, 1.)).xyz;
        vec4 o = pVP * vec4(q, 1.); vec2 e = (v - (o.xy / o.w * .5 + .5)) * amt; if (o.w <= 0.) e = vec2(0.); float m = length(e * vec2(asp, 1.)); e *= min(1., .055 / max(m, 1e-5));
        vec4 c = texture2D(t, v); if (m < .0012) { gl_FragColor = vec4(c.rgb, 1.); return; }
        float j = fract(sin(dot(gl_FragCoord.xy + fr, vec2(12.9898, 78.233))) * 43758.5453) - .5; vec3 s = c.rgb; float w = 1.;
        for (int k = 0; k < S; k++) { vec2 u = v + e * ((float(k) + .5 + j) / float(S) - .5); vec3 l2; int a = who(world(u), l2); if (a != me) continue; s += min(texture2D(t, u).rgb, vec3(24.)); w += 1.; }
        gl_FragColor = vec4(s / w, 1.); }` });
  const out = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, ex: { value: 0.98 }, px: { value: new THREE.Vector2() }, hit: { value: 0 }, sh: { value: 0.22 } }, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform sampler2D t; uniform float ex, hit, sh; uniform vec2 px;
      vec3 aces(vec3 c){ const mat3 a = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777), b = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602); c = a * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(b * c, 0., 1.); }
      vec3 g(vec2 u){ return aces(texture2D(t, u).rgb * ex / .6); }
      void main(){ vec2 c = v - .5; float ca = hit * .006; vec3 o = g(v); if (ca > 0.) { o.r = g(v + c * ca).r; o.b = g(v - c * ca).b; }
        vec3 n = (g(v + vec2(px.x, 0.)) + g(v - vec2(px.x, 0.)) + g(v + vec2(0., px.y)) + g(v - vec2(0., px.y))) * .25; o = clamp(o + (o - n) * sh, 0., 1.);
        o = mix(vec3(dot(o, vec3(.2126, .7152, .0722))), o, 1.1); o *= 1. - .26 * smoothstep(.25, .85, dot(c, c) * 1.9); gl_FragColor = vec4(mix(o * 12.92, 1.055 * pow(o, vec3(1. / 2.4)) - .055, step(.0031308, o)), 1.); }` });
  const qb = new FullScreenQuad(blur), qo = new FullScreenQuad(out), bloom = opts.bloom ? new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.5, 1.6) : null;
  const pVP = new THREE.Matrix4(), VP = new THREE.Matrix4(); let first = true, fr = 0;
  function size(W, H) {
    if (W === w && H === h) return; w = W; h = H; if (rt) { rt.depthTexture.dispose(); rt.dispose(); mb.dispose(); }
    rt = new THREE.WebGLRenderTarget(w, h, { type: HF, samples: opts.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); mb = new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false });
    if (bloom) bloom.setSize(w, h); out.uniforms.px.value.set(1 / w, 1 / h); blur.uniforms.asp.value = w / h; first = true;
  }
  // Vorwärmen hinter dem Ladebild: Shader hängen vom Ziel ab (linearer Puffer, nicht Bildschirm), darum hier und nicht mit R.compileAsync allein.
  // Danach ein echtes Bild ohne Sichtprüfung: Schatten-Shader, Texturen und Netze liegen dann schon auf der Grafikkarte
  async function warm(scene, cam) {
    if (!rt) return void await R.compileAsync(scene, cam);
    R.setRenderTarget(rt); let p; try { p = R.compileAsync(scene, cam); } finally { R.setRenderTarget(null); } await p; const off = [];
    scene.traverse((o) => { if (o.frustumCulled && (o.isMesh || o.isPoints || o.isLine)) { off.push(o); o.frustumCulled = false; } }); try { R.setRenderTarget(rt); R.render(scene, cam); } finally { R.setRenderTarget(null); off.forEach((o) => { o.frustumCulled = true; }); }
  }
  function render(scene, cam, cars, dt, hit) {
    R.setRenderTarget(rt); R.clear(); R.render(scene, cam); VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const u = blur.uniforms; if (first) pVP.copy(VP);
    u.t.value = rt.texture; u.d.value = rt.depthTexture; u.iVP.value.copy(VP).invert(); u.pVP.value.copy(pVP); u.n.value = Math.min(MAX, cars.length); u.fr.value = (fr = (fr + 7.3) % 91);
    // Verschlusszeit unabhängig von der Bildrate: immer die Bewegung von rund 1/75 s
    u.amt.value = first ? 0 : Math.min(1.6, (1 / 75) / Math.max(dt, 0.004)) * opts.blur;
    cars.slice(0, MAX).forEach((c, k) => { const b = c.tpl.box; box.c[k].set(0, (b.y1 + b.y0) / 2 + 0.03, (b.z0 + b.z1) / 2); box.b[k].set(b.x + 0.08, (b.y1 - b.y0) / 2 + 0.1, (b.z1 - b.z0) / 2 + 0.1); box.i[k].copy(c.now).invert(); box.p[k].copy(c.prev); });
    R.setRenderTarget(mb); qb.render(R); if (bloom) bloom.render(R, null, mb, dt, false); pVP.copy(VP); first = false;
    out.uniforms.t.value = mb.texture; out.uniforms.hit.value = hit; R.setRenderTarget(null); qo.render(R);
  }
  const bytes = () => w * h * (8 * (opts.msaa || 1) + 4 * (opts.msaa || 1) + 8 + 4 + 8 + (bloom ? 8 * 0.7 * 2 : 0));
  return { size, render, warm, bytes, eye: (k) => { out.uniforms.ex.value = 0.98 * k; }, cut: () => { first = true; }, opts };
}

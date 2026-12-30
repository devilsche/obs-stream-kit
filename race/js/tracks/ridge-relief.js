/* Race – Bergrelief für „Ridge pass“: beim Laden einmal auf der Grafikkarte gerechnet. Aus dem groben Höhengitter der Berge (12 m) entsteht eine Karte mit
 * feinen Erosionsrinnen und Felsbändern. Ergebnis je Bildpunkt: Normale (x, z), Höhe gegen die Umgebung (Mulde 0 … Kante 1), Sonne (Schattenwurf der Berge). */
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** H = Höhen (nx × nz) ab org im Abstand step; size = Kantenlänge der Karte in Bildpunkten */
export function relief({ THREE, renderer: R, SUN, NOISE }, H, nx, nz, org, step, size) {
  const src = new THREE.DataTexture(H, nx, nz, THREE.RedFormat, THREE.FloatType); src.needsUpdate = true;
  const W = (nx - 1) * step, D = (nz - 1) * step, ext = { value: new THREE.Vector2(W, D) }, o = { value: new THREE.Vector2(...org) }, f = (x) => x.toFixed(5);
  const high = new THREE.WebGLRenderTarget(size, size, { type: THREE.FloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const map = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 2 });
  const mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: VS, fragmentShader });
  const a = mat({ h: { value: src }, ext, o }, `varying vec2 v; uniform highp sampler2D h; uniform vec2 ext, o; ${NOISE}
    vec4 bs(float t){ float s = 1. - t; return vec4(s * s * s, 3. * t * t * t - 6. * t * t + 4., 3. * s * s * s - 6. * s * s + 4., t * t * t) / 6.; }
    float base(vec2 p){ p /= ${f(step)}; ivec2 i = ivec2(floor(p)), m = ivec2(${nx - 1}, ${nz - 1}); vec4 a = bs(fract(p.x)), b = bs(fract(p.y)); float s = 0.; for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) s += a[x] * b[y] * texelFetch(h, clamp(i + ivec2(x - 1, y - 1), ivec2(0), m), 0).r; return s; }
    // Rinnen in Fallrichtung: Wellen quer zum Hang, in jeder Zelle eigener Versatz, mit der Nachbarschaft verschmolzen (x = Höhe, yz = Neigung)
    vec3 rill(vec2 p, vec2 d){ vec2 i = floor(p), q = fract(p); vec3 s = vec3(0.); float w = 0.; for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) { vec2 c = vec2(x, y), r = q - c - .5 * (vec2(h2(i + c), h2(i + c + 57.3)) - .5) - .0; float k = exp(-2. * dot(r, r)), m = dot(r, d) * 6.2831853; s += vec3(cos(m), -sin(m) * d) * k; w += k; } return s / w; }
    void main(){ vec2 p = v * ext, w = p + o; float y = base(p), e = 6.; vec2 g = vec2(base(p + vec2(e, 0.)) - base(p - vec2(e, 0.)), base(p + vec2(0., e)) - base(p - vec2(0., e))) / (2. * e), d = vec2(0.); float sl = length(g), k = smoothstep(.22, .75, sl), am = 3.4, fr = 1. / 38., s = 0.;
      for (int n = 0; n < 4; n++) { vec2 t = g + d * .9; t = vec2(-t.y, t.x) / (length(t) + .3) * 1.35; vec3 r = rill(w * fr, t); s += r.x * am; d += r.yz * am * fr * 6.2831853 * .16; am *= .52; fr *= 1.95; }
      // Felsbänder: geneigte Absätze, nur im Steilen, ungleich stark und immer wieder unterbrochen
      float yy = y + s * 1.6 + dot(w, vec2(.16, -.11)) + 46. * vn(w * .0052) + 15. * vn(w * .019) + 5. * vn(w * .06), pa = smoothstep(.46, .74, vn(w * .011 + 4.) * .65 + vn(w * .037) * .35), b = yy / 23., t = fract(b), c = yy / 6.1, u = fract(c); float bd = (smoothstep(.12, .88, t) - t) * 23. * .50 * h2(vec2(floor(b), 3.)) + (smoothstep(.1, .9, u) - u) * 6.1 * .30 * h2(vec2(floor(c), 9.));
      gl_FragColor = vec4(y + s * k * 1.25 + bd * pa * smoothstep(.55, 1.05, sl) + .9 * (vn(w * .33) - .5) * k, 0., 0., 1.); }`);
  const b = mat({ h: { value: high.texture }, ext }, `varying vec2 v; uniform highp sampler2D h; uniform vec2 ext; const int N = ${size}; float at(ivec2 i){ return texelFetch(h, clamp(i, ivec2(0), ivec2(N - 1)), 0).r; }
    void main(){ ivec2 i = ivec2(gl_FragCoord.xy); vec2 px = ext / float(N); float y = at(i); vec3 n = normalize(vec3((at(i - ivec2(1, 0)) - at(i + ivec2(1, 0))) / (2. * px.x), 1., (at(i - ivec2(0, 1)) - at(i + ivec2(0, 1))) / (2. * px.y)));
      float m = 0.; for (int k = 0; k < 16; k++) { float a = float(k) * 2.39996, r = 2. + float(k) * 1.1; m += at(i + ivec2(vec2(cos(a), sin(a)) * r)); } float cv = clamp(.5 + (y - m / 16.) / 9., 0., 1.);
      // Schattenwurf: Strahl zur Sonne über das Höhenbild, mit weichem Rand
      vec3 S = vec3(${f(SUN.x)}, ${f(SUN.y)}, ${f(SUN.z)}); float sh = 1., t = 4.; for (int k = 0; k < 90; k++) { vec2 q = v + S.xz * t / ext; if (min(q.x, q.y) < 0. || max(q.x, q.y) > 1.) break; float d = y + 1.5 + S.y * t - at(ivec2(q * float(N))); sh = min(sh, .5 + d / (.035 * t + 1.)); if (sh <= 0.) break; t += max(3., t * .045); }
      gl_FragColor = vec4(n.xz * .5 + .5, cv, clamp(sh, 0., 1.)); }`);
  const q = new FullScreenQuad(a), old = R.getRenderTarget(); R.setRenderTarget(high); q.render(R); q.material = b; R.setRenderTarget(map); q.render(R); R.setRenderTarget(old);
  [src, high, a, b, q].forEach((x) => x.dispose()); return map.texture;
}

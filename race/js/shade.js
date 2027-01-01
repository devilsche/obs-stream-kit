/* Race – Schatten bis zum Horizont. Die nahe Schattenkarte (scharf, folgt dem Auto) reicht rund 60 m; dahinter übernimmt
 * eine zweite, einmal beim Laden gerechnete Karte der ganzen Strecke. Überblendet wird am Rand der nahen Karte, deshalb
 * taucht kein Baumschatten plötzlich auf.
 *   patch(SUN, warm, tube)                  einmal vor dem ersten Bild: erweitert die Licht-Bausteine von three.js, dazu Dunst mit Sonnenseite und gezähmte Glanzpunkte
 *                               fog = { y, h, d } Nebelbänke (mistGLSL)
 *   haze(SUN)                   GLSL: vec3 haze(Dunstfarbe, Blickrichtung im Kameraraum) für eigene Shader
 *   shade(mat)                  Material nutzt die Fernkarte mit
 *   FAR = { farMap, farM, farN } Uniforms (auch für eigene Shader; FARLIT = GLSL-Funktion farLit(Weltpunkt) → 0..1)
 *   bake(renderer, scene, sun, box, size) */
import * as THREE from 'three';
export const FAR = { farMap: { value: null }, farM: { value: new THREE.Matrix4() }, farN: { value: new THREE.Matrix4() } };
export const FARLIT = 'uniform highp sampler2DShadow farMap; uniform mat4 farM; float farLit(vec3 p){ vec3 c = (farM * vec4(p, 1.)).xyz; if (min(c.x, c.y) < 0. || max(c.x, c.y) > 1.) return 1.; return texture(farMap, vec3(c.xy, c.z - .0015)); }\n';
export const haze = (S, warm = '.86, .74, .58') => `vec3 haze(vec3 f, vec3 v){ vec3 s = normalize((viewMatrix * vec4(${S.x.toFixed(4)}, 0., ${S.z.toFixed(4)}, 0.)).xyz); float k = max(dot(normalize(v), s), 0.); return mix(f, vec3(${warm}), .62 * k * k * k); }\n`;
// Nebelbänke am Boden (Regenmorgen): Dichte d je Meter auf Höhe y, nach oben je h Meter auf ein Drittel; liegt in Schwaden, auf dem Gipfel schaut man darüber hinweg
export const mistGLSL = ({ y, h, d }) => `float bank(vec2 p){ return smoothstep(-.35, .75, sin(p.x * .0190 + 1.9 * sin(p.y * .0113 + .7)) * sin(p.y * .0171 + 2.1 * sin(p.x * .0087 + 2.)) + .35 * sin(p.x * .051 + p.y * .043)); }
float mist(vec3 c, vec3 r){ float l = length(r), k = clamp(r.y / ${h.toFixed(2)}, -24., 24.), f = abs(k) > .001 ? (1. - exp(-k)) / k : 1., n = min(1., 320. / max(l, 1.)); float b = .12 + .88 * (.3 * bank(c.xz + r.xz * n * .2) + .35 * bank(c.xz + r.xz * n * .55) + .35 * bank(c.xz + r.xz * n)); return 1. - exp(-${d.toFixed(5)} * b * l * f * exp(-clamp((c.y - ${y.toFixed(2)}) / ${h.toFixed(2)}, -1., 24.))); }\n`;
// Eigene Shader mit haze(f, vV) bekommen den Nebel nachträglich (world.js vor dem Übersetzen)
export function veil(root, fog) {
  if (fog) root.traverse((o) => { for (const m of [o.material].flat()) if (m?.isShaderMaterial && !m.userData.mist && m.fragmentShader.includes('haze(f, vV)')) { m.userData.mist = true; const t = m.fragmentShader, e = t.lastIndexOf('}');
    m.fragmentShader = t.slice(0, e).replace('void main', mistGLSL(fog) + 'void main') + ' gl_FragColor.rgb = mix(gl_FragColor.rgb, f * 1.08, mist(cameraPosition, (vec4(vV, 0.) * viewMatrix).xyz)); }'; m.needsUpdate = true; } });
}
let done = false;
export function patch(S, warm, tube, fog) {
  if (done) return; done = true; const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogV;\n#endif'; C.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vFogV = mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogV;') + '\n#ifdef USE_FOG\n' + haze(S, warm) + '#endif'; C.fog_fragment = C.fog_fragment.replace(/mix\( gl_FragColor\.rgb, fogColor, fogFactor \)/, 'mix( gl_FragColor.rgb, haze( fogColor, vFogV ), fogFactor )');
  if (fog) { C.fog_pars_fragment += '\n#ifdef USE_FOG\n' + mistGLSL(fog) + '#endif'; C.fog_fragment += '\n#ifdef USE_FOG\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * 1.08, mist(cameraPosition, (vec4(vFogV, 0.) * viewMatrix).xyz) * step(2e-5, fogDensity));\n#endif'; }   // fast kein Dunst = Bühne auf dem Rundumbild (plate.js): dort auch kein Bodennebel
  // Sonnenglanz auf Lack und Chrom: Helligkeit läuft weich gegen eine Obergrenze, sonst bläht der Leuchteffekt jeden Punkt zum Stern auf
  C.opaque_fragment += '\n{ float gl = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)); if (gl > 1.6) gl_FragColor.rgb *= (1.6 + 1.5 * (1. - exp(-(gl - 1.6) / 1.5))) / gl; }';
  // Tunnel: Himmelslicht und Spiegelungen fallen weg, dafür Lampen in festem Abstand; gilt für alles, auch für Autos und Cockpit
  if (tube) { const f = (x) => x.toFixed(5), t = tube;
    C.lights_pars_begin += `\nfloat tubeIn(vec3 p, out float u){ vec2 d = p.xz - vec2(${f(t.x)}, ${f(t.z)}); float r = length(d) - ${f(t.r)}; u = 0.; if (abs(r) > ${f(t.hw)}) return 0.; float a = atan(d.y, d.x); a += a < 0. ? 6.2831853 : 0.; u = (a - ${f(t.a0)}) * ${f(t.r)}; float l = ${f((t.a1 - t.a0) * t.r)}, y = p.y - mix(${f(t.y0)}, ${f(t.y1)}, u / l); if (u < 0. || u > l || y < -2. || y > ${f(t.top)}) return 0.; float e = min(u, l - u); return 1. - .5 * exp(-e / 4.) - .5 * exp(-e / 13.); }\n`;
    C.lights_fragment_maps += `
#if defined( RE_IndirectDiffuse ) && defined( USE_ENVMAP ) && defined( STANDARD )
{ float tu; vec3 tp = cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz; float tk = tubeIn(tp, tu); if (tk > 0.) { vec3 tn = (vec4(normal, 0.) * viewMatrix).xyz; float q = (fract(tu / ${f(t.lamp)}) - .5) * ${f(t.lamp)}, pool = exp(-q * q / 13.), up = tn.y * .5 + .5; vec3 L = vec3(1., .70, .40);
  irradiance = mix(irradiance, L * (.95 + 1.7 * pool) * (.38 + 2.2 * up * up), tk);
  vec3 rd = (vec4(reflect(-geometryViewDir, normal), 0.) * viewMatrix).xyz; float hit = rd.y > .06 ? smoothstep(1.6, .4, abs(fract((tu + rd.x * 0. + dot(rd.xz, normalize(vec2(-(tp.z - ${f(t.z)}), tp.x - ${f(t.x)}))) / rd.y * 5.6) / ${f(t.lamp)}) - .5) * ${f(t.lamp)} - 0.) : 0.; radiance = mix(radiance, L * (.10 + .16 * max(rd.y, 0.) + 1.5 * hit * smoothstep(.06, .4, rd.y) * (1. - material.roughness * .8)), tk);
  #ifdef USE_CLEARCOAT
    clearcoatRadiance = mix(clearcoatRadiance, L * (.08 + .12 * max(rd.y, 0.) + 2.6 * hit * smoothstep(.06, .3, rd.y)), tk);
  #endif
} }
#endif`; }
  const a = 'getShadow( directionalShadowMap[ i ],', i = C.lights_fragment_begin.indexOf(a); if (i < 0) throw new Error('Schatten-Baustein nicht gefunden');
  const e = C.lights_fragment_begin.indexOf(') : 1.0;', i); C.lights_fragment_begin = C.lights_fragment_begin.slice(0, i) + 'farMix( vDirectionalShadowCoord[ i ], ' + C.lights_fragment_begin.slice(i, e) + ')' + C.lights_fragment_begin.slice(e);
  C.shadowmap_pars_fragment += `
#ifdef USE_SHADOWMAP
  #ifdef FAR_SHADOW
    uniform sampler2DShadow farMap; uniform mat4 farN;
    float farMix(vec4 c, float near) { vec2 d = abs(c.xy - .5) * 2.; float k = smoothstep(.78, .97, max(d.x, d.y)); if (k <= 0.) return near;
      vec3 f = (farN * vec4(c.xyz, 1.)).xyz; if (min(f.x, f.y) < 0. || max(f.x, f.y) > 1.) return mix(near, 1., k); vec2 px = 1.1 / vec2(textureSize(farMap, 0)); float ph = interleavedGradientNoise(gl_FragCoord.xy) * PI2, s = 0.; for (int j = 0; j < 4; j++) s += texture(farMap, vec3(f.xy + vogelDiskSample(j, 4, ph) * px, f.z - .0012)); return mix(near, s * .25, k); }
  #else
    float farMix(vec4 c, float near) { return near; }
  #endif
#endif`;
}
// Fehlende Bilder durch neutrale 1×1-Bilder ersetzen: sieht gleich aus, aber die Materialien der Autos teilen sich dann wenige Shader statt je
// Kombination einen eigenen. Shader bauen ist der größte Teil der Ladezeit.
let plain; const dot = (r, g, b, srgb) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.userData.plain = true; t.needsUpdate = true; return t; };
export function fill(m, all = true) {
  plain ||= { map: dot(255, 255, 255, true), normalMap: dot(128, 128, 255), metalnessMap: dot(255, 255, 255), roughnessMap: dot(255, 255, 255) };
  for (const k of all ? ['map', 'normalMap', 'metalnessMap', 'roughnessMap'] : ['map', 'normalMap']) m[k] ||= plain[k]; return m;
}
export function shade(m) {
  if (m.userData.far) return m; m.userData.far = true; m.defines = { ...(m.defines || {}), FAR_SHADOW: '' }; const f = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'), k = own ? m.customProgramCacheKey.bind(m) : () => '';
  m.onBeforeCompile = (s, r) => { if (own) f.call(m, s, r); s.uniforms.farMap = FAR.farMap; s.uniforms.farN = FAR.farN;
    // ein einziger ungültiger Bildpunkt (entartete Normale) würde sich im Leuchteffekt über das ganze Bild ausbreiten
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (any(isnan(gl_FragColor.rgb)) || any(isinf(gl_FragColor.rgb))) gl_FragColor.rgb = vec3(0.);'); }; m.customProgramCacheKey = () => 'far' + k(); return m;
}
export function bake(R, scene, sun, box, size) {
  const c = sun.shadow.camera, old = { l: c.left, r: c.right, t: c.top, b: c.bottom, n: c.near, f: c.far, s: sun.shadow.mapSize.x, nb: sun.shadow.normalBias }, dir = sun.position.clone().sub(sun.target.position).normalize(), mid = box.getCenter(new THREE.Vector3());
  sun.target.position.copy(mid); sun.position.copy(mid).addScaledVector(dir, 900); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); c.position.copy(sun.position); c.lookAt(mid); c.updateMatrixWorld();
  const inv = c.matrixWorld.clone().invert(), p = new THREE.Vector3(), b = new THREE.Box3(); for (let i = 0; i < 8; i++) b.expandByPoint(p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv));
  Object.assign(c, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: Math.max(1, -b.max.z - 60), far: -b.min.z + 60 }); c.updateProjectionMatrix(); sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.depthTexture?.dispose(); sun.shadow.map.dispose(); sun.shadow.map = null; }
  const t = new THREE.WebGLRenderTarget(4, 4), e = new THREE.PerspectiveCamera(1, 1, 0.1, 0.2), prev = R.getRenderTarget(); FAR.farMap.value = blank(); const flat = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = vec4(2., 2., 2., 1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }' }); scene.overrideMaterial = flat;   // gebraucht wird nur der Schatten: fürs Bild reicht der kleinste Shader, der nichts malt
  R.setRenderTarget(t); R.render(scene, e); R.setRenderTarget(prev); scene.overrideMaterial = null; flat.dispose(); t.dispose();
  // nur die Tiefe behalten: der Farbpuffer der Schattenkarte belegt sonst bei 4096² weitere 64 MB
  const sm = sun.shadow.map; FAR.farMap.value = sm.depthTexture; sm.depthTexture = null; sm.dispose(); FAR.farM.value.copy(sun.shadow.matrix); sun.shadow.map = null;
  Object.assign(c, { left: old.l, right: old.r, top: old.t, bottom: old.b, near: old.n, far: old.f }); c.updateProjectionMatrix(); sun.shadow.mapSize.set(old.s, old.s); return size * size * 4;
}
let bl; function blank() { if (bl) return bl; bl = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); bl.compareFunction = THREE.LessEqualCompare; bl.minFilter = bl.magFilter = THREE.LinearFilter; bl.needsUpdate = true; return bl; }
const M = new THREE.Matrix4();
export function link(sun) { sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sun.shadow.updateMatrices(sun); FAR.farN.value.multiplyMatrices(FAR.farM.value, M.copy(sun.shadow.matrix).invert()); }

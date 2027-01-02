/* Race – Aussehen der Strecke „Forest“: Rasen, Waldboden, Wald aus gebackenen Baumbildern, Unterholz, Felsen, bewaldete Berge. Vormittagssonne. */
import { HALF, KERB, noise } from '../track.js';
import { ZONES, PLAN } from './forest-plan.js';
export { ADS } from './forest-plan.js';
export const sky = {
  sun: [0.553, 0.743, 0.377], warm: ['.86', '.74', '.58'], fog: [0.50, 0.60, 0.74], density: 0.00085, light: 0xffeed6, power: 4.5, env: 0.95, cap: 14, dome: 'assets/sky.jpg', hdr: 'assets/sky.hdr',
  grade: 'c = c * c * .5 + c * .8; c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, .84) * vec3(1.03, 1.02, .97);', rise: 'smoothstep(-.02, .2, n.y) * .94 + .06 * smoothstep(.2, .5, n.y)',
  disc: 'c += vec3(1., .93, .8) * pow(max(dot(n, vec3(0.553, 0.743, 0.377)), 0.), 900.) * 14.;',
  leaf: [['5.6', '5.2', '4.5'], ['1.7', '2.', '2.4']], blade: [['5.', '4.7', '4.'], ['1.35', '1.6', '1.9'], ['.38', '.50', '.62'], ['.60', '.57', '.66']]
};
// Regenmorgen: Nebelbänke in der Senke um Start und Ziel, oben im Wald lichter (shade.js mistGLSL)
export const mist = { y: 1.5, h: 6, d: 0.0115 };
export const load = async ({ tex, glb, aniso }) => {
  const [tuD, tuN, peD, peN, liD, liN, meD, fir, firN, leaf, leafN, fir2, fir2N, plants, props, pit] = await Promise.all([
    tex('assets/turf.webp', 1), tex('assets/turf_n.webp'), tex('assets/pebbles.webp', 1), tex('assets/pebbles_n.webp'), tex('assets/litter.webp', 1), tex('assets/litter_n.webp'), tex('assets/meadow.jpg', 1),
    tex('assets/fir.webp', 1, false), tex('assets/fir_n.webp', 0, false), tex('assets/leaf.webp', 1, false), tex('assets/leaf_n.webp', 0, false), tex('assets/fir2.webp', 1, false), tex('assets/fir2_n.webp', 0, false), tex('assets/plants.webp', 1, false), glb('assets/props.glb'), glb('assets/pit.glb')]);
  for (const [t, n] of [[tuD, 4], [liD, 4], [peD, 4], [meD, 2], [tuN, 2], [liN, 2], [peN, 2]]) t.anisotropy = Math.min(aniso, n);   // Boden: viele Lagen, dort zählt jede Abtastung
  return { tuD, tuN, peD, peN, liD, liN, meD, fir, firN, leaf, leafN, fir2, fir2N, plants, props, pit };
};
export function yard(T) {
  const pad = {}, soften = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function gnd(x, z) { const y = T.ground(x, z); if (Math.abs(x) > 95 || z < -180 || z > 220) return y; T.locate(x, z, -1, pad); const n = pad.i < T.N / 2 ? pad.i : pad.i - T.N, a = Math.abs(pad.q); if (n < -80 || n > 100 || a > 90) return y; const w = soften(-80, -52, n) * (1 - soften(78, 100, n)) * soften(13, 17, a) * (1 - soften(pad.q > 0 ? 50 : 36, 88, a)); return y + (T.Y[pad.i] - 0.12 - y) * w; }
  return gnd;
}
export function build({ THREE, T, N, scene, opts, rich, files, loc, gnd, rand, soften, shade, fixed, band, ground, inst, trees, cards }) {
  const { tuD, tuN, peD, peN, liD, liN, meD, fir, firN, leaf, leafN, fir2, fir2N, plants, props, pit } = files, R = HALF, K = KERB, [bx0, bz0, bx1, bz1] = T.bounds;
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
  band((i) => { const e = T.rail(i, -1) + 2.6, a = R + K - 0.05; return [[-e, -0.02], [-(a + (e - a) * 0.66), 0], [-(a + (e - a) * 0.33), 0], [-a, 0]]; }, verge);
  band((i) => { const e = T.rail(i, 1) + 2.6, a = R + K - 0.05; return [[a, 0], [a + (e - a) * 0.33, 0], [a + (e - a) * 0.66, 0], [e, -0.02]]; }, verge);

  /* ---------- Gelände ---------- */
  const PAD = 460, C = 8, forest = (x, z) => noise(x * 0.012 + 40, z * 0.012 + 9) * 0.65 + noise(x * 0.04, z * 0.04) * 0.35;
  { const nx = Math.ceil((bx1 - bx0 + PAD * 2) / C), nz = Math.ceil((bz1 - bz0 + PAD * 2) / C), H = new Float32Array((nx + 1) * (nz + 1)), A = new Float32Array(H.length);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = bx0 - PAD + i * C, z = bz0 - PAD + j * C, k = j * (nx + 1) + i; H[k] = gnd(x, z); T.locate(x, z, -1, loc); const a = Math.hypot(x - T.X[loc.i], z - T.Z[loc.i]), e = T.rail(loc.i, loc.q < 0 ? -1 : 1); if (a < e + C * 0.9) H[k] -= 0.9; A[k] = Math.min(1, Math.max(0, (a - e - 5) / 14)) * (0.45 + forest(x, z)); }
    const S = 24; for (let cj = 0; cj < nz; cj += S) for (let ci = 0; ci < nx; ci += S) {
      const w = Math.min(S, nx - ci), h = Math.min(S, nz - cj), P = [], Q = [], B = [], I = [], at = (i, j) => H[Math.min(nz, Math.max(0, j)) * (nx + 1) + Math.min(nx, Math.max(0, i))];
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const a = ci + i, b = cj + j; P.push(bx0 - PAD + a * C, at(a, b), bz0 - PAD + b * C); const dx = at(a - 1, b) - at(a + 1, b), dz = at(a, b - 1) - at(a, b + 1), l = Math.hypot(dx, 2 * C, dz); Q.push(dx / l, 2 * C / l, dz / l); B.push(0, 0, 0, A[b * (nx + 1) + a]); }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, c = a + w + 1; I.push(a, c, a + 1, a + 1, c, c + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(B, 4)); g.setIndex(I); const m = new THREE.Mesh(g, land); m.receiveShadow = true; m.renderOrder = 1; scene.add(fixed(m));
    } }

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
    const far = opts.msaa > 2 ? 150 : 110, RW = 16, dens = opts.msaa > 2 ? 1 : 0.6, plant = cards(plants, RW, far);
    for (let r = 0; r * RW < N; r++) { const l = [], c0 = (r * RW + RW / 2) % N, put = (i, q, u, cell, w, h, b) => { const x = T.X[i] - T.TZ[i] * q + T.TX[i] * u, z = T.Z[i] + T.TX[i] * q + T.TZ[i] * u, e = T.rail(i, q < 0 ? -1 : 1); l.push([x, (Math.abs(q) < e + 2.4 ? T.surf(i, q) : gnd(x, z)) - 0.02, z, Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, cell, w, h, b]); };
      for (const sd of [-1, 1]) { const e0 = T.rail(c0, sd), a0 = HALF + KERB + 0.12, L = RW * T.ds; const pit = (i) => { const n = i < N / 2 ? i : i - N; return sd > 0 ? n > -62 && n < 77 : n > -22 && n < 62; };
        for (let n = 0; n < (e0 - a0 + 0.6) * L * 11.5 * dens; n++) { const i = (r * RW + Math.floor(rnd() * RW)) % N, e = T.rail(i, sd), a = a0 + rnd() * (e + 0.6 - a0), u = rnd() * T.ds, gv = T.gravel(i, sd) > 0.42 && a > HALF + KERB + 1.9 && a < e - 0.5; if (gv) continue; const t = Math.min(1, (a - a0) / 4), rail = Math.max(0, 1 - Math.abs(a - e) / 0.7), h = 0.26 + 0.1 * t + 0.3 * rail * rnd() + 0.1 * rnd(); put(i, sd * a, u, rail > 0.4 && rnd() < 0.5 ? 1 : 0, 0.46 + rnd() * 0.4, h, 0.85 + rnd() * 0.3); }
        for (let n = 0; n < 17 * L * 3.4 * dens; n++) { const i = (r * RW + Math.floor(rnd() * RW)) % N; if (pit(i)) continue; const e = T.rail(i, sd), d = Math.pow(rnd(), 1.5) * 17, a = e + 0.5 + d, wood = d / 17, g = rnd(); if (T.locate(T.X[i] - T.TZ[i] * sd * a, T.Z[i] + T.TX[i] * sd * a, -1, loc) && Math.abs(loc.q) < T.rail(loc.i, loc.q < 0 ? -1 : 1) + 0.3) continue;
          if (wood > 0.35 && g < 0.1) put(i, sd * a, rnd() * T.ds, 3 + Math.floor(rnd() * 2), 0.8 + rnd() * 0.5, 0.8 + rnd() * 0.4, 0.42 + rnd() * 0.25); else if (g > 0.965) put(i, sd * a, rnd() * T.ds, 5 + Math.floor(rnd() * 2), 1.6 + rnd(), 1.5 + rnd() * 0.9, 0.9); else put(i, sd * a, rnd() * T.ds, g < 0.62 ? 1 : 2, 0.7 + rnd() * 0.6, (0.34 + rnd() * 0.42) * (1 - wood * 0.35), 0.74 + rnd() * 0.36); }
      // Farn, Sträucher und hohe Halme weiter hinein in den Wald
        for (let n = 0; n < 40 * L * 0.3 * dens; n++) { const i = (r * RW + Math.floor(rnd() * RW)) % N; if (pit(i)) continue; const a = T.rail(i, sd) + 12 + rnd() * 40, x = T.X[i] - T.TZ[i] * sd * a, z = T.Z[i] + T.TX[i] * sd * a, d = free(x, z); if (d === false || d < 6) continue; const g = rnd(), wood = forest(x, z) > 0.4; if (wood ? g < 0.6 : g < 0.12) put(i, sd * a, 0, 3 + Math.floor(rnd() * 2), 1 + rnd() * 0.8, 0.8 + rnd() * 0.6, 0.45 + rnd() * 0.3); else if (g > 0.8) put(i, sd * a, 0, 5 + Math.floor(rnd() * 2), 1.8 + rnd() * 1.4, 1.5 + rnd() * 1.3, 0.8); else put(i, sd * a, 0, 1 + Math.floor(rnd() * 2), 1.1 + rnd() * 0.8, 0.4 + rnd() * 0.5, 0.7 + rnd() * 0.35); } }
      if (l.length) plant(l, rnd); }
  }

  /* ---------- Felsen, Stümpfe, liegende Stämme am Waldrand ---------- */
  { const list = {}; props.scene.updateMatrixWorld(true); const M4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), add = (n, x, z, s, sink) => { e4.set((rnd() - 0.5) * 0.24, rnd() * 6.28, (rnd() - 0.5) * 0.24); (list[n] ??= []).push(new THREE.Matrix4().compose(new THREE.Vector3(x, gnd(x, z) - sink * s, z), q4.setFromEuler(e4), new THREE.Vector3(s, s, s))); };
    for (let n = 0; n < 900; n++) { const i = Math.floor(rnd() * N), sd = rnd() < 0.5 ? -1 : 1, a = T.rail(i, sd) + 3.4 + Math.pow(rnd(), 1.6) * 34, x = T.X[i] - T.TZ[i] * sd * a, z = T.Z[i] + T.TX[i] * sd * a, d = free(x, z); if (d === false || d < 3.2) continue; const k = rnd(); if (k < 0.62) add('rock' + Math.floor(rnd() * 4), x, z, 0.16 + Math.pow(rnd(), 3) * 0.85, 0.3); else if (k < 0.8) add('stump', x, z, 0.5 + rnd() * 0.4, 0.06); else add('trunk', x, z, 1 + rnd() * 0.9, 0.03); }
    for (const n in list) { const o = props.scene.getObjectByName(n); let g = null, m = null; o.traverse((c) => { if (c.isMesh) { g = c.geometry.clone().applyMatrix4(c.matrixWorld); m = c.material; } }); m.roughness = 0.95; m.metalness = 0; m.roughnessMap = m.metalnessMap = m.aoMap = null; inst(g, shade(m), list[n], true, 220, 200); } }

  /* ---------- Berge am Horizont: Kranz aus Hügeln, schließt am Rand des Geländes an ---------- */
  { const SEG = rich ? 420 : 240, cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, hx = (bx1 - bx0) / 2 + PAD - 12, hz = (bz1 - bz0) / 2 + PAD - 12, OFF = [-14, 40, 110, 190, 280, 380, 500, 640, 800, 980, 1180, 1420, 1700], P = [], A = [], I = [], w = OFF.length;
    for (let i = 0; i <= SEG; i++) { const a = (i % SEG) / SEG * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), rb = Math.min(hx / Math.max(1e-6, Math.abs(c)), hz / Math.max(1e-6, Math.abs(s))), edge = gnd(cx + c * rb * 0.995, cz + s * rb * 0.995); OFF.forEach((o, j) => { const d = rb + o * (1 + rb / 2600), x = cx + c * d, z = cz + s * d, u = Math.max(0, o) / 1700, rg = 1 - Math.abs(noise(x * 0.0019 + 70, z * 0.0019 + 70) * 2 - 1), h = 10 + 330 * Math.pow(u, 0.8) * (0.25 + 0.75 * rg * rg) + 60 * u * noise(x * 0.009 + 9, z * 0.009 + 9) + 7 * noise(x * 0.11, z * 0.11), k = soften(0, 210, o); P.push(x, j ? edge * (1 - k) + h * k : edge - 3, z); A.push(0, 0, 0, 0); if (i < SEG && j < w - 1) { const p = i * w + j; I.push(p, p + 1, p + w, p + 1, p + w + 1, p + w); } }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals(); peaks.side = THREE.DoubleSide; const m = new THREE.Mesh(g, peaks); m.frustumCulled = false; m.renderOrder = 1; scene.add(fixed(m)); }
  return { trees: firs.length + firs2.length + leaves.length, box: [-12, 48], stand: { i: 25, q: -(T.rail(25, -1) + 15), title: 'FOREST GP' }, scenery: PLAN(pit) };
}

/* Race – bewegliches Fahrwerk bei Autos, an denen man es sieht (Buggy, Hot Rod): Lenker, Federn, Dämpfer, Blattfedern und Starrachsen gehen mit den Rädern.
 * Kein eigener Knoten je Teil: jede Ecke des Rumpfs weiß, wie weit sie dem Hub der vier Räder folgt (0 = am Rahmen, 1 = am Rad),
 * der Shader hebt sie danach an. Querlenker schwenken so, Schraubenfedern werden zusammengedrückt.
 *   linked(id)            hat dieses Auto ein bewegliches Fahrwerk?
 *   rig(id, scene)        einmal beim Laden: Anteile als Attribut sus an alle Netze des Rumpfs
 *   link(mat, U)          Material folgt U.value = Hub (FL, FR, RL, RR) in Metern
 *   share(id, teil)       → f(x, y, z) → [Hub links, Hub rechts, vorn?] | null */
import * as THREE from 'three';
const clamp = (x) => Math.min(1, Math.max(0, x)), lerp = (a, b, x) => clamp((x - a) / (b - a));
// Starrachse: die Mitte folgt beiden Rädern, jedes Ende seinem eigenen (w = Abstand der Räder von der Mitte)
const axle = (x, w, k = 1) => [(1 + x / w) / 2 * k, (1 - x / w) / 2 * k];
const RULE = {
  // Einzelradaufhängung: Maße je Achse [innen, außen am Querlenker, Anteil am Federfuß, Federfuß unten, oben, Grenze der oberen Lager]
  pbuggy({ m, lo, hi, c }) {
    const f = c[2] > 0.8 && c[2] < 1.32, r = c[2] < -0.85 && c[2] > -1.35, a = Math.abs(c[0]); if (!f && !r || a < 0.3 && !/lenker/.test(m)) return null;
    const [x0, x1, foot, y0, y1, top] = f ? [0.46, 0.76, 0.55, 0.36, 0.65, 0.6] : [0.49, 0.78, 0.69, 0.5, 0.8, 0.72], L = c[0] > 0, own = (w) => (L ? [w, 0, f] : [0, w, f]), in0 = Math.min(Math.abs(lo[0]), Math.abs(hi[0])), out = Math.max(Math.abs(lo[0]), Math.abs(hi[0]));
    if (/feder/.test(m)) return (x, y) => own(foot * (1 - lerp(y0, y1, y)));
    if (c[1] > top || /bolzen/.test(m) && hi[1] > y1 - 0.02 && a > x0 && a < 0.64) return null;   // obere Gelenke, Kappe und Kolbenstange sitzen fest am Rahmen
    if (in0 > 0.64) return () => own(1);                                                   // Radträger und äußere Gelenke
    if (/lenker/.test(m)) return out - in0 > 0.14 ? (x) => own(lerp(in0 + 0.02, out - 0.03, Math.abs(x))) : () => own(lerp(x0, x1, a));   // Lenker, Spurstange, Antriebswelle; kurze Gelenke gehen als Ganzes mit
    if (/daempfer/.test(m)) return () => own(foot);
    if (/bolzen/.test(m)) return () => own(lerp(x0, x1, a));
    return null;
  },
  hotrod({ m, lo, hi, c }) {
    const a = Math.abs(c[0]);
    if (c[2] > 1.3 && c[2] < 1.51 && c[1] < 0.43) {
      const on = (k) => (x, y, z) => [...axle(x, 0.781, k(x, y, z)), true];
      if (lo[0] < -0.4 && hi[0] > 0.4 && hi[1] < 0.3) return on((x) => clamp((x / 0.45) ** 2));   // Querblattfeder: Mitte am Rahmen, Enden an der Achse
      if (lo[0] < -0.6 && hi[0] > 0.6 || a > 0.62 || a > 0.4 && hi[1] < 0.31) return on(() => 1);  // Faustachse, Achsschenkel, untere Dämpferhälfte
      return null;
    }
    if (c[2] < -0.9 && c[2] > -1.9 && hi[1] < 0.68) {
      const on = (k) => (x, y, z) => [...axle(x, 0.835, k(x, y, z)), false], l = hi[2] - lo[2], near = c[2] > -1.55 && c[2] < -1.34;
      if (/^355r/.test(m)) return lo[2] < -1.7 ? on((x, y, z) => lerp(-1.77, -1.55, z)) : on(() => 1);   // Achsrohr mit Differenzial; Stabilisator und Panhardstab hängen hinten am Rahmen
      if (/^material/.test(m) && l > 0.75 && a > 0.26 && a < 0.42) return on((x, y, z) => clamp(1 - ((z + 1.4) / 0.47) ** 2));   // Blattfedern
      if (near && l < 0.2 && hi[1] < 0.6) return on(() => 1);                              // Briden, Federplatten, Schrauben
    }
    return null;
  }
};
export const linked = (id) => id in RULE;
export const share = (id, piece) => RULE[id]?.(piece) || null;
/** zusammenhängende Stücke eines Netzes: Kiste, Mitte, Ecken */
export function pieces(g) {
  const p = g.attributes.position, I = g.index, n = p.count, at = new Map(), par = [], id = new Int32Array(n), top = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let i = 0; i < n; i++) { const k = Math.round(p.getX(i) * 2000) + ',' + Math.round(p.getY(i) * 2000) + ',' + Math.round(p.getZ(i) * 2000); let j = at.get(k); if (j === undefined) { j = par.length; at.set(k, j); par.push(j); } id[i] = j; }
  for (let i = 0; i < I.count; i += 3) { const a = top(id[I.getX(i)]); par[top(id[I.getX(i + 1)])] = a; par[top(id[I.getX(i + 2)])] = a; }
  const by = new Map(); for (let i = 0; i < n; i++) { const r = top(id[i]), v = [p.getX(i), p.getY(i), p.getZ(i)]; let b = by.get(r); if (!b) by.set(r, b = { lo: [...v], hi: [...v], v: [] }); b.v.push(i); for (let k = 0; k < 3; k++) { b.lo[k] = Math.min(b.lo[k], v[k]); b.hi[k] = Math.max(b.hi[k], v[k]); } }
  for (const b of by.values()) b.c = b.lo.map((x, k) => (x + b.hi[k]) / 2); return [...by.values()];
}
export function weights(id, m, g) {
  const p = g.attributes.position, W = new Float32Array(p.count * 4); let n = 0;
  for (const b of pieces(g)) { const f = share(id, { m, ...b }); if (!f) continue; n++; for (const i of b.v) { const [l, r, front] = f(p.getX(i), p.getY(i), p.getZ(i)), o = i * 4 + (front ? 0 : 2); W[o] = l; W[o + 1] = r; } }
  return { W, n };
}
export function rig(id, scene, part) { if (!linked(id)) return; scene.traverse((o) => { if (o.isMesh && /^body/.test(part(o)) && o.geometry.index) o.geometry.setAttribute('sus', new THREE.BufferAttribute(weights(id, o.material.name, o.geometry).W, 4)); }); }
export function link(m, U) {
  const own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'), f = m.onBeforeCompile, k = own ? m.customProgramCacheKey.bind(m) : () => '';
  m.onBeforeCompile = (s, r) => { if (own) f.call(m, s, r); s.uniforms.suD = U; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 sus; uniform vec4 suD;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += dot(sus, suD);'); };
  m.customProgramCacheKey = () => 'link' + k(); return m;
}

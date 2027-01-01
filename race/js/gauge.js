/* Race – körperliche Instrumente: beleuchtetes Zifferblatt, Ring mit Tiefe, Zeiger mit Nabe und Schatten, Glas mit Spiegelung.
 * Alles liegt in einem Rahmen (dash-aux.js frame): +z zum Fahrer, +x nach rechts, Ursprung in der Mitte des Blatts.
 *   dialSet() → { face(rahmen, r, tex, uv), ring(rahmen, r), hand(rahmen, r, { color, from, to, hub }) → set(winkel, dt), glass(rahmen, r | [b, h]), lamps(rahmen, liste) → set(k, farbe), close(gruppe), free }
 *   hand: Winkel im Uhrzeigersinn ab „rechts“ (wie auf der Leinwand); der Zeiger läuft mit etwas Trägheit nach. Ringe und Gläser werden zu je einem Netz zusammengefasst (close). */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { windowLight } from './cablight.js';
const TAU = Math.PI * 2;
// Dachförmiger Zeiger mit Gegengewicht, flach = nur der Umriss (Schatten)
function blade(from, to, w, h) {
  const p = [[from, -w], [to, -w * 0.32], [to, w * 0.32], [from, w]], m = [[from, 0, h], [to, 0, h * 0.55]], v = [], t = (...q) => q.forEach((a) => v.push(a[0], a[1], a[2] || 0));
  t(p[0], p[1], m[1]); t(p[0], m[1], m[0]); t(p[2], p[3], m[0]); t(p[2], m[0], m[1]); t(p[1], p[2], m[1]); t(p[3], p[0], m[0]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}
const tint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const bare = (g) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (!/^(position|normal|color)$/.test(k)) o.deleteAttribute(k); return o; };
export function dialSet() {
  const rings = [], panes = [], own = [], keep = (o) => { own.push(o); return o; }, lit = (o) => keep(windowLight(new THREE.MeshStandardMaterial(o))), soft = keep(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false, fog: false }));
  const into = (f, g, list) => { f.updateMatrix(); list.push(bare(g).applyMatrix4(f.matrix)); };
  return {
    face(f, r, tex, uv, glow = 0.5) { const g = new THREE.CircleGeometry(r, 48), u = g.attributes.uv; if (uv) for (let i = 0; i < u.count; i++) u.setXY(i, uv[0] + (uv[1] - uv[0]) * u.getX(i), uv[2] + (uv[3] - uv[2]) * u.getY(i)); const m = new THREE.Mesh(g, lit({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: glow, roughness: 0.62, fog: false })); f.add(m); return m; },
    // Wanne: außen schmaler Wulst, innen schräge dunkle Wand bis aufs Blatt
    ring(f, r) { const p = [[1.0, 0.005], [0.985, 0.03], [1.0, 0.125], [1.022, 0.15], [1.05, 0.15], [1.072, 0.125], [1.08, 0]].map(([a, z]) => new THREE.Vector2(a * r, z * r)), g = new THREE.LatheGeometry(p.reverse(), 56); g.rotateX(Math.PI / 2); into(f, g, rings); },
    hand(f, r, { color, from = -0.19, to = 0.82, hub = '#17181b', w = 0.036, z = 0.055 }) {
      const turn = new THREE.Group(), dark = new THREE.Group(), cap = new THREE.SphereGeometry(r * 0.115, 24, 10, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.62), foot = new THREE.CylinderGeometry(r * 0.115, r * 0.125, r * z, 24, 1, true).rotateX(Math.PI / 2).translate(0, 0, -r * z / 2);
      const g = mergeGeometries([tint(bare(blade(r * from, r * to, r * w, r * 0.03)), color), ...(hub ? [tint(bare(cap), hub), tint(bare(foot), hub)] : [])]), m = new THREE.Mesh(g, lit({ vertexColors: true, roughness: 0.42, emissive: 0xffffff, emissiveIntensity: 1, fog: false })); glow(m.material); turn.position.z = r * z; turn.add(m);
      // Schatten aufs Blatt: nach unten rechts versetzt, dreht sich mit, der Versatz nicht
      const s = new THREE.Mesh(blade(r * from, r * to, r * w * 1.25, 0), soft); dark.position.set(r * 0.022, -r * 0.045, r * 0.008); dark.add(s); s.renderOrder = 1; f.add(dark, turn);
      let a = null, v = 0; return (want, dt = 1 / 60) => { if (a === null || dt > 0.2) { a = want; v = 0; } else { const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let i = 0; i < n; i++) { v += ((want - a) * 620 - v * 36) * h; a += v * h; } } turn.rotation.z = dark.rotation.z = -a; };
    },
    glass(f, s, z = 0.13) { const round = !Array.isArray(s), g = round ? new THREE.SphereGeometry(s * 2.6, 32, 6, 0, TAU, 0, Math.asin(1 / 2.6)).rotateX(Math.PI / 2).translate(0, 0, s * (z - Math.sqrt(2.6 ** 2 - 1))) : new THREE.PlaneGeometry(s[0], s[1]).translate(0, 0, z); into(f, g, panes); },
    // erhabene Lämpchen, je eins mit eigener Farbe: { x, y, r }
    lamps(f, list) { const g = new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), m = new THREE.InstancedMesh(g, lit({ color: 0xffffff, roughness: 0.22, fog: false }), list.length), M = new THREE.Matrix4(), c = new THREE.Color(); list.forEach((l, i) => { m.setMatrixAt(i, M.makeScale(l.r, l.r, l.r * 0.8).setPosition(l.x, l.y, l.z || 0)); m.setColorAt(i, c.set(0x111111)); }); glow(m.material, 2.2); m.frustumCulled = false; f.add(m); return (i, col) => { m.setColorAt(i, c.set(col)); m.instanceColor.needsUpdate = true; }; },
    close(group) {
      if (rings.length) group.add(new THREE.Mesh(mergeGeometries(rings), lit({ color: 0x141518, roughness: 0.42, metalness: 0.1, side: THREE.DoubleSide, fog: false })));
      // Glas: nur was es spiegelt, kommt aufs Bild
      if (panes.length) { const m = new THREE.Mesh(mergeGeometries(panes), lit({ color: 0x000000, roughness: 0.07, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 0.55, fog: false })); m.renderOrder = 3; group.add(m); }
      rings.length = panes.length = 0;
    },
    free() { own.forEach((m) => m.dispose()); }
  };
}
// Leuchtkraft aus der Eigenfarbe: kräftige Farben leuchten, dunkle bleiben aus
function glow(m, k = 0.55) { const f = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m); m.onBeforeCompile = (s, r) => { f.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = diffuseColor.rgb * smoothstep(.12, .6, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))) * ${k.toFixed(2)};`); }; m.customProgramCacheKey = () => 'glow' + k + key(); }

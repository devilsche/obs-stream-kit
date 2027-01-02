/* Race – Physik auf Jolt (race/vendor/jolt-physics.wasm.*). Läuft auch in Node (scripts/check_race.mjs).
 *
 *   const W = createWorld(Jolt, track)
 *   const c = W.add(spec, dims, { i, q })   dims = { wheels, box } aus dem Modell; Startplatz = Streckenpunkt + Versatz
 *   c.input = { throttle 0..1, brake 0..1, steer −1..1 (+ = rechts), hand 0..1 }
 *   W.step(dt)                              feste Schritte zu 1/120 s; c.view(out) liefert die Lage dazwischen fürs Bild
 *   W.hits                                  Berührungen seit dem letzten Leeren: { a, b, x, y, z, nx, ny, nz, v, slide }
 *   W.dents                                 Treffer mit Schaden: { car, x, y, z, nx, ny, nz (Autoachsen, n zeigt ins Auto), dv, s, lost }
 *   W.haz                                   Kisten, Krater, Ölspuren (zone.js): { k: 'crate'|'hole'|'oil', on, s, q, x, y, z, r, w }; W.crate(h), W.hole(h) → Entfernen; W.push(c, vx, vy, vz, Drehung); W.harm(c, Ort, Anteil) = Beschuss
 *   c.shield = fängt den nächsten Schaden ab (gifts.js): dann c.saved und kurz c.proof, damit derselbe Unfall nicht gleich wieder zählt
 *   c.boost, c.fleet = Powerups: Anteil mehr Schub bzw. Höchsttempo
 *   Lastwagen (specs.js): hull = Kästen [z0, z1, y0, y1, Breite] statt der Pkw-Form, vmax = Begrenzer in m/s, 
 *   sag = Einfederung im Stand [vorn, hinten], dual = Zwillingsreifen: Aufstand so weit außen neben der Mitte, upright = Kippschutz,
 *   wheel/clutch/hand/yaw = Trägheit der Räder, Kraft von Kupplung und Handbremse, Drehträgheit. Doppelachsen rechnen mit einem Rad in ihrer Mitte.
 *   W.damage = 0..1                         Schadensfaktor (0 = aus); c.dmg = Zustand, c.repair() macht alles heil
 *
 * Aus Jolt: Federung, Stabilisatoren, Motor, Kupplung, Getriebe, Sperrdifferenzial, Reifenschlupf, Kollisionen nach Masse.
 * Von uns: Luftwiderstand/Abtrieb, Reibkreis je Reifen, Lenkhilfe, Schlupfregelung, ABS, Bremsen im Kies.
 */
import { HALF, KERB, LOOSE } from './track.js';
import { REACH, SIDES, lift, outside, ring, skin } from './crater.js';
import { DRAG, TYRES, aqua, rig } from './tyres.js';
// Rückschaltdrehzahl: höchstens so hoch, dass der Motor im nächstkleineren Gang noch 10 % unter der Hochschaltdrehzahl bleibt – sonst hängt er
// nach dem Zurückschalten im Begrenzer und bremst bei Vollgas (großer Sprung vom ersten zum zweiten Gang)
export const downAt = (sp) => sp.gears.reduce((d, g, i) => (i ? Math.min(d, sp.up * 0.9 * g / sp.gears[i - 1]) : d), sp.down);
export const DT = 1 / 120;
// Windschatten: Reichweite hinter dem Vordermann (m, Stoßstange zu Stoßstange), halbe Breite und größter Anteil, um den der Luftwiderstand sinkt.
// 0.42 bringt höchstens 20 % mehr Endtempo; der Raumserver muss das zulassen (SPEED_MARGIN in race_srv/room.py)
const TOW = { far: 45, wide: 2.2, drag: 0.42 };
const DIG = { from: 9, soft: [0, 0, 0.5, 1, 0.3, 0.55, 0.6, 0.8, 0], push: 1.5, max: 22 };   // quer rutschende Räder graben sich ein: ab diesem Quertempo (m/s), je Untergrund (Liste in tyres.js), Kraft je m/s darüber und höchstens (m/s²)
// Drift (nur Menschen): die Handbremse nimmt der Hinterachse sofort viel Seitenführung (rear) und lässt die Vorderräder etwas weiter einschlagen (front),
// das Heck kommt also früh. Dafür wächst der Winkel gebremst: base = Restdämpfung, grow = solange er zunimmt, far = zusätzlich ab at (rad), back = beim Zurückschwenken
// unter Gegenlenken, sonst pendelt es. Ohne Gegenlenken wirkt nur ein Teil (lazy). gas = so viel Seitenführung hinten kostet Vollgas im Drift: damit hält man ihn.
const DRIFT = { rear: 0.78, front: 0.1, base: 0.8, grow: 4, far: 9, back: 3, at: 0.3, lazy: 0.35, pull: 0.6, gas: 0.35 };
function hold(c, yaw, I) {
  const a = Math.abs(c.beta), far = clamp((a - DRIFT.at) * 3, 0, 1), cs = I.steer * c.beta > 0 ? Math.min(1, Math.abs(I.steer) * 1.5) : 0, hb = I.hand > 0.5;
  return DRIFT.base + (yaw * c.beta > 0 ? (hb ? DRIFT.pull : 1) * (DRIFT.lazy + (1 - DRIFT.lazy) * cs) * (DRIFT.grow + DRIFT.far * far) : DRIFT.back * cs) + (hb ? 2 * far : 0);
}
const OIL = { hold: 1.8, loss: [0.5, 0.7], swing: 0.6, angle: 0.3 };   // Ölfilm am Reifen: Dauer (s), Gripverlust vorn/hinten; so lange (s) und so weit (rad) bricht das Heck aus
const IDS = ['FL', 'FR', 'RL', 'RR'], clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const RPS = 2 * Math.PI / 60;

export function createWorld(J, T) {
  const set = new J.JoltSettings(), pair = new J.ObjectLayerPairFilterTable(2); set.mMaxWorkerThreads = 0;
  pair.EnableCollision(0, 1); pair.EnableCollision(1, 1);
  const b0 = new J.BroadPhaseLayer(0), b1 = new J.BroadPhaseLayer(1), bp = new J.BroadPhaseLayerInterfaceTable(2, 2);
  bp.MapObjectToBroadPhaseLayer(0, b0); bp.MapObjectToBroadPhaseLayer(1, b1);
  set.mObjectLayerPairFilter = pair; set.mBroadPhaseLayerInterface = bp;
  set.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pair, 2);
  const jolt = new J.JoltInterface(set); J.destroy(set);
  const sys = jolt.GetPhysicsSystem(), bodies = sys.GetBodyInterface();
  const V = (x, y, z) => new J.Vec3(x, y, z), F = V(0, 0, 0), F2 = V(0, 0, 0), FP = new J.RVec3(0, 0, 0);
  const cars = [], byId = new Map(), hits = [], dents = [], haz = [], boxes = new Set(), rims = new Set(), near = [];

  /* ---------- Strecke ---------- */
  // Die Bahn liegt in Abschnitten zu PIECE Streckenpunkten: reißt eine Bombe ein Loch (hole), wird nur der betroffene Abschnitt neu gebaut
  const PIECE = 32, ground = [];
  function strip(qa, friction, fine) { for (let i = 0; i < T.N; i += PIECE) { const o = { i0: i, i1: Math.min(T.N, i + PIECE), make: () => lane(qa, fine, o.i0, o.i1), friction, holes: new Set(), body: null }; o.body = fixed(mesh(o.make()), friction); ground.push(o); } }
  function lane(qa, fine, i0, i1) {     // fine: auf Schotter mit Relief das feine Netz aus track.js; qa(i) = Liste seitlicher Abstände an Punkt i
    const n = T.N, tri = [];
    const pt = (i, q) => [T.X[i % n] - T.TZ[i % n] * q, T.surf(i, q), T.Z[i % n] + T.TX[i % n] * q];
    for (let i = i0; i < i1; i++) {
      if (fine && T.rough(i)) { const S = T.sub, C = T.cols; let p = C.map((q) => T.fine(i, 0, q)); for (let u = 1; u <= S; u++) { const r = C.map((q) => (u === S ? T.fine(i + 1, 0, q) : T.fine(i, u / S, q))); for (let k = 0; k + 1 < C.length; k++) tri.push(p[k], p[k + 1], r[k], p[k + 1], r[k + 1], r[k]); p = r; } continue; }
      const A = qa(i), B = qa((i + 1) % n);
      for (let k = 0; k + 1 < A.length; k++) { const p = pt(i, A[k]), r = pt(i, A[k + 1]), s = pt(i + 1, B[k]), t = pt(i + 1, B[k + 1]); tri.push(p, r, s, r, t, s); }
    }
    return tri;
  }
  function mesh(tri) {      // Dreiecke [[x, y, z], …], je drei gegen den Uhrzeiger von oben gesehen
    const list = new J.TriangleList(), a = new J.Float3(0, 0, 0), b = new J.Float3(0, 0, 0), c = new J.Float3(0, 0, 0); list.resize(tri.length / 3);
    for (let i = 0; i < tri.length; i += 3) {
      const t = list.at(i / 3); [[a, 0], [b, 1], [c, 2]].forEach(([f, k]) => { f.x = tri[i + k][0]; f.y = tri[i + k][1]; f.z = tri[i + k][2]; t.set_mV(k, f); });
    }
    const s = new J.MeshShapeSettings(list); [list, a, b, c].forEach(J.destroy); const res = s.Create();   // Liste vorher weg, sonst liegt beim Bauen alles doppelt im Speicher
    if (res.HasError()) throw new Error('Streckennetz: ' + res.GetError().c_str());
    const sh = res.Get(); sh.AddRef(); J.destroy(s); return sh;   // Baudaten gleich wieder freigeben (mehrere MB je Strecke)
  }
  function fixed(shape, friction) {
    const p = new J.RVec3(0, 0, 0), q = new J.Quat(0, 0, 0, 1), s = new J.BodyCreationSettings(shape, p, q, J.EMotionType_Static, 0);
    s.mFriction = friction; s.mRestitution = 0; const b = bodies.CreateBody(s); shape.Release();   // der Körper hält die Form
    bodies.AddBody(b.GetID(), J.EActivation_DontActivate); [p, q, s].forEach(J.destroy); return b;
  }
  const K1 = HALF + KERB * 0.4, K2 = HALF + KERB * 0.8, K3 = HALF + KERB, grid = [-HALF, -3, 0, 3, HALF];
  strip(() => [-K3, -K2, -K1, ...grid, K1, K2, K3], 1, true);
  strip((i) => [-T.rail(i, -1) - 2, -9, -K3], 1); strip((i) => [K3, 9, T.rail(i, 1) + 2], 1);
  // Leitplanken: gerade Kästen, je 3 Streckenpunkte
  [-1, 1].forEach((sd) => {
    const comp = new J.StaticCompoundShapeSettings(), n = T.N, S = 3;
    for (let i = 0; i < n; i += S) {
      const j = Math.min(n, i + S) % n, qa = sd * (T.rail(i, sd) + 0.25), qb = sd * (T.rail(j, sd) + 0.25);
      const a = T.point(i, qa), b = T.point(j, qb), dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), h = Math.atan2(dx, dz) / 2;
      const y = (T.surf(i, qa) + T.surf(j, qb)) / 2, deep = T.under(i) || T.under(i + S), half = V(0.25, deep ? 4 : 1.4, l / 2 + 0.12), p = V((a[0] + b[0]) / 2, y + (deep ? 3.5 : 0.9), (a[2] + b[2]) / 2), q = new J.Quat(0, Math.sin(h), 0, Math.cos(h));
      comp.AddShape(p, q, new J.BoxShapeSettings(half, 0.02), 0);
      if (deep && sd > 0) { const w = T.rail(i, 1) + T.rail(i, -1), top = V(w / 2 + 1, 0.3, l / 2 + 0.3), o = V(p.GetX() + T.TZ[i] * w / 2, y + 7.6, p.GetZ() - T.TX[i] * w / 2); comp.AddShape(o, q, new J.BoxShapeSettings(top, 0.02), 0); [top, o].forEach(J.destroy); }   // Tunneldecke
      [half, p, q].forEach(J.destroy);
    }
    const r = comp.Create(); if (r.HasError()) throw new Error('Leitplanke: ' + r.GetError().c_str());
    const rs = r.Get(); rs.AddRef(); fixed(rs, 0.12).rail = true;
  });

  // Reifenstapel: vier verschraubte Reifen als loser Körper. Sie schlafen, bis jemand sie trifft
  const props = [], byProp = new Map(), PH = 0.44, UP = new J.Quat(0, 0, 0, 1);
  if (T.stacks.length) {
    const cs = new J.CylinderShapeSettings(PH, 0.32, 0.03), shape = cs.Create().Get(); shape.AddRef();
    for (const s of T.stacks) {
      const p = new J.RVec3(s.x, s.y + PH, s.z), b = new J.BodyCreationSettings(shape, p, UP, J.EMotionType_Dynamic, 1); b.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; b.mMassPropertiesOverride.mMass = 48; b.mFriction = 0.75; b.mRestitution = 0.25; b.mLinearDamping = 0.15; b.mAngularDamping = 0.35;
      const body = bodies.CreateBody(b); bodies.AddBody(body.GetID(), J.EActivation_DontActivate); const o = { s, body, moved: false, awake: false }; props.push(o); byProp.set(body.GetID().GetIndexAndSequenceNumber(), o); J.destroy(p); J.destroy(b);
    }
  }
  const awake = new Set(), wake = (o) => { if (o && !o.awake) { o.awake = o.moved = true; awake.add(o); } };
  // Lage der bewegten Stapel fürs Bild: f(stapel, x, y, z, qx, qy, qz, qw); y = Unterkante
  function eachProp(f) { for (const o of awake) { const p = o.body.GetPosition(), x = p.GetX(), y = p.GetY(), z = p.GetZ(), q = o.body.GetRotation(); f(o, x, y, z, q.GetX(), q.GetY(), q.GetZ(), q.GetW()); if (!o.body.IsActive()) { o.awake = false; awake.delete(o); } } }
  function resetProps(f) { for (const o of props) if (o.moved) { const p = new J.RVec3(o.s.x, o.s.y + PH, o.s.z); F.Set(0, 0, 0); F2.Set(0, 0, 0); bodies.SetPositionRotationAndVelocity(o.body.GetID(), p, UP, F, F2); bodies.DeactivateBody(o.body.GetID()); J.destroy(p); o.moved = o.awake = false; if (f) f(o, o.s.x, o.s.y + PH, o.s.z, 0, 0, 0, 1); } awake.clear(); }

  /* ---------- Redzone und Kisten ---------- */
  const drop = (b, id) => () => { boxes.delete(id); rims.delete(id); bodies.RemoveBody(b.GetID()); bodies.DestroyBody(b.GetID()); };
  function crate(h) {
    const a = Math.atan2(T.TX[h.i], T.TZ[h.i]) / 2, hf = V(h.w, 0.75, h.w), sh = new J.BoxShape(hf, 0.03), p = new J.RVec3(h.x, h.y + 0.72, h.z), q = new J.Quat(0, Math.sin(a), 0, Math.cos(a)), s = new J.BodyCreationSettings(sh, p, q, J.EMotionType_Static, 0);
    s.mFriction = 0.5; const b = bodies.CreateBody(s), id = b.GetID().GetIndexAndSequenceNumber(); bodies.AddBody(b.GetID(), J.EActivation_DontActivate); boxes.add(id); [hf, p, q, s].forEach(J.destroy); return drop(b, id);
  }
  // Bombentrichter: Die Fahrbahn bekommt wirklich ein Loch (Form: crater.js), darunter liegt die Mulde mit aufgeworfenem Rand
  function patch(o) {   // Abschnitt der Bahn mit allen seinen Löchern neu bauen
    let tri = o.make(); for (const h of o.holes) { const out = [], R = h.r * REACH + 0.1; for (let k = 0; k < tri.length; k += 3) { const t = [tri[k], tri[k + 1], tri[k + 2]]; if (Math.max(t[0][0], t[1][0], t[2][0]) < h.x - R || Math.min(t[0][0], t[1][0], t[2][0]) > h.x + R || Math.max(t[0][2], t[1][2], t[2][2]) < h.z - R || Math.min(t[0][2], t[1][2], t[2][2]) > h.z + R) { out.push(...t); continue; } for (const p of outside([t], h.edge)) for (let n = 1; n + 1 < p.length; n++) out.push(p[0], p[n], p[n + 1]); } tri = out; }
    const old = o.body; o.body = tri.length ? fixed(mesh(tri), o.friction) : null; if (old) { bodies.RemoveBody(old.GetID()); bodies.DestroyBody(old.GetID()); }
  }
  function hole(h) {
    const K = SIDES, R = [0.3, 0.55, 0.76, 0.92, 1.06, 1.3, REACH], tri = [], up = (a, b, c) => ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0 ? tri.push(a, b, c) : tri.push(a, c, b)), at = (x, z, f) => [x, skin(T, x, z, h.i) + lift(f, h.r), z]; h.edge = ring(h, REACH);
    const P = R.map((f) => ring(h, f).map(([x, z]) => at(x, z, f))), m = at(h.x, h.z, 0); for (let k = 0; k < K; k++) up(m, P[0][k], P[0][(k + 1) % K]); for (let r = 0; r + 1 < R.length; r++) for (let k = 0; k < K; k++) { const n = (k + 1) % K; up(P[r][k], P[r + 1][k], P[r][n]); up(P[r][n], P[r + 1][k], P[r + 1][n]); }
    const near = ground.filter((o) => { const d = Math.ceil(h.r * REACH / T.ds) + 1, n = (h.i - o.i0 + T.N * 2) % T.N; return n < o.i1 - o.i0 + d || n > T.N - d; }); for (const o of near) { o.holes.add(h); patch(o); }
    const b = fixed(mesh(tri), 1), id = b.GetID().GetIndexAndSequenceNumber(), off = drop(b, id); rims.add(id); return () => { for (const o of near) { o.holes.delete(h); patch(o); } off(); };
  }
  function push(c, x, y, z, turn) { const m = c.spec.mass; F.Set(x * m, y * m, z * m); c.body.AddImpulse(F); F.Set(0, turn * m * (c.spec.yaw || 1.6), 0); c.body.AddAngularImpulse(F); }

  /* ---------- Berührungen ---------- */
  const listen = new J.ContactListenerJS();
  function contact(b1p, b2p, mp, sp) {
    const A = J.wrapPointer(b1p, J.Body), B = J.wrapPointer(b2p, J.Body), M = J.wrapPointer(mp, J.ContactManifold), S = J.wrapPointer(sp, J.ContactSettings);
    const ca = byId.get(A.GetID().GetIndexAndSequenceNumber()), cb = byId.get(B.GetID().GetIndexAndSequenceNumber());
    const pa = byProp.get(A.GetID().GetIndexAndSequenceNumber()), pb = byProp.get(B.GetID().GetIndexAndSequenceNumber()), soft = pa || pb, ia = A.GetID().GetIndexAndSequenceNumber(), ib = B.GetID().GetIndexAndSequenceNumber(), wood = boxes.has(ia) || boxes.has(ib), rim2 = rims.has(ia) || rims.has(ib); if (soft) { if (ca || cb || (pa && pb)) { wake(pa); wake(pb); } if (!ca && !cb) return; }
    S.mCombinedFriction = soft ? 0.5 : ca && cb ? 0.22 : (ca || cb).uy < 0.5 ? 0.5 : 0.12;   // auf Dach oder Seite kratzt Blech über den Boden
    S.mCombinedRestitution = ca && cb ? 0.12 : 0.08;
    if (rim2 && (ca || cb) && (ca || cb).speed < 7) { S.mIsSensor = true; return; }   // lockere Erde gibt im Schritttempo nach, sonst gräbt sich die Stoßstange im Trichter fest; die Räder tragen weiter
    const n = M.mWorldSpaceNormal, nx = n.GetX(), ny = n.GetY(), nz = n.GetZ(), p = M.GetWorldSpaceContactPointOn1(0), x = p.GetX(), y = p.GetY(), z = p.GetZ();
    const va = vel(ca, x, y, z, [0, 0, 0]), vb = vel(cb, x, y, z, [0, 0, 0]), dx = va[0] - vb[0], dy = va[1] - vb[1], dz = va[2] - vb[2];
    const vn = dx * nx + dy * ny + dz * nz, sl = Math.hypot(dx - vn * nx, dy - vn * ny, dz - vn * nz);
    if (hits.length < 160) hits.push({ a: ca || null, b: cb || null, x, y, z, nx, ny, nz, v: Math.max(0, vn) * (soft ? 0.16 : wood ? 0.6 : rim2 ? 0.2 : 1), slide: soft ? 0 : sl, soft: !!soft, mat: ca && cb ? 'car' : soft ? 'tyre' : wood ? 'wood' : rim2 ? 'dirt' : null });
  }
  function vel(c, x, y, z, o) {
    if (!c) return o; const s = c.cur, rx = x - s.x, ry = y - s.y, rz = z - s.z;
    o[0] = s.vx + s.wy * rz - s.wz * ry; o[1] = s.vy + s.wz * rx - s.wx * rz; o[2] = s.vz + s.wx * ry - s.wy * rx; return o;
  }
  listen.OnContactValidate = () => J.ValidateResult_AcceptAllContactsForThisBodyPair;
  listen.OnContactAdded = contact; listen.OnContactPersisted = contact; listen.OnContactRemoved = () => {};
  sys.SetContactListener(listen);

  /* ---------- Autos ---------- */
  function curve(c, pts) { c.Clear(); pts.forEach((p) => c.AddPoint(p[0], p[1])); }
  const shapes = new Map();   // Karosserieform je Autotyp nur einmal bauen
  function add(spec, dims, at) { spec = rig(T, spec);   // bei Regen gelten nasse Werte
    const box = dims.box, wh = dims.wheels, ids = ['FL', 'FR', 'RL', 'RR'], hw = Math.max(wh.FL.x + wh.FL.w / 2, wh.RL.x + wh.RL.w / 2) + 0.015;
    const wb = wh.FL.z - wh.RL.z;
    if (!shapes.has(spec)) {
    // Karosserie: unten achteckig (gleitet an Planken und Flanken ab), oben schmale Kabine
    const hull = (pts) => { const s = new J.ConvexHullShapeSettings(); pts.forEach((p) => { const v = V(...p); s.mPoints.push_back(v); J.destroy(v); }); return s; };
    const y0 = Math.max(0.2, box.y0 + 0.08), y1 = box.y0 + (box.y1 - box.y0) * 0.52, low = [], top = [];
    for (const y of [y0, y1]) for (const s of [-1, 1]) low.push([s * hw, y, box.z0 + 0.45], [s * hw, y, box.z1 - 0.55], [s * hw * 0.72, y, box.z0], [s * hw * 0.68, y, box.z1]);
    for (const s of [-1, 1]) top.push([s * hw * 0.86, y1, box.z0 * 0.6], [s * hw * 0.86, y1, box.z1 * 0.45], [s * hw * 0.62, box.y1, -0.9], [s * hw * 0.62, box.y1, 0.25]);
    const comp = new J.StaticCompoundShapeSettings(), o = V(0, 0, 0), id = new J.Quat(0, 0, 0, 1);
    // eigene Kästen aus den Fahrdaten (Fahrerhaus, Rahmen, Aufbau), Ecken abgeschrägt; sonst Pkw-Form
    if (spec.hull) for (const [z0, z1, a, b, w = 1] of spec.hull) { const p = [], c = Math.min(0.35, (z1 - z0) * 0.2), x = hw * w; for (const y of [a, b]) for (const s of [-1, 1]) p.push([s * x, y, z0 + c], [s * x, y, z1 - c], [s * (x - 0.28), y, z0], [s * (x - 0.28), y, z1]); comp.AddShape(o, id, hull(p), 0); }
    else { comp.AddShape(o, id, hull(low), 0); comp.AddShape(o, id, hull(top), 0); }
    const base = comp.Create().Get(), com = base.GetCenterOfMass(), cz = wh.RL.z + wb * spec.front;
    const off = V(-com.GetX(), spec.com - com.GetY(), cz - com.GetZ()), sh = new J.OffsetCenterOfMassShapeSettings(off, comp).Create().Get();
    sh.AddRef(); shapes.set(spec, sh); [off, o, id].forEach(J.destroy);
    }
    const shape = shapes.get(spec);
    const i = at.i, P = T.point(i, at.q), yaw = Math.atan2(T.TX[i % T.N], T.TZ[i % T.N]), pos = new J.RVec3(P[0], T.surf(i, at.q) + 0.08, P[2]), rot = new J.Quat(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2));
    const bs = new J.BodyCreationSettings(shape, pos, rot, J.EMotionType_Dynamic, 1);
    bs.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; bs.mMassPropertiesOverride.mMass = spec.mass;
    bs.mFriction = 0.2; bs.mLinearDamping = 0; bs.mAngularDamping = 0.05; bs.mMotionQuality = J.EMotionQuality_LinearCast; bs.mAllowSleeping = false; bs.mEnhancedInternalEdgeRemoval = true;
    const body = bodies.CreateBody(bs);

    const vs = new J.VehicleConstraintSettings(); vs.mMaxPitchRollAngle = Math.PI;   // keine Grenze: Autos dürfen sich überschlagen
    vs.mWheels.clear();
    const maxS = 0.62, disc = [];   // disc = Bremse je Rad: { w, m }, das ABS regelt darüber jedes Rad für sich
    ids.forEach((k, n) => {
      const w = new J.WheelSettingsWV(), front = n < 2, sp = spec.travel, stat = 9.81 / Math.pow(2 * Math.PI * spec.spring[front ? 0 : 1], 2);
      // Ruhelage: Radmitte dort, wo sie im Modell sitzt
      const free = sp[1] + 0.02, rest = Math.max(sp[0], free - (spec.sag?.[front ? 0 : 1] ?? stat)), v = V(wh[k].x + (front ? 0 : Math.sign(wh[k].x) * (spec.dual || 0)), wh[k].y + rest, wh[k].z); w.mPosition = v; J.destroy(v);
      w.mSuspensionMinLength = sp[0]; w.mSuspensionMaxLength = free; w.mSuspensionPreloadLength = 0;
      w.mSuspensionSpring.mFrequency = spec.spring[front ? 0 : 1]; w.mSuspensionSpring.mDamping = spec.damp;
      w.mRadius = wh[k].r; w.mWidth = wh[k].w * 0.9; w.mInertia = (spec.wheel || 26) * wh[k].r * wh[k].r;   // Rad samt Antriebsstrang; Jolt überträgt Kraft über Schlupf ~ Moment · dt / Trägheit
      w.mAngularDamping = 0.05;
      w.mMaxSteerAngle = front ? maxS : 0; w.mMaxHandBrakeTorque = front ? 0 : spec.hand || 4500; w.mMaxBrakeTorque = spec.brake * (front ? spec.bias : 1 - spec.bias) * 2; disc.push({ w, m: w.mMaxBrakeTorque, k: 1 });
      const g = Math.pow(spec.grip * (front ? 0.985 : 1.03 + 0.03 * spec.stab), 2);   // Jolt nimmt die Wurzel aus Reifen- mal Fahrbahnreibung (hier 1)
      curve(w.mLongitudinalFriction, [[0, 0], [0.07, g * 1.06], [0.2, g * 0.98], [1, g * 0.8]]);
      curve(w.mLateralFriction, [[0, 0], front ? [2, g * 0.62] : [1.4, g * 0.64], [front ? 4.5 : 3.3, g], [9, g * 0.985], [20, g * 0.88], [90, g * 0.74]]);
      vs.mWheels.push_back(w);
    });
    const ct = new J.WheeledVehicleControllerSettings(), E = ct.mEngine, G = ct.mTransmission;
    E.mMaxTorque = spec.torque; E.mMinRPM = spec.rpm[0]; E.mMaxRPM = spec.rpm[1]; E.mInertia = spec.inertia; E.mAngularDamping = 0.25; curve(E.mNormalizedTorque, spec.curve);
    G.mMode = J.ETransmissionMode_Auto; G.mGearRatios.clear(); spec.gears.forEach((g) => G.mGearRatios.push_back(g)); G.mReverseGearRatios.clear(); G.mReverseGearRatios.push_back(-spec.gears[0]);
    G.mSwitchTime = spec.shift; G.mClutchReleaseTime = spec.shift * 0.8; G.mSwitchLatency = 0.35; G.mShiftUpRPM = spec.up; G.mShiftDownRPM = downAt(spec); G.mClutchStrength = spec.clutch || 14;
    ct.mDifferentials.clear(); ct.mDifferentialLimitedSlipRatio = 1.4;
    spec.split.forEach((t, a) => { if (!t) return; const d = new J.VehicleDifferentialSettings(); d.mLeftWheel = a * 2; d.mRightWheel = a * 2 + 1; d.mDifferentialRatio = spec.final; d.mLimitedSlipRatio = spec.lsd; d.mEngineTorqueRatio = t; ct.mDifferentials.push_back(d); });
    vs.mController = ct;
    vs.mAntiRollBars.clear(); spec.roll.forEach((k, a) => { const r = new J.VehicleAntiRollBar(); r.mLeftWheel = a * 2; r.mRightWheel = a * 2 + 1; r.mStiffness = k; vs.mAntiRollBars.push_back(r); });
    const con = new J.VehicleConstraint(body, vs), tester = new J.VehicleCollisionTesterCastCylinder(1, 0.12); tester.AddRef(); con.SetVehicleCollisionTester(tester);
    sys.AddConstraint(con); const stepper = new J.VehicleConstraintStepListener(con); sys.AddStepListener(stepper);
    const ctl = J.castObject(con.GetController(), J.WheeledVehicleController);
    bodies.AddBody(body.GetID(), J.EActivation_Activate);

    const wheels = ids.map((k, n) => J.castObject(con.GetWheel(n), J.WheelWV));
    // Reibkreis: wer am Rad stark beschleunigt, bremst oder es blockiert, hat dort weniger Seitenführung
    const tire = new J.WheeledVehicleControllerCallbacksJS();
    tire.OnTireMaxImpulseCallback = (n, res, susp, lonF, latF, lonS, latS) => {
      const r = J.wrapPointer(res, J.TireMaxImpulseCallbackResult), g = car.grip[n], use = clamp(Math.abs(lonS) / 0.22, 0, 1);
      r.mLongitudinalImpulse = lonF * susp * g; r.mLateralImpulse = latF * susp * g * (1 - (n > 1 && car.input.hand > 0.5 ? DRIFT.rear : 0.4) * use * use) * (n > 1 && !car.input.fast ? 1 - DRIFT.gas * (car.loose || 0) * (car.gas || 0) : 1);
    };
    tire.SetWheeledVehicleController(ctl);

    const S0 = () => ({ x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, susp: [0, 0, 0, 0], rot: [0, 0, 0, 0], steer: 0 });
    const car = {
      spec, dims, body, con, ctl, wheels, disc, wb, zc: wh.RL.z + wb * spec.front, input: { throttle: 0, brake: 0, steer: 0, hand: 0 }, tow: 0, haz, boost: 0, fleet: 0, grip: [1, 1, 1, 1], film: [0, 0, 0, 0], oily: 0, swing: 0, over: 0, dig: 0, lean: 0, surf: [0, 0, 0, 0], slip: [0, 0, 0, 0], slide: [0, 0, 0, 0], dmg: fresh(), peak: 0, load: [0, 0, 0, 0],
      prev: S0(), cur: S0(), loc: { i, s: 0, q: 0, y: 0 }, steer: 0, speed: 0, fwd: 0, beta: 0, rpm: spec.rpm[0], gear: 1, gas: 0, brake: 0, air: false, id: body.GetID().GetIndexAndSequenceNumber(),
      attach: ids.map((k, n) => { const st = 9.81 / Math.pow(2 * Math.PI * spec.spring[n < 2 ? 0 : 1], 2), free = spec.travel[1] + 0.02; return wh[k].y + Math.max(spec.travel[0], free - (spec.sag?.[n < 2 ? 0 : 1] ?? st)); }), held: true
    };
    car.place = (i2, q2) => { car.film.fill(0); car.oily = car.swing = car.over = car.dig = 0;
      for (const h of haz) if (h.k === 'crate' && h.on && Math.abs(((i2 - h.i + T.N * 1.5) % T.N) - T.N / 2) * T.ds < 5 && Math.abs(h.q - q2) < 2.2) q2 = h.q > 0 ? h.q - 2.9 : h.q + 2.9;   // nicht in eine Kiste setzen
      const p = T.point(i2, q2), k = ((i2 % T.N) + T.N) % T.N, a = Math.atan2(T.TX[k], T.TZ[k]) / 2, r = new J.RVec3(p[0], T.surf(k, q2) + 0.12, p[2]), q = new J.Quat(0, Math.sin(a), 0, Math.cos(a));
      bodies.SetPositionRotationAndVelocity(body.GetID(), r, q, F.Set(0, 0, 0) || F, F2.Set(0, 0, 0) || F2); J.destroy(r); J.destroy(q);
      wheels.forEach((w) => w.SetAngularVelocity(0)); ctl.GetEngine().SetCurrentRPM(spec.rpm[0]); ctl.GetTransmission().Set(1, 1); car.steer = 0; read(car); copy(car.prev, car.cur); car.loc.i = -1; T.locate(car.cur.x, car.cur.z, -1, car.loc);
    };
    car.repair = () => { car.dmg = fresh(); IDS.forEach((k, n) => rim(car, n, wh[k].r)); car.safe = 1.5; car.peak = 0; };
    car.remove = () => { if (!byId.has(car.id)) return; byId.delete(car.id); cars.splice(cars.indexOf(car), 1); hits.length = 0; sys.RemoveStepListener(stepper); J.destroy(stepper); sys.RemoveConstraint(con); tester.Release(); J.destroy(tire); bodies.RemoveBody(body.GetID()); bodies.DestroyBody(body.GetID()); };
    byId.set(car.id, car); cars.push(car); read(car); copy(car.prev, car.cur); T.locate(car.cur.x, car.cur.z, -1, car.loc); [pos, rot, bs].forEach(J.destroy);
    return car;
  }
  /* ---------- Schäden ---------- */
  function fresh() { return { total: 0, zone: [0, 0, 0, 0], power: 1, pull: 0, wheel: [1, 1, 1, 1], lost: [0, 0, 0, 0], wreck: false }; }   // zone: vorn, hinten, links, rechts
  function rim(c, n, r) { c.wheels[n].GetSettings().mRadius = r; }
  // dv = Tempo, das der Aufprall diesem Auto nimmt (m/s). Unter Autos und bei Bomben bis 2,5 nur Kratzer, ab gut 60 km/h ist Schluss. Wände, Planken und Kisten
  // verzeihen mehr (wall: bis 4 nur Kratzer, Schluss ab 90 km/h quer zur Wand): Anlehnen und Abrutschen gehören zum Rennen
  const SOAK = 0.3, spare = (c) => { if (c.proof > 0) return true; if (!c.shield || c.saved) return !!c.saved; c.saved = true; c.proof = 0.7; return true; };
  function hurt(c, h, sign, dv, wall = false) {
    if (W.damage && (c.shield || c.proof > 0) && (dv <= (wall ? 4 : 2.5) || spare(c))) return;
    const s = c.cur, dx = h.x - s.x, dy = h.y - s.y, dz = h.z - s.z, ux = [-c.rx, -c.ry, -c.rz], f = [c.fx, c.fy, c.fz], uy = [f[1] * ux[2] - f[2] * ux[1], f[2] * ux[0] - f[0] * ux[2], f[0] * ux[1] - f[1] * ux[0]];
    const dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z, lx = dot(ux, dx, dy, dz), ly = dot(uy, dx, dy, dz), lz = dot(f, dx, dy, dz), nx = dot(ux, h.nx, h.ny, h.nz) * sign, ny = dot(uy, h.nx, h.ny, h.nz) * sign, nz = dot(f, h.nx, h.ny, h.nz) * sign;
    const d = c.dmg, sv = Math.pow(Math.max(0, dv - (wall ? 4 : 2.5)) / (wall ? 21 : 14.5), 2) * W.damage, b = c.dims.box, front = Math.abs(nz) > 0.6 ? nz < 0 : lz > 0, z = Math.abs(nz) > 0.6 ? (front ? 0 : 1) : lx > 0 ? 2 : 3; let lost = -1;
    if (W.damage) {
      d.total = Math.min(1, d.total + sv); d.zone[z] = Math.min(1, d.zone[z] + sv * 1.5 + 0.03); const eng = d.zone[c.spec.mid ? 1 : 0]; d.power = 1 - 0.6 * Math.max(0, eng - 0.15);
      // Treffer an einer Ecke verzieht das Fahrwerk, ein sehr harter reißt das Rad ab
      if (Math.abs(lz) > 0.5 && Math.abs(lx) > b.x * 0.35) { const n = (lz > 0 ? 0 : 2) + (lx > 0 ? 0 : 1); d.wheel[n] = Math.max(0.72, d.wheel[n] - sv * 0.5); if (n < 2) d.pull = clamp(d.pull + (lx > 0 ? 1 : -1) * sv * 0.07, -0.035, 0.035); if (sv > 0.55 && !d.lost[n]) { d.lost[n] = 1; lost = n; rim(c, n, c.dims.wheels[IDS[n]].r * 0.45); } }
      if (d.total >= 1 && !d.wreck) d.wreck = true;
    }
    if (dents.length < 32) dents.push({ car: c, x: lx, y: ly, z: lz, nx, ny, nz, dv, s: sv, lost, mat: h.mat || null });
  }
  // Beschuss (guns.js): kleiner fester Schaden auf der Seite, aus der er kommt, ohne Delle; from = Ort des Schützen
  function harm(c, from, sv) {
    if (c.shield && !c.saved && !(c.proof > 0) && (c.soak = (c.soak || 0) + sv * W.damage) < SOAK) return; if (spare(c)) return;   // einzelne Kugeln schluckt das Schild, bis es genug sind
    const s = c.cur, d = c.dmg, dx = from.x - s.x, dz = from.z - s.z, f = dx * c.fx + dz * c.fz, r = dx * c.rx + dz * c.rz, z = Math.abs(f) > Math.abs(r) ? (f > 0 ? 0 : 1) : r > 0 ? 3 : 2; sv *= W.damage;
    d.total = Math.min(1, d.total + sv); d.zone[z] = Math.min(1, d.zone[z] + sv * 1.2); d.power = 1 - 0.6 * Math.max(0, d.zone[c.spec.mid ? 1 : 0] - 0.15); if (d.total >= 1) d.wreck = true;
  }
  // je Schritt zählt nur der stärkste Kontakt eines Autos, und nur, was über den letzten Schlag hinausgeht
  function impacts(from) {
    for (const c of cars) c.peak = Math.max(0, c.peak - 40 * DT);
    for (const c of cars) {
      let best = null, dv = 0, sg = 1; for (let i = from; i < hits.length; i++) { const h = hits[i]; if (h.a !== c && h.b !== c) continue; const o = h.a === c ? h.b : h.a, v = h.v * (o ? o.spec.mass / (o.spec.mass + c.spec.mass) : 1); if (v > dv) { dv = v; best = h; sg = h.a === c ? -1 : 1; } }
      if (best && dv > 1.2 && dv > c.peak + 0.6 && !(c.safe > 0)) { hurt(c, best, sg, dv, !(best.a && best.b)); c.peak = dv + 3; } if (c.safe > 0) c.safe -= DT;
    }
  }
  function copy(a, b) { for (const k in b) if (typeof b[k] === 'number') a[k] = b[k]; for (let n = 0; n < 4; n++) { a.susp[n] = b.susp[n]; a.rot[n] = b.rot[n]; } }
  function read(c) {
    const s = c.cur, p = c.body.GetPosition(); s.x = p.GetX(); s.y = p.GetY(); s.z = p.GetZ();
    const q = c.body.GetRotation(); s.qx = q.GetX(); s.qy = q.GetY(); s.qz = q.GetZ(); s.qw = q.GetW();
    const v = c.body.GetLinearVelocity(); s.vx = v.GetX(); s.vy = v.GetY(); s.vz = v.GetZ();
    const w = c.body.GetAngularVelocity(); s.wx = w.GetX(); s.wy = w.GetY(); s.wz = w.GetZ();
    for (let n = 0; n < 4; n++) { s.susp[n] = c.wheels[n].GetSuspensionLength(); s.rot[n] = c.wheels[n].GetRotationAngle(); }
    s.steer = -c.wheels[0].GetSteerAngle();   // Jolt zählt links positiv, wir rechts
    // Achsen des Autos in der Welt: f = vorn, r = rechts, u = oben
    const { qx, qy, qz, qw } = s;
    c.fx = 2 * (qx * qz + qw * qy); c.fy = 2 * (qy * qz - qw * qx); c.fz = 1 - 2 * (qx * qx + qy * qy);
    c.rx = -(1 - 2 * (qy * qy + qz * qz)); c.ry = -2 * (qx * qy + qw * qz); c.rz = -2 * (qx * qz - qw * qy); c.uy = 1 - 2 * (qx * qx + qz * qz);
    c.fwd = s.vx * c.fx + s.vy * c.fy + s.vz * c.fz; c.side = s.vx * c.rx + s.vy * c.ry + s.vz * c.rz; c.speed = Math.hypot(s.vx, s.vy, s.vz);
    c.beta = Math.abs(c.fwd) > 3 ? Math.atan2(c.side, Math.abs(c.fwd)) : 0;
    c.rpm = c.turns = c.ctl.GetEngine().GetCurrentRPM(); if (c.rev || (c.held && c.input.throttle > 0.02)) idle(c); const g0 = c.gear; c.gear = c.ctl.GetTransmission().GetCurrentGear();
    // Zwischengas: beim Herunterschalten dreht der Motor auf die neue Drehzahl, sonst müssten ihn die Räder hochreißen und verlören beim Bremsen Grip
    if (g0 > 1 && c.gear > 0 && c.gear < g0) { const sp = c.spec, r = c.fwd / c.dims.wheels.RL.r * sp.gears[c.gear - 1] * sp.final * 9.549; if (r > c.rpm) c.ctl.GetEngine().SetCurrentRPM(Math.min(sp.rpm[1], r)); }
  }

  // Wie tief c im Windschatten eines anderen fährt (0–1): nah und genau dahinter am stärksten, hinter Großen mehr, erst ab etwa 70 km/h
  function lee(c) {
    const s = c.cur; if (c.fwd < 14) return 0; let best = 0;
    for (const o of cars) {
      if (o === c || o.fwd < 10 || o.fx * c.fx + o.fz * c.fz < 0.8) continue; const dx = o.cur.x - s.x, dz = o.cur.z - s.z, a = dx * c.fx + dz * c.fz, gap = a - c.dims.box.z1 + o.dims.box.z0; if (a < 2 || gap > TOW.far || Math.abs(o.cur.y - s.y) > 4) continue;
      const q = Math.abs(dx * c.rx + dz * c.rz), w = TOW.wide * (o.dims.box.x / 0.95); if (q >= w) continue;
      best = Math.max(best, (1 - Math.max(0, gap - 4) / (TOW.far - 4)) * Math.min(1, 1.6 * (1 - q / w)) * clamp(o.dims.box.x / c.dims.box.x, 0.75, 1.3));
    }
    return Math.min(1, best) * clamp((c.fwd - 14) / 14, 0, 1);
  }
  // Ein Hinterrad im Öl: das Heck bricht aus, zu der Seite, auf der der Fleck liegt (in der Mitte: in Lenkrichtung). Ein einzelner Stoß wäre
  // Glückssache (sofort gefangen oder gedreht), deshalb zieht das Öl das Auto eine gute halbe Sekunde lang auf einen festen Winkel und lässt dann los.
  function slip(c, h) {
    const side = (h.x - c.cur.x) * c.rx + (h.z - c.cur.z) * c.rz, way = Math.abs(side) > 0.25 ? Math.sign(side) : Math.sign(c.steer) || 1;
    c.swing = OIL.swing; c.lean = -way * OIL.angle * clamp((Math.abs(c.fwd) - 8) / 18, 0, 1);
  }
  function swing(c) { c.swing -= DT; if (c.air || c.fwd < 8) return; push(c, 0, 0, 0, clamp((c.lean - c.beta) * 5 - c.cur.wy, -2, 2) * 0.08); }
  // Rutscht ein Auto schnell quer durch Kies oder Gras, graben sich die vorauslaufenden Räder ein. Die Kraft greift unten am Boden an, der Schwerpunkt
  // schiebt darüber hinweg: Bei genug Quertempo überschlägt es sich, sonst bremst es nur
  function dig(c, touch) {
    const s = c.cur, e = Math.abs(c.side) - DIG.from, a = c.side > 0 ? 1 : 0; let k = 0; if (touch && e > 0) for (const n of [a, a + 2]) if (c.wheels[n].HasContact()) k += DIG.soft[c.surf[n]] / 2;   // Räder 1 und 3 sind rechts
    c.dig += (Math.min(1, k * e * 0.25) - c.dig) * 0.1; if (!k) return; const f = -Math.sign(c.side) * Math.min(DIG.max, e * DIG.push) * k * c.spec.mass; F.Set(c.rx * f, 0, c.rz * f); FP.Set(s.x, s.y, s.z); c.body.AddForce(F, FP);
  }
  /* Gasgeben im Leerlauf (Startaufstellung): das Auto steht gebremst im Gang, der Motor dreht nur für Ton, Drehzahlmesser und Pedal hoch. Am Antrieb ändert das nichts;
     nach dem Start fällt die Anzeige weich auf die echte Drehzahl (turns). Nur Menschen: die KI gibt schon vor dem Start Vollgas, ihr Spiel mit dem Gas macht audio.js */
  function idle(c) {
    const sp = c.spec; if (!(c.mine || c.human) || c.done || c.dmg.wreck || sp.engine === 'ev') { c.rev = 0; return; }
    const lo = sp.rpm[0], up = 0.2 + sp.inertia * 0.7, on = c.held && c.input.throttle > 0.02, want = on ? lo + (sp.rpm[1] - lo) * Math.pow(c.input.throttle, 0.8) : lo; c.rev ||= lo;
    c.rev += (want - c.rev) * (1 - Math.exp(-DT / (want > c.rev ? up : c.held ? up * 1.5 : 0.16))); if (!on && c.rev < lo * 1.02) { c.rev = 0; return; } c.rpm = Math.max(c.turns, c.rev);
  }
  // Hochschalten trotz Schlupf: Jolts Automatik wartet, bis die Antriebsräder greifen, und hängt beim Durchdrehen so lange im Begrenzer. Passt das Tempo
  // zum nächsten Gang (je länger am Begrenzer, desto großzügiger), schaltet das hier: Gas weg, Gang rein, Kupplung kommen lassen. Liefert den Anteil des Gases
  function upshift(c) {
    const sp = c.spec, G = c.ctl.GetTransmission(), g = c.gear;
    if (c.shift && c.remote) { G.mMode = J.ETransmissionMode_Auto; c.shift = null; }   // den Gang eines fremden Autos gibt dessen Rechner vor
    if (c.shift) {
      const s = c.shift; s.t += DT; const k = clamp((s.t - sp.shift) / (sp.shift * 0.8), 0, 1); G.Set(s.g, k); if (k < 1) return s.t < sp.shift ? 0 : k;
      G.mMode = J.ETransmissionMode_Auto; c.shift = null; c.revs = -0.35; return 1;
    }
    if (c.remote || g < 1 || g >= sp.gears.length || c.turns <= sp.up || c.gas < 0.3 || c.held || G.IsSwitchingGear()) { c.revs = Math.min(0, (c.revs || 0) + DT); return 1; }
    c.revs = (c.revs || 0) + DT; const next = c.fwd / c.dims.wheels.RL.r * sp.gears[g] * sp.final * 9.549;
    if (c.revs < 0.06 || next < downAt(sp) * (0.85 - 0.35 * Math.min(1, c.revs))) return 1;
    c.shift = { g: g + 1, t: 0 }; G.mMode = J.ETransmissionMode_Manual; G.Set(g + 1, 0); return 0;
  }
  function drive(c) {
    const I = c.input, sp = c.spec, s = c.cur, v = Math.abs(c.fwd);
    T.locate(s.x, s.z, c.loc.i, c.loc);
    // Untergrund je Rad (Liste und Halt je Reifentyp: tyres.js)
    const ty = TYRES[sp.tyre] || TYRES.road, grab = sp.hold || ty.hold; let off = 0, touch = 0; const dm = c.dmg; near.length = 0; for (const h of haz) if (h.on && h.k !== 'crate' && Math.abs(h.x - s.x) < 9 && Math.abs(h.z - s.z) < 9) near.push(h);
    for (let n = 0; n < 4; n++) {
      const w = c.wheels[n], W = c.dims.wheels[IDS[n]], wx = s.x - c.rx * W.x + c.fx * W.z, wz = s.z - c.rz * W.x + c.fz * W.z;
      const k = c.loc.i, a = (wx - T.X[k]) * -T.TZ[k] + (wz - T.Z[k]) * T.TX[k], q = Math.abs(a), sd = a < 0 ? -1 : 1;
      const at = k * T.ds + (wx - T.X[k]) * T.TX[k] + (wz - T.Z[k]) * T.TZ[k], sf = T.kind(k, q, sd, at), pool = sf === 8 || sf === 6 && !T.mud(k, a, at);
      c.surf[n] = sf; c.grip[n] = (sf === 6 && pool ? grab[4] * 0.95 : grab[sf]) * (pool && !T.snow ? aqua(sp, v) : 1) * dm.wheel[n] * (dm.lost[n] ? 0.45 : 1); const on = w.HasContact(); if (on) { touch++; off += pool && T.snow ? 0 : pool ? DRAG[8] * Math.min(1.5, v / 20) + (sf === 6 ? DRAG[4] * ty.sink : 0) : DRAG[sf] * (sf > 1 ? ty.sink : 0); }   // Wasser auf festem Grund bremst mit dem Tempo, Matsch immer
      for (const h of near) if ((wx - h.x) ** 2 + (wz - h.z) ** 2 < h.r * h.r) { if (h.k === 'oil') { if (on) { if (n > 1 && !(c.film[2] || c.film[3])) slip(c, h); c.oily = OIL.hold; c.film[n] = 1; } } else { c.grip[n] *= 0.8; c.surf[n] = 5; if (on) off += 6; } }
      // Der Fleck ist bei Tempo in 0,1 s überfahren – der Film bleibt am Reifen und lässt erst nach und nach los
      if (c.film[n] > 0) { c.grip[n] *= 1 - OIL.loss[n >> 1] * Math.min(1, c.film[n] * 1.6); c.film[n] = Math.max(0, c.film[n] - DT / OIL.hold); }
      const spin = w.GetAngularVelocity() * W.r; c.slip[n] = on ? Math.max(Math.max(0, Math.abs(spin - c.fwd) / Math.max(9, v) - 0.12), Math.abs(w.mLateralSlip) * (v > 3 ? 1.6 : 0)) : 0;
      // echtes Rutschen, erst über dem normalen Schräglauf am Limit (gut 8°) bzw. beim Durchdrehen/Blockieren – daraus Qualm und Spuren
      const ex = on && v > 2 ? Math.max((Math.abs(w.mLateralSlip) - 0.15) * 3.2, Math.abs(spin - c.fwd) / Math.max(9, v) - 0.3, 0) : on && Math.abs(spin) > 6 ? 0.5 : 0; c.slide[n] += (Math.min(1, ex) - c.slide[n]) * (ex > c.slide[n] ? 0.045 : 0.12);
      c.lon = c.lon || [0, 0, 0, 0]; c.lon[n] = (spin - c.fwd) / Math.max(9, v);
    }
    c.air = !touch; if (c.oily > 0) c.oily = Math.max(0, c.oily - DT); if (c.swing > 0) swing(c);

    // Lenkung: voller Ausschlag = Reifen knapp über dem Höchstgrip. Gegenlenken macht der Mensch selbst: gegen den Drift gibt es mehr Einschlag, sonst reichte er bei Tempo nicht.
    // Von allein lenkt nur die KI gegen
    // (erst ab knapp 6° Schwimmwinkel: weniger gehört zu jeder schnellen Kurve und darf nicht gegen den Fahrer arbeiten)
    const aLat = sp.grip * (1 - (1 - (sp.loose || LOOSE)) * T.loose(c.loc.i)) * (9.81 + sp.aero * v * v / sp.mass), want = v > 6 ? Math.atan(c.wb * aLat / (v * v)) + 0.075 : 1;
    const lim = Math.min(0.6, want + (I.hand > 0.5 && !I.fast ? DRIFT.front : 0)), slip0 = Math.sign(c.beta) * Math.max(0, Math.abs(c.beta) - 0.1), assist = v > 8 ? clamp(slip0 * 1.1, -0.42, 0.42) : 0, room = !I.fast && I.steer * slip0 > 0 ? Math.min(0.42, Math.abs(slip0) * 1.5) : 0, target = clamp(I.steer * (lim + room) + (I.fast ? assist : 0) + dm.pull * Math.min(1, v / 8), -0.6, 0.6);
    // im Schritttempo ist der Einschlag groß, deshalb drehen die Räder dort langsamer ein
    const rate = (Math.abs(target) < Math.abs(c.steer) || target * c.steer < 0 ? 5.5 : 3.4) * (I.fast ? 2.5 : 1) * (0.42 + 0.58 * clamp((v - 4) / 14, 0, 1)); c.steer += clamp(target - c.steer, -rate * DT, rate * DT);

    // Gas/Bremse: unter Schritttempo wird aus Bremsen Rückwärtsfahren
    let fwd = 0, br = 0; const rev = c.gear < 0 || c.fwd < -0.6;
    if (I.brake > 0.05 && c.fwd < 1.2 && I.throttle < 0.05 && !I.noReverse) fwd = -I.brake * 0.6; else if (I.throttle > 0.02 && c.fwd < -1.2) br = I.throttle; else { fwd = I.throttle; br = I.brake; }
    if (dm.wreck) { fwd = 0; br = 0.35; } fwd *= dm.power; for (let n = 0; n < 4; n++) if (dm.lost[n]) off += 1.4;
    const vm = sp.vmax && sp.vmax * (1 + (c.fleet || 0)); if (vm && c.fwd > vm - 1) fwd = fwd > 0 ? fwd * clamp(vm - c.fwd, 0, 1) : fwd;   // Begrenzer (Lastwagen: 160 km/h)
    if (c.held) { fwd = 0; br = 1; }
    // Schlupfregelung an den angetriebenen Rädern (im Drift fast offen, sonst hält ihn das Gas nicht), ABS an allen
    const dr = sp.split[0] ? Math.max(c.lon[0], c.lon[1], c.lon[2], c.lon[3]) : Math.max(c.lon[2], c.lon[3]);
    const tc = I.tc === false ? 1 : clamp(1 - (dr - 0.2) * 5, Math.max(0.15, 0.85 * (c.loose || 0)), 1); c.tc = (c.tc || 1) + (tc - (c.tc || 1)) * (tc < (c.tc || 1) ? 0.6 : 0.12);
    // Je Rad: hebt die verwundene Fahrbahn eines an, blockiert nur dieses. Achsweise geregelt ließ die ganze Bremse los und der Bremsweg wurde doppelt so lang.
    let low = 1; for (let n = 0; n < 4; n++) { const b = c.disc[n], ab = v > 4 ? clamp(1 + (c.lon[n] + 0.13 + 4.2 / Math.max(9, v)) * 7, 0.3, 1) : 1; b.k += (ab - b.k) * (ab < b.k ? 0.7 : 0.2); b.w.mMaxBrakeTorque = b.m * b.k; low = Math.min(low, b.k); } c.abs = low;
    c.gas = fwd > 0 ? fwd : c.held && c.rev ? I.throttle : 0; c.brake = br;
    c.ctl.SetDriverInput(rev && fwd < 0 ? fwd : fwd * c.tc * upshift(c), c.steer / 0.62, br, br > 0.3 && v < 2.5 ? 1 : I.hand);   // im Stand mitbremsen, sonst kriecht der Leerlauf

    // Luft: Widerstand gegen die Fahrtrichtung, Abtrieb nach Gewichtsverteilung; loser Boden bremst
    c.tow += (lee(c) - c.tow) * 0.02;   // baut sich in gut einer halben Sekunde auf und ab
    const V2 = c.speed, D = sp.drag * (1 - TOW.drag * c.tow) * (1 + 0.16 * (c.storm || 0)) / (1 + (c.fleet || 0)) ** 3 * V2 + (off / 4) * sp.mass * (V2 > 1 ? 3.2 / Math.max(3, V2) * Math.min(1, V2 / 6) : 0.4) + 0.012 * sp.mass * 9.81 / Math.max(8, V2);
    F.Set(-s.vx * D, -s.vy * D * 0.3 - (touch ? sp.aero * v * v : 0), -s.vz * D); c.body.AddForce(F);
    // Powerups schieben am Schwerpunkt, damit die Reifen es nicht verqualmen; mehr Schub endet am normalen Höchsttempo
    if ((c.boost || c.fleet) && touch > 2 && c.gas > 0 && c.fwd > -1) { const P = sp.power * 735.5, top = (sp.vmax || Math.cbrt(P * 0.93 / sp.drag)) * (1 + (c.fleet || 0)), k = sp.mass * (c.boost || 0.2) * Math.min(P / (sp.mass * Math.max(8, v)), 6) * c.gas * clamp((top - v) / 6, 0, 1); F.Set(c.fx * k, c.fy * k, c.fz * k); c.body.AddForce(F); }
    // Drehdämpfung: hält das Auto beim Rutschen fangbar, ohne es festzunageln; in der Luft ausgerichtet bleiben
    const yaw = s.wy, calm = I.hand > 0.5 ? 1 : 1 - clamp((Math.abs(c.beta) - 0.12) * 3, 0, 0.8) * sp.stab, ref = touch ? -calm * clamp(c.fwd * Math.tan(c.steer) / c.wb, -aLat / Math.max(6, v), aLat / Math.max(6, v)) : 0, I0 = sp.mass * (sp.yaw || 1.6);
    // Drift: ab knapp 5° Schwimmwinkel zieht beim Menschen nichts mehr das Heck gerade, fangen muss er es selbst. Auf Öl bleibt die Hälfte der Dämpfung, sonst hilft auch rechtzeitiges Gegenlenken nicht mehr
    const loose = c.loose = I.fast || v < 5 ? 0 : clamp((Math.abs(c.beta) - 0.08) * 9, 0, 1) * (c.oily > 0 ? 0.5 : 1), k = touch ? (1 - loose) * ((I.hand > 0.5 ? 0.3 : 1.7 + clamp((Math.abs(c.beta) - 0.09) * 16, 0, 3.4) * sp.stab) + (I.hand < 0.5 && yaw * ref >= 0 && Math.abs(yaw) > Math.abs(ref) ? 26 * sp.stab * clamp((Math.abs(yaw) - Math.abs(ref)) * 12, 0, 1) + 6 : 0)) + loose * hold(c, yaw, I) : 0.6; let M = clamp((ref - yaw) * k * I0, -I0 * 5, I0 * 5);
    // Was am Drehen fehlt, zieht die Vorderachse herein; was zu viel ist, hält die Hinterachse. So schwenkt die Nase um das
    // Heck statt des ganzen Autos um seine Mitte. Nur der Rest, den eine Achse nicht aufbringen könnte, bleibt Drehmoment.
    if (touch > 2 && v > 4) {
      const sense = Math.abs(ref) > 0.02 ? Math.sign(ref) : Math.sign(yaw), fr = M * sense > 0, zc = c.zc, arm = fr ? c.dims.wheels.FL.z - zc : zc - c.dims.wheels.RL.z, N = clamp(Math.abs(M) / arm, 0, sp.mass * 1.5), z = fr ? c.dims.wheels.FL.z : c.dims.wheels.RL.z;
      F.Set(-c.rx * sense * N, 0, -c.rz * sense * N); FP.Set(s.x + c.fx * z, s.y + sp.com, s.z + c.fz * z); c.body.AddForce(F, FP); M -= (fr ? 1 : -1) * sense * N * arm;
    }
    // In der Luft bleibt ein ruhiger Sprung ausgerichtet; wer sich schon dreht oder schräg liegt, rollt weiter
    const spinning = Math.hypot(s.wx, s.wz), level = touch ? 0 : 0.05 + 0.95 * clamp((c.uy - 0.75) * 6, 0, 1) * clamp(2.4 - spinning, 0, 1);
    F.Set(-s.wx * I0 * 1.5 * level, M, -s.wz * I0 * 1.5 * level); c.body.AddTorque(F);
    dig(c, touch); c.over = c.uy > 0.6 ? 0 : c.uy < 0.45 ? c.over + DT * (c.speed < 2.5 ? 1 : 0.3) : c.over;   // over = Zeit auf Dach oder Seite (race.js birgt)
    // Hohe Fahrzeuge: bis etwa 6° Wankwinkel frei, darüber hält ein Moment gegen das Umkippen in der Kurve; nach einem Überschlag wirkt es nicht mehr
    if (sp.upright && touch && c.uy > 0.6) { const w = s.wx * c.fx + s.wy * c.fy + s.wz * c.fz, a = Math.sign(c.ry) * Math.max(0, Math.abs(c.ry) - 0.1), t = (1 - c.dig) * clamp(2.6 - Math.abs(w), 0, 1) * sp.mass * (a * 55 * sp.upright - (Math.abs(c.ry) > 0.05 ? w * 5 * sp.upright : 0)); F.Set(c.fx * t, c.fy * t, c.fz * t); c.body.AddTorque(F); }
  }

  let acc = 0;
  function tick() {
    for (const c of cars) { copy(c.prev, c.cur); drive(c); }
    const n = hits.length; jolt.Step(DT, 1); if (hits.length > n) impacts(n); else for (const c of cars) { c.peak = Math.max(0, c.peak - 40 * DT); if (c.safe > 0) c.safe -= DT; } for (const c of cars) { read(c); if (c.proof > 0) c.proof -= DT; }
  }
  function step(dt, before) { acc = Math.min(acc + dt, 0.1); let n = 0; while (acc >= DT) { if (before) before(DT); tick(); acc -= DT; n++; } W.alpha = acc / DT; return n; }
  function view(c, o) {
    const a = c.prev, b = c.cur, f = W.alpha, m = (k) => a[k] + (b[k] - a[k]) * f; o.x = m('x'); o.y = m('y'); o.z = m('z');
    const d = a.qx * b.qx + a.qy * b.qy + a.qz * b.qz + a.qw * b.qw < 0 ? -1 : 1; let x = a.qx + (b.qx * d - a.qx) * f, y = a.qy + (b.qy * d - a.qy) * f, z = a.qz + (b.qz * d - a.qz) * f, w = a.qw + (b.qw * d - a.qw) * f; const l = Math.hypot(x, y, z, w);
    o.qx = x / l; o.qy = y / l; o.qz = z / l; o.qw = w / l; o.steer = m('steer'); o.susp = o.susp || [0, 0, 0, 0]; o.rot = o.rot || [0, 0, 0, 0];
    for (let n = 0; n < 4; n++) { o.susp[n] = a.susp[n] + (b.susp[n] - a.susp[n]) * f; let r = b.rot[n] - a.rot[n]; if (r > Math.PI) r -= 2 * Math.PI; else if (r < -Math.PI) r += 2 * Math.PI; o.rot[n] = a.rot[n] + r * f; }
    // Boden unter dem Auto (Höhe und Normale) für den Schatten: er liegt auf der Fahrbahn, auch wenn das Auto sich neigt oder abhebt
    const l0 = c.loc, i = l0.i, j = (i + 1) % T.N, up = (T.Y[j] - T.Y[i]) / T.ds, gx = up * T.TX[i] + T.BANK[i] * T.TZ[i], gz = up * T.TZ[i] - T.BANK[i] * T.TX[i];
    o.gy = l0.y - 0.012 * Math.max(0, Math.abs(l0.q) - 9) + (o.x - b.x) * gx + (o.z - b.z) * gz; o.gx = gx; o.gz = gz;
    return o;
  }
  const W = { J, haz, crate, hole, push, hurt, harm, rim, props, eachProp, resetProps, add, step, tick, view, cars, hits, dents, damage: 1, alpha: 0, jolt, sys, free: () => jolt.sGetFreeMemory(), RPS };
  return W;
}

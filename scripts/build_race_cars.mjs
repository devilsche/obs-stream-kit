/* Race (Prototyp) – macht aus einem schweren Automodell ein renntaugliches: Meter als Einheit, Ursprung auf dem Boden
 * zwischen den Achsen, Räder als eigene Teile, Netze je Material zusammengefasst, drei Detailstufen, Bilder als WebP.
 *
 *   node scripts/build_race_cars.mjs <race/cars.json> <Quellordner mit <uid>.glb> <Zielordner> [nur dieses Auto]
 *
 * Braucht (nicht im Repo): @gltf-transform/core|extensions|functions, meshoptimizer, sharp – NODE_PATH bzw. RACE_NPM =
 * Ordner mit node_modules. Aufbau der Ausgabe: Szene → lod0, lod1, lod2 → body, FL, FR, RL, RR, hubFL … (hub = Bremssattel,
 * dreht nicht mit). Material-extras.role: paint | glass | red | orange | lamp | tyre | dark | part | mirror.
 * Nur in lod0 zusätzlich: steer (Lenkrad, Ursprung in der Nabe) und mirL/mirC/mirR (Spiegelgläser, UV 0..1 aus Sicht des
 * Fahrers). Beides wird aus zusammenhängenden Teilen des Innenraums gelöst; cars.json: steer = Punkt in der Nabe,
 * mirrors = Punkte auf den Gläsern (Meter, Autoachsen).
 * Nach jedem Bau prüft scripts/check_race_attach.mjs, ob ein Teil frei schwebt (Flügel, Spiegel, Lampen, Auspuff …).
 * Punktattribut _AO (zwei Bytes: Vorder-/Rückseite) = Umgebungsverschattung aus scripts/race_ao.mjs, gelesen von race/js/ao.js.
 *
 * Regeln je Auto in cars.json (ohne Angabe gelten die Namen von M3 und SF90). Alle Muster laufen über „Knoten<Eltern|Material“:
 *   tyre    Reifen: legen die vier Räder fest; alles, was ganz in einem Rad liegt, gehört dazu
 *   wheel   Teile, die links und rechts in einem Netz haben (werden nach Seiten getrennt), hub = Bremssättel
 *   caliper Netze, in denen Scheibe und Sattel zusammenhängen: Teile neben der Achse werden zum Sattel
 *   calr    ab welchem Abstand von der Achse (Meter, sonst 0.06) bei caliper ein Teil zum Sattel zählt – größer, wenn Radbolzen und Scheibenschrauben einzeln im Netz liegen
 *   roles   [[Muster, Rolle], …] erster Treffer gilt; livery = Lack behält sein Bild (Streifen), gain = Aufhellung davon
 *   inner   Innenraum (wird stärker gekürzt), drop = weglassen, ends = Netze, die vorn und hinten getrennt werden (…|front, …|rear)
 *   cabin   Innenraum-Oberflächen [[Muster, leather|plastic|check|wool|carpet|wood, Farbe], …] (race/js/cabin.js); Farbe „keep“ = Bild und Farbe
 *           des Modells bleiben, nur Körnung und Zeichnung der Oberfläche kommen dazu
 *   bake    Kachelung und zweite Koordinatensätze der Bilder einrechnen (KHR_texture_transform)
 *   move    [[Muster, [x0, y0, z0, x1, y1, z1], [dx, dy, dz], Faktor?, rund?], …] Teile in der Kiste verschieben, auf Wunsch um ihre gemeinsame Mitte vergrößern (rund = Rand auf einen Kreis ziehen, für eckiges Glas im runden Topf)
 *   pair    [[Muster, [x0, y0, z0, x1, y1, z1]], …] Teile in der Kiste zusätzlich auf die andere Seite spiegeln
 *   spin    [[Muster, [x, z], Grad], …] eingeschlagene Vorderräder um ihre Hochachse geradestellen (eingemittetes Modell)
 *   layers  [Muster, [Name, y von, y bis, z von, z bis], …] ein Netz nach Lage schneiden, Rest heißt „rest“ (…|Name)
 *   swatch  (statt eines Feldes auch {in: [x0, y0, z0, x1, y1, z1]}: Dreiecke, deren Mitte in der Kiste liegt)
 *           [[Muster, Name, [u0, v0, u1, v1], …], …] Farbfelder eines Atlas: Dreiecke, deren Bildpunkt dort liegt, heißen „…|Name“ (Rest „…|rest“);
 *           statt der Felder auch { rgb: [r, g, b], tol }: Dreiecke, deren Bildpunkt diese Farbe hat (Lack in einem Bild für alles); mit a: nur Punkte, deren Deckkraft darunter liegt (Glas im gemeinsamen Atlas, dann tol 0)
 *   trim    [[Muster, Achse 0–2, Wert, drunter?], …] nur behalten, was darüber (mit true: darunter) liegt (Motor hinter dem Kühler weg)
 *   finish  [[Muster, Metall, Rauheit, Farbe?, 1?], …] Material nachstellen (Chrom, Holz); eine Farbe ersetzt das Bild (1 = Bild bleibt, Schattenbild)
 *   repaint [[r, g, b], Abstand] Lackfarbe im Bild der livery → weiß, damit die gewählte Farbe wirkt (Streifen bleiben)
 *   recolor [[Muster, [r, g, b], [r, g, b]], …] Farbton im Bild tauschen, Schatten und andere Farben bleiben (Lack: Ziel weiß); vierter Wert 1: noch ein Tausch im selben Bild
 *   art     [[Muster, Grundfarbe, [[Pfad, Füllung, Strichstärke?], …]], …] Bild des Lacks neu zeichnen (Sponsoren weg): SVG-Pfade der linken Hälfte in 1024er
 *           Bildpunkten, die rechte wird gespiegelt; mit Strichstärke = Linie in der Grundfarbe. Weiß nimmt die gewählte Farbe an
 *   disc    [[Muster, Name, [u, v, Radius], …], …] Kreise aus dem Bild (oder [z, y, Radius, true] von der Seite) als eigenes Teil „…|Name“ ausschneiden (Startnummernfeld)
 *   lights  Rückleuchten (tail) behalten ihr Bild
 *   real    [x, y, z] Endmaß: das fertige Auto mit diesen Faktoren auf seine echte Größe bringen (x = y); alle übrigen Angaben gelten im alten Maß,
 *           Uhren, Pedale, Knüppel, Auge (dash.js, pedals.js, shifter.js, specs.js) im neuen
 *   squash  Länge stauchen (Faktor), Räder bleiben rund – für Modelle, die im Verhältnis zu lang geraten sind
 *   far     [[Anteil, Fehler in m], …] für lod1 und lod2, wenn die üblichen Werte das Blech aufreißen (Lack scheint dann ab 16 bzw. 70 m zu fehlen)
 *   soft    die groben Stufen (lod1, lod2) mit gemittelten Normalen rechnen, wenn harte Kanten das Vereinfachen verhindern
 *   mask    Muster der Netze, die nach ihren Punktfarben getrennt werden (…|v0.0,0.6,0.0 = Rot, Grün, Blau auf eine Stelle)
 *   parts   Teile dazubauen, die dem Modell fehlen (Cockpit, Verkleidung …): Name des Bausatzes in scripts/race_bus_parts.mjs
 *   glass   Innenspiegel dazubauen, wenn das Modell keinen hat: { at, n, w, h, rim, mirror } (rim/mirror = Muster der Materialien)
 *   Für Lastwagen und andere Modelle mit eigenen Achsen (turn schaltet auch das Einmitten, den richtigen Texturkanal und das
 *   Weglassen ungenutzter Bilder ein; drop zählt dann schon beim Messen der Länge):
 *   boxes   [[Muster, Name, [x0, y0, z0, x1, y1, z1]], …] zusammenhängende Teile ganz in der Kiste heißen danach „…|Name“ (für roles, inner,
 *           cabin); Kisten hier und in move im eingemitteten Modell, also vor dem Verschieben auf die Achsmitte
 *   carve   [[Muster, Name, [x0, y0, z0, x1, y1, z1], [nx, ny, nz, min]?], …] fest verwachsene Netze entlang der Kiste durchschneiden, das Stück darin
 *           heißt „…|Name“ (nach boxes, Muster sieht deren Namen); mit der vierten Angabe nur Flächen, deren Normale dorthin zeigt (Boden, Himmel)
 *   turn    Drehung um die Hochachse in Grad, bis die Front nach +z zeigt
 *   axles   [z vorn, z hinten, z zweite Hinterachse] im eingemitteten Modell (Meter): trennt gemeinsame Netze nach Achsen. Bei drei
 *           Achsen heißen die Räder der letzten RL2/RR2; die Physik rechnet mit der Mitte der Doppelachse (extras.twin)
 *   slack   wie weit Naben und Bolzen seitlich über den Reifen hinausstehen dürfen (sonst 0.05), rim = größter Lenkraddurchmesser (sonst 0.45)
 *   liner   [[Muster, Name, Abstand, [x0, y0, z0, x1, y1, z1]?], …] Innenseite des Blechs dazubauen (Dachhimmel): Dreiecke in der Kiste
 *           (eingemittet) kopiert, nach innen gerückt und umgedreht; Farbe über finish oder cabin mit „…|Name“
 *   inward  [[Muster, Name, [x0, y0, z0, x1, y1, z1], [x, y, z]], …] doppelwandiges Blech: Dreiecke in der Kiste, die zum Punkt (Kopf des
 *           Fahrers) zeigen, heißen „…|Name“ und gehören zum Innenraum – der Lack bleibt draußen
 *   drum    Muster der Netze mit Bremstrommeln und Achsschenkeln: zusammenhängende Teile, die ganz im Reifen stecken, lenken und
 *           federn mit dem Rad, drehen aber nicht (Knoten hub…); sonst stoßen sie beim Lenken durch die Felge
 *   round   Anteil der Dreiecke der Räder in lod0 (1 = nichts kürzen, wenn Felgen dabei Lücken bekommen)
 *   maps    [[Muster, Kantenlänge], …] Bilder verkleinern; Muster läuft über „Material|base“, „…|normal“, „…|mr“
 *   outer   Muster der Flächen, die nur von außen zu sehen sind (Folien auf der Frontscheibe versperren innen nicht die Sicht)
 *   away    Muster der Teile (nach boxes/carve), die das Spiel aus Fahreraugen ausblendet (Käfigrohre vor der Scheibe)
 *   mirrors bis zu fünf: links, innen, rechts, links unten (Weitwinkel, mirW), rechts unten (mirX)
 *   reach   Radius um den Spiegelpunkt für große Gläser (sonst 0.14); in mirrors steht null für einen fehlenden Spiegel
 *   lean    Verschattung sparsam ablegen (kaum zusätzliche Dreiecke, halb so viele Helligkeitsstufen), wenn die Datei sonst zu groß wird
 *   lift    [[Muster, Meter], …] Teile entlang ihrer Normalen verschieben (+ nach außen), wenn sie fast deckungsgleich auf anderem Blech liegen und flackern
 *   trike   Dreirad: ein Vorderrad in der Mitte. Zahl = halber Abstand der beiden gedachten Vorderräder, mit denen die Physik rechnet (Meter); sichtbar ist
 *           nur FL in der Mitte (extras.wheels.F?.vx = 0). fork = Muster der Teile, die mit dem Vorderrad lenken (Gabel, Schutzblech)
 *   bar     { axis: [x, y, z], grips: [x, y, z], dir: [x, y, z]? } Lenker statt Lenkrad: Achse der Lenksäule, Mitte des linken Griffs und seine Richtung nach außen (Autoachsen); steer = Punkt auf der Säule
 *   pump    Reifen mit eingedrückter Standfläche wieder rund machen (Mitte aus der Felge), sonst holpern sie beim Drehen
 *   hinge   [[Muster, x oder y, [p, q], Grad], …] offene Klappen schließen: Knoten um ihr Scharnier drehen (y: Punkt [x, z] der Hochachse, x: Punkt [y, z]
 *           der Querachse), Punkt in Einheiten und Achsen des Originals, zählt vor allen anderen Regeln
 *   rods    [[[x, y, z], [x, y, z], Halbmesser, Materialmuster], …] Stäbe dazubauen, z. B. Spiegelhalter
 *   fat     [[Muster, [x0, x1], [y0, y1], [vorn, z0, z1], [hinten, z0, z1]], …] Breitbau: Blech so viele Meter nach außen; wirkt ab x0 (voll ab x1),
 *           bis zur Höhe y0 (null ab y1) und läuft in z von z0 bis z1 an (Türseite → Rad); Räder im Muster ausnehmen, die setzt track
 *   track   [vorn, hinten] Räder je Seite so viele Meter nach außen setzen (Reifen stehen im Original bündiger im Radlauf)
 *   hub     [x, y, z] Drehpunkt des Lenkrads von Hand, wenn der Kranz aus mehreren Materialien besteht
 *   ring    [Muster, [x0, y0, z0, x1, y1, z1]] Lenkradkranz aus mehreren Stücken (Autoachsen, wie steer); held = Muster der Netze, die als Ganzes mitdrehen
 *   flip    gespiegelte Netze (Maßstab −1) wieder richtig herum wickeln, sonst fehlt ihr Glas von außen
 *   fuse    Netze mit gleicher Rolle bzw. gleichem Nachbau (finish, cabin mit fester Farbe) zu einem zusammenlegen – spart Zeichenaufrufe
 *   thin    [[Muster, Faktor], …] Netze mit übertrieben vielen Dreiecken (gelochte Bremsscheiben, Gitter) stärker kürzen als den Rest; unter 0.05 darf dabei auch das Profil verschwinden
 *   wide    [vorn, hinten] Faktor für die Breite von Reifen und Felge (Breitreifen), Mitte bleibt; lower = Karosserie so viele Meter tiefer (negativ: höher);
 *           size = [vorn, hinten] Faktor für den Durchmesser der Räder um ihre Achse, wenn sie im Original im Radlauf stecken
 *   calipers { x, r: [innen, außen], w, ang, color } Bremssättel dazubauen, wenn das Modell keine hat: x = Mitte gegenüber der Radmitte nach außen,
 *           w = Breite, ang = Winkel zur Achse in Grad (0 = vorn, 90 = oben), je Achse als Liste [vorn, hinten] möglich
 *   camber  [vorn, hinten] größter Sturz in Grad (Stance-Modelle stehen mit bis zu 9° da)
 *   swing   [[Muster, [x0, y0, z0, x1, y1, z1], [x, y, z], 'x'|'y'|'z', Grad], …] wie hinge, aber für zusammenhängende Teile in der Kiste eines
 *           gemeinsamen Netzes (Meter, vor move und pair); pair dritter Wert = x der Spiegelebene (sonst 0)
 *   dye     [[Muster, Abstand, [r, g, b], [r, g, b], Kontrast, [u0, v0, u1, v1], …], …] Bezüge im Bild umfärben (nur dort und nur ähnliche Bildpunkte), Nieten, Webmuster und Schatten bleiben
 *   bleach  [[Muster, Farbe, [u0, v0, u1, v1]?, …], …] eingebackenen Lack (Rost, zwei Farben, Kratzer) durch eine gleichmäßige Farbe ersetzen, Weiß nimmt die gewählte
 *           Lackfarbe an; Schatten kommen aus dem Verschattungsbild des Modells, schwarze Dichtungen und Gummis bleiben. Mit Kisten nur dort
 *   blank   [[Muster, [u0, v0, u1, v1, [r, g, b]?], …], …] Schriftzüge im Bild überdecken (Randton oder angegebene Farbe), Relief dort flach
 *   solid   Muster der Werkstoffe, die im Modell als durchsichtig angelegt, aber massiv sind
 *   seal    Folierungen lassen die dunklen Dichtungen im Bild der livery frei
 *   even    [[Muster, [u0, v0, u1, v1], …], …] Relief im Normalenbild dort einebnen (erhabene Markenschrift am Reifen)
 *   bare    Bildkoordinaten von Werkstoffen ohne Bild weglassen (SketchUp-Modelle): sonst ist jede Kante eine Naht und nichts lässt sich vereinfachen
 *   lhd     Rechtslenker an der Mittelachse spiegeln (nur wenn keine Schrift dabei falsch wird); alle Kisten und Punkte gelten für das gespiegelte Auto
 *   tread   true oder Muster: glatte Reifen durch welche mit Profil ersetzen (true = tyre)
 *   arc     [vorn, hinten] so oft den Umfang der Räder feiner und runder unterteilen; kit = Datei in scripts/, aus der der Bausatz parts kommt
 *           Teile des Bausatzes mit at = 'FL' … 'RR' (oder 'hubFL' …) gehören zum Rad (Felgen, Bremsen)
 *           Werkstoff „antenne“ zählt nicht zur Kiste des Autos (Kollision, Kameras)
 *   relief  Rolle livery behält ihr Normalenbild: Fugen und Sicken, die nur dort stehen, bleiben sichtbar
 *   fine    Anteil zusätzlicher Dreiecke im Lack für die Verschattung (sonst 0.11); mehr, wenn große Blechdreiecke an Griffmulden Schlieren zeigen
 *   vcol    Netze, deren Farbe nur in den Punktfarben steht: jede Farbe wird ein eigenes Material „Name#rrggbb“ (linear), Metall und Rauheit kommen gemittelt aus
 *           dem Bild an den Koordinaten des Netzes; Reliefbilder auf anderen Koordinatensätzen fallen weg
 *   solid   Muster der Netze, deren Material fälschlich als durchsichtig gespeichert ist: Deckkraft des Bildes zählt nicht
 *   tex     größte Kantenlänge der Bilder, keep = Anteil der Dreiecke in lod0 (sonst 0.42)
 * level = Radmitten links und rechts angleichen: ein paar Millimeter Höhenunterschied belasten bei hartem Fahrwerk die Räder ungleich,
 *           das Auto zieht dann beim Bremsen zur Seite (f296).
 */
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { occluder, bakeAO } from './race_ao.mjs';
const req = createRequire(join(resolve(process.env.RACE_NPM || '.'), 'x.js'));
const load = (n) => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO, Document } = await load('@gltf-transform/core');
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions');
const F = await load('@gltf-transform/functions');
const { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } = await load('meshoptimizer');
const sharp = (await load('sharp')).default;
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready, MeshoptDecoder.ready]);

const [, , CARS, SRC, OUT, ONLY] = process.argv;
const cars = JSON.parse(readFileSync(CARS, 'utf8')).cars.filter((c) => !ONLY || c.id === ONLY);
mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

// Anteil der Dreiecke und erlaubte Abweichung (in Metern) je Stufe; Innenraum und Motor stärker kürzen
const LODS = [{ keep: 0.42, err: 0.004 }, { keep: 0.09, err: 0.015 }, { keep: 0.02, err: 0.06 }];
const HIDE = [/engine|interior|seatbelt/i, 0.45];

function role(n) {
  if (/Paint_/i.test(n) || /^phong1$/.test(n)) return 'paint';
  if (/red_glass/i.test(n)) return 'red';
  if (/orange_glass/i.test(n)) return 'orange';
  if (/window|LightEmissive/i.test(n)) return 'glass';
  if (/LightA_/i.test(n)) return 'lamp';
  if (/MIRROR/.test(n)) return 'mirror';
  return 'part';
}
// Scharnier: Punkt oder (w = 0) Richtung im Original drehen
function swing(a, [, ax, [p, q], deg], w) { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), i = ax === 'y' ? 2 : 1, j = ax === 'y' ? 0 : 2, u = a[i] - (ax === 'y' ? q : p) * w, v = a[j] - (ax === 'y' ? p : q) * w; a[i] = u * c - v * s + (ax === 'y' ? q : p) * w; a[j] = v * c + u * s + (ax === 'y' ? p : q) * w; }
const mul = (m, x, y, z, w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];

// Drehung um y und Einmitten (nur mit Regel turn): Boden = 0, Mitte der Kiste = 0
function pose(doc, car) {
  if (car.turn === undefined) return null; const a = car.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const f = { rot: (v) => { const x = v[0] * c + v[2] * s, z = v[2] * c - v[0] * s; v[0] = x; v[2] = z; return v; }, off: [0, 0, 0] }; for (const g of gather(doc, 1, { drop: car.drop, hinge: car.hinge, f })) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], g.lo[k]); hi[k] = Math.max(hi[k], g.hi[k]); }
  f.off = [-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2]; return f;
}
// Lage des Bildes auf dem Netz (KHR_texture_transform, zweite Koordinaten); bake rechnet sie in die Koordinaten ein
const uvOf = (i, t) => { if (!i || !t) return null; const e = i.getExtension('KHR_texture_transform'); return { n: e?.getTexCoord() ?? i.getTexCoord(), o: e?.getOffset() || [0, 0], s: e?.getScale() || [1, 1], r: e?.getRotation() || 0 }; };
function gather(doc, scale, car = {}) {
  const rx = (x) => x && new RegExp(x, 'i'), roles = (car.roles || []).map(([a, b]) => [rx(a), b]), inner = rx(car.inner), drop = rx(car.drop), ends = rx(car.ends), look = (car.cabin || []).map((e) => [rx(e[0]), e]), fin = (car.finish || []).map((e) => [rx(e[0]), e]), lay = car.layers && rx(car.layers[0]), msk = rx(car.mask), seen = new Set();
  const out = [];
  for (const n of doc.getRoot().listNodes()) {
    const mesh = n.getMesh(); if (!mesh) continue; const path = []; for (let q = n; q && path.length < 3; q = q.getParentNode()) path.push(q.getName());
    const m = n.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const mat = p.getMaterial(), pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), bk = car.bake && mat ? uvOf(mat.getBaseColorTextureInfo(), mat.getBaseColorTexture()) : null, uv = car.bare && !(mat?.getBaseColorTexture() || mat?.getNormalTexture() || mat?.getMetallicRoughnessTexture()) ? null : (bk && p.getAttribute('TEXCOORD_' + bk.n)) || (car.f && mat?.getBaseColorTexture() && p.getAttribute('TEXCOORD_' + mat.getBaseColorTextureInfo().getTexCoord())) || p.getAttribute('TEXCOORD_0');
      const idx = p.getIndices(), N = pos.getCount(), e = [], hg = (car.hinge || []).find((x) => new RegExp(x[0]).test(path.join('<') + '|' + (mat ? mat.getName() : '')));
      let P = new Float32Array(N * 3), Q = new Float32Array(N * 3), U = new Float32Array(N * 2);
      for (let i = 0; i < N; i++) {
        pos.getElement(i, e); const a = mul(m, e[0], e[1], e[2], 1); if (hg) swing(a, hg, 1); if (car.f) { car.f.rot(a); for (let k = 0; k < 3; k++) a[k] += car.f.off[k]; } P[i * 3] = a[0] * scale; P[i * 3 + 1] = a[1] * scale; P[i * 3 + 2] = a[2] * scale * (car.squash || 1);
        if (nor) { nor.getElement(i, e); const b = mul(m, e[0], e[1], e[2], 0), l = Math.hypot(...b) || 1; if (hg) swing(b, hg, 0); if (car.f) car.f.rot(b); Q[i * 3] = b[0] / l; Q[i * 3 + 1] = b[1] / l; Q[i * 3 + 2] = b[2] / l; }
        if (uv) { uv.getElement(i, e); if (bk) { const c = Math.cos(bk.r), s = Math.sin(bk.r), a = e[0] * bk.s[0], b = e[1] * bk.s[1]; e[0] = c * a - s * b + bk.o[0]; e[1] = s * a + c * b + bk.o[1]; } U[i * 2] = e[0]; U[i * 2 + 1] = e[1]; }
      }
      let I = idx ? Uint32Array.from(idx.getArray()) : Uint32Array.from({ length: N }, (_, i) => i);
      if (car.flip && nor) { let bad = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]); if ((u[1] * v[2] - u[2] * v[1]) * Q[a] + (u[2] * v[0] - u[0] * v[2]) * Q[a + 1] + (u[0] * v[1] - u[1] * v[0]) * Q[a + 2] < 0) bad++; } if (bad > I.length / 6) { I = I.slice(); for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } } }
      if (car.lhd) { I = I.slice(); for (let i = 0; i < N; i++) { P[i * 3] = -P[i * 3]; Q[i * 3] = -Q[i * 3]; } for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } }
      for (const [pat, [x, z], deg] of car.spin || []) if (new RegExp(pat).test(path.join('<') + '|' + (mat ? mat.getName() : ''))) { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); for (let i = 0; i < N * 3; i += 3) { const a = P[i] - x, b = P[i + 2] - z, u = Q[i], v = Q[i + 2]; P[i] = x + a * c - b * s; P[i + 2] = z + b * c + a * s; Q[i] = u * c - v * s; Q[i + 2] = v * c + u * s; } }
      for (const [pat, box, at, ax, deg] of car.swing || []) if (new RegExp(pat).test(path.join('<') + '|' + (mat ? mat.getName() : ''))) closeLid(P, Q, I, box, at, 'xyz'.indexOf(ax), deg * Math.PI / 180);
      for (const [pat, box, by, k, disc] of car.move || []) if (new RegExp(pat).test(path.join('<') + '|' + (mat ? mat.getName() : ''))) shift(P, I, box, by, k, disc);
      for (const f of car.fat || []) if (new RegExp(f[0]).test(path.join('<') + '|' + (mat ? mat.getName() : ''))) fatten(P, I, f);
      for (const [pat, box, mx] of car.pair || []) if (new RegExp(pat).test(path.join('<') + '|' + (mat ? mat.getName() : ''))) ({ P, Q, U, I } = pair(P, Q, U, I, box, mx));
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let i = 0; i < P.length / 3; i++) for (let k = 0; k < 3; k++) { const v = P[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
      const name = mat ? mat.getName() : '', full = path.join('<') + '|' + name; if (drop && drop.test(full)) continue;
      const tr = (car.trim || []).filter((e) => rx(e[0]).test(full)); if (tr.length) { const J = []; for (let i = 0; i < I.length; i += 3) if (tr.every((e) => (P[I[i] * 3 + e[1]] + P[I[i + 1] * 3 + e[1]] + P[I[i + 2] * 3 + e[1]]) / 3 > e[2] !== !!e[3])) J.push(I[i], I[i + 1], I[i + 2]); if (!J.length) continue; I = Uint32Array.from(J); }
      for (const e of (car.liner || []).filter((l) => rx(l[0]).test(full))) {   // Innenseite des Blechs: Kopie nach innen gerückt und umgedreht
        const b = e[3] || [-9, -9, -9, 9, 9, 9], J = [], V = P.map((v, i) => v - Q[i] * e[2]), f = full + '|' + e[1], c = look.findIndex(([a]) => a.test(f)), fi = fin.findIndex(([a]) => a.test(f));
        for (let i = 0; i < I.length; i += 3) if ([0, 1, 2].every((k) => [0, 1, 2].every((j) => P[I[i + k] * 3 + j] >= b[j] && P[I[i + k] * 3 + j] <= b[j + 3]))) J.push(I[i], I[i + 2], I[i + 1]);
        if (J.length) out.push({ ...part({ mat, name, P: V, Q: Q.map((v) => -v), U, uv: false }, J), key: name + '|part|i|' + e[1], look: look[c]?.[1], fin: fin[fi]?.[1], role: 'part', inn: true, full: f });
      }
      for (const e of (car.inward || []).filter((l) => rx(l[0]).test(full))) {   // Innenwand eines doppelten Blechs
        const b = e[2], at = e[3], J = [], K = [], f = full + '|' + e[1], c = look.findIndex(([a]) => a.test(f)), fi = fin.findIndex(([a]) => a.test(f));
        for (let i = 0; i < I.length; i += 3) { const m = [0, 1, 2].map((j) => (P[I[i] * 3 + j] + P[I[i + 1] * 3 + j] + P[I[i + 2] * 3 + j]) / 3), n = [0, 1, 2].map((j) => Q[I[i] * 3 + j] + Q[I[i + 1] * 3 + j] + Q[I[i + 2] * 3 + j]); (m.every((v, j) => v >= b[j] && v <= b[j + 3]) && m.reduce((x, v, j) => x + (at[j] - v) * n[j], 0) > 0 ? J : K).push(I[i], I[i + 1], I[i + 2]); }
        if (J.length) out.push({ ...part({ mat, name, P, Q, U, uv: !!uv }, J), key: name + '|part|i|' + e[1], look: look[c]?.[1], fin: fin[fi]?.[1], role: 'part', inn: true, full: f }); I = Uint32Array.from(K);
      }
      for (const e of (car.disc || []).filter((d) => rx(d[0]).test(full))) { let q = { P, Q, U, I }; for (const c of e.slice(2)) { const h = punch(q, c); if (h.hit.length) { const f = full + '|' + e[1], fi = fin.findIndex(([a]) => a.test(f)); out.push({ ...part({ mat, name, ...h.g, uv: false }, h.hit), key: name + '|part|' + e[1], fin: fin[fi]?.[1], role: 'part', inn: false, full: f }); } q = h.g; } ({ P, Q, U, I } = q); }
      const sw = (car.swatch || []).filter((e) => rx(e[0]).test(full)); if (sw.length) {
        const g = { mat, name, P, Q, U, I, uv: !!uv }, s = {}; for (let i = 0; i < I.length; i += 3) { const [u, v] = [0, 1].map((k) => { const x = (U[I[i] * 2 + k] + U[I[i + 1] * 2 + k] + U[I[i + 2] * 2 + k]) / 3; return x - Math.floor(x); }), px = car.px?.[name], near = (b) => { if (!px) return false; const o = (Math.min(px.h - 1, v * px.h | 0) * px.w + Math.min(px.w - 1, u * px.w | 0)) * 3; return (b.a === undefined || px.a[o / 3] < b.a) && (!b.tol || Math.hypot(px.d[o] - b.rgb[0], px.d[o + 1] - b.rgb[1], px.d[o + 2] - b.rgb[2]) < b.tol); }, mid = (b) => [0, 1, 2].every((k) => { const m = (P[I[i] * 3 + k] + P[I[i + 1] * 3 + k] + P[I[i + 2] * 3 + k]) / 3; return m >= b[k] && m <= b[k + 3]; }), h = sw.find((e) => e.slice(2).some((b) => b.in ? mid(b.in) : b.rgb ? near(b) : u >= b[0] && v >= b[1] && u < b[2] && v < b[3])); (s[h ? h[1] : 'rest'] ??= []).push(I[i], I[i + 1], I[i + 2]); }
        for (const k in s) { const f = full + '|' + k; if (drop && drop.test(f)) continue; const own = (roles.find(([a]) => a.test(f)) || [0, 'part'])[1], c = look.findIndex(([a]) => a.test(f)), fi = fin.findIndex(([a]) => a.test(f)), inn = inner ? inner.test(f) : false; out.push({ ...part(g, s[k]), key: name + '|' + own + (inn ? '|i' : '') + (c < 0 ? '' : '|c' + c) + (fi < 0 ? '' : '|f' + fi), look: look[c]?.[1], fin: fin[fi]?.[1], role: own, inn, full: f }); } continue;
      }
      if (lay && lay.test(full)) {   // ein Netz für alles: nach Lage in Teile schneiden
        for (const l of car.layers.slice(1)) [[1, l[1]], [1, l[2]], [2, l[3]], [2, l[4]]].forEach(([k, v]) => { if (Math.abs(v) < 9) ({ P, Q, U, I } = slice({ P, Q, U, I }, k, v)); });
        const s = {}; for (let i = 0; i < I.length; i += 3) { const y = (P[I[i] * 3 + 1] + P[I[i + 1] * 3 + 1] + P[I[i + 2] * 3 + 1]) / 3, z = (P[I[i] * 3 + 2] + P[I[i + 1] * 3 + 2] + P[I[i + 2] * 3 + 2]) / 3, l = car.layers.slice(1).find((e) => y >= e[1] && y < e[2] && z >= e[3] && z < e[4]); (s[l ? l[0] : 'rest'] ??= []).push(I[i], I[i + 1], I[i + 2]); }
        const g = { mat, name, P, Q, U, I, uv: !!uv, inn: true, role: 'part' }; for (const k in s) { const f = full + '|' + k, c = look.findIndex(([a]) => a.test(f)); if (drop && drop.test(f)) continue; const o = car.outer && rx(car.outer).test(f); out.push({ ...part(g, s[k]), ...(o ? { inn: false } : {}), key: name + '|part|' + (o ? 'o' : 'i') + '|c' + c, look: look[c]?.[1], full: f }); } continue;
      }
      if (msk && msk.test(full) && p.getAttribute('COLOR_0')) {   // Punktfarben als Maske: jede Farbe wird ein eigenes Teil
        const c = p.getAttribute('COLOR_0'), s = {}, g = { mat, name, P, Q, U, I, uv: !!uv }; for (let i = 0; i < I.length; i += 3) { c.getElement(I[i], e); (s[e.slice(0, 3).map((v) => v.toFixed(1)).join()] ??= []).push(I[i], I[i + 1], I[i + 2]); }
        if (ends) for (const k of Object.keys(s)) if (ends.test(full + '|v' + k)) { const h = [[], []]; for (let i = 0; i < s[k].length; i += 3) h[P[s[k][i] * 3 + 2] > 0 ? 0 : 1].push(s[k][i], s[k][i + 1], s[k][i + 2]); delete s[k]; h.forEach((x, i) => { if (x.length) s[k + (i ? '|rear' : '|front')] = x; }); }
        for (const k in s) { const f = full + '|v' + k; if (drop && drop.test(f)) continue; const own = (roles.find(([a]) => a.test(f)) || [0, 'part'])[1], c2 = look.findIndex(([a]) => a.test(f)), f2 = fin.findIndex(([a]) => a.test(f)); out.push({ ...part(g, s[k]), key: name + '|' + own + '|v' + k, role: own, inn: inner ? inner.test(f) : false, look: look[c2]?.[1], fin: fin[f2]?.[1], full: f }); } continue;
      }
      const bx = (car.boxes || []).filter((b) => new RegExp(b[0], 'i').test(full));
      const cv = (car.carve || []).filter((e) => rx(e[0]).test(full) || bx.some((b) => rx(e[0]).test(full + '|' + b[1])));
      if (bx.length || cv.length) { const g = { mat, name, P, Q, U, I, uv: !!uv }, s = {}; for (const q of islands(g)) { const b = bx.find((e) => [0, 1, 2].every((k) => q.lo[k] >= e[2][k] && q.hi[k] <= e[2][k + 3])), l = (s[b ? '|' + b[1] : ''] ??= []); for (const v of q.I) l.push(v); }
        const cut = {}; for (const k in s) { let rest = s[k]; for (const e of cv) if (rx(e[0]).test(full + k)) { const h = carve(g, rest, e[2], e[3]); rest = h.rest; (cut[k + '|' + e[1]] ??= []).push(...h.hit); } s[k] = rest; } for (const k in cut) (s[k] ??= []).push(...cut[k]);
        for (const k in s) { if (!s[k].length) continue; const f = full + k, own = (roles.find(([a]) => a.test(f)) || [0, 'part'])[1], c = look.findIndex(([a]) => a.test(f)), fi = fin.findIndex(([a]) => a.test(f)), inn = !!inner && inner.test(f); if (drop && drop.test(f)) continue; const aw = !!car.away && rx(car.away).test(f); out.push({ ...part(g, s[k]), key: name + '|' + own + (inn ? '|i' : '') + (c < 0 ? '' : '|c' + c) + (fi < 0 ? '' : '|f' + fi) + (aw ? '|a' : ''), look: look[c]?.[1], fin: fin[fi]?.[1], role: own, inn, away: aw, full: f }); } continue; }
      const li = look.findIndex(([a]) => a.test(full)), fi = fin.findIndex(([a]) => a.test(full));
      if (ends && ends.test(full)) { const g = { mat, name, P, Q, U, I, uv: !!uv }, s = [[], []]; for (let i = 0; i < I.length; i += 3) s[P[I[i] * 3 + 2] > 0 ? 0 : 1].push(I[i], I[i + 1], I[i + 2]); s.forEach((x, k) => { const f = full + (k ? '|rear' : '|front'), own = (roles.find(([a]) => a.test(f)) || [0, 'part'])[1]; if (x.length) out.push({ ...part(g, x), key: name + '|' + own, role: own, inn: false, full: f }); }); continue; }
      const own = car.tyre ? (roles.find(([a]) => a.test(full)) || [0, 'part'])[1] : role(name), inn = inner ? inner.test(full) : HIDE[0].test(name);
      if (own === 'glass') { const k = [...lo, ...hi, I.length].map((v) => v.toFixed(3)).join(); if (seen.has(k)) continue; seen.add(k); }   // doppelte Scheiben
      out.push({ mat, key: name + '|' + own + (inn ? '|i' : '') + (li < 0 ? '' : '|c' + li) + (fi < 0 ? '' : '|f' + fi), look: look[li]?.[1], fin: fin[fi]?.[1], role: own, inn, full, name, P, Q, U, I, lo, hi, uv: !!uv, tile: bk ? Math.max(1, Math.abs(bk.s[0])) : 1 });
    }
  }
  return out;
}
function merge(list, ox, oy, oz) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.P.length / 3; ni += g.I.length; }
  const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni);
  let v = 0, t = 0;
  for (const g of list) {
    const n = g.P.length / 3;
    for (let i = 0; i < n; i++) { P[(v + i) * 3] = g.P[i * 3] - ox; P[(v + i) * 3 + 1] = g.P[i * 3 + 1] - oy; P[(v + i) * 3 + 2] = g.P[i * 3 + 2] - oz; }
    Q.set(g.Q, v * 3); U.set(g.U, v * 2);
    for (let i = 0; i < g.I.length; i++) I[t + i] = g.I[i] + v;
    v += n; t += g.I.length;
  }
  return { P, Q, U, I };
}
// Kanten eines grob vieleckigen Rades teilen; die neuen Punkte liegen auf dem Kreisbogen statt auf der Sehne
function arc(g, c) {
  const P = [...g.P], Q = [...g.Q], U = [...g.U], I = [], at = new Map(), pol = (A, i, o) => [A[i * 3 + 1] - o[1], A[i * 3 + 2] - o[2]];
  const mid = (a, b) => { const k = a < b ? a + ',' + b : b + ',' + a; if (at.has(k)) return at.get(k); const n = P.length / 3, [y0, z0] = pol(P, a, c), [y1, z1] = pol(P, b, c), r0 = Math.hypot(y0, z0), r1 = Math.hypot(y1, z1), w0 = Math.atan2(z0, y0); let d = Math.atan2(z1, y1) - w0; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; const ok = Math.min(r0, r1) > 0.03 && Math.abs(d) < 0.6, w = w0 + d / 2, r = (r0 + r1) / 2;
    P.push((P[a * 3] + P[b * 3]) / 2, ok ? c[1] + r * Math.cos(w) : (P[a * 3 + 1] + P[b * 3 + 1]) / 2, ok ? c[2] + r * Math.sin(w) : (P[a * 3 + 2] + P[b * 3 + 2]) / 2);
    const q = [0, 1, 2].map((j) => Q[a * 3 + j] + Q[b * 3 + j]), l = Math.hypot(...q) || 1; Q.push(...q.map((v) => v / l)); U.push((U[a * 2] + U[b * 2]) / 2, (U[a * 2 + 1] + U[b * 2 + 1]) / 2); at.set(k, n); return n; };
  for (let i = 0; i < g.I.length; i += 3) { const [a, b, d] = [g.I[i], g.I[i + 1], g.I[i + 2]], x = mid(a, b), y = mid(b, d), z = mid(d, a); I.push(a, x, z, x, b, y, z, y, d, x, y, z); }
  g.P = Float32Array.from(P); g.Q = Float32Array.from(Q); g.U = Float32Array.from(U); g.I = Uint32Array.from(I);
}
// zusammenhängende Teile einer Gruppe (Ecken an gleicher Stelle gelten als verbunden)
function islands(g) {
  const n = g.P.length / 3, map = new Map(), id = new Int32Array(n), par = [];
  for (let i = 0; i < n; i++) { const k = Math.round(g.P[i * 3] * 2000) + ',' + Math.round(g.P[i * 3 + 1] * 2000) + ',' + Math.round(g.P[i * 3 + 2] * 2000); let j = map.get(k); if (j === undefined) { j = par.length; map.set(k, j); par.push(j); } id[i] = j; }
  const find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let i = 0; i < g.I.length; i += 3) { const a = find(id[g.I[i]]); par[find(id[g.I[i + 1]])] = a; par[find(id[g.I[i + 2]])] = find(a); }
  const out = new Map(); for (let i = 0; i < g.I.length; i += 3) { const r = find(id[g.I[i]]); if (!out.has(r)) out.set(r, []); out.get(r).push(g.I[i], g.I[i + 1], g.I[i + 2]); }
  return [...out.values()].map((I) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const v of I) for (let k = 0; k < 3; k++) { const x = g.P[v * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; } return { I, lo, hi, g }; });
}
const part = (g, I) => { const J = Uint32Array.from(I), lo = [9, 9, 9], hi = [-9, -9, -9]; for (const v of J) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], g.P[v * 3 + k]); hi[k] = Math.max(hi[k], g.P[v * 3 + k]); } return { ...g, I: J, lo, hi }; };
// Hauptachse mit der kleinsten Streuung = Drehachse eines flachen Rings
function axis(g, I) {
  const m = [0, 0, 0], C = [0, 0, 0, 0, 0, 0], set = [...new Set(I)]; for (const v of set) for (let k = 0; k < 3; k++) m[k] += g.P[v * 3 + k] / set.length;
  for (const v of set) { const [x, y, z] = [0, 1, 2].map((k) => g.P[v * 3 + k] - m[k]); C[0] += x * x; C[1] += x * y; C[2] += x * z; C[3] += y * y; C[4] += y * z; C[5] += z * z; }
  let best = 1e9, a = null; for (let t = 0; t <= 80; t++) { const w = t * Math.PI / 180, y = Math.sin(w), z = -Math.cos(w), e = C[3] * y * y + 2 * C[4] * y * z + C[5] * z * z; if (e < best) { best = e; a = [0, y, z]; } } return a;
}
// Dreiecke an der Ebene Achse k = v durchschneiden, damit die Grenze gerade wird
// zusammenhängende Teile, die ganz in der Kiste liegen, verschieben (z. B. ein zu hoch stehender Sitz)
function shift(P, I, b, by, k = 1, disc = false) {
  const n = P.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map(); let moved = 0;
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((j) => Math.round(P[i * 3 + j] * 5000)).join(); if (at.has(k)) up[top(i)] = top(at.get(k)); else at.set(k, i); } for (let i = 0; i < I.length; i += 3) { up[top(I[i])] = top(I[i + 1]); up[top(I[i + 2])] = top(I[i + 1]); }
  const bb = new Map(); for (let i = 0; i < n; i++) { const r = top(i); if (!bb.has(r)) bb.set(r, [9, 9, 9, -9, -9, -9]); const q = bb.get(r); for (let j = 0; j < 3; j++) { q[j] = Math.min(q[j], P[i * 3 + j]); q[j + 3] = Math.max(q[j + 3], P[i * 3 + j]); } }
  if (process.env.PARTS) for (const q of bb.values()) console.log('Teil', q.map((x) => x.toFixed(2)).join(' '));
  const c = [9, 9, 9, -9, -9, -9]; if (k !== 1) for (const q of bb.values()) if (inside(q, b)) for (let j = 0; j < 3; j++) { c[j] = Math.min(c[j], q[j]); c[j + 3] = Math.max(c[j + 3], q[j + 3]); }
  if (disc && c[0] < 9) { const m = [0, 1, 2].map((j) => (c[j] + c[j + 3]) / 2), hit = [...Array(n).keys()].filter((i) => inside(bb.get(top(i)), b)), r = (i) => Math.hypot(...m.map((v, j) => P[i * 3 + j] - v)), R = Math.max(...hit.map(r)); { const e = (i) => m.map((v, j) => P[i * 3 + j] - v), x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], one = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], rim = hit.filter((i) => r(i) > R * 0.55), u = one(e(rim[0])), far = rim.reduce((a, i) => (Math.abs(dot(e(i), u)) / r(i) < Math.abs(dot(e(a), u)) / r(a) ? i : a)), w = one(x(x(u, e(far)), u)), by = new Map(); for (const i of rim) { const a = Math.atan2(dot(e(i), w), dot(e(i), u)).toFixed(3); by.set(a, [...(by.get(a) || []), i]); }
    [...by.keys()].sort((a, b) => a - b).forEach((key, s, all) => { const a = s / all.length * Math.PI * 2 + +all[0]; for (const i of by.get(key)) for (let j = 0; j < 3; j++) P[i * 3 + j] = m[j] + (u[j] * Math.cos(a) + w[j] * Math.sin(a)) * R; }); console.log('rund:', by.size, 'Randpunkte'); } }
  for (let i = 0; i < n; i++) { const q = bb.get(top(i)); if (inside(q, b)) { moved++; for (let j = 0; j < 3; j++) { if (k !== 1) { const m = (c[j] + c[j + 3]) / 2; P[i * 3 + j] = m + (P[i * 3 + j] - m) * k; } P[i * 3 + j] += by[j]; } } } console.log('verschoben:', moved, 'Punkte');
}
const inside = (q, b) => [0, 1, 2].every((j) => q[j] >= b[j] && q[j + 3] <= b[j + 3]);
// Teile ganz in der Kiste auf die andere Seite spiegeln (fehlender rechter Außenspiegel)
function closeLid(P, Q, I, b, at, ax, w) {
  const n = P.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, on = new Map(), bb = new Map(), c = Math.cos(w), s = Math.sin(w), u = (ax + 1) % 3, v = (ax + 2) % 3; let m = 0;
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((j) => Math.round(P[i * 3 + j] * 5000)).join(); if (on.has(k)) up[top(i)] = top(on.get(k)); else on.set(k, i); } for (let i = 0; i < I.length; i += 3) { up[top(I[i])] = top(I[i + 1]); up[top(I[i + 2])] = top(I[i + 1]); }
  for (let i = 0; i < n; i++) { const r = top(i), e = bb.get(r) || bb.set(r, [9, 9, 9, -9, -9, -9]).get(r); for (let j = 0; j < 3; j++) { e[j] = Math.min(e[j], P[i * 3 + j]); e[j + 3] = Math.max(e[j + 3], P[i * 3 + j]); } }
  for (let i = 0; i < n; i++) { if (!inside(bb.get(top(i)), b)) continue; m++; for (const [A, o] of [[P, at], [Q, [0, 0, 0]]]) { const a = A[i * 3 + u] - o[u], d = A[i * 3 + v] - o[v]; A[i * 3 + u] = o[u] + a * c - d * s; A[i * 3 + v] = o[v] + a * s + d * c; } } if (m) console.log('geschwenkt:', m, 'Punkte');
}
// Breitbau (Regel fat): Kotflügel weich nach außen ziehen; kleine Teile (Lampen, Blinker) wandern als Ganzes mit, damit sie rund bleiben
function fatten(P, I, [, [x0, x1], [y0, y1], [front, f0, f1], [rear, r0, r1]]) {
  const st = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, by = (x, y, z) => (front * st(z, f0, f1) + rear * st(-z, -r0, -r1)) * st(Math.abs(x), x0, x1) * (1 - st(y, y0, y1)) * Math.sign(x);
  const n = P.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map(), bb = new Map();
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((j) => Math.round(P[i * 3 + j] * 5000)).join(); if (at.has(k)) up[top(i)] = top(at.get(k)); else at.set(k, i); } for (let i = 0; i < I.length; i += 3) { up[top(I[i])] = top(I[i + 1]); up[top(I[i + 2])] = top(I[i + 1]); }
  for (let i = 0; i < n; i++) { const r = top(i), e = bb.get(r) || bb.set(r, [9, 9, 9, -9, -9, -9]).get(r); for (let j = 0; j < 3; j++) { e[j] = Math.min(e[j], P[i * 3 + j]); e[j + 3] = Math.max(e[j + 3], P[i * 3 + j]); } }
  for (let i = 0; i < n; i++) { const e = bb.get(top(i)), small = Math.max(e[3] - e[0], e[4] - e[1], e[5] - e[2]) < 0.32; P[i * 3] += small ? by(Math.abs(e[0] + e[3]) / 2 > x0 ? Math.sign(e[0] + e[3]) * 9 : 0, (e[1] + e[4]) / 2, (e[2] + e[5]) / 2) : by(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); }
}
function pair(P, Q, U, I, b, mx = 0) {
  const n = P.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map(), bb = new Map(), J = [], neu = new Map(), p = [], q = [], u = [];
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((j) => Math.round(P[i * 3 + j] * 5000)).join(); if (at.has(k)) up[top(i)] = top(at.get(k)); else at.set(k, i); } for (let i = 0; i < I.length; i += 3) { up[top(I[i])] = top(I[i + 1]); up[top(I[i + 2])] = top(I[i + 1]); }
  for (let i = 0; i < n; i++) { const r = top(i), e = bb.get(r) || bb.set(r, [9, 9, 9, -9, -9, -9]).get(r); for (let j = 0; j < 3; j++) { e[j] = Math.min(e[j], P[i * 3 + j]); e[j + 3] = Math.max(e[j + 3], P[i * 3 + j]); } }
  const copy = (i) => { if (!neu.has(i)) { neu.set(i, n + neu.size); p.push(2 * mx - P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); q.push(-Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]); u.push(U[i * 2], U[i * 2 + 1]); } return neu.get(i); };
  for (let i = 0; i < I.length; i += 3) { if (!inside(bb.get(top(I[i])), b)) continue; J.push(copy(I[i]), copy(I[i + 2]), copy(I[i + 1])); } if (!J.length) return { P, Q, U, I }; console.log('gespiegelt:', J.length / 3, 'Dreiecke');
  const add = (a, x) => { const o = new Float32Array(a.length + x.length); o.set(a); o.set(x, a.length); return o; }; return { P: add(P, p), Q: add(Q, q), U: add(U, u), I: Uint32Array.from([...I, ...J]) };
}
function slice(g, k, v) {
  const P = [...g.P], Q = [...g.Q], U = [...g.U], I = [], cut = (a, b) => { const t = (v - P[a * 3 + k]) / (P[b * 3 + k] - P[a * 3 + k]), n = P.length / 3; for (let j = 0; j < 3; j++) { P.push(P[a * 3 + j] + (P[b * 3 + j] - P[a * 3 + j]) * t); Q.push(Q[a * 3 + j] + (Q[b * 3 + j] - Q[a * 3 + j]) * t); } for (let j = 0; j < 2; j++) U.push(U[a * 2 + j] + (U[b * 2 + j] - U[a * 2 + j]) * t); return n; };
  for (let i = 0; i < g.I.length; i += 3) {
    let t = [g.I[i], g.I[i + 1], g.I[i + 2]]; const s = t.map((x) => P[x * 3 + k] > v), n = s.filter(Boolean).length; if (n === 0 || n === 3) { I.push(...t); continue; }
    const o = s.indexOf(n === 1); t = [t[o], t[(o + 1) % 3], t[(o + 2) % 3]]; const a = cut(t[0], t[1]), b = cut(t[0], t[2]); I.push(t[0], a, b, a, t[1], t[2], a, t[2], b);
  }
  return { P: Float32Array.from(P), Q: Float32Array.from(Q), U: Float32Array.from(U), I: Uint32Array.from(I) };
}
// Festsattel: Ringstück über der Bremsscheibe mit abgeschrägten Enden und Brücke in der Mitte
function caliper(k, w, o, mat) {
  const pk = (v) => (Array.isArray(v) ? v[k[0] === 'F' ? 0 : 1] : v), sd = k[1] === 'L' ? 1 : -1, x0 = w.c[0] + sd * pk(o.x), W2 = o.w / 2, [ri, ro] = o.r, a0 = pk(o.ang) * Math.PI / 180, P = [], Q = [], I = [], N = 14, H = 0.52;
  const ring = [[-1, ri], [-1, ro - 0.012], [-0.72, ro], [0.72, ro], [1, ro - 0.012], [1, ri]], at = (n, j) => { const t = n / N * 2 - 1, e = 1 - 0.16 * Math.max(0, Math.abs(t) - 0.75) / 0.25, a = a0 + t * H, [u, q] = ring[j % 6], rr = ri + (q - ri) * e * (Math.abs(t) < 0.18 ? 1.04 : 1); return [x0 + sd * u * W2 * e, w.c[1] + Math.sin(a) * rr, w.c[2] + Math.cos(a) * rr]; };
  const quad = (a, b, c, d) => { const u = b.map((v, i) => v - a[i]), v = d.map((x, i) => x - a[i]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((x) => x / l); const m = [x0, w.c[1] + Math.sin(a0) * (ri + ro) / 2, w.c[2] + Math.cos(a0) * (ri + ro) / 2], f = n.reduce((s, x, i) => s + x * ((a[i] + c[i]) / 2 - m[i]), 0) < 0, q = P.length / 3; if (f) n = n.map((x) => -x); for (const p of [a, b, c, d]) { P.push(...p); Q.push(...n); } I.push(...(f ? [q, q + 2, q + 1, q, q + 3, q + 2] : [q, q + 1, q + 2, q, q + 2, q + 3])); };
  for (let n = 0; n < N; n++) for (let j = 0; j < 6; j++) quad(at(n, j), at(n, j + 1), at(n + 1, j + 1), at(n + 1, j)); for (const n of [0, N]) { quad(at(n, 0), at(n, 1), at(n, 4), at(n, 5)); quad(at(n, 1), at(n, 2), at(n, 3), at(n, 4)); }
  return { ...part({ mat, name: 'caliper', P: Float32Array.from(P), Q: Float32Array.from(Q), U: new Float32Array(P.length / 3 * 2), uv: false }, I), full: 'caliper', key: 'caliper', role: 'part', inn: false, fin: [0, 0.25, 0.35, o.color] };
}
// Dreiecke der Liste, die in der Kiste liegen, an deren Flächen gerade abschneiden (neue Ecken kommen an g dazu)
function carve(g, list, b, dir) {
  const rest = [], near = [], hit = []; for (let i = 0; i < list.length; i += 3) { const t = [list[i], list[i + 1], list[i + 2]], n = dir && t.reduce((a, v) => a + g.Q[v * 3] * dir[0] + g.Q[v * 3 + 1] * dir[1] + g.Q[v * 3 + 2] * dir[2], 0) / 3; ((!dir || n > dir[3]) && [0, 1, 2].every((k) => Math.max(...t.map((v) => g.P[v * 3 + k])) > b[k] && Math.min(...t.map((v) => g.P[v * 3 + k])) < b[k + 3]) ? near : rest).push(...t); }
  if (!near.length) return { rest, hit }; let h = { P: g.P, Q: g.Q, U: g.U, I: near }; for (let k = 0; k < 3; k++) for (const v of [b[k], b[k + 3]]) if (Math.abs(v) < 5) h = slice(h, k, v); Object.assign(g, { P: h.P, Q: h.Q, U: h.U });
  for (let i = 0; i < h.I.length; i += 3) ([0, 1, 2].every((k) => { const m = (h.P[h.I[i] * 3 + k] + h.P[h.I[i + 1] * 3 + k] + h.P[h.I[i + 2] * 3 + k]) / 3; return m > b[k] && m < b[k + 3]; }) ? hit : rest).push(h.I[i], h.I[i + 1], h.I[i + 2]); return { rest, hit };
}
// Kreis im Bild (u, v, Radius) oder von der Seite gesehen (z, y, Radius, true) aus dem Netz schneiden: 48-Eck, Kante für Kante; hit = Dreiecke innen, g.I = Rest
function punch(g, [cu, cv, r, side]) {
  const P = [...g.P], Q = [...g.Q], U = [...g.U], rest = [], S = (x, k) => (side ? P[x * 3 + 2 - k] : U[x * 2 + k]); let work = []; for (let i = 0; i < g.I.length; i += 3) { const t = [g.I[i], g.I[i + 1], g.I[i + 2]], u = t.map((x) => S(x, 0)), v = t.map((x) => S(x, 1)); (Math.min(...u) < cu + r && Math.max(...u) > cu - r && Math.min(...v) < cv + r && Math.max(...v) > cv - r ? work : rest).push(t); }
  for (let n = 0; n < 48 && work.length; n++) { const a = (n + 0.5) / 48 * 2 * Math.PI, nx = Math.cos(a), ny = Math.sin(a), h = r * Math.cos(Math.PI / 48), d = (x) => (S(x, 0) - cu) * nx + (S(x, 1) - cv) * ny - h, next = [];
    const cut = (x, y) => { const t = d(x) / (d(x) - d(y)), k = P.length / 3; for (let j = 0; j < 3; j++) { P.push(P[x * 3 + j] + (P[y * 3 + j] - P[x * 3 + j]) * t); Q.push(Q[x * 3 + j] + (Q[y * 3 + j] - Q[x * 3 + j]) * t); } for (let j = 0; j < 2; j++) U.push(U[x * 2 + j] + (U[y * 2 + j] - U[x * 2 + j]) * t); return k; };
    for (let t of work) { const o = t.map((x) => d(x) > 1e-7), c = o.filter(Boolean).length; if (!c) { next.push(t); continue; } if (c === 3) { rest.push(t); continue; } const i = o.indexOf(c === 1); t = [t[i], t[(i + 1) % 3], t[(i + 2) % 3]]; const p = cut(t[0], t[1]), q = cut(t[0], t[2]), one = [[t[0], p, q]], two = [[p, t[1], t[2]], [p, t[2], q]]; (c === 1 ? rest : next).push(...one); (c === 1 ? next : rest).push(...two); }
    work = next; }
  return { hit: work.flat(), g: { P: Float32Array.from(P), Q: Float32Array.from(Q), U: Float32Array.from(U), I: Uint32Array.from(rest.flat()) } };
}
function weld(g) {
  const n = g.P.length / 3, map = new Map(), re = new Uint32Array(n), src = [];
  for (let i = 0; i < n; i++) {
    const k = Math.round(g.P[i * 3] * 2e4) + ',' + Math.round(g.P[i * 3 + 1] * 2e4) + ',' + Math.round(g.P[i * 3 + 2] * 2e4) + ',' +
      Math.round(g.Q[i * 3] * 60) + ',' + Math.round(g.Q[i * 3 + 1] * 60) + ',' + Math.round(g.Q[i * 3 + 2] * 60) + ',' + Math.round(g.U[i * 2] * 4096) + ',' + Math.round(g.U[i * 2 + 1] * 4096);
    let j = map.get(k); if (j === undefined) { j = src.length; map.set(k, j); src.push(i); } re[i] = j;
  }
  return pick(g, src, g.I.map((i) => re[i]));
}
// Ecken an gleicher Stelle zusammenlegen, Normale gemittelt (nur für Material ohne Bild)
function soften(g) {
  const map = new Map(), src = [], N = [], re = g.P.length / 3; const id = Array.from({ length: re }, (_, i) => { const k = [0, 1, 2].map((j) => Math.round(g.P[i * 3 + j] * 2000)).join(); let j = map.get(k); if (j === undefined) { j = src.length; map.set(k, j); src.push(i); N.push([0, 0, 0]); } for (let q = 0; q < 3; q++) N[j][q] += g.Q[i * 3 + q]; return j; });
  const h = pick(g, src, g.I.map((i) => id[i])); N.forEach((n, j) => { const l = Math.hypot(...n) || 1; h.Q.set(n.map((v) => v / l), j * 3); }); return h;
}
function pick(g, src, I) {
  const P = new Float32Array(src.length * 3), Q = new Float32Array(src.length * 3), U = new Float32Array(src.length * 2);
  src.forEach((s, i) => { P.set(g.P.subarray(s * 3, s * 3 + 3), i * 3); Q.set(g.Q.subarray(s * 3, s * 3 + 3), i * 3); U.set(g.U.subarray(s * 2, s * 2 + 2), i * 2); });
  return { P, Q, U, I };
}
function shrink(g, keep, err, tile = 1) {
  const target = Math.max(3, Math.floor(g.I.length * keep / 3) * 3);
  const att = new Float32Array(g.P.length / 3 * 5);
  for (let i = 0; i < g.P.length / 3; i++) { att[i * 5] = g.Q[i * 3]; att[i * 5 + 1] = g.Q[i * 3 + 1]; att[i * 5 + 2] = g.Q[i * 3 + 2]; att[i * 5 + 3] = g.U[i * 2] / tile; att[i * 5 + 4] = g.U[i * 2 + 1] / tile; }
  let [I] = MeshoptSimplifier.simplifyWithAttributes(g.I, g.P, 3, att, 5, [0.35, 0.35, 0.35, 0.2, 0.2], null, target, err, ['ErrorAbsolute', 'Prune']);
  const used = new Map(), src = []; const J = new Uint32Array(I.length);
  for (let i = 0; i < I.length; i++) { let j = used.get(I[i]); if (j === undefined) { j = src.length; used.set(I[i], j); src.push(I[i]); } J[i] = j; }
  return pick(g, src, J);
}

// Rad geradestellen: im Modell steht die Achse oft schräg (Sturz, Spur) oder neben der Mitte, dann eiert es beim Drehen. Gemessen wird an den
// Reifenflanken (Ebene durch die Mitten der 36 Abschnitte) und am Umfang. Die Spur entfällt, der Sturz steht in cam: Drehung um +z, die das
// gerade Rad wieder in die Stellung des Modells kippt (race/js/cars.js: Lenkung · Rz(cam) · Drehung); Sättel (hub) gehen denselben Weg.
function straight(k, w, list, hub = [], tyre, pump, lean) {
  const all = [...list, ...hub], N = 36, sets = new Map(); let cam = 0, toe = 0, far = 0, R = w.r; for (const g of all) { g.P = g.P.slice(); sets.set(g, [...new Set(g.I)]); }
  // Punkte alle zentimeterweit auf den Kanten: grobe Reifen haben sonst Abschnitte ganz ohne Eckpunkt
  const pts = (f) => { for (const g of tyre) for (let i = 0; i < g.I.length; i += 3) for (let j = 0; j < 3; j++) { const a = g.I[i + j] * 3, b = g.I[i + (j + 1) % 3] * 3, n = Math.min(60, Math.ceil(Math.hypot(g.P[b] - g.P[a], g.P[b + 1] - g.P[a + 1], g.P[b + 2] - g.P[a + 2]) / 0.01)) || 1; for (let u = 0; u < n; u++) { const t = u / n; f(g.P[a] + (g.P[b] - g.P[a]) * t, g.P[a + 1] + (g.P[b + 1] - g.P[a + 1]) * t - w.c[1], g.P[a + 2] + (g.P[b + 2] - g.P[a + 2]) * t - w.c[2]); } } };
  const fit = (E) => { // Ausgleich v = c + p·cos + q·sin über die belegten Abschnitte
    const M = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (const [a, v] of E) { const f = [1, Math.cos(a), Math.sin(a)]; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) M[i][j] += f[i] * f[j]; M[i][3] += f[i] * v; } }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== j) { const q = M[j][i] / M[i][i]; for (let k2 = i; k2 < 4; k2++) M[j][k2] -= q * M[i][k2]; } return M.map((r, i) => r[3] / r[i]); };
  const measure = () => {
    const rs = []; pts((x, y, z) => rs.push(Math.hypot(y, z))); rs.sort((a, b) => a - b); const r0 = rs[Math.floor(rs.length * 0.995)], B = Array.from({ length: N }, () => [9, -9, 0, 0]); pts((x, y, z) => { const r = Math.hypot(y, z); if (r < r0 * 0.82 || r > r0 * 1.05) return; const w0 = Math.atan2(z, y), b = B[Math.floor((w0 / Math.PI / 2 + 0.5) * (N - 0.001))]; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); if (r > b[2]) { b[2] = r; b[3] = w0; } });
    const E = B.map((b, i) => [((i + 0.5) / N - 0.5) * 2 * Math.PI, b]).filter(([, b]) => b[2] > r0 * 0.93 && b[1] > b[0]); if (E.length < 8) return null; const x = fit(E.map(([, b]) => [b[3], (b[0] + b[1]) / 2])), r = fit(E.map(([, b]) => [b[3], b[2]])); return { gy: x[1] / r[0], gz: x[2] / r[0], y: r[1], z: r[2], R: r[0] };
  };
  const inflate = () => { // Mitte aus der Felge, dann jeden Punkt außerhalb der Felge auf den vollen Umfang strecken
    const lo = [9, 9], hi = [-9, -9], P0 = pts, M = 64, ro = new Float32Array(M); for (const g of list) if (!tyre.includes(g)) for (const v of sets.get(g)) for (let j = 0; j < 2; j++) { lo[j] = Math.min(lo[j], g.P[v * 3 + 1 + j]); hi[j] = Math.max(hi[j], g.P[v * 3 + 1 + j]); }
    w.c[1] = (lo[0] + hi[0]) / 2; w.c[2] = (lo[1] + hi[1]) / 2; const rim = (hi[1] - lo[1]) / 2, bin = (y, z) => (Math.atan2(z, y) / 2 / Math.PI + 1) * M; P0((x, y, z) => { const i = Math.round(bin(y, z)) % M; ro[i] = Math.max(ro[i], Math.hypot(y, z)); }); const full = [...ro].sort((a, b) => a - b)[M * 0.6 | 0];
    for (const g of tyre) for (const v of sets.get(g)) { const y = g.P[v * 3 + 1] - w.c[1], z = g.P[v * 3 + 2] - w.c[2], q = Math.hypot(y, z), b = bin(y, z), i = Math.floor(b), o = ro[i % M] + (ro[(i + 1) % M] - ro[i % M]) * (b - i); if (q < rim * 0.9) continue; const f = (rim * 0.9 + (q - rim * 0.9) * (full - rim * 0.9) / (o - rim * 0.9)) / q; g.P[v * 3 + 1] = w.c[1] + y * f; g.P[v * 3 + 2] = w.c[2] + z * f; }
    console.log(k, `Reifen gerundet: ${(Math.min(...ro) * 1000).toFixed(0)}–${(Math.max(...ro) * 1000).toFixed(0)} → ${(full * 1000).toFixed(0)} mm`);
  };
  if (pump) inflate();
  for (let n = 0; n < 12; n++) {
    if (pump && n && n < 4) inflate();
    const m = measure(); if (!m) { console.log(k, 'Rad nicht messbar'); break; } const a = -Math.atan(m.gy), b = Math.atan(m.gz); if (!n && Math.hypot(a, b) < 0.0026 && Math.hypot(m.y, m.z) < 1e-3) break; R = m.R; w.c[1] += m.y; w.c[2] += m.z; far = Math.hypot(far, m.y, m.z); if (Math.hypot(a, b) < 2e-4 && Math.hypot(m.y, m.z) < 2e-4) break; cam += a; toe += b;
    const ca = Math.cos(-a), sa = Math.sin(-a), cb = Math.cos(-b), sb = Math.sin(-b); for (const g of all) { if (n === 0) g.Q = g.Q.slice(); for (const v of sets.get(g)) for (const [A, o] of [[g.P, w.c], [g.Q, [0, 0, 0]]]) { const x = A[v * 3] - o[0], y = A[v * 3 + 1] - o[1], z = A[v * 3 + 2] - o[2], x1 = x * ca - y * sa, y1 = x * sa + y * ca; A[v * 3] = o[0] + x1 * cb + z * sb; A[v * 3 + 1] = o[1] + y1; A[v * 3 + 2] = o[2] + z * cb - x1 * sb; } }
  }
  w.lo = [9, 9, 9]; w.hi = [-9, -9, -9]; for (const g of all) { g.lo = [9, 9, 9]; g.hi = [-9, -9, -9]; for (const v of sets.get(g)) for (let j = 0; j < 3; j++) { const x = g.P[v * 3 + j]; g.lo[j] = Math.min(g.lo[j], x); g.hi[j] = Math.max(g.hi[j], x); } if (list.includes(g)) for (let j = 0; j < 3; j++) { w.lo[j] = Math.min(w.lo[j], g.lo[j]); w.hi[j] = Math.max(w.hi[j], g.hi[j]); } }
  w.c[0] = (w.lo[0] + w.hi[0]) / 2; w.w = w.hi[0] - w.lo[0]; w.r = Math.max(w.hi[1] - w.c[1], w.c[1] - w.lo[1]); if (Math.abs(cam) >= 0.003) w.cam = lean === undefined ? cam : Math.sign(cam) * Math.min(Math.abs(cam), lean * Math.PI / 180);
  if (Math.hypot(cam, toe) > 0.0026 || far > 0.001) console.log(k, `geradegestellt: Sturz ${(cam * 57.3).toFixed(2)}°, Spur ${(toe * 57.3).toFixed(2)}°, Mitte ${(far * 1000).toFixed(1)} mm`);
}

// Punktfarben → Werkstoffe (Regel vcol)
async function plain(src) {
  const px = new Map(), made = new Map(), e = [], hex = (c) => c.map((v) => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, '0')).join('');
  for (const mesh of src.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
    const m = p.getMaterial(), c = p.getAttribute('COLOR_0'); if (!m || !c) continue; const base = m.getName().replace(/__(native|binding).*/, ''), t = m.getMetallicRoughnessTexture(), q = uvOf(m.getMetallicRoughnessTextureInfo(), t), uv = q && p.getAttribute('TEXCOORD_' + q.n); let me = m.getMetallicFactor(), ro = m.getRoughnessFactor();
    if (uv) { if (!px.has(t)) px.set(t, await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true })); const { data: d, info: i } = px.get(t), N = uv.getCount(), n = [0, 0]; for (let k = 0; k < N; k++) { uv.getElement(k, e); const x = e[0] * q.s[0], y = e[1] * q.s[1], C = Math.cos(q.r), S = Math.sin(q.r), u = C * x + S * y + q.o[0], v = -S * x + C * y + q.o[1], o = (Math.min(i.height - 1, (v - Math.floor(v)) * i.height | 0) * i.width + Math.min(i.width - 1, (u - Math.floor(u)) * i.width | 0)) * i.channels; n[0] += d[o + 1]; n[1] += d[o + 2]; } ro *= n[0] / N / 255; me *= n[1] / N / 255; }
    c.getElement(0, e); const f = m.getBaseColorFactor(), col = [0, 1, 2].map((k) => f[k] * e[k]), key = `${base}#${hex(col)}/m${Math.round(me * 5) * 2}r${Math.round(ro * 5) * 2}`;
    if (!made.has(key)) { const n = m.clone().setName(key).setBaseColorFactor([...col, f[3]]).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setMetallicFactor(Math.round(me * 5) / 5).setRoughnessFactor(Math.max(0.05, Math.round(ro * 5) / 5)), r = uvOf(n.getNormalTextureInfo(), n.getNormalTexture()); if (r && (r.n || r.s[0] !== 1 || !n.getBaseColorTexture())) n.setNormalTexture(null); made.set(key, n); }
    p.setMaterial(made.get(key));
  }
}

for (const car of cars) {
  const src = await io.read(join(SRC, car.uid + '.glb'));
  if (car.vcol) await plain(src);
  // blank: fremde Schriften aus dem Bild nehmen, je Kiste mit dem häufigsten Ton ihres Randes füllen; solid: Werkstoffe ohne Durchsicht
  for (const [pat, ...box] of car.blank || []) for (const m of src.getRoot().listMaterials()) { const t = m.getBaseColorTexture(); if (!t || !new RegExp(pat, 'i').test('|' + m.getName())) continue; for (const [x, flat] of [[t, 0], [m.getNormalTexture(), [128, 128, 255]], [m.getOcclusionTexture(), [255, 130, 0]]]) { if (!x) continue; const { data: d, info: { width: w, height: h } } = await sharp(Buffer.from(x.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    for (const b of box) { const [x0, y0, x1, y1] = [b[0] * w, b[1] * h, b[2] * w, b[3] * h].map(Math.round), R = [[], [], []], at = (u, v) => { for (let j = 0; j < 3; j++) R[j].push(d[(v * w + u) * 3 + j]); }; for (let u = x0; u < x1; u++) { at(u, y0); at(u, y1 - 1); } for (let v = y0; v < y1; v++) { at(x0, v); at(x1 - 1, v); } const c = flat || b[4] || R.map((r) => r.sort((p, q) => p - q)[r.length >> 1]); for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) d.set(c, (v * w + u) * 3); }
    x.setImage(await sharp(d, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer()).setMimeType('image/png'); } }
  if (car.solid) for (const m of src.getRoot().listMaterials()) if (new RegExp(car.solid, 'i').test('|' + m.getName())) m.setAlphaMode('OPAQUE');
  if ((car.swatch || []).some((e) => e[2]?.rgb)) { car.px = {}; for (const m of src.getRoot().listMaterials()) { const t = m.getBaseColorTexture(); if (!t || !car.swatch.some((e) => e[2]?.rgb && new RegExp(e[0], 'i').test('|' + m.getName()))) continue; const b = sharp(Buffer.from(t.getImage())), { data: d, info: n } = await b.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true }); car.px[m.getName()] = { d, w: n.width, h: n.height, a: await b.ensureAlpha().extractChannel(3).raw().toBuffer() }; } }
  car.f = pose(src, car); const all0 = gather(src, 1, car.f ? { drop: car.drop, hinge: car.hinge, f: car.f } : { hinge: car.hinge });
  let z0 = 1e9, z1 = -1e9; all0.forEach((g) => { z0 = Math.min(z0, g.lo[2]); z1 = Math.max(z1, g.hi[2]); });
  let parts = gather(src, car.length / (z1 - z0), car);
  // Räder: Material „…Wheel…“, Sättel „…Callipers…“; Ecke nach Vorzeichen (vorn = +z, links = +x)
  const near = (z) => car.axles.reduce((b, a, k) => (Math.abs(a - z) < Math.abs(car.axles[b] - z) ? k : b), 0);
  const corner = (g) => { const fr = g.lo[2] + g.hi[2] > 0, s = g.lo[0] + g.hi[0] > 0 || (car.trike && fr) ? 'L' : 'R', k = car.axles ? near((g.lo[2] + g.hi[2]) / 2) : g.lo[2] + g.hi[2] > 0 ? 0 : 1; return (k ? 'R' : 'F') + s + (k > 1 ? k : ''); }, NW = car.axles?.length === 3 ? 6 : 4;
  let T0; const W = {}, groups = { body: [] }, rx = (x) => (x ? new RegExp(x, 'i') : /$^/);
  if (car.tyre) {
    const two = new RegExp(car.tyre + (car.wheel ? '|' + car.wheel : '') + (car.hub ? '|' + car.hub : ''), 'i');
    // gemeinsame Netze beider Seiten trennen, Reifen vermessen, Auto seitlich ausmitten
    if (car.axles) parts = parts.flatMap((g) => { if (!two.test(g.full)) return [g]; const s = {}; for (let i = 0; i < g.I.length; i += 3) (s[near((g.P[g.I[i] * 3 + 2] + g.P[g.I[i + 1] * 3 + 2] + g.P[g.I[i + 2] * 3 + 2]) / 3)] ??= []).push(g.I[i], g.I[i + 1], g.I[i + 2]); return Object.values(s).map((x) => part(g, x)); });
    parts = parts.flatMap((g) => { if (!two.test(g.full) || g.lo[0] > 0 || g.hi[0] < 0 || (car.trike && g.lo[2] > 0)) return [g]; const s = [[], []]; for (let i = 0; i < g.I.length; i += 3) s[g.P[g.I[i] * 3] + g.P[g.I[i + 1] * 3] + g.P[g.I[i + 2] * 3] > 0 ? 0 : 1].push(g.I[i], g.I[i + 1], g.I[i + 2]); return s.filter((x) => x.length).map((x) => part(g, x)); });
    const T = {}; for (const g of parts) if (rx(car.tyre).test(g.full)) { const k = corner(g), t = T[k] ??= { lo: [9, 9, 9], hi: [-9, -9, -9] }; for (let i = 0; i < 3; i++) { t.lo[i] = Math.min(t.lo[i], g.lo[i]); t.hi[i] = Math.max(t.hi[i], g.hi[i]); } }
    if (car.trike && T.FL) T.FR = { lo: [...T.FL.lo], hi: [...T.FL.hi] };
    if (Object.keys(T).length !== NW) throw new Error(car.id + ': Reifen ' + Object.keys(T)); T0 = T; const dx = (T.FL.lo[0] + T.FL.hi[0] + T.FR.lo[0] + T.FR.hi[0]) / 4;
    for (const g of new Set(parts.map((q) => q.P))) for (let i = 0; i < g.length; i += 3) g[i] -= dx; for (const o of [...parts, ...Object.values(T)]) { o.lo = [o.lo[0] - dx, o.lo[1], o.lo[2]]; o.hi = [o.hi[0] - dx, o.hi[1], o.hi[2]]; }
    parts = parts.flatMap((g) => {
      const k = corner(g), t = T[k], sl = car.slack || 0.05, inside = [0, 1, 2].every((i) => g.lo[i] > t.lo[i] - (i ? 0.012 : sl) && g.hi[i] < t.hi[i] + (i ? 0.012 : sl)); if (!inside) return [g];
      if (rx(car.hub).test(g.full)) { g.at = 'hub' + k; return [g]; } if (!rx(car.caliper).test(g.full)) { g.at = k; return [g]; }
      const cy = (t.lo[1] + t.hi[1]) / 2, cz = (t.lo[2] + t.hi[2]) / 2, a = [], b = []; for (const q of islands(g)) { const off = Math.hypot((q.lo[1] + q.hi[1]) / 2 - cy, (q.lo[2] + q.hi[2]) / 2 - cz); (off > (car.calr || 0.06) ? b : a).push(...q.I); } return [[a, k], [b, 'hub' + k]].filter(([x]) => x.length).map(([x, at]) => Object.assign(part(g, x), { at }));
    });
  }
  if (car.fork) for (const g of parts) if (!g.at && rx(car.fork).test(g.full)) g.at = 'hubFL';
  if (car.drum) parts = parts.flatMap((g) => {
    if (g.at || !rx(car.drum).test(g.full)) return [g]; const s = {}, sl = car.slack || 0.05;
    for (const q of islands(g)) {
      const k = Object.keys(T0).find((n) => { const t = T0[n], cy = (t.lo[1] + t.hi[1]) / 2, cz = (t.lo[2] + t.hi[2]) / 2, R = (t.hi[1] - t.lo[1]) * 0.3; return q.lo[0] > t.lo[0] - sl && q.hi[0] < t.hi[0] + sl && q.I.every((v) => Math.hypot(g.P[v * 3 + 1] - cy, g.P[v * 3 + 2] - cz) < R); });
      const l = (s[k || ''] ??= []); for (const v of q.I) l.push(v);
    }
    return Object.entries(s).map(([k, I]) => Object.assign(part(g, I), k ? { at: 'hub' + k } : {}));
  });
  if (car.squash) for (const g of parts) if (g.at) { const t = T0[g.at.replace('hub', '')], cz = (t.lo[2] + t.hi[2]) / 2, q = (z) => cz + (z - cz) / car.squash; g.P = Float32Array.from(g.P, (v, i) => (i % 3 === 2 ? q(v) : v)); g.lo = [g.lo[0], g.lo[1], q(g.lo[2])]; g.hi = [g.hi[0], g.hi[1], q(g.hi[2])]; }   // Räder wieder rund
  if (car.vcol) for (const g of parts) if (g.mat && !(g.role === 'part' && (g.mat.getBaseColorTexture() || g.mat.getNormalTexture()))) {   // gleiche Farbe, gleicher Glanz: ein Netz
    const c = g.mat.getBaseColorFactor(), k = g.role !== 'part' ? '' : (Math.max(c[0], c[1], c[2]) < 0.03 ? 'dunkel' : c.slice(0, 3).map((v) => v.toFixed(2))) + '|' + g.mat.getMetallicFactor().toFixed(1) + '|' + (Math.max(0, g.mat.getRoughnessFactor() - 0.2) * 2.5).toFixed(0); if (!/^(livery|lamp|mirror)$/.test(g.role)) g.key = ['vcol', g.role, g.inn ? 'i' : '', JSON.stringify(g.fin || 0), JSON.stringify(g.look || 0), k].join('|');
  }
  if (car.fuse) for (const g of parts) if (g.role !== 'part' && !/^(livery|lamp)$/.test(g.role) && !car.lights || g.role === 'part' && (g.fin?.[3] && !g.fin[4] || g.look?.[2] && g.look[2] !== 'keep')) g.key = ['fuse', g.role, g.inn ? 'i' : '', JSON.stringify(g.fin || 0), JSON.stringify(g.look || 0)].join('|');
  for (const [p, d] of car.lift || []) for (const g of parts) if (rx(p).test(g.full + '|' + g.role)) g.P = g.P.map((v, i) => v + g.Q[i] * d);
  if (car.track) for (const g of parts) if (g.at) { const k = g.at.replace('hub', ''), d = car.track[k[0] === 'F' ? 0 : 1] * (k[1] === 'L' ? 1 : -1); g.P = g.P.map((v, i) => (i % 3 ? v : v + d)); g.lo = [g.lo[0] + d, g.lo[1], g.lo[2]]; g.hi = [g.hi[0] + d, g.hi[1], g.hi[2]]; }
  if (car.size) for (const g of parts) if (g.at) { const k = g.at.replace('hub', ''), t = T0[k], f = car.size[k[0] === 'F' ? 0 : 1], c = [0, (t.lo[1] + t.hi[1]) / 2, (t.lo[2] + t.hi[2]) / 2], q = (v, i) => (i ? c[i] + (v - c[i]) * f : v); g.P = g.P.map((v, i) => q(v, i % 3)); g.lo = g.lo.map(q); g.hi = g.hi.map(q); }
  if (car.wide || car.lower) for (const g of parts) if (g.at) { const k = g.at.replace('hub', ''), t = T0[k], c = (t.lo[0] + t.hi[0]) / 2 + (car.track ? car.track[k[0] === 'F' ? 0 : 1] * (k[1] === 'L' ? 1 : -1) : 0), f = car.wide?.[k[0] === 'F' ? 0 : 1] || 1, d = car.lower || 0; g.P = g.P.map((v, i) => (i % 3 === 0 ? c + (v - c) * f : i % 3 === 1 ? v + d : v)); g.lo = [c + (g.lo[0] - c) * f, g.lo[1] + d, g.lo[2]]; g.hi = [c + (g.hi[0] - c) * f, g.hi[1] + d, g.hi[2]]; }
  for (const g of parts) {
    const wheel = car.tyre ? g.at && !g.at.startsWith('hub') : /_3DWheel/.test(g.name), cal = car.tyre ? g.at && !wheel : /Callipers/.test(g.name);
    const k = wheel ? corner(g) : cal ? 'hub' + corner(g) : 'body';
    (groups[k] ??= []).push(g);
    if (wheel) { const w = W[k] ??= { lo: [9, 9, 9], hi: [-9, -9, -9] }; for (let i = 0; i < 3; i++) { w.lo[i] = Math.min(w.lo[i], g.lo[i]); w.hi[i] = Math.max(w.hi[i], g.hi[i]); } }
  }
  for (const k in W) { const w = W[k]; w.c = [0, 1, 2].map((i) => (w.lo[i] + w.hi[i]) / 2); w.r = (w.hi[1] - w.lo[1]) / 2; w.w = w.hi[0] - w.lo[0]; }
  for (const k in W) straight(k, W[k], groups[k], groups['hub' + k], car.tyre ? groups[k].filter((g) => rx(car.tyre).test(g.full)) : groups[k], car.pump, car.camber?.[k[0] === 'F' ? 0 : 1]);
  if (car.arc) for (const k in W) for (const g of groups[k]) for (let n = 0; n < car.arc[k[0] === 'F' ? 0 : 1]; n++) arc(g, W[k].c);
  if (car.calipers) { const m = src.createMaterial('caliper'); for (const k in W) { const g = caliper(k, W[k], car.calipers, m); parts.push(g); (groups['hub' + k] ??= []).push(g); } }
  if (car.trike) W.FR = W.FL;
  const mid = (W.FL.c[2] + (W.RL2 ? (W.RL.c[2] + W.RL2.c[2]) / 2 : W.RL.c[2])) / 2, ground = Math.min(...Object.values(W).map((w) => w.lo[1]));
  if (car.tread) {   // glatte Reifen des Modells durch einen mit Rillen, Blöcken und Flanke ersetzen; Felge, Breite und Halbmesser bleiben
    const { Kit } = await import('./race_bus_parts.mjs'), { tyre, WHEEL_MATS } = await import('./race_kit_wheels.mjs'), mats = {}, material = (n) => (mats[n] ??= src.createMaterial(n));
    for (const k of Object.keys(W)) {
      const w = W[k], old = groups[k].filter((g) => rx(car.tread === true ? car.tyre : car.tread).test(g.full)), rest = groups[k].filter((g) => !old.includes(g)), far = (l, f, b) => l.reduce((m, g) => { for (const v of new Set(g.I)) m = f(m, Math.hypot(g.P[v * 3 + 1] - w.c[1], g.P[v * 3 + 2] - w.c[2])); return m; }, b);
      if (!old.length || !rest.length) throw new Error(car.id + ': Reifen und Felge nicht getrennt ' + k + ' ' + groups[k].map((g) => g.full)); const lo = Math.min(...old.map((g) => g.lo[0])), hi = Math.max(...old.map((g) => g.hi[0])), R = far(old, Math.max, 0), edge = far(rest, Math.max, 0), rim = Math.min(edge, R - 0.03) - 0.009;
      console.log(car.id, k, 'Reifen R', R.toFixed(3), 'Felge', edge.toFixed(3), 'innen', far(old, Math.min, 9).toFixed(3), 'breit', (hi - lo).toFixed(3)); const q = new Kit('reifen'); Object.assign(q.mats, WHEEL_MATS); tyre(q, (lo + hi) / 2, w.c[1], w.c[2], { R, rim, w: hi - lo, blocks: Math.round(R * 190), grooves: 4, flat: true });
      const neu = q.out({ ground: 0, mid: 0, material }); for (const g of neu) g.at = k; parts = parts.filter((g) => !old.includes(g)); parts.push(...neu); groups[k] = [...rest, ...neu];
    }
  }
  if (car.parts) for (const g of await (await import(car.kit ? './' + car.kit : './race_bus_parts.mjs')).build(car.parts, { body: groups.body, groups, W, sharp, swap: (old, neu) => { parts = parts.filter((q) => !old.includes(q)); parts.push(...neu); }, ground, mid, wheels: Object.fromEntries(Object.entries(W).map(([k, w]) => [k, { x: w.c[0], y: w.c[1] - ground, z: w.c[2] - mid, r: w.r, w: w.w }])), material: (n) => src.createMaterial(n) })) { parts.push(g); (groups[g.at || 'body'] ??= []).push(g); }
  // Lenkrad und Spiegelgläser aus der Karosserie lösen (Punkte aus cars.json auf Modellmaß zurückrechnen)
  const raw = (p) => [p[0], p[1] + ground, p[2] + mid], fine = {}, info = {};
  if (car.steer) {
    const p = raw(car.steer), all = groups.body.filter((g) => !/paint|engine|window|LightA/i.test(g.name + g.role)).map((g) => ({ g, parts: islands(g) }));
    let rim = null; if (car.ring) for (const { g, parts } of all) if (rx(car.ring[0]).test(g.full)) { const l = parts.filter((q) => [0, 1, 2].every((k) => q.lo[k] >= raw(car.ring[1])[k] && q.hi[k] <= raw(car.ring[1].slice(3))[k])); if (l.length) rim = part(g, l.flatMap((q) => q.I)); }
    if (!rim) for (const { parts } of all) for (const q of parts) { const w = q.hi[0] - q.lo[0]; if (w > 0.28 && w < (car.rim || 0.45) && q.hi[1] - q.lo[1] > 0.2 && [0, 1, 2].every((k) => p[k] > q.lo[k] - 0.05 && p[k] < q.hi[k] + 0.05) && (!rim || q.I.length > rim.I.length)) rim = q; }
    const ax = car.bar ? car.bar.axis.map((v) => v / Math.hypot(...car.bar.axis)) : axis(rim.g || rim, rim.I), c = car.bar ? p : Array.isArray(car.hub) ? raw(car.hub) : car.tyre ? [0, 1, 2].map((k) => (rim.lo[k] + rim.hi[k]) / 2) : p, R = (rim.hi[0] - rim.lo[0]) / 2 + 0.02; fine.steer = [];
    if (car.ring && !Array.isArray(car.hub) && !car.bar) { const up = ax[2] < 0 ? [0, -ax[2], ax[1]] : [0, ax[2], -ax[1]]; let top = -9; for (const v of rim.I) top = Math.max(top, (rim.g || rim).P[v * 3 + 1] * up[1] + (rim.g || rim).P[v * 3 + 2] * up[2]); const by = top - (rim.hi[0] - rim.lo[0]) / 2 - c[1] * up[1] - c[2] * up[2]; c[1] += up[1] * by; c[2] += up[2] * by; }   // unten abgeflachter Kranz: Mitte vom oberen Rand aus
    for (const { g, parts } of all) { const take = [], stay = []; for (const q of parts) { let ok = true, far = -9, low = 9; if (car.held) ok = rx(car.held).test(g.full); else if (q !== rim) for (const v of q.I) { const d = [0, 1, 2].map((k) => g.P[v * 3 + k] - c[k]), h = d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2], r = Math.sqrt(Math.max(0, d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - h * h)); far = Math.max(far, h); low = Math.min(low, h); if (r > R || h > 0.12) { ok = false; break; } }
      // hinter dem Kranz: Wippen und Hebel sitzen fest an der Lenksäule; was bis in die Speichen reicht, gehört zum Lenkrad
      // kleine Aufdrucke dahinter sind die Beschriftung der Hebel und bleiben mit ihnen stehen
      if (!car.held && ok && q !== rim && far < -0.04 && q.I.length <= 24) ok = false;
      if (!car.held && ok && q !== rim && low < (far > -0.03 ? -0.2 : -0.075)) ok = false;
       const to = ok ? take : stay; for (const v of q.I) to.push(v); } if (!take.length) continue; fine.steer.push(part(g, take)); const i = groups.body.indexOf(g); groups.body[i] = Object.assign(part(g, stay), { cut: part(g, take) }); }
    info.steer = { c: [c[0], c[1] - ground, c[2] - mid], axis: ax, r: R, ...(car.bar ? { grips: car.bar.grips, ...(car.bar.dir ? { dir: car.bar.dir } : {}) } : {}) };
  }
  for (const [a, b, r, src] of car.rods || []) {   // Stab von a nach b (Meter), Halbmesser r, Material nach Muster
    const d = b.map((v, k) => v - a[k]), l = Math.hypot(...d), e = d.map((v) => v / l), s = Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], X = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], u0 = X(e, s), ul = Math.hypot(...u0), u = u0.map((v) => v / ul), w = X(e, u), P = [], Q = [], I = [], N = 12;
    for (let i = 0; i <= N; i++) { const t = i / N * Math.PI * 2, n = u.map((v, k) => v * Math.cos(t) + w[k] * Math.sin(t)); for (const c of [raw(a), raw(b)]) for (let k = 0; k < 3; k++) { P.push(c[k] + n[k] * r); Q.push(n[k]); } if (i < N) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
    const g = parts.find((q) => new RegExp(src, 'i').test(q.full)); groups.body.push(part({ ...g, P: Float32Array.from(P), Q: Float32Array.from(Q), U: new Float32Array(P.length / 3 * 2), uv: false }, I));
  }
  if (car.glass) {   // Innenspiegel: flacher Kasten mit Glas davor und Halter nach oben
    const { at, n, w, h } = car.glass, l = Math.hypot(...n), f = n.map((v) => v / l), rl = Math.hypot(f[2], f[0]), r = [-f[2] / rl, 0, f[0] / rl], u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]].map((v, k, a) => (a[1] < 0 ? -v : v)), o = raw(at);
    const box = (c, a, b, d, src, only) => { const P = [], Q = [], I = []; for (const [e, s] of only ? [[f, d]] : [[f, d], [f, -d], [r, a], [r, -a], [u, b], [u, -b]]) { const p1 = e === r ? u : r, p2 = e === f ? u : f, q1 = e === r ? b : a, q2 = e === f ? b : d, sg = Math.sign(s), k = P.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let m = 0; m < 3; m++) { P.push(c[m] + e[m] * s + p1[m] * q1 * i + p2[m] * q2 * j); Q.push(e[m] * sg); } const x = [p1[1] * p2[2] - p1[2] * p2[1], p1[2] * p2[0] - p1[0] * p2[2], p1[0] * p2[1] - p1[1] * p2[0]], ok = (x[0] * e[0] + x[1] * e[1] + x[2] * e[2]) * sg > 0; I.push(...(ok ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2])); }
      const g = parts.find((q) => new RegExp(src, 'i').test(q.full)); groups.body.push(part({ ...g, P: Float32Array.from(P), Q: Float32Array.from(Q), U: new Float32Array(P.length / 3 * 2), uv: false }, I)); };
    box(o.map((v, k) => v - f[k] * 0.012), w / 2 + 0.006, h / 2 + 0.006, 0.01, car.glass.rim); box(o, w / 2, h / 2, 0.001, car.glass.mirror, true); box(o.map((v, k) => v - f[k] * 0.026 + (k === 1 ? (car.glass.arm || 0.09) / 2 : 0)), 0.007, (car.glass.arm || 0.09) / 2 + 0.005, 0.006, car.glass.rim);
  }
  (car.mirrors || []).forEach((m, n) => {
    if (!m) { (info.mirrors ??= []).push(null); return; } const p = raw(m); let best = null, bd = 9; if (m.length < 6) for (const g of groups.body) for (const q of islands(g)) { const sz = [0, 1, 2].map((k) => q.hi[k] - q.lo[k]); if (Math.max(...sz) > (car.reach ? 0.6 : 0.4) || Math.max(...sz) < 0.09 || q.I.length > 900 || q.I.length < 6) continue; const d = Math.hypot(...[0, 1, 2].map((k) => (q.lo[k] + q.hi[k]) / 2 - p[k])); if (d < bd) { bd = d; best = q; } }
    // sechs Zahlen = Punkt und Blickrichtung des Glases: alle Dreiecke in dieser Ebene (Glas hängt am Rahmen); siebter Wert = Muster des Materials, achter = wie genau die Normalen stimmen müssen (0,9; gewölbtes Glas 0,7), flat = Dicke der Ebene
    else for (const g of groups.body) { if (m[6] && !new RegExp(m[6], 'i').test(g.full)) continue; const I = []; for (let i = 0; i < g.I.length; i += 3) { const t = [g.I[i], g.I[i + 1], g.I[i + 2]]; if (t.every((v) => { const e = [0, 1, 2].map((k) => g.P[v * 3 + k] - p[k]); return Math.hypot(...e) < (car.reach || 0.14) && Math.abs(e[0] * m[3] + e[1] * m[4] + e[2] * m[5]) < (car.flat || 0.004) && g.Q[v * 3] * m[3] + g.Q[v * 3 + 1] * m[4] + g.Q[v * 3 + 2] * m[5] > (m[7] || 0.9); })) I.push(...t); } if (I.length > (best ? best.I.length : 0)) { best = { I, g }; bd = 0; } }
    if (!best || bd > 0.06) throw new Error(car.id + ': Spiegel ' + n + ' nicht gefunden, ' + bd);
    const g = best.g, nn = [0, 0, 0]; for (const v of best.I) for (let k = 0; k < 3; k++) nn[k] += g.Q[v * 3 + k]; const l = Math.hypot(...nn); nn.forEach((v, k) => { nn[k] = v / l; });
    // aus Sicht des Fahrers: u nach rechts (−x), v nach oben
    const rt = [nn[2], 0, -nn[0]], rl = Math.hypot(...rt); rt.forEach((v, k) => { rt[k] = v / rl; }); if (rt[0] > 0) rt.forEach((v, k) => { rt[k] = -v; }); const up = [rt[1] * nn[2] - rt[2] * nn[1], rt[2] * nn[0] - rt[0] * nn[2], rt[0] * nn[1] - rt[1] * nn[0]]; if (up[1] < 0) up.forEach((v, k) => { up[k] = -v; });
    const t = part(g, best.I), U = new Float32Array(g.P.length / 3 * 2); let a = [9e9, 9e9], b = [-9e9, -9e9]; const pr = (v) => [rt, up].map((e) => e[0] * g.P[v * 3] + e[1] * g.P[v * 3 + 1] + e[2] * g.P[v * 3 + 2]); for (const v of best.I) pr(v).forEach((x, k) => { a[k] = Math.min(a[k], x); b[k] = Math.max(b[k], x); }); for (const v of best.I) pr(v).forEach((x, k) => { U[v * 2 + k] = (x - a[k]) / (b[k] - a[k]); });
    fine['mir' + 'LCRWX'[n]] = [{ ...t, U, uv: true, mirror: true }]; const i = groups.body.indexOf(g), gone = new Set(), rest = []; for (let i2 = 0; i2 < best.I.length; i2 += 3) gone.add(best.I[i2] + ',' + best.I[i2 + 1] + ',' + best.I[i2 + 2]); for (let i2 = 0; i2 < g.I.length; i2 += 3) if (!gone.has(g.I[i2] + ',' + g.I[i2 + 1] + ',' + g.I[i2 + 2])) rest.push(g.I[i2], g.I[i2 + 1], g.I[i2 + 2]); const old = groups.body[i].cut;
    groups.body[i] = Object.assign(part(g, rest), { cut2: [...(groups.body[i].cut2 || []), part(g, best.I)] }, old ? { cut: old } : {}); (info.mirrors ??= []).push({ c: t.lo.map((v, k) => (v + t.hi[k]) / 2 - [0, ground, mid][k]), n: nn, w: b[0] - a[0], h: b[1] - a[1] });
  });
  const doc = new Document(); doc.createBuffer(); const scene = doc.createScene('car'); const mats = new Map();
  const copy = F.createDefaultPropertyResolver ? F.createDefaultPropertyResolver(doc, src) : null;
  F.copyToDocument(doc, src, [...new Set(parts.map((p) => p.mat).filter(Boolean))], copy || undefined).forEach((dst, s) => { if (s.propertyType === 'Material') mats.set(s, dst); });
  // ein Material je Verwendung: derselbe Atlas kann Lack und Kunststoff tragen
  const use = new Map(); for (const g of parts) if (!use.has(g.key)) { const m = mats.get(g.mat).clone(), liv = g.role === 'livery'; m.setExtras({ role: liv ? 'paint' : g.role, ...(g.inn ? { inner: true } : {}), ...(g.away ? { away: true } : {}), ...(liv ? { livery: true, ...(car.relief ? { relief: true } : {}), ...(car.seal ? { seal: true } : {}) } : {}), ...(g.look ? { cabin: { s: g.look[1], ...(g.look[2] ? { c: g.look[2] } : {}) } } : {}) }); if (g.fin) { m.setMetallicFactor(g.fin[1]).setRoughnessFactor(g.fin[2]).setMetallicRoughnessTexture(null); if (g.fin[3]) (g.fin[4] ? m : m.setBaseColorTexture(null).setNormalTexture(null)).setBaseColorFactor([...[1, 3, 5].map((k) => (parseInt(g.fin[3].slice(k, k + 2), 16) / 255) ** 2.2), 1]); }
    if (car.tyre && !/^(part|livery|lamp)$/.test(g.role) && !(car.lights && g.role === 'tail')) m.setBaseColorTexture(null).setMetallicRoughnessTexture(null).setNormalTexture(null).setEmissiveTexture(null); if (car.bake) { const own = JSON.stringify(uvOf(m.getBaseColorTextureInfo(), m.getBaseColorTexture())); for (const k of ['BaseColor', 'Normal', 'MetallicRoughness', 'Emissive', 'Occlusion']) { const i = m['get' + k + 'TextureInfo'](); if (!i) continue; if (k !== 'BaseColor' && JSON.stringify(uvOf(i, m['get' + k + 'Texture']())) !== own) m['set' + k + 'Texture'](null); else i.setExtension('KHR_texture_transform', null).setTexCoord(0); } } use.set(g.key, m);
    if (car.outer && new RegExp(car.outer, 'i').test(g.name)) m.setDoubleSided(false);
    if (car.solid && new RegExp(car.solid, 'i').test(g.full)) m.setAlphaMode('OPAQUE');
    for (const [pat, bg, list] of car.art || []) { const t = m.getBaseColorTexture(); if (!t || !new RegExp(pat, 'i').test('|' + g.name)) continue; const half = list.map(([d, fill, w]) => `<path d="${d}" fill="${fill}"${w ? ` stroke="${bg}" stroke-width="${w}"` : ''}/>`).join(''); t.setImage(await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="${bg}"/>${half}<g transform="matrix(-1 0 0 1 1024 0)">${half}</g></svg>`)).removeAlpha().png().toBuffer()).setMimeType('image/png'); }
    for (const [pat, col, ...box] of car.bleach || []) { const t = m.getBaseColorTexture(); if (!t || !new RegExp(pat, 'i').test(g.full)) continue; const C = [1, 3, 5].map((k) => parseInt(col.slice(k, k + 2), 16)), { data: d, info: { width: w, height: h } } = await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }), N = w * h, img = (a) => sharp(a, { raw: { width: w, height: h, channels: 1 } }), ot = m.getOcclusionTexture(), oc = ot && await sharp(Buffer.from(ot.getImage())).extractChannel(0).resize(w, h).raw().toBuffer();
      // dunkel = Gummi (nur zusammenhängende Flächen, Kratzer nicht); Stufen im Farbton = Rostkanten, dort wird auch das Relief geglättet
      const hi = new Uint8Array(N), sat = new Uint8Array(N), dark = Buffer.alloc(N), tone = Buffer.alloc(N); for (let i = 0; i < N; i++) { const c = [d[i * 3], d[i * 3 + 1], d[i * 3 + 2]]; hi[i] = Math.max(...c); sat[i] = hi[i] - Math.min(...c); dark[i] = 255 * (1 - Math.min(1, Math.max(0, (hi[i] - 60) / 25, (sat[i] - 22) / 14))); tone[i] = hi[i] < 40 ? 128 : 128 + 127 * (c[0] - c[2]) / hi[i]; }
      const wide = await img(dark).blur(5).extractChannel(0).raw().toBuffer(), low = await img(tone).blur(3).extractChannel(0).raw().toBuffer(), step = Buffer.alloc(N); for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; step[i] = Math.min(255, Math.max(0, (Math.hypot(low[i + 2] - low[i - 2], low[i + 2 * w] - low[i - 2 * w]) - 5) * 40)); } const soft = await img(step).blur(4).extractChannel(0).raw().toBuffer();
      const nt = m.getNormalTexture(), nd = nt && car.relief && await sharp(Buffer.from(nt.getImage())).removeAlpha().resize(w, h).raw().toBuffer();
      for (const b of box.length ? box : [[0, 0, 1, 1]]) for (let y = Math.round(b[1] * h); y < b[3] * h; y++) for (let x = Math.round(b[0] * w); x < b[2] * w; x++) { const q = y * w + x, i = q * 3, k = 1 - dark[q] / 255 * Math.min(1, Math.max(0, wide[q] / 255 - 0.45) * 5), a = oc ? (oc[q] / 255) ** 0.7 : 1; for (let j = 0; j < 3; j++) d[i + j] += (C[j] * (0.5 + 0.5 * a) * (1 - (1 - a) * [0, 0.04, 0.09][j]) - d[i + j]) * k; if (nd) { const e = 1 - Math.min(1, soft[q] / 45); for (let j = 0; j < 3; j++) nd[i + j] += ([128, 128, 255][j] - nd[i + j]) * (1 - e); } }
      const put = async (t2, a) => t2.clone().setImage(await sharp(a, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer()).setMimeType('image/png'); m.setBaseColorTexture(await put(t, d)); if (nd) m.setNormalTexture(await put(nt, nd)); }   // eigene Kopien: dieselben Bilder können an anderen Teilen unverändert gebraucht werden
    for (const [pat, ...box] of car.even || []) { const t = m.getNormalTexture(); if (!t || !new RegExp(pat, 'i').test(g.full) || t.getExtras().even) continue; const { data: d, info: { width: w, height: h } } = await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }); for (const b of box) for (let y = Math.round(b[1] * h); y < b[3] * h; y++) for (let x = Math.round(b[0] * w); x < b[2] * w; x++) d.set([128, 128, 255], (y * w + x) * 3); t.setImage(await sharp(d, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer()).setMimeType('image/png').setExtras({ ...t.getExtras(), even: true }); }
    for (const [pat, tol, from, to, gam, ...box] of car.dye || []) { const t = m.getBaseColorTexture(), id = pat + from + to + box; if (!t || !new RegExp(pat, 'i').test(g.name) || t.getExtras().dye?.includes(id)) continue; const L = (r, g, b) => r * 0.3 + g * 0.6 + b * 0.1, { data: d, info: n } = await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      for (const b of box) for (let y = Math.round(b[1] * n.height); y < b[3] * n.height; y++) for (let x = Math.round(b[0] * n.width); x < b[2] * n.width; x++) { const i = (y * n.width + x) * 3, k = Math.min(1, Math.max(0, 2 - Math.hypot(d[i] - from[0], d[i + 1] - from[1], d[i + 2] - from[2]) / tol)), q = (L(d[i], d[i + 1], d[i + 2]) / L(...from)) ** gam; for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, d[i + j] + (to[j] * q - d[i + j]) * k); } t.setImage(await sharp(d, { raw: { width: n.width, height: n.height, channels: 3 } }).png().toBuffer()).setMimeType('image/png').setExtras({ ...t.getExtras(), dye: [...(t.getExtras().dye || []), id] }); }
    for (const [pat, from, to, again] of car.recolor || []) { const t = m.getBaseColorTexture(); if (!t || (t.getExtras().tint && !again) || !new RegExp(pat, 'i').test(g.name)) continue; const ch = (c) => { const x = Math.max(...c, 1), y = (c[0] + c[1] + c[2]) / 3; return c.map((v) => (v - y) / x); }, L = (c) => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1, a = ch(from), l = a.reduce((x, v) => x + v * v, 0), { data: d, info: n } = await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }); for (let i = 0; i < d.length; i += 3) { const c = [d[i], d[i + 1], d[i + 2]], b = ch(c), k = Math.min(1, Math.max(0, ((b[0] * a[0] + b[1] * a[1] + b[2] * a[2]) / l - 0.25) / 0.35)), s = L(c) / L(from); for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, c[j] + (to[j] * s - c[j]) * k); } t.setImage(await sharp(d, { raw: { width: n.width, height: n.height, channels: 3 } }).png().toBuffer()).setMimeType('image/png').setExtras({ tint: true }); }
    if (liv && car.repaint) { const t = m.getBaseColorTexture(), [c, tol] = car.repaint, { data: d, info: n } = await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }); for (let i = 0; i < d.length; i += 3) { const k = Math.min(1, Math.max(0, 2 - Math.hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]) / tol)); for (let j = 0; j < 3; j++) d[i + j] += (255 - d[i + j]) * k; } t.setImage(await sharp(d, { raw: { width: n.width, height: n.height, channels: 3 } }).png().toBuffer()).setMimeType('image/png'); }
    if (liv && car.gain) { const t = m.getBaseColorTexture(); t.setImage(await sharp(Buffer.from(t.getImage())).removeAlpha().linear(car.gain, 0).png().toBuffer()).setMimeType('image/png'); } }
  mats.forEach((m) => m.dispose());
  if (car.f) use.forEach((m) => { m.setOcclusionTexture(null).setEmissiveTexture(null); m.listExtensions().forEach((e) => m.setExtension(e.extensionName, null)); for (const i of [m.getBaseColorTextureInfo(), m.getNormalTextureInfo(), m.getMetallicRoughnessTextureInfo()]) if (i) i.setTexCoord(0); });   // ein Texturkanal, nur Bilder, die das Spiel benutzt
  const report = [], thin = (n) => { const e = (car.thin || []).find((x) => rx(x[0]).test(n)); return e ? e[1] : 1; };
  const dark = [Math.max(...Object.values(W).map((w) => Math.abs(w.c[0]) + w.w / 2)), Math.min(...groups.body.map((g) => g.lo[2])) - mid, Math.max(...groups.body.map((g) => g.hi[2])) - mid];
  if (process.env.RACE_NOAO) console.log('ohne Verschattung (Probelauf)');
  LODS.forEach((L, li) => {
    const jobs = [], root = doc.createNode('lod' + li); scene.addChild(root); let tris = 0, prims = 0;
    // lod1/2 behalten Lenkrad und Spiegel im Rumpf
    const sets = li ? { ...groups, body: groups.body.flatMap((g) => [g, ...(g.cut ? [g.cut] : []), ...(g.cut2 || [])]) } : { ...groups, ...fine };
    for (const k in sets) {
      const key = k.replace('hub', ''), c = k === 'steer' ? raw(info.steer.c) : k === 'body' || k.startsWith('mir') ? [0, ground, mid] : [W[key].c[0], W[key].c[1], W[key].c[2]], own = k === 'body' || k.startsWith('mir');
      if (li === 2 && k.startsWith('hub')) continue;
      const by = new Map(); sets[k].forEach((g) => { if (!by.has(g.key)) by.set(g.key, []); by.get(g.key).push(g); });
      const mesh = doc.createMesh(k), o = own ? [0, 0, 0] : [c[0], c[1] - ground, c[2] - mid];
      for (const [key2, list] of by) {
        const hid = list[0].inn; if (li === 2 && hid) continue;
        const wheel = !own && k !== 'steer', keep = k === 'steer' ? 0.7 : k.startsWith('mir') ? 1 : wheel && !li && car.round || (!li && car.keep || li && car.far?.[li - 1]?.[0] || L.keep) * (hid ? (li ? HIDE[1] : 0.8) : wheel ? 1.4 : 1) * thin(list[0].full);
        let g = weld(merge(list, ...c)); if (!g.I.length) continue;
        g = keep >= 1 ? g : shrink(g, keep, (li && car.far?.[li - 1]?.[1] || L.err) * (wheel ? 0.7 : k === 'steer' ? 0.3 : hid && !li ? 0.5 : 1) * (thin(list[0].full) < 0.05 ? 3 : 1), list[0].tile); if (!g.I.length) continue;
        if (car.soft && li && g.I.length > 600) { const h = shrink(soften(g), keep, L.err * (wheel ? 0.7 : 1)); if (h.I.length) g = h; }
        jobs.push({ g, o, k, mesh, wheel: wheel && !k.startsWith('hub'), role: list[0].role, uv: list.some((x) => x.uv), mat: use.get(key2) });
      }
      root.addChild(doc.createNode(k).setMesh(mesh).setTranslation(o));
    }
    // Verschattung: Rumpf gegen alles, Räder gegen sich selbst und (gemittelt über eine Umdrehung) gegen den Rumpf
    // durchsichtige Aufkleber der Bausätze werfen keinen Schatten auf das Blech darunter
    const solid = jobs.filter((j) => !/^(glass|clear|mirror)$/.test(j.role) && !(/^kit_/.test(j.mat.getName()) && j.mat.getAlphaMode() === 'BLEND')), tree = (f) => occluder(solid.filter(f).map((j) => ({ ...j.g, o: j.o }))), all = tree(() => true), still = tree((j) => !j.wheel), wheels = {};
    for (const j of jobs) {
      let g = j.g; if (solid.includes(j) && !process.env.RACE_NOAO) { const two = j.mat.getDoubleSided() && !/^(paint|livery)$/.test(j.role), q = { rays: li ? 64 : 96, lift: [0.003, 0.008, 0.02][li], foot: dark, o: j.o, two, max: li > 1 ? 0 : /^(paint|livery)$/.test(j.role) ? (car.lean ? 0.03 : [car.fine || 0.11, 0.04][li]) : car.lean || li ? 0 : 0.01, steps: 31 >> (li ? 1 : 0) + (car.lean ? 1 : 0) }; g = j.wheel ? bakeAO(g, wheels[j.k] ??= occluder(solid.filter((x) => x.k === j.k).map((x) => x.g)), { ...q, rays: 48, spin: still, max: 0 }) : bakeAO(g, all, q); }
      const pr = doc.createPrimitive().setMaterial(j.mat).setIndices(doc.createAccessor().setType('SCALAR').setArray(g.P.length / 3 < 65536 ? Uint16Array.from(g.I) : g.I))
        .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(g.P)).setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(g.Q));
      if (j.uv) pr.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(g.U)); if (g.A) pr.setAttribute('_AO', doc.createAccessor().setType('VEC2').setArray(g.A).setNormalized(true));
      j.mesh.addPrimitive(pr); tris += g.I.length / 3; prims++;
    }
    for (const n of root.listChildren()) if (!n.getMesh().listPrimitives().length) n.dispose();
    report.push(tris + '/' + prims);
  });
  const wh = {}; for (const k in W) wh[k] = { x: car.trike && k[0] === 'F' ? (k === 'FL' ? 1 : -1) * car.trike : W[k].c[0], ...(car.trike && k[0] === 'F' ? { vx: 0 } : {}), y: W[k].c[1] - ground, z: W[k].c[2] - mid, r: W[k].r, w: W[k].w, ...(W[k].cam ? { cam: W[k].cam } : {}) };
  // Doppelachse: gerechnet wird ein Rad in ihrer Mitte, gezeigt werden beide
  let twin; if (wh.RL2) { twin = {}; for (const s of ['RL', 'RR']) { const a = wh[s], b = wh[s + '2']; twin[s] = [[s, a.z], [s + '2', b.z]]; a.z = (a.z + b.z) / 2; delete wh[s + '2']; } }
  const B = groups.body.filter((g) => g.name !== 'kit_antenne').reduce((b, g) => { for (let i = 0; i < 3; i++) { b.lo[i] = Math.min(b.lo[i], g.lo[i]); b.hi[i] = Math.max(b.hi[i], g.hi[i]); } return b; }, { lo: [9, 9, 9], hi: [-9, -9, -9] });
  const box = { x: B.hi[0], y0: B.lo[1] - ground, y1: B.hi[1] - ground, z0: B.lo[2] - mid, z1: B.hi[2] - mid };
  if (car.level) for (const [l, r] of [['FL', 'FR'], ['RL', 'RR']]) { for (const k of ['y', 'z', 'r', 'w']) wh[l][k] = wh[r][k] = (wh[l][k] + wh[r][k]) / 2; const x = (wh[l].x - wh[r].x) / 2; wh[l].x = x; wh[r].x = -x; }
  scene.setExtras({ wheels: wh, box, ...(twin ? { twin } : {}), ...info });
  if (car.real) {   // Endmaß: alles andere (Bausatz, Punkte in cars.json) bleibt im alten Maß; Räder und Lenkrad bleiben rund
    const s = car.real, u = s[0], ex = scene.getExtras(), at = (p) => p.map((v, k) => v * s[k]), v = [];
    for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; n.setTranslation(at(n.getTranslation())); const own = n.getName() === 'body' || n.getName().startsWith('mir');
      for (const q of m.listPrimitives()) { const P = q.getAttribute('POSITION'), N = q.getAttribute('NORMAL'); for (let i = 0; i < P.getCount(); i++) { P.setElement(i, P.getElement(i, v).map((x, k) => x * (own ? s[k] : u))); if (own) { const e = N.getElement(i, v).map((x, k) => x / s[k]), l = Math.hypot(...e) || 1; N.setElement(i, e.map((x) => x / l)); } } } }
    for (const w of Object.values(ex.wheels)) { w.x *= s[0]; w.y *= s[1]; w.z *= s[2]; w.r *= u; w.w *= u; } for (const l of Object.values(ex.twin || {})) for (const e of l) e[1] *= s[2]; const b = ex.box; b.x *= s[0]; b.y0 *= s[1]; b.y1 *= s[1]; b.z0 *= s[2]; b.z1 *= s[2];
    if (ex.steer) { ex.steer.c = at(ex.steer.c); ex.steer.r *= u; } for (const m of ex.mirrors || []) if (m) { m.c = at(m.c); m.w *= u; m.h *= u; const e = m.n.map((x, k) => x / s[k]), l = Math.hypot(...e); m.n = e.map((x) => x / l); } scene.setExtras(ex);
  }
  for (const m of car.maps ? doc.getRoot().listMaterials() : []) for (const [k, t] of [['base', m.getBaseColorTexture()], ['normal', m.getNormalTexture()], ['mr', m.getMetallicRoughnessTexture()]]) { const e = t && car.maps.find((x) => new RegExp(x[0]).test(m.getName() + '|' + k)); if (e && Math.max(...t.getSize()) > e[1]) t.setImage(await sharp(Buffer.from(t.getImage())).resize(e[1], e[1], { fit: 'inside' }).png().toBuffer()).setMimeType('image/png'); }
  for (const t of doc.getRoot().listTextures()) if (!t.listParents().some((q) => q.propertyType !== 'Root' && (q.propertyType === 'Material' || q.listParents().some((r) => r.propertyType !== 'Root')))) t.dispose();   // Bilder, die nur noch an entfernten Erweiterungen hängen
  await doc.transform(F.prune({ keepExtras: true, keepAttributes: true }), F.textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88, ...(car.tex ? { resize: [car.tex, car.tex] } : {}) }), F.meshopt({ encoder: MeshoptEncoder, level: 'high', quantizeGeneric: 8 }));
  const file = join(OUT, car.id + '.glb'); await io.write(file, doc);
  console.log(car.id, Math.round(statSync(file).size / 1024) + ' KB', 'tris/meshes', report.join('  '));
  console.log(JSON.stringify({ wheels: wh, box }, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v));
  // Regel: Am Auto darf nichts schweben. Gemeldete Teile anbauen, nicht die Grenze lockern
  spawnSync(process.execPath, [fileURLToPath(new URL('./check_race_attach.mjs', import.meta.url)), OUT, car.id], { stdio: 'inherit' });
}

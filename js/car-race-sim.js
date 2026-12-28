/* Car Race: Strecken und deterministische Fahrsimulation (ohne DOM, ohne three.js).
 * Läuft im Browser (window.CarRaceSim) und in Node (module.exports). Prüfskript: scripts/check_car_race_sim.js
 *
 *   CarRaceSim.rng(seed) → () => Zahl in [0, 1)          mulberry32, einzige Zufallsquelle der Simulation
 *   CarRaceSim.TRACKS = [1, 2, 3, 4, 5]                   fünf kuratierte Strecken, Reihenfolge fest (neue hinten):
 *       1 Speedway (fast), 2 Twister (twisty), 3 Hairpin (hairpin), 4 Coast (sweeping), 5 Kart (kart); der Server schickt eine Zufallszahl,
 *       der Client nimmt TRACKS[track % TRACKS.length]. CarRaceSim.LAYOUTS = die Polygone dazu.
 *   CarRaceSim.track(seed) → { pts, len, width, at(s), radiusAt(s), runoffAt(s), runoff, corners,
 *                              longestStraight, turnDir, name, character }
 *       seed wählt das Layout LAYOUTS[(seed − 1) mod 5]; aus dem Seed kommen nur die Wellen.
 *       Polygon mit Eckradien: Geraden + Kreisbögen, Links- UND Rechtskurven. Lange Strecken: Runde ~1,1–1,3 km,
 *       Radien ≥ 13 m, Breite 10 m; Kart: ~450 m, 8 m breit, Kehren ab R 8 m (track.width je Strecke).
 *       pts = Mittellinie im 1-m-Raster [[x, z]…]; at(s) → { x, z, yaw, curv, nx, nz, bump, runL, runR }
 *       (s in Metern ab Start/Ziel, beliebig auch negativ/über len hinaus; yaw so, dass three.js
 *       rotation.y = yaw die Front +x in Fahrtrichtung dreht; curv > 0 = Linkskurve;
 *       (nx, nz) = Normale nach links, Position eines Autos = (x + nx·d, z + nz·d); bump 0..1 = Wellen;
 *       runL/runR = Auslauf (Gras/Kies, m) links/rechts neben der Fahrbahn, dahinter die Leitplanke bei
 *       |d| = width/2 + Auslauf). runoffAt(s) → { left, right }; runoff = { left: [], right: [], max: 12 }
 *       je Rasterpunkt (Index i ↔ s = i · len / pts.length). Auslauf 0–12 m, nie über die Mitte zu einem
 *       anderen Streckenteil, innen in Kurven kleiner.
 *       corners = [{ s0, len, dir (+1 links / −1 rechts), minR, counter (gegen die Hauptdrehrichtung) }],
 *       Kurve = zusammenhängender Abschnitt mit |curv| > 1/60; longestStraight (m); turnDir = Hauptdrehrichtung.
 *   CarRaceSim.stats(raw[, real]) → { acc, vmax, grip, brake, susp, launch, len, lock, drift, mass }
 *       raw = echte Werte aus CarRaceStats { vmax km/h, acc 0–100 km/h in s, hp PS, kg, grip g, brake g,
 *       drive 'fwd'|'rwd'|'awd', len m, steer (Radeinschlag °, → lock rad), drift 0–1 }; fehlende Werte = Bezugsauto CarRaceSim.REF (300 km/h, 3,5 s, 0,4 PS/kg,
 *       1,1 g, 1,3 g, 1500 kg). Jede Größe wirkt als Verhältnis zum Bezugsauto, gestaucht mit dem Realismus-Faktor
 *       real (Standard CarRaceSim.REAL = 0,5; 0 = alle gleich, 1 = volle Verhältnisse; Formel bei REAL unten).
 *       Kurvenhaftung und Bremsen wirken stark, vmax wenig, Beschleunigung aus 0–100-Zeit und Leistungsgewicht.
 *       Spielzeug-Tempo: Simulationswerte in m/s bzw. m/s², nicht die echten.
 *       vmax ist die absolute Grenze (mit Windschatten); frei fährt das Auto vmax / 1,04.
 *       mass = Masse für Kontakte aus kg (Bus 12 t ≈ 17, Bezugsauto 4,5, Golf 800 kg ≈ 3).
 *   CarRaceSim.lapTime(stats, track) → berechnete Rundenzeit (s) eines Autos allein (ohne Zufall): Rundenpace.
 *   CarRaceSim.agility(stats, R) → Faktor aufs Kurventempo in engen Kurven (R < 17 m, voll ab 8 m): Radstand, Breite,
 *       Wendekreis (Länge, Einschlag) und Drift – lange/breite Autos verlieren in Kart-Kehren, wendige gewinnen.
 *   CarRaceSim.create({ seed, track, laps, finishWindow, cars: [{ id, stats }] }) → sim
 *       track = Strecken-Seed (oder fertiges track()-Objekt). cars in Startreihenfolge (Index 0 = Pole).
 *       sim.step()            ein fester Schritt DT = 1/60 s
 *       sim.fastForward(t)    Schritte bis sim.time ≥ t (gleiches Ergebnis wie durchlaufen, inkl. events/hazards)
 *       sim.time, sim.done, sim.track,
 *       sim.counts = { spins, crashes, crashDnf, slides, offs, rails, pushes, oilHits }
 *       sim.cars[i] = { id, s, d, v, lap, pos, yaw, roll, pitch, steer, spin, state, place, finish, draft, off,
 *                       wreck, burn, x, z }
 *         Darstellung als Einspurmodell (reine Ausgabe, die Fahrdynamik rechnet weiter mit s/d): die Vorderachse
 *         fährt auf der Linie (s + Radstand/2, d), die Hinterachse wird wie an einer Deichsel nachgezogen und
 *         schneidet Kurven innen (lange Fahrzeuge deutlich). x/z = Weltposition der Wagenmitte (zwischen den
 *         Achsen), yaw = Richtung Hinter- → Vorderachse (+ Dreher/Crash). Fürs Rendern das Modell an (x, z) mit
 *         yaw setzen statt an at(s) + n·d. Radstand = CarRaceSim.wheelbase(len) = 0,6 · len.
 *         s = gefahrene Meter ab Start/Ziel (Startaufstellung negativ), d = Seitenversatz (m, > 0 links;
 *         neben der Fahrbahn bis zur Leitplanke möglich: |d| ≤ width/2 + Auslauf),
 *         lap = 0 in der Aufstellung, dann 1..laps; pos = aktuelle Position (1 = vorn, = standings());
 *         yaw/roll/pitch in rad (yaw stetig, ohne 2π-Sprünge – darf frei interpoliert werden;
 *         roll > 0 = Aufbau neigt nach rechts, pitch > 0 = Nase hoch),
 *         steer = Lenkwinkel der Vorderräder (rad), spin = Raddrehwinkel (rad, 0..2π),
 *         state 'run'|'spin'|'crash'|'dnf'|'done' (keine neuen Werte: ein Auto im Gras ist 'run' mit off = true),
 *         place = Zielplatz oder null, finish = Zielzeit (s) oder null,
 *         draft = id des Vordermanns, solange Windschatten wirkt, sonst null,
 *         off = true, solange die Wagenmitte neben dem Asphalt ist (Gras/Kiesbett: Staub, Holpern),
 *         wreck = true ab dem Ausscheiden durch Crash/Leitplanke (state 'dnf'): das Wrack rollt aus und bleibt
 *         dann bis Rennende liegen – ein festes Hindernis (auf der Fahrbahn oder im Auslauf), nur ein Schubser
 *         eines schwereren/auffahrenden Autos versetzt es ein Stück; burn = Sim-Zeit des Ausscheidens
 *         (Feuer/Rauch ab hier), sonst null. Bei Rennende nicht im Ziel (reason 'time') ist kein Wrack.
 *       Schwere gegen Leichte (HEAVY_PUSH): ab 2,5-facher Masse (Bus, Truck gegen Kleinwagen) weicht das schwere
 *       Fahrzeug in Kurven nicht aus und bremst nicht, es schiebt das leichtere zur Seite ('push', kind 'shove');
 *       Leichte schieben Schwere nicht, Wracks bleiben fest.
 *       Seitenführung der KI (kein Pendeln vor Kurven): Ideallinie je Strecke vorab als glatter Bogen (racingLine: leicht
 *       außen anfahren, Scheitel innen, Kombinationen in einem Zug, kleine Gegenbewegungen herausgefiltert); Spurwechsel mit
 *       begrenzter Seitenbeschleunigung LAT_ACC statt sprunghaft; ein Überholmanöver behält seine Seite, bis das Auto vorbei
 *       ist (Hysterese, höchstens OV_MAX s), statt jeden Schritt zwischen Überholspur und Ideallinie neu zu wählen.
 *       Wracks und stehende Dreher/Crashs sind nie durchfahrbar: die anderen lenken auf der Fahrbahn vorbei,
 *       notfalls durch den Auslauf (höchstens 8 m/s, im Kies 6 m/s), oder stellen sich an; wer länger als 4 s
 *       steht, quetscht sich auf der freien Seite durch den Auslauf. Auffahren auf ein Wrack ist ein Kontakt
 *       ('push'), ab 8 m/s zusätzlich ein Crash (kann Öl hinterlassen).
 *   CarRaceSim.carWidth(len) → Breite (m) eines Autos aus seiner Länge (Grundfläche len × Breite).
 *       sim.events = [{ t, type, id, other? , …}] in Zeitreihenfolge (t = Sim-Zeit in s, auf ms gerundet):
 *         'overtake' id zieht an other vorbei (genau dann, wenn sich die Reihenfolge von standings() ändert;
 *                    nur vor Rennende, ohne Ausgeschiedene; 1 m Hysterese gegen Flackern),
 *         'spin'     Dreher (1–2 s), 'crash' Unfall (3–6 s; rail: true = Leitplanke),
 *         'off'      Wagenmitte verlässt den Asphalt (Abflug in der Kurve, auf Öl oder geschubst),
 *         'oil'      id fährt über einen Ölfleck (Grip bricht 0,5 s ein),
 *         'push'     Kontakt: id = das leichtere (stärker geschubste) Auto, other = das schwerere;
 *                    kind 'rear'|'side'|'shove' (Schwerer schiebt in der Kurve), v/vOther = Tempo vorher, push/pushOther = seitlicher Schub (m/s), loss/lossOther = Tempoverlust (m/s),
 *         'dnf'      ausgeschieden, reason 'crash'|'rail'|'time' (time = bei Rennende nicht im Ziel),
 *         'nitro'    id zündet Nitro (von außen, siehe events), 'bump' id rempelt other an, 'bumpmiss' Rempler
 *                    verpufft (von außen).
 *       Ereignisse von außen (Zuschauer-Aktionen): create({ …, events }) bzw. sim.setEvents(list) mit
 *         [{ t, type: 'nitro'|'bump', id, target? }] (t = Sim-Zeit in s). Wirken im ersten Schritt mit time ≥ t.
 *         Nitro: +25 % Zielgeschwindigkeit (nur auf Geraden), Endgeschwindigkeit und Beschleunigung für 3,5 s (nicht im Ziel/DNF).
 *         Bump (ohne Ziel): der Auslöser ist bis zu 8 s „scharf“ (cars[i].hunting, fährt 5 % dichter auf) und
 *         rempelt das erste Auto an, das direkt voraus (≤ 1,5 Autolängen, seitlich ≤ 2,5 m) oder daneben ist:
 *         seitlicher Stoß wie ein Kontakt (Massenverhältnis), Tempoverlust, Dreher-Chance 30 % × Massenfaktor
 *         (Zufall aus dem Seed) → 'bump' (id, other); ohne Treffer nach 8 s → 'bumpmiss' (id).
 *         setEvents liefert true, wenn ein noch nicht angewandtes Ereignis schon in der Vergangenheit liegt –
 *         dann muss der Aufrufer die Sim neu aufbauen und vorspulen (sonst wären Instanzen nicht mehr gleich).
 *         Ohne Ereignisse ist alles wie vorher (keine zusätzlichen Zufallszahlen).
 *       sim.hazards = [{ s, d, r, from, src }] Ölflecken (Mitte bei s/d, Radius r 1,5–2,5 m), from = Sim-Zeit des
 *         Erscheinens, src = 'track' (Zufallsfleck, ~60 % der Rennen, ab Start oder ab Runde 2) oder id des Autos,
 *         dessen Crash/Schubser ihn hinterlassen hat. Höchstens 3, bleiben bis Rennende.
 *       sim.standings() → [id…]  aktuelle Reihenfolge
 *       sim.result() → [{ id, place|null }] in Startreihenfolge (null = DNF)
 *       Ende: der erste im Ziel startet die Frist finishWindow; wer danach nicht im Ziel ist, ist DNF.
 *       Geister: cars[i].ghost = true (Chatrennen: das Auto steuert ein Mensch) – bekommt Startplatz und Zufallszahlen
 *       wie alle anderen, fährt aber nicht mit: kein Kontakt, kein Windschatten, nicht in standings(), place bleibt null;
 *       sim.cars[i] behält es (ghost: true, pos 0) am Startplatz. Ohne Geister ist alles exakt wie vorher.
 *   CarRaceSim.follower(track, stats, snap, { laps }) → f; f.at(t) → { s, d, v, x, z, yaw, steer, spin, roll, pitch,
 *       lap, finish, off }   KI-Übernahme eines selbst gesteuerten Autos: Ideallinie + Tempoprofil wie in create(),
 *       ohne andere Autos und ohne Zufall – reine Funktion von snap = { t, prog, x, z, speed } (bzw. { t, s, d, speed })
 *       und t, für alle Instanzen gleich. f.finishBy(tMax) → Zielzeit oder null.
 *       CarRaceSim.follow(track, stats, snap, t, opts) = follower(…).at(t) als Kopie.
 *       Spätestens nach MAX_TIME = 200 s ist Schluss (opts.maxTime ändert das, z. B. Car Drive mit bis zu 5 Runden). Nach sim.done fahren die Autos zur Darstellung locker weiter,
 *       am Ergebnis ändert sich nichts mehr, es kommen keine Ereignisse mehr dazu.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CarRaceSim = api;
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  var DT = 1 / 60;
  var MAX_STEER = 0.42;   // größter Lenkeinschlag der Vorderräder (rad, ca. 24°)
  var YAW_SMOOTH = 25;    // leichte Glättung des Gierwinkels (1/s) gegen Mikro-Zittern
  var MAX_TIME = 200;         // Rennen endet spätestens nach 200 s (2 Runden auf den langen Strecken ≈ 2:20)
  var WIDTH = 10;             // Streckenbreite (m)
  var SLIP_RANGE = 25;        // Windschatten bis 25 m Abstand
  var SLIP_BONUS = 1.04;      // +4 % Endgeschwindigkeit im Windschatten
  // Fahrphysik (spielzeughaft herunterskaliert; abgestimmt mit scripts/check_car_race_sim.js)
  // Simulationsgrößen eines Bezugsautos (REF unten); echte Werte wirken als Verhältnis dazu
  var VTOP_BASE = 26.0;       // freie Endgeschwindigkeit (m/s) des Bezugsautos
  var ACC_BASE = 5.0;         // Beschleunigung (m/s²) des Bezugsautos
  var GRIP_BASE = 11.0;       // Querbeschleunigung (m/s²) des Bezugsautos
  var BRAKE_BASE = 8.0;       // Verzögerung (m/s²) des Bezugsautos
  var MASS_BASE = 4.5;        // Kontakt-Masse des Bezugsautos
  var DRAG_EXP = 4;           // Beschleunigung fällt mit (v / vtop)^4 ab
  // Bezugsauto (etwa Feld-Mittel des Katalogs): echte Werte, um die gestaucht wird
  var REF = { vmax: 300, acc: 3.5, pw: 0.4, grip: 1.1, brake: 1.3, kg: 1500 };
  // Realismus-Faktor: 0 = alle gleich, 1 = volle echte Verhältnisse. Wirkung je Größe mit x = ln(echt / Bezug):
  // unter dem Bezug exp(REAL · Gewicht · LO · x) – gleichmäßig auf LO gestaucht, so bleibt die Reihenfolge, aber ein
  // Bus ist nur ~10 % langsamer als ein Lamborghini, ein Golf Mk1 ~4 % hinter den Supersportwagen (Nutzer-Kompromiss
  // Task 9: kleine Außenseiter-Chance); über dem Bezug exp(REAL · Gewicht · SAT_HI · tanh(x / SAT_HI)) – Extreme
  // gesättigt, damit ein F1 oft, aber nicht immer gewinnt
  var REAL = 0.5;
  var LO = 0.27, SAT_HI = 0.7;
  // Gewichte je Größe: Kurvenhaftung und Bremsen stark (kurvige Strecken), vmax wenig (kurze Geraden)
  var W_VMAX = 0.4, W_ACC = 0.7, W_GRIP = 1.1, W_BRAKE = 0.8;
  var W_MASS = 1.3;           // Kontakt-Masse ungestaucht: (kg / Bezug)^(REAL · W_MASS)
  var LAUNCH = { awd: 1.15, rwd: 1.0, fwd: 0.93 };   // Traktion beim Losfahren je Antrieb
  var FORM_SPREAD = 0.065;    // Tagesform des Fahrers: ±3,25 % am Kurvenlimit
  var OFF_LINE = 0.03;        // Tempoverlust in Kurven je Meter neben der Ideallinie (Überholen kostet)
  // Pech: Rate je Sekunde = RISK · (v / √(G_REF·R))^RISK_EXP · e^(12·(v/eigene Grenze − 1)),
  // nur in Kurven (R_RISK = ∞: auf Geraden praktisch kein Risiko)
  var G_REF = GRIP_BASE;      // Bezugs-Kurvengrenze (m/s²)
  var RISK = 0.02;
  var RISK_EXP = 8;
  var R_RISK = Infinity;
  var DNF_CHANCE = 0.12;      // Anteil der Crashs, die das Rennen beenden
  // Pech-Arten (kumulierte Anteile): Verbremser, Abflug, Dreher, Rest Crash
  var EV_SLIDE = 0.25, EV_OFF = 0.5, EV_SPIN = 0.83;
  // Abflug ins Gras/Kiesbett
  var SLIDE_DECEL = 5;        // Verzögerung beim Rutschen über den Asphalt nach außen (m/s²)
  var GRAVEL_DECEL = 11;      // Verzögerung im Gras/Kies (m/s²)
  var GRAVEL_V = 6;           // so schnell rollt ein Auto neben der Fahrbahn zurück (m/s)
  var RAIL_V = 4;             // Einschlag in die Leitplanke ab diesem Tempo (m/s) = DNF
  // Kontakt / Schubsen
  var NITRO_T = 3.5, NITRO_K = 1.25, BUMP_CLOSING = 6, BUMP_SPIN = 0.3, BUMP_ARM = 8, BUMP_HUNT = 1.05;   // Zuschauer-Aktionen
  var PUSH_K = 0.9;           // seitlicher Schub (m/s) je m/s Annäherung × 2 × Massenanteil des anderen
  var PUSH_FRIC = 9;          // Abbau des seitlichen Schubs (m/s²)
  var CONTACT_MIN = 1.5;      // Auffahren erst ab 1,5 m/s Annäherung ist ein Kontakt
  var HARD_PUSH = 8;          // harter Schubser (Auffahren ab 8 m/s): kann Öl verlieren
  var HEAVY_PUSH = true;      // Schwere schieben in Kurven Leichtere aus dem Weg (false = aus)
  var BULLY = 2.5;            // ab 2,5-facher Masse (Bus, Truck gegen Kleinwagen)
  var HEAVY = 2;              // ab doppelter Masse drängt ein Auto seitlich einfach in die Spur
  // Öl
  var OIL_CHANCE = 0.6;       // Anteil der Rennen mit Zufallsfleck
  var OIL_MAX = 3;            // höchstens 3 Flecken je Rennen
  var OIL_GRIP = 0.4;         // Grip-Faktor auf Öl
  var OIL_TIME = 0.5;         // so lange wirkt das Öl nach (s)
  var OIL_CRASH = 0.3;        // Chance auf einen Fleck nach Crash, Leitplanke oder hartem Schubser
  var OIL_SEE = 0.85;         // Chance, einen Fleck rechtzeitig zu sehen und auszuweichen
  var WRECK_V = 8;            // an einem Wrack vorbei höchstens 8 m/s
  var STUCK_T = 4;            // wer so lange steht, quetscht sich durch den Auslauf
  var LAT_ACC = 8;            // Seitenbeschleunigung beim Spurwechsel (m/s²): weich statt sprunghaft
  var OV_MAX = 6;             // ein Überholmanöver hält seine Seite höchstens 6 s (dann neu entscheiden)
  var HYST = 1;               // Positionswechsel erst ab 1 m Vorsprung (kein Flackern)
  // Enge Kurven (Radius < R_AGILE, voll ab R_TIGHT): Fahrzeuggröße, Lenkeinschlag und Drift zählen.
  // Maß = (Radstand − Bezug) + 1,5 · (Breite − Bezug) + (Wendekreis-Radius − Bezug) in m, geteilt durch den
  // Kurvenradius, begrenzt auf AG_LO…AG_HI; Kurventempo × (1 − K_SIZE · Maß) – lange/breite Supersportwagen verlieren
  // in Kart-Kehren, wendige Kleinwagen (Krabby Patty 55°) gewinnen. Drift (0–1, Bezug 0,5): ± K_DRIFT/2 in Kehren,
  // dafür etwas mehr Abfluggefahr (RISK_DRIFT).
  var R_AGILE = 17, R_TIGHT = 8, K_SIZE = 0.45, AG_LO = -0.15, AG_HI = 0.4, K_DRIFT = 0.05, RISK_DRIFT = 0.6;
  var LOCK_REF = 38 * Math.PI / 180;
  var TWO_PI = Math.PI * 2;

  // ---- Zufall ----
  function rng(seed) {
    var a = seed | 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function wrapAngle(a) { while (a > Math.PI) a -= TWO_PI; while (a < -Math.PI) a += TWO_PI; return a; }
  function mod(a, n) { var r = a % n; return r < 0 ? r + n : r; }

  // ---- Strecke ----
  // Drei kuratierte Layouts: Polygon [x, z, R] – an jeder Ecke ein Kreisbogen mit Radius R (m),
  // dazwischen Geraden. Ecken gegen die Hauptdrehrichtung ergeben Gegenkurven/Schikanen.
  // Lange Strecken (Konzept 2026-11-20): ~1,1–1,3 km je Runde, Chatrennen 2 Runden ≈ 2:20; Kart bleibt kurz
  // (~450 m), schmal (8 m) und eng (Kehren R 8–10 m) – dort zählen Größe und Wendekreis (agility()).
  var LAYOUTS = [
    { name: 'Speedway', character: 'fast', pts: [          // 310-m-Startgerade, schneller Rechtsbogen, Schikane,
      [0, 0, 30], [340, 0, 35], [390, 50, 25], [390, 120, 15], [350, 130, 15], [325, 95, 13], [290, 95, 13],   // Gegengerade
      [270, 130, 15], [290, 175, 20], [200, 185, 24], [160, 150, 15], [115, 150, 15], [95, 180, 18],         // mit Senke
      [-10, 185, 25], [-50, 130, 14], [-15, 95, 14], [-50, 60, 22]                                           // (zwei Gegenkurven), S zurück
    ] },
    { name: 'Twister', character: 'twisty', pts: [         // zwanzig Kurven: Esses links/rechts im Wechsel, kurze Geraden
      [0, 0, 15], [140, 0, 16], [170, 35, 13], [145, 62, 13], [170, 98, 13], [235, 98, 18], [268, 62, 14], [320, 62, 16],
      [350, 100, 13], [320, 152, 15], [255, 152, 13], [225, 192, 15], [135, 197, 16], [105, 162, 13], [62, 178, 13],
      [22, 140, 14], [-22, 152, 15], [-35, 92, 14], [8, 62, 13], [-18, 30, 14]
    ] },
    { name: 'Hairpin', character: 'hairpin', pts: [        // 300-m-Gerade in eine 180°-Haarnadel, Serpentinen mit zwei
      [0, 0, 18], [330, 0, 13], [330, 34, 13], [235, 34, 15], [205, 72, 14], [300, 78, 13], [300, 112, 13],   // weiteren
      [185, 112, 16], [155, 155, 14], [105, 155, 14], [85, 122, 14], [45, 122, 14], [25, 162, 16],            // Kehren,
      [-30, 162, 18], [-45, 60, 18]                                                                           // Schikane
    ] },
    { name: 'Coast', character: 'sweeping', pts: [         // weite, schnelle Bögen; Kap-Kehre am Leuchtturm, Schikane,
      [0, 0, 30], [260, 0, 60], [400, 50, 40], [455, 140, 14], [420, 162, 14], [372, 108, 22], [330, 150, 16],  // Gegenbögen
      [352, 188, 14], [310, 210, 16], [200, 212, 40], [120, 178, 30], [60, 210, 22], [-20, 200, 35], [-62, 125, 30],
      [-28, 72, 20], [-62, 30, 25]
    ] },
    { name: 'Kart', character: 'kart', width: 8, pts: [    // kurz, 8 m schmal: kurze Gerade, dann Kehren R 8–10 m
      [0, 0, 12], [85, 0, 9], [92, 28, 8], [56, 30, 8], [48, 54, 9], [88, 60, 10], [96, 90, 9], [64, 98, 8],      // im Wechsel
      [38, 76, 9], [10, 96, 10], [-20, 76, 9], [2, 50, 8], [-22, 24, 10]
    ] }
  ];
  var CORNER_K = 1 / 60;      // Kurve = zusammenhängender Abschnitt mit |curv| > 1/60
  var RUNOFF_MAX = 12;        // Auslauf (Gras/Kies) bis 12 m neben der Fahrbahn, dahinter Leitplanke

  // Polygon mit Eckradien → dichte Mittellinie (0,1 m); null, wenn Bögen nicht auf die Kanten passen
  function filletPath(V) {
    var N = V.length, F = [], i, k;
    for (i = 0; i < N; i++) {
      var a = V[(i - 1 + N) % N], b = V[i], c = V[(i + 1) % N];
      var u1 = [b[0] - a[0], b[1] - a[1]], l1 = Math.sqrt(u1[0] * u1[0] + u1[1] * u1[1]);
      var u2 = [c[0] - b[0], c[1] - b[1]], l2 = Math.sqrt(u2[0] * u2[0] + u2[1] * u2[1]);
      u1 = [u1[0] / l1, u1[1] / l1]; u2 = [u2[0] / l2, u2[1] / l2];
      var th = Math.atan2(u1[0] * u2[1] - u1[1] * u2[0], u1[0] * u2[0] + u1[1] * u2[1]);
      F.push({ th: th, t: b[2] * Math.tan(Math.abs(th) / 2), u1: u1, u2: u2, l2: l2 });
    }
    for (i = 0; i < N; i++) if (F[i].t + F[(i + 1) % N].t > F[i].l2 + 1e-9) return null;
    var out = [], STEP = 0.1;
    for (i = 0; i < N; i++) {
      var p = V[i], f = F[i], R = p[2], sg = f.th > 0 ? 1 : -1;
      var A = [p[0] - f.u1[0] * f.t, p[1] - f.u1[1] * f.t];
      var C = [A[0] - f.u1[1] * R * sg, A[1] + f.u1[0] * R * sg];
      var a0 = Math.atan2(A[1] - C[1], A[0] - C[0]), arc = R * Math.abs(f.th);
      for (k = 0; k < arc; k += STEP) {
        var ang = a0 + sg * k / R;
        out.push([C[0] + Math.cos(ang) * R, C[1] + Math.sin(ang) * R]);
      }
      var B = [p[0] + f.u2[0] * f.t, p[1] + f.u2[1] * f.t];
      var q = V[(i + 1) % N], g = F[(i + 1) % N], A2 = [q[0] - g.u1[0] * g.t, q[1] - g.u1[1] * g.t];
      var sl = Math.sqrt((A2[0] - B[0]) * (A2[0] - B[0]) + (A2[1] - B[1]) * (A2[1] - B[1]));
      for (k = 0; k < sl; k += STEP) out.push([B[0] + f.u2[0] * k, B[1] + f.u2[1] * k]);
    }
    return out;
  }

  // Abschnitte gleicher Art entlang der Runde (zyklisch): Kurven (|curv| > 1/60, je Vorzeichen) und Geraden
  function sections(CRV, n, ds) {
    function kind(i) { return Math.abs(CRV[i]) > CORNER_K ? (CRV[i] > 0 ? 1 : -1) : 0; }
    var s0 = 0;
    while (s0 < n && kind(s0) === kind((s0 - 1 + n) % n)) s0++;
    if (s0 === n) return [{ kind: kind(0), i0: 0, n: n }];
    var out = [], cur = null;
    for (var k = 0; k < n; k++) {
      var i = (s0 + k) % n, kd = kind(i);
      if (!cur || cur.kind !== kd) { cur = { kind: kd, i0: i, n: 0 }; out.push(cur); }
      cur.n++;
    }
    return out.map(function (sec) {
      var minR = Infinity;
      for (var k = 0; k < sec.n; k++) minR = Math.min(minR, 1 / Math.max(Math.abs(CRV[(sec.i0 + k) % n]), 1e-6));
      return { kind: sec.kind, s0: sec.i0 * ds, len: sec.n * ds, minR: minR };
    });
  }

  function layoutTrack(L) {
    var poly = filletPath(L.pts);
    if (!poly) throw new Error('CarRaceSim: Layout ' + L.name + ' – Eckradien passen nicht');
    var M = poly.length, cum = [0], i, k;
    for (i = 1; i <= M; i++) {
      var a = poly[i - 1], b = poly[i % M];
      cum.push(cum[i - 1] + Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])));
    }
    var len = cum[M], n = Math.round(len), ds = len / n, X = new Float64Array(n), Z = new Float64Array(n), j = 0;
    for (i = 0; i < n; i++) {               // gleichmäßig nach Bogenlänge neu abtasten (≈ 1 m)
      var want = i * ds;
      while (cum[j + 1] < want) j++;
      var f = (want - cum[j]) / (cum[j + 1] - cum[j] || 1), q0 = poly[j], q1 = poly[(j + 1) % M];
      X[i] = q0[0] + (q1[0] - q0[0]) * f;
      Z[i] = q0[1] + (q1[1] - q0[1]) * f;
    }
    var YAW = new Float64Array(n), CRV = new Float64Array(n), raw = new Float64Array(n);
    for (i = 0; i < n; i++) {
      var dx = X[(i + 1) % n] - X[(i - 1 + n) % n], dz = Z[(i + 1) % n] - Z[(i - 1 + n) % n];
      YAW[i] = Math.atan2(-dz, dx);
    }
    for (i = 0; i < n; i++) raw[i] = wrapAngle(YAW[(i + 1) % n] - YAW[(i - 1 + n) % n]) / (2 * ds);
    for (i = 0; i < n; i++) {             // glätten (±2 m): weiche Übergänge zwischen Gerade und Bogen
      var sum = 0;
      for (k = -2; k <= 2; k++) sum += raw[(i + k + n) % n];
      CRV[i] = sum / 5;
    }
    // Start/Ziel: Stelle mit der ruhigsten Strecke davor (dort steht die Startaufstellung)
    var bestI = 0, bestV = Infinity;
    for (i = 0; i < n; i++) {
      var v = 0;
      for (k = -45; k <= 10; k++) v += Math.abs(CRV[(i + k + n) % n]);
      if (v < bestV - 1e-9) { bestV = v; bestI = i; }
    }
    function rot(A) { var B = new Float64Array(n); for (var r = 0; r < n; r++) B[r] = A[(r + bestI) % n]; return B; }
    X = rot(X); Z = rot(Z); YAW = rot(YAW); CRV = rot(CRV);
    return { X: X, Z: Z, YAW: YAW, CRV: CRV, n: n, ds: ds, len: len };
  }

  // Auslauf je Rasterpunkt und Seite: bis RUNOFF_MAX, aber nie über die Mitte zu einem anderen
  // Streckenteil hinaus und auf der Kurveninnenseite höchstens bis kurz vor den Kurvenmittelpunkt.
  function runoffs(raw, half) {
    var n = raw.n, ds = raw.ds, out = { left: new Float64Array(n), right: new Float64Array(n) }, i, j, k;
    var NX = new Float64Array(n), NZ = new Float64Array(n);
    for (i = 0; i < n; i++) { NX[i] = -Math.sin(raw.YAW[i]); NZ[i] = -Math.cos(raw.YAW[i]); }
    [1, -1].forEach(function (sd) {
      var A = sd > 0 ? out.left : out.right, tmp = new Float64Array(n);
      for (i = 0; i < n; i++) {
        var r = 0;
        for (var rr = 0.5; rr <= RUNOFF_MAX + 1e-9; rr += 0.5) {
          var qx = raw.X[i] + NX[i] * sd * (half + rr), qz = raw.Z[i] + NZ[i] * sd * (half + rr), ok = true;
          for (j = 0; j < n && ok; j++) {
            var along = Math.min(Math.abs(j - i), n - Math.abs(j - i)) * ds;
            if (along < 12) continue;
            var ex = qx - raw.X[j], ez = qz - raw.Z[j];
            if (ex * ex + ez * ez < (half + rr) * (half + rr)) ok = false;
          }
          if (!ok) break;
          r = rr;
        }
        // Innenseite einer Kurve: Platz bis kurz vor den Mittelpunkt (engster Radius ±15 m)
        var minR = Infinity;
        for (k = -15; k <= 15; k++) {
          var c = raw.CRV[(i + k + n) % n];
          if (c * sd > 0) minR = Math.min(minR, 1 / Math.abs(c));
        }
        tmp[i] = Math.min(r, Math.max(0, minR - half - 2));
      }
      for (i = 0; i < n; i++) {           // Minimum über ±4 m, dann glätten: keine Zacken im Auslauf
        var m = Infinity;
        for (k = -4; k <= 4; k++) m = Math.min(m, tmp[(i + k + n) % n]);
        A[i] = m;
      }
      var B = new Float64Array(n);
      for (i = 0; i < n; i++) {
        var s = 0;
        for (k = -3; k <= 3; k++) s += A[(i + k + n) % n];
        B[i] = Math.min(A[i], s / 7);
      }
      for (i = 0; i < n; i++) A[i] = B[i];
    });
    return out;
  }

  // Ideallinie je Rasterpunkt (Seitenversatz in m, > 0 links), einmal je Strecke: innen = Krümmung, weich verwischt
  // (σ 14 m: Kurvenkombinationen verschmelzen zu einem Bogen), mit leichtem Ausholen nach außen vor und hinter der
  // Kurve (− 0,15 · σ² · zweite Ableitung), verstärkt und auf ±2,5 m begrenzt; dann mit 1,3 m Spiel gefiltert (kleine
  // Gegenbewegungen entfallen, die Linie wechselt die Seite nur, wenn es sich lohnt) und wieder auf ±2,5 m gestreckt –
  // eine Kurve in einem Zug statt Hin und Her. Gelesen bei s + 10 m (vorausschauend), in create() und follower() gleich.
  function racingLine(raw) {
    if (raw.LINE) return raw.LINE;
    var n = raw.n, I = new Float64Array(n), H = new Float64Array(n), P = new Float64Array(n), i, k, r, PLAY = 1.3;
    function blur(A, sig) {
      var B = new Float64Array(n), W = Math.ceil(sig * 3 / raw.ds), wsum = 0, wt = [];
      for (k = -W; k <= W; k++) { var x = k * raw.ds; wt.push(Math.exp(-x * x / (2 * sig * sig))); wsum += wt[wt.length - 1]; }
      for (i = 0; i < n; i++) {
        var s = 0;
        for (k = -W; k <= W; k++) s += wt[k + W] * A[mod(i + k, n)];
        B[i] = s / wsum;
      }
      return B;
    }
    for (i = 0; i < n; i++) I[i] = clamp(raw.CRV[i] * 50, -2.5, 2.5);
    var SIG = 14, sig2 = SIG * SIG / (raw.ds * raw.ds), G = blur(I, SIG);
    for (i = 0; i < n; i++) H[i] = clamp(2.5 * (G[i] - 0.15 * sig2 * (G[(i + 1) % n] - 2 * G[i] + G[(i - 1 + n) % n])), -2.5, 2.5);
    var h = H[0];
    for (r = 0; r < 2; r++) for (i = 0; i < n; i++) {   // Spiel (2 Umläufe: geschlossene Runde)
      if (H[i] > h + PLAY) h = H[i] - PLAY; else if (H[i] < h - PLAY) h = H[i] + PLAY;
      P[i] = h * 2.5 / (2.5 - PLAY);
    }
    raw.LINE = blur(P, 4);
    return raw.LINE;
  }

  var trackCache = {};
  // seed wählt das Layout: LAYOUTS[(seed − 1) mod 5] (TRACKS = [1, 2, 3, 4, 5]); die Wellen kommen aus dem Seed
  function track(seed) {
    seed = seed | 0;
    if (trackCache[seed]) return trackCache[seed];
    var lay = LAYOUTS[mod(seed - 1, LAYOUTS.length)];
    var raw = layoutTrack(lay), n = raw.n, ds = raw.ds, L = raw.len, rnd = rng(seed), i, k;
    // Wellen: 2–3 Abschnitte mit weichen Rändern
    var BUMP = new Float64Array(n), nb = 2 + Math.floor(rnd() * 2);
    for (k = 0; k < nb; k++) {
      var c0 = rnd() * n, half = (10 + rnd() * 15) / ds;
      for (i = 0; i < n; i++) {
        var dist = Math.abs(mod(i - c0 + n / 2, n) - n / 2);
        if (dist < half) BUMP[i] = Math.max(BUMP[i], Math.min(1, (half - dist) / 6));
      }
    }
    raw.BUMP = BUMP;
    var W = lay.width || WIDTH;   // Kart schmaler: Fahrzeuggröße zählt
    var run = runoffs(raw, W / 2);
    raw.RUNL = run.left; raw.RUNR = run.right;
    var pts = [];
    for (i = 0; i < n; i++) pts.push([raw.X[i], raw.Z[i]]);
    function lerpA(A, i0, i1, f) { return A[i0] + (A[i1] - A[i0]) * f; }
    function at(s) {
      var u = mod(s, L) / ds, i0 = Math.floor(u) % n, i1 = (i0 + 1) % n, f = u - Math.floor(u);
      var yaw = raw.YAW[i0] + wrapAngle(raw.YAW[i1] - raw.YAW[i0]) * f;
      return {
        x: lerpA(raw.X, i0, i1, f), z: lerpA(raw.Z, i0, i1, f), yaw: wrapAngle(yaw), curv: lerpA(raw.CRV, i0, i1, f),
        nx: -Math.sin(yaw), nz: -Math.cos(yaw), bump: lerpA(raw.BUMP, i0, i1, f),
        runL: Math.min(raw.RUNL[i0], raw.RUNL[i1]), runR: Math.min(raw.RUNR[i0], raw.RUNR[i1])
      };
    }
    function radiusAt(s) { return 1 / Math.max(Math.abs(at(s).curv), 1e-4); }
    function runoffAt(s) { var a = at(s); return { left: a.runL, right: a.runR }; }
    // Kurven und Geraden; Hauptdrehrichtung = Vorzeichen der Gesamtdrehung
    var secs = sections(raw.CRV, n, ds), turn = 0;
    for (i = 0; i < n; i++) turn += raw.CRV[i] * ds;
    var dir = turn > 0 ? 1 : -1, corners = [], straight = 0;
    secs.forEach(function (sc) {
      if (sc.kind === 0) straight = Math.max(straight, sc.len);
      else corners.push({ s0: sc.s0, len: sc.len, dir: sc.kind, minR: sc.minR, counter: sc.kind !== dir });
    });
    var t = {
      seed: seed, name: lay.name, character: lay.character, pts: pts, len: L, width: W,
      at: at, radiusAt: radiusAt, runoffAt: runoffAt,
      runoff: { left: Array.prototype.slice.call(run.left), right: Array.prototype.slice.call(run.right), max: RUNOFF_MAX },
      corners: corners, longestStraight: straight, turnDir: dir, _raw: raw
    };
    trackCache[seed] = t;
    return t;
  }
  // ---- Werte je Auto (echte Werte → Simulationsgrößen) ----
  function num(x, lo, hi, def) { x = Number(x); return isFinite(x) && x > 0 ? clamp(x, lo, hi) : def; }
  function stats(raw, real) {
    raw = raw || {};
    var R = real == null ? REAL : clamp(Number(real) || 0, 0, 1);
    var vmax = num(raw.vmax, 30, 420, REF.vmax), acc = num(raw.acc, 1.5, 60, REF.acc),
      hp = num(raw.hp, 20, 2000, REF.pw * REF.kg), kg = num(raw.kg, 300, 40000, REF.kg),
      grip = num(raw.grip, 0.2, 5, REF.grip), brake = num(raw.brake, 0.3, 6, REF.brake);
    var len = Number(raw.len); if (!(len > 0)) len = 4.5;
    var lock = Number(raw.steer) > 0 ? clamp(Number(raw.steer), 10, 60) * Math.PI / 180 : LOCK_REF;
    var drift = raw.drift != null && raw.drift !== '' && isFinite(Number(raw.drift)) ? clamp(Number(raw.drift), 0, 1) : 0.5;
    // Beschleunigung: geometrisches Mittel aus 0–100-Zeit und Leistungsgewicht (PS je kg)
    var accR = Math.sqrt(REF.acc / acc) * Math.sqrt(hp / kg / REF.pw);
    function f(ratio, w) {
      var x = Math.log(ratio);
      return Math.exp(R * w * (x < 0 ? LO * x : SAT_HI * Math.tanh(x / SAT_HI)));
    }
    return {
      acc: ACC_BASE * f(accR, W_ACC),
      vmax: VTOP_BASE * f(vmax / REF.vmax, W_VMAX) * SLIP_BONUS,
      grip: GRIP_BASE * f(grip / REF.grip, W_GRIP),
      brake: BRAKE_BASE * f(brake / REF.brake, W_BRAKE),
      susp: clamp(0.2 + 0.3 * grip, 0.3, 0.9),       // Federung (Wellen, Wanken) aus der Haftung: Bus weich, Rennwagen straff
      launch: LAUNCH[raw.drive] || 1,
      len: len, lock: lock, drift: drift,
      mass: MASS_BASE * Math.pow(kg / REF.kg, R * W_MASS)        // Masse für Kontakte (Bus 12 t ≈ 17, Golf 800 kg ≈ 3)
    };
  }

  // Berechnete Rundenzeit (s) eines Autos allein auf der Strecke (ohne Zufall, ohne Windschatten):
  // Kurvenprofil mit Bremszonen wie in create(), vorwärts mit der Beschleunigung begrenzt. Für Ranglisten/Prüfungen.
  function lapTime(st, T) {
    T = typeof T === 'object' && T ? T : track(T | 0);
    var raw = T._raw, n = raw.n, ds = raw.ds, prof = new Float64Array(n), k, pass, vtop = st.vmax / SLIP_BONUS;
    for (k = 0; k < n; k++) prof[k] = Math.min(vtop, cornerV(st, raw.CRV[k]));
    for (pass = 0; pass < 2; pass++) for (k = n - 1; k >= 0; k--) {
      var nx = prof[(k + 1) % n]; prof[k] = Math.min(prof[k], Math.sqrt(nx * nx + 2 * st.brake * ds));
    }
    var v = prof[0], t = 0;
    for (pass = 0; pass < 2; pass++) {
      t = 0;
      for (k = 0; k < n; k++) {
        var a = st.acc * Math.max(0, 1 - Math.pow(v / vtop, DRAG_EXP));
        var v2 = Math.min(prof[(k + 1) % n], Math.sqrt(v * v + 2 * a * ds));
        t += 2 * ds / Math.max(v + v2, 0.1); v = v2;
      }
    }
    return t;
  }

  // Breite eines Autos (m) aus seiner Länge – auch fürs Overlay/Prüfskript
  function carWidth(len) { return clamp(len * 0.42, 1.7, 2.6); }
  // Radstand (m): Abstand Vorder- zu Hinterachse, 0,6 × Länge (Bus 12 m → 7,2 m)
  function wheelbase(len) { return 0.6 * len; }
  // Faktor aufs Kurventempo in engen Kurven (Radius R): Größe/Wendekreis/Drift, siehe R_AGILE oben; 1 bei R ≥ R_AGILE
  var REF_WB = wheelbase(4.5), REF_W = carWidth(4.5), REF_TURN = REF_WB / Math.tan(LOCK_REF);
  function tightness(R) { return clamp((R_AGILE - R) / (R_AGILE - R_TIGHT), 0, 1); }
  function agility(st, R) {
    var k = tightness(R);
    if (!(k > 0)) return 1;
    var len = st.len > 0 ? st.len : 4.5, wb = wheelbase(len);
    var size = (wb - REF_WB) + 1.5 * (carWidth(len) - REF_W) + 0.5 * (wb / Math.tan(st.lock || LOCK_REF) - REF_TURN);
    var f = -K_SIZE * clamp(size / R, AG_LO, AG_HI) + K_DRIFT * ((st.drift == null ? 0.5 : st.drift) - 0.5);
    return 1 + k * f;
  }
  // Kurvengrenze (m/s) eines Autos an Krümmung crv: √(Haftung · R) × Wendigkeit
  function cornerV(st, crv) {
    var R = 1 / Math.max(Math.abs(crv), 1e-4);
    return Math.sqrt(st.grip * R) * agility(st, R);
  }

  // ---- Rennen ----
  function create(opts) {
    var T = typeof opts.track === 'object' && opts.track ? opts.track : track(opts.track | 0);
    var raw = T._raw, n = raw.n, ds = raw.ds, L = T.len, HALF = T.width / 2;
    var laps = opts.laps || 3, finishWindow = opts.finishWindow == null ? 15 : opts.finishWindow;
    var maxTime = opts.maxTime > 0 ? +opts.maxTime : MAX_TIME;   // Car Drive: längere Rennen (bis 5 Runden)
    // Weltposition (x, z) eines Punkts mit Streckenkoordinaten s / d
    function worldAt(s, d) { var a = T.at(s); return [a.x + a.nx * d, a.z + a.nz * d]; }
    var rnd = rng(opts.seed | 0), contactSpin = opts.contactSpin == null ? 1 : +opts.contactSpin;   // Car Drive solo: 0 = Treffer lösen keinen 360°-Dreher aus
    // tight: Überlappungen je Schritt höchstens um STEP_S m auflösen (sonst springt ein Auto um eine Wagenlänge)
    var STEP_S = opts.tight ? 0.05 : Infinity;
    var GAP_L = opts.tight ? 0.08 : 0.4, GAP_W = opts.tight ? 0.04 : 0.25;   // tight (Car Drive solo): Rempler erst bei sichtbarer Berührung
    var cars = [], P = [];
    var steps = 0, finCount = 0, deadline = Infinity;
    var events = [], hazards = [], pendingOil = null, lastContact = {};
    var ext = [], extDone = {};   // Ereignisse von außen (Nitro/Bump) und schon angewandte (Schlüssel)
    function extKey(e) { return e.t + '|' + e.type + '|' + e.id + '|' + (e.target || ''); }
    function setExt(list) {
      ext = (list || []).filter(function (e) { return e && (e.type === 'nitro' || e.type === 'bump' || e.type === 'hit') && isFinite(+e.t); })
        .map(function (e) {
          // hit (Chatrennen, Car Drive): Pilot `by` hat KI-Auto `id` getroffen – Tempo längs dv, Seitenschub dl (m/s), spin
          return e.type === 'hit' ? { t: +e.t, type: 'hit', id: e.id, target: e.by, dv: +e.dv || 0, dl: +e.dl || 0, spin: !!e.spin }
            : { t: +e.t, type: e.type, id: e.id, target: e.target };
        })
        .sort(function (a, b) { return a.t - b.t || (extKey(a) < extKey(b) ? -1 : 1); });
      var time = steps * DT;
      return ext.some(function (e) { return !extDone[extKey(e)] && e.t < time - 1e-9; });
    }
    function idx(id) { for (var q = 0; q < cars.length; q++) if (cars[q].id === id) return q; return -1; }
    function applyExt(time) {
      for (var q = 0; q < ext.length; q++) {
        var e = ext[q], k = extKey(e);
        if (extDone[k] || e.t > time + 1e-9) continue;
        extDone[k] = true;
        var i = idx(e.id);
        if (i < 0 || sim.done) continue;
        var c = cars[i];
        if (e.type === 'nitro') {
          if (c.place !== null || c.state === 'dnf' || P[i].parked) continue;
          P[i].nitroT = NITRO_T; emit('nitro', i);
        } else if (e.type === 'hit') {
          hitCar(i, e.dv, e.dl, e.spin ? 1 : 0);
        } else {
          // Bump ohne Ziel: scharf schalten, getroffen wird das nächste Auto, sobald es in Reichweite ist
          if (c.place !== null || c.state === 'dnf' || P[i].parked) continue;
          P[i].bumpUntil = e.t + BUMP_ARM; c.hunting = true;
        }
      }
    }
    // Scharfe Rempler je Schritt: Auto direkt voraus (Längsabstand ≤ 1,5 Autolängen, seitlich ≤ 2,5 m), sonst
    // daneben; Treffer = Stoß nach Massenverhältnis wie ein Kontakt, Dreher-Chance; nach BUMP_ARM s verpufft es
    function huntBumps(time) {
      for (var i = 0; i < cars.length; i++) {
        var c = cars[i], p = P[i];
        if (p.bumpUntil == null) continue;
        if (sim.done || c.place !== null || c.state === 'dnf' || p.parked) { p.bumpUntil = null; c.hunting = false; continue; }
        var best = -1, bestG = Infinity, side = -1;
        for (var j = 0; j < cars.length; j++) {
          if (j === i) continue;
          var cj = cars[j];
          if (cj.place !== null || cj.state === 'dnf' || P[j].parked || isWreck(j)) continue;
          var g = gap(c, cj), dd = Math.abs(cj.d - c.d), half = (p.st.len + P[j].st.len) / 2;
          if (g > 0 && g <= Math.max(1.5 * p.st.len, half + 1) && dd <= 2.5) { if (g < bestG) { bestG = g; best = j; } }
          else if (Math.abs(g) < half && dd <= 3.5 && side < 0) side = j;
        }
        var hit = best >= 0 ? best : side;
        if (hit >= 0) {
          var ch = cars[hit], ph = P[hit], mi = p.mass, mj = ph.mass, f = mi / (mi + mj);
          var dir = Math.abs(ch.d - c.d) > 0.15 ? (ch.d > c.d ? 1 : -1) : (rnd() < 0.5 ? -1 : 1);
          var shove = Math.min(9, PUSH_K * BUMP_CLOSING * f * 2), loss = Math.min(ch.v, BUMP_CLOSING * f * 0.7);
          ph.pushV = clamp(ph.pushV + dir * shove, -9, 9);
          ch.v -= loss;
          var spin = rnd() < BUMP_SPIN * clamp(2 * f, 0, 1.6);
          if (spin && ch.state === 'run' && !ch.off) startEvent(hit, ch, ph, 'spin');
          emit('bump', i, hit, { push: Math.round(shove * 100) / 100, loss: Math.round(loss * 100) / 100, spin: !!spin, side: best < 0 });
          p.bumpUntil = null; c.hunting = false;
        } else if (time >= p.bumpUntil - 1e-9) {
          emit('bumpmiss', i);
          p.bumpUntil = null; c.hunting = false;
        }
      }
    }

    // Stoß von außen (Spielerauto): Tempo längs, Seitenschub, Dreher mit Wahrscheinlichkeit spinChance
    // (1 = sicher: Chatrennen-Ereignis, entschieden beim Treffer – kein Zufall, damit alle Instanzen gleich rechnen)
    function hitCar(i, dv, dLat, spinChance) {
      var c = cars[i], p = P[i];
      if (!c || p.parked || c.state === 'dnf' || c.place !== null && sim.done) return;
      c.v = clamp(c.v + (+dv || 0), 0, p.st.vmax * 1.2);
      p.pushV = clamp(p.pushV + (+dLat || 0), -9, 9);
      p.latV = 0; p.ovJ = -1; p.obsT = 0;
      if (spinChance > 0 && c.state === 'run' && !c.off && (spinChance >= 1 || rnd() < spinChance)) startEvent(i, c, p, 'spin');
    }

    // Startaufstellung: 2 nebeneinander, Pole (Index 0) vorn links, Reihenabstand nach Autolänge
    var rowS = [], prevLen = 0, sRow = 0;
    for (var r = 0; r * 2 < opts.cars.length; r++) {
      var ml = 0;
      for (var q = r * 2; q < Math.min(opts.cars.length, r * 2 + 2); q++) ml = Math.max(ml, opts.cars[q].stats.len);
      sRow = r === 0 ? -(1 + ml / 2) : sRow - (prevLen / 2 + ml / 2 + 2.5);
      rowS.push(sRow); prevLen = ml;
    }

    opts.cars.forEach(function (c, i) {
      var st = c.stats, w = carWidth(st.len);
      var lim = HALF - w / 2 - 0.1;
      // Geschwindigkeitsprofil: Kurvengrenze aus Grip und Radius, Wellen kosten je nach Federung,
      // dann rückwärts Bremszonen einrechnen
      var prof = new Float64Array(n), k;
      for (k = 0; k < n; k++) {
        prof[k] = Math.min(st.vmax, cornerV(st, raw.CRV[k])) * (1 - 0.06 * raw.BUMP[k] * (1.1 - st.susp));
      }
      for (var pass = 0; pass < 2; pass++) {
        for (k = n - 1; k >= 0; k--) {
          var nx = prof[(k + 1) % n];
          prof[k] = Math.min(prof[k], Math.sqrt(nx * nx + 2 * st.brake * ds));
        }
      }
      var bad = rnd() < 0.06;                       // verpatzter Start
      var form = 1 + (rnd() - 0.5) * FORM_SPREAD;   // Tagesform des Fahrers
      P.push({
        st: st, w: w, lim: lim, prof: prof, mass: st.mass || st.len,
        react: 0.12 + rnd() * 0.3 + (bad ? 0.5 + rnd() * 0.5 : 0),
        luck: 0.88 + rnd() * 0.24,                  // Startglück: Traktion beim Losfahren
        lineOff: (rnd() - 0.5) * 1.6,               // eigene Linie
        form: form,
        push: form * (0.985 + rnd() * 0.03),        // wie nah am Limit (pro Runde neu)
        pushLap: 0,
        dT: (i % 2 === 0 ? 1 : -1) * 2.3,
        stuck: 0, obsT: 0, obsD: 0, ovJ: -1, ovD: 0, ovAge: 0, ovG: 0, latV: 0, detourT: 0, detourJ: -1, detourAge: 0, timer: 0, dur: 0, yawOff: 0, yawTo: 0, slowT: 0, slowV: 0, parked: false,
        dDot: 0, latAng: 0, latCurv: 0, accel: 0, rollV: 0, pitchV: 0, wheelR: clamp(0.07 * st.len, 0.3, 0.55),
        // Darstellung (Einspurmodell): Vorder-/Hinterachse in Weltkoordinaten, Richtung Hinter- → Vorderachse
        wb: wheelbase(st.len), fx: 0, fz: 0, rx: 0, rz: 0, hdg: 0,
        // Abflug / Schubs / Öl
        offTo: null, offLat: 0, pushV: 0, atRail: false, oilT: 0, oilS: -1e9, avoidKey: -1, avoidOk: false, nitroT: 0
      });
      cars.push({
        id: c.id, s: rowS[i >> 1], d: (i % 2 === 0 ? 1 : -1) * 2.3, v: 0, lap: 0, pos: i + 1,
        yaw: T.at(rowS[i >> 1]).yaw, roll: 0, pitch: 0, steer: 0, spin: 0, state: 'run', place: null, finish: null,
        draft: null, off: false, wreck: false, burn: null, hunting: false, x: 0, z: 0
      });
      // Achsen in der Startaufstellung: gerade hintereinander, Wagenmitte = Startplatz
      var pp = P[P.length - 1], cc = cars[cars.length - 1];
      var F0 = worldAt(cc.s + pp.wb / 2, cc.d), R0 = worldAt(cc.s - pp.wb / 2, cc.d);
      pp.fx = F0[0]; pp.fz = F0[1]; pp.rx = R0[0]; pp.rz = R0[1];
      pp.hdg = Math.atan2(-(F0[1] - R0[1]), F0[0] - R0[0]);
      cc.x = (F0[0] + R0[0]) / 2; cc.z = (F0[1] + R0[1]) / 2; cc.yaw = cc.yaw + wrapAngle(pp.hdg - cc.yaw);
    });
    // Geister (Chatrennen: selbst gesteuerte Autos): Startplatz und Zufallszahlen wie alle anderen, danach aus der
    // Rechnung genommen – kein Kontakt, kein Windschatten, keine Wertung; sim.cars behält sie an ihrem Index
    var allCars = cars;
    if (opts.cars.some(function (c) { return c.ghost; })) {
      cars = []; var P2 = [];
      opts.cars.forEach(function (c, i) {
        if (c.ghost) { allCars[i].ghost = true; allCars[i].pos = 0; return; }
        cars.push(allCars[i]); P2.push(P[i]);
      });
      P = P2;
    }
    var order = cars.map(function (c, i) { return i; });   // aktuelle Reihenfolge (Indizes), mit Hysterese

    // Zufalls-Ölfleck (nach den Autos gewürfelt): vor oder in einer Kurve, nie in der Startaufstellung;
    // liegt ab Start oder erscheint, sobald der Führende Runde 2 beginnt
    if (rnd() < OIL_CHANCE && T.corners && T.corners.length) {
      var cn = T.corners[Math.floor(rnd() * T.corners.length)];
      var hs = clamp(mod(cn.s0 - 12 + rnd() * (12 + cn.len * 0.6), L), 10, L - 45);
      var hz = { s: hs, d: (rnd() - 0.5) * 2 * (HALF - 2.5), r: 1.5 + rnd(), from: 0, src: 'track' };
      if (rnd() < 0.5) hazards.push(hz); else pendingOil = hz;
    }

    var counts = { spins: 0, crashes: 0, crashDnf: 0, slides: 0, offs: 0, rails: 0, pushes: 0, oilHits: 0 };

    function idxAt(s) { var u = mod(s, L) / ds; return { i0: Math.floor(u) % n, f: u - Math.floor(u) }; }
    function profAt(p, s) {
      var u = mod(s, L) / ds, i0 = Math.floor(u) % n, f = u - Math.floor(u);
      return p.prof[i0] + (p.prof[(i0 + 1) % n] - p.prof[i0]) * f;
    }
    function crvAt(s) {
      var u = mod(s, L) / ds, i0 = Math.floor(u) % n, f = u - Math.floor(u);
      return raw.CRV[i0] + (raw.CRV[(i0 + 1) % n] - raw.CRV[i0]) * f;
    }
    var LINE = racingLine(raw);
    function lineAt(s) {
      var u = mod(s, L) / ds, i0 = Math.floor(u) % n, f = u - Math.floor(u);
      return LINE[i0] + (LINE[(i0 + 1) % n] - LINE[i0]) * f;
    }
    function bumpAt(s) {
      var u = mod(s, L) / ds, i0 = Math.floor(u) % n;
      return raw.BUMP[i0];
    }
    // Auslauf (m) an Stelle s; side > 0 = links
    function runAt(s, side) {
      var x = idxAt(s), A = side > 0 ? raw.RUNL : raw.RUNR;
      return Math.min(A[x.i0], A[(x.i0 + 1) % n]);
    }
    // Leitplanke: größter Seitenversatz der Wagenmitte je Seite
    function railLim(i, side) { return HALF + runAt(cars[i].s, side) - P[i].w / 2 - 0.1; }
    // Darf das Auto die Fahrbahn verlassen (Abflug, Schubs, schon draußen)?
    function freeLat(i) {
      var p = P[i];
      return p.offTo !== null || p.pushV !== 0 || p.atRail || p.detourT > 0 || Math.abs(cars[i].d) > p.lim + 1e-9;
    }
    function emit(type, i, j, extra) {
      var e = { t: Math.round(steps * DT * 1000) / 1000, type: type, id: cars[i].id };
      if (j !== null && j !== undefined) e.other = cars[j].id;
      if (extra) for (var k in extra) e[k] = extra[k];
      events.push(e);
    }
    function addOil(s, d, src) {
      if (hazards.length + (pendingOil ? 1 : 0) >= OIL_MAX) return;
      hazards.push({ s: mod(s, L), d: clamp(d, -(HALF - 1.2), HALF - 1.2), r: 1.5 + rnd(), from: Math.round(steps * DT * 1000) / 1000, src: src });
    }
    // Längsabstand b vor a entlang der Strecke (−L/2 … L/2)
    function gap(a, b) { return mod(b.s - a.s + L / 2, L) - L / 2; }
    function minGap(i, j) { return (P[i].st.len + P[j].st.len) / 2 + GAP_L; }
    // Seitliche Überlappung (keine Ausnahme: auch Wracks sind fest)
    function latOverlap(i, j, di) {
      return Math.abs(di - cars[j].d) < (P[i].w + P[j].w) / 2 + GAP_W;
    }
    // Berührt Auto i gerade ein anderes?
    function touching(i) {
      for (var j = 0; j < cars.length; j++) {
        if (j === i) continue;
        if (Math.abs(gap(cars[i], cars[j])) < minGap(i, j) - 0.05 &&
            Math.abs(cars[i].d - cars[j].d) < (P[i].w + P[j].w) / 2 + GAP_W) return true;
      }
      return false;
    }
    // Wrack = steht nach Dreher/Crash (oder ausgeschieden) still – ein festes Hindernis
    function isWreck(j) {
      var c = cars[j];
      return c.v < 1 && (c.state === 'crash' || c.state === 'spin' || P[j].parked);
    }
    // ausgeschieden und stehen geblieben: bewegt sich nur noch, wenn es geschubst wird
    function frozen(j) { return P[j].parked && cars[j].v === 0; }
    // Ist die Spur bei Seitenversatz dd für Auto i frei? Zählt nur, wer daneben oder bis `extra` Meter
    // davor fährt – Autos dahinter passen sich an (sonst warten sich mehrere Autos gegenseitig fest)
    function laneFree(i, dd, extra) {
      for (var j = 0; j < cars.length; j++) {
        if (j === i) continue;
        var g = gap(cars[i], cars[j]), mg = minGap(i, j);
        if (g > -mg + 0.05 && g < mg + extra && latOverlap(i, j, dd)) return false;
      }
      return true;
    }
    // Seitlicher Schritt nur, wenn er keine neue Überlappung mit einem Auto daneben erzeugt;
    // liefert die blockierenden Autos (leer = frei)
    function blockers(i, nd) {
      var out = [];
      for (var j = 0; j < cars.length; j++) {
        if (j === i) continue;
        var g = gap(cars[i], cars[j]);
        if (Math.abs(g) >= minGap(i, j) - 0.05) continue;   // Toleranz: direkt dahinter zählt nicht als daneben
        if (latOverlap(i, j, nd) && Math.abs(nd - cars[j].d) < Math.abs(cars[i].d - cars[j].d)) out.push(j);
      }
      return out;
    }

    // Hindernisse von außen (Car Drive solo: das Auto des Spielers, {s, d, v, len, w}): die KI fährt nicht auf,
    // lenkt nicht seitlich hinein und überholt außen herum. Ohne Hindernisse (Overlay, Chatrennen) ist alles wie vorher.
    var obst = [];
    function obsGap(i, o) { return (P[i].st.len + o.len) / 2 + 0.4; }
    function obsLat(i, o, di) { return Math.abs(di - o.d) < (P[i].w + o.w) / 2 + 0.25; }
    function obsLaneFree(i, dd, extra) {
      for (var k = 0; k < obst.length; k++) {
        var o = obst[k], g = gap(cars[i], o), mg = obsGap(i, o);
        if (g > -mg + 0.05 && g < mg + extra && obsLat(i, o, dd)) return false;
      }
      return true;
    }
    // seitlicher Schritt auf nd würde näher an ein Hindernis daneben rücken
    function obsBlocks(i, nd) {
      for (var k = 0; k < obst.length; k++) {
        var o = obst[k];
        if (Math.abs(gap(cars[i], o)) >= obsGap(i, o) - 0.05) continue;
        if (obsLat(i, o, nd) && Math.abs(nd - o.d) < Math.abs(cars[i].d - o.d)) return true;
      }
      return false;
    }

    function startEvent(i, c, p, kind) {
      var crv = crvAt(c.s), out = crv > 0 ? -1 : 1;           // nach außen = weg vom Kurveninneren
      if (kind === 'off' && runAt(c.s, out) < 3) kind = 'slide';   // kein Auslauf: nur Verbremser
      if (kind === 'slide') {                                  // Verbremser: zu spät gebremst, weit raus
        counts.slides++;
        p.slowT = 0.9; p.slowV = c.v * 0.55;
        p.dT = clamp(c.d + out * 2.5, -p.lim, p.lim);
      } else if (kind === 'off') {                             // Abflug: rutscht nach außen ins Gras/Kiesbett
        var depth = (0.8 + 5 * rnd() * rnd() + 9 * Math.pow(rnd(), 3)) * clamp(c.v / 14, 0.6, 1.5);   // selten bis zur Leitplanke
        p.offTo = out * (HALF + depth);
        p.offLat = Math.max(3, 0.55 * c.v);                    // seitliches Rutschtempo
        p.slowT = 0;
      } else if (kind === 'spin') {                            // Dreher 1–2 s
        counts.spins++;
        c.state = 'spin'; p.timer = 0; p.dur = 1 + clamp((c.v - 8) / 14 + (rnd() - 0.5) * 0.3, 0, 1); p.yawTo = (rnd() < 0.5 ? -1 : 1) * TWO_PI;
        p.dT = clamp(c.d + out * 2, -p.lim, p.lim);
        emit('spin', i);
      } else {                                                 // Crash 3–6 s, selten DNF
        counts.crashes++;
        c.state = 'crash'; p.timer = 0; p.dur = 3 + 3 * clamp((c.v - 8) / 14 + (rnd() - 0.5) * 0.3, 0, 1); p.yawTo = (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.7);
        p.dT = out * p.lim;
        emit('crash', i);
        if (rnd() < DNF_CHANCE * clamp(c.v / 16, 0.3, 1.6)) {
          p.parked = true; counts.crashDnf++; c.state = 'dnf'; c.wreck = true; c.burn = Math.round(steps * DT * 1000) / 1000;
          emit('dnf', i, null, { reason: 'crash' });
        }
        if (rnd() < OIL_CRASH) addOil(c.s, c.d, c.id);
      }
    }
    // Einschlag in die Leitplanke am Rand der Auslaufzone: Rennen vorbei
    function railCrash(i) {
      var c = cars[i], p = P[i], sd = c.d > 0 ? 1 : -1;
      counts.crashes++; counts.rails++;
      c.state = 'dnf'; p.parked = true; c.wreck = true; c.burn = Math.round(steps * DT * 1000) / 1000; p.atRail = true; p.offTo = null; p.pushV = 0; p.slowT = 0;
      p.timer = 0; p.dur = 3; p.yawTo = (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.7); p.dT = c.d;
      emit('crash', i, null, { rail: true });
      emit('dnf', i, null, { reason: 'rail' });
      if (rnd() < OIL_CRASH) addOil(c.s, sd * (HALF - 1.2), c.id);
    }
    // Kontakt: der Schwerere schubst den Leichteren zur Seite und bremst ihn (Masse aus Gewicht und Länge)
    function contact(i, j, closing, kind) {
      var key = Math.min(i, j) * 64 + Math.max(i, j), time = steps * DT;
      if (lastContact[key] !== undefined && time - lastContact[key] < (kind === 'side' ? 2.5 : kind === 'shove' ? 0.4 : 0.8)) return;
      lastContact[key] = time;
      counts.pushes++;
      var mi = P[i].mass, mj = P[j].mass, fi = mj / (mi + mj), fj = mi / (mi + mj);
      var v0i = cars[i].v, v0j = cars[j].v;
      var dir = cars[j].d - cars[i].d;
      if (kind === 'shove' && Math.abs(dir) <= 0.3) dir = crvAt(cars[j].s) > 0 ? -1 : 1;    // direkt davor: nach außen
      dir = Math.abs(dir) > 0.15 ? (dir > 0 ? 1 : -1) : (rnd() < 0.5 ? -1 : 1);   // j weg von i
      var res = [[i, fi, -dir], [j, fj, dir]].map(function (e) {
        var k = e[0], f = e[1], c = cars[k], p = P[k];
        var shove = Math.min(9, PUSH_K * closing * f * 2), loss = Math.min(c.v, closing * f * 0.7 * (kind === 'shove' && f < 0.5 ? 0.5 : 1));
        p.pushV = clamp(p.pushV + e[2] * shove, -9, 9);
        c.v -= loss;
        // Dreher-Chance: klein, für das leichtere Auto größer (Bus räumt ab, umgekehrt kaum)
        if (c.state === 'run' && !c.off && c.place === null && f > 0.55 && rnd() < contactSpin * clamp(closing * 0.15 * (f - 0.5), 0, 0.3)) startEvent(k, c, p, 'spin');
        return { shove: Math.round(shove * 100) / 100, loss: Math.round(loss * 100) / 100 };
      });
      var light = fj >= fi ? 1 : 0, lk = light ? j : i, hk = light ? i : j;
      var vv = [v0i, v0j];
      emit('push', lk, hk, { kind: kind, push: res[light].shove, loss: res[light].loss, pushOther: res[1 - light].shove, lossOther: res[1 - light].loss,
        v: Math.round(vv[light] * 100) / 100, vOther: Math.round(vv[1 - light] * 100) / 100 });
      if (kind === 'rear' && closing >= HARD_PUSH && rnd() < OIL_CRASH) addOil(cars[lk].s, cars[lk].d, cars[lk].id);
    }

    // Schwer gegen leicht in Kurven: der Schwere weicht nicht aus und bremst nicht, er schiebt den Leichten
    // vor sich her und zur Seite (Wracks bleiben fest; wer im Stau steht, wird nicht geschoben)
    function bullies(i, j) {
      var c = cars[i];
      return HEAVY_PUSH && c.state === 'run' && !sim.done && !isWreck(j) && cars[j].state !== 'dnf' && cars[j].v > 3 &&
        P[i].mass >= BULLY * P[j].mass && (Math.abs(crvAt(c.s)) > CORNER_K || Math.abs(crvAt(c.s + 8)) > CORNER_K);
    }

    function finishCheck(c, p, sim) {
      if (c.place === null && !p.parked && !sim.done && c.s >= laps * L) {
        c.place = ++finCount; c.finish = steps * DT;
        if (finCount === 1) deadline = c.finish + finishWindow;
      }
    }
    // Reihenfolge mit Hysterese: im Ziel nach Platz, Ausgeschiedene hinten, sonst nach s – ein Auto zieht
    // erst vorbei, wenn es HYST Meter vorn liegt (kein Flackern beim Nebeneinanderfahren)
    function rankCat(i) { return cars[i].place !== null ? 0 : P[i].parked ? 2 : 1; }
    function passes(a, b) {          // gehört a (dahinter) vor b?
      var ka = rankCat(a), kb = rankCat(b);
      if (ka !== kb) return ka < kb;
      if (ka === 0) return cars[a].place < cars[b].place;
      return cars[a].s > cars[b].s + HYST;
    }

    if (opts.events) setExt(opts.events);
    var sim = {
      DT: DT, track: T, cars: allCars, time: 0, done: false, laps: laps, counts: counts,
      events: events, hazards: hazards,
      setEvents: function (list) { return setExt(list); },
      // Car Drive solo: Spielerauto als Hindernis ({s, d, v, len, w}; leer = keins)
      setObstacles: function (list) { obst = (list || []).filter(function (o) { return o && isFinite(o.s) && isFinite(o.d); }); },
      // Car Drive solo: Stoß vom Spieler – Tempo längs (dv), Seitenschub (dLat, m/s), harter Treffer kann drehen
      hit: function (i, dv, dLat, spinChance) { hitCar(i, dv, dLat, spinChance); },
      // Car Drive solo: Auto i um dl (m, längs) und dd (m, quer) versetzen – es wurde sichtbar weggedrückt
      nudge: function (i, dl, dd) {
        var c = cars[i]; if (!c || P[i].parked) return;
        c.s += clamp(+dl || 0, -0.5, 0.5); c.d = clamp(c.d + clamp(+dd || 0, -0.5, 0.5), -railLim(i, -1), railLim(i, 1));
      },
      // Seitentempo (m/s, Richtung Streckennormale) aus Schubsern, für Kontakte in Car Drive
      pushOf: function (i) { return P[i] ? P[i].pushV : 0; },
      step: function () {
        steps++;
        var time = steps * DT, i, j, c, p, h, hz;
        var wasDone = sim.done;
        if (ext.length) { applyExt(time); huntBumps(time); }
        if (pendingOil) {              // Zufallsfleck ab Runde 2
          for (i = 0; i < cars.length; i++) if (cars[i].lap >= 2) break;
          if (i < cars.length) { pendingOil.from = Math.round(time * 1000) / 1000; hazards.push(pendingOil); pendingOil = null; }
        }
        // 1) Tempo, Ereignisse, Seitenziel
        for (i = 0; i < cars.length; i++) {
          c = cars[i]; p = P[i];
          var v0 = c.v;
          if (p.oilT > 0) p.oilT -= DT;
          var nitro = (p.nitroT > 0 && c.place === null && !p.parked ? NITRO_K : 1) * (p.bumpUntil != null ? BUMP_HUNT : 1);   // scharf: etwas dichter auffahren
          if (p.nitroT > 0) p.nitroT -= DT;
          c.draft = null;
          if (c.state === 'spin' || c.state === 'crash' || (c.state === 'dnf' && p.parked)) {
            p.timer += DT;
            c.v = Math.max(0, c.v - (c.state === 'spin' ? 14 : 18) * DT);
            var k = Math.min(1, p.timer / Math.min(p.dur, c.state === 'spin' ? p.dur : 0.6));
            var ease = 1 - (1 - k) * (1 - k);
            if (c.state === 'spin') p.yawOff = p.yawTo * ease;
            else {
              p.yawOff = p.yawTo * ease;
              if (c.state === 'crash' && p.timer > p.dur - 0.6) p.yawOff = p.yawTo * Math.max(0, (p.dur - p.timer) / 0.6);
            }
            if (c.state === 'crash' && p.parked) c.state = 'dnf';
            // ausgeschiedenes Wrack: bleibt liegen, wo es zum Stehen gekommen ist (nur Schubser versetzen es)
            if (p.parked && c.v === 0) p.dT = c.d;
            // erst weiterfahren, wenn sich niemand mehr am Wrack vorbeischiebt (sonst Ruck beim Auflösen)
            if (p.timer >= p.dur && c.state !== 'dnf' && touching(i)) p.timer = p.dur;
            else if (p.timer >= p.dur && c.state !== 'dnf') {
              c.state = c.place !== null ? 'done' : sim.done ? 'dnf' : 'run'; p.yawOff = 0;
            }
          } else if (c.state === 'run' || c.state === 'done' || c.state === 'dnf') {
            if (time < p.react) { c.v = 0; }
            else if (p.offTo !== null) {
              // Abflug: rutscht weiter nach außen, auf Asphalt etwas, im Kies stark gebremst
              c.v = Math.max(0, c.v - (c.off ? GRAVEL_DECEL : SLIDE_DECEL) * DT);
              p.dT = p.offTo;
              if (Math.abs(c.d - p.offTo) < 0.05 || c.v < 1) p.offTo = null;
            } else {
              // Wracks sind fest: wer länger als STUCK_T s steht, quetscht sich durch den Auslauf (unten)
              p.stuck = c.v < 0.3 && time > 3 ? p.stuck + DT : 0;
              if (p.detourT > 0) p.detourT -= DT;
              // Umweg um ein Wrack: halten, bis es hinter uns liegt
              // (Ende: vorbei, das Wrack fährt wieder/ist weit weg, oder spätestens nach 8 s)
              if (p.detourJ >= 0) {
                p.detourAge += DT;
                var dg = gap(c, cars[p.detourJ]);
                if (dg < -minGap(i, p.detourJ) - 1 || dg > 40 || !isWreck(p.detourJ) || p.detourAge > 8) p.detourJ = -1;
                else p.detourT = Math.max(p.detourT, 0.2);
              }
              var cruise = c.state !== 'run' || sim.done;      // im Ziel / nach Rennende: locker weiter
              var outside = Math.abs(c.d) > p.lim + 1e-9;      // neben der Fahrbahn: zurück auf die Strecke
              // Auto vorn (gleiche Spur) für Windschatten und Folgen
              var ahead = -1, ag = Infinity, slipJ = -1, sg = Infinity;
              for (j = 0; j < cars.length; j++) {
                if (j === i) continue;
                var g = gap(c, cars[j]);
                if (g <= 0) continue;
                if (g < SLIP_RANGE && g < sg && Math.abs(cars[j].d - c.d) < 2.5 && cars[j].v > 3 && !cars[j].off) { sg = g; slipJ = j; }
                if (g < ag && latOverlap(i, j, c.d) && !bullies(i, j)) { ag = g; ahead = j; }
              }
              var slip = slipJ >= 0 && !c.off;
              if (slip && c.state === 'run' && !sim.done) c.draft = cars[slipJ].id;
              var vtop = p.st.vmax / (slip ? 1 : SLIP_BONUS) * nitro;
              // Ideallinie (racingLine): weicher Bogen nach innen; wer daneben fährt, ist in Kurven langsamer (Überholen kostet)
              var line = lineAt(c.s + 10) + p.lineOff;
              var offLine = 1 - OFF_LINE * Math.max(0, Math.abs(c.d - line) - 0.5);
              // Nitro hebt nur das Tempo auf Geraden (Profil an der Endgeschwindigkeit), nicht die Kurvengrenze
              var prof = profAt(p, c.s), boost = nitro > 1 && prof >= p.st.vmax * 0.97 ? nitro : 1;
              var target = Math.min(prof * boost * (cruise ? 0.75 : p.push * offLine), vtop);
              if (p.slowT > 0) { p.slowT -= DT; target = Math.min(target, p.slowV); }
              if (c.off) target = Math.min(target, GRAVEL_V);
              // an Wracks vorbei nur langsam (voraus bis 25 m oder daneben)
              for (j = 0; j < cars.length; j++) {
                if (j === i || !isWreck(j)) continue;
                var wg = gap(c, cars[j]);
                if (wg > -minGap(i, j) && wg < 25) { target = Math.min(target, WRECK_V); break; }
              }
              var freeV = target;                                 // Wunschtempo ohne Vordermann
              if (ahead >= 0) {                                  // nicht auffahren
                var free = ag - minGap(i, ahead);
                target = Math.min(target, Math.max(0, cars[ahead].v + Math.max(0, free - 0.5) * 2));
              }
              var oAhead = null, oag = Infinity;                  // Hindernis vorn (Spieler): ebenso nicht auffahren
              for (j = 0; j < obst.length; j++) {
                var og2 = gap(c, obst[j]);
                if (og2 > 0 && og2 < oag && obsLat(i, obst[j], c.d)) { oag = og2; oAhead = obst[j]; }
              }
              if (oAhead) target = Math.min(target, Math.max(0, oAhead.v + Math.max(0, oag - obsGap(i, oAhead) - 0.5) * 2));
              if (c.v < target) {
                var a = p.st.acc * nitro * (1 - Math.pow(c.v / vtop, DRAG_EXP));
                if (c.v < 8 && c.lap <= 1) a *= p.st.launch * p.luck;   // Antrieb + Startglück beim Losfahren
                if (c.off) a *= 0.5;                                   // im Kies dreht das Rad durch
                c.v = Math.min(target, c.v + Math.max(a, 0.3) * DT);
              } else {
                c.v = Math.max(target, c.v - (c.off ? GRAVEL_DECEL : p.st.brake * 1.3) * DT);
              }
              c.v = clamp(c.v, 0, p.st.vmax * nitro);
              // Öl: Grip bricht für OIL_TIME s ein
              for (h = 0; h < hazards.length; h++) {
                hz = hazards[h];
                if (hz.src === c.id || c.v < 3) continue;
                var hg = gap(c, hz);
                if (Math.abs(hg) < hz.r + p.st.len * 0.3 && Math.abs(c.d - hz.d) < hz.r * 0.8 + p.w * 0.25 && c.s - p.oilS > 2 * hz.r + 6) {
                  p.oilS = c.s; p.oilT = OIL_TIME;
                  if (!sim.done) { counts.oilHits++; emit('oil', i); }
                  if (c.state === 'run' && !cruise && c.v > 5) {
                    var demand = c.v * c.v * Math.abs(crvAt(c.s + 3)) / (p.st.grip * OIL_GRIP);
                    if (rnd() < clamp(0.15 + 0.6 * demand, 0, 0.9)) {
                      var uo = rnd();
                      startEvent(i, c, p, uo < 0.3 ? 'spin' : uo < 0.6 && demand > 0.4 ? 'off' : 'slide');
                    }
                  }
                }
              }
              // Pech: Risiko steigt mit Tempo über der Kurvengrenze (auf Öl mit viel weniger Grip)
              var R = Math.min(R_RISK, 1 / Math.max(Math.abs(crvAt(c.s)), 1e-4));
              if (!cruise && c.state === 'run' && c.v > 4 && p.offTo === null && !c.off) {
                var gripNow = p.st.grip * (p.oilT > 0 ? OIL_GRIP : 1);
                var ratio = c.v / Math.sqrt(G_REF * R), own = c.v / (Math.sqrt(gripNow * R) * agility(p.st, R));
                var rate = RISK * Math.pow(ratio, RISK_EXP) * Math.exp((own - 1) * 12) * (1 + RISK_DRIFT * ((p.st.drift == null ? 0.5 : p.st.drift) - 0.5) * tightness(R));
                if (rnd() < rate * DT) {
                  var u = rnd();
                  startEvent(i, c, p, u < EV_SLIDE ? 'slide' : u < EV_OFF ? 'off' : u < EV_SPIN ? 'spin' : 'crash');
                }
              }
              if (c.state !== 'run' && c.state !== 'done' && c.state !== 'dnf') { p.accel = (c.v - v0) / DT; continue; }
              if (p.offTo !== null) { p.accel = (c.v - v0) / DT; continue; }
              // Festgefahren (kein Platz an Wrack/Stau vorbei): durch den Auslauf auf der freien Seite
              if (p.stuck > STUCK_T && !sim.done && p.slowT <= 0) {
                // nächstgelegene freie Spur neben der Fahrbahn (in 0,5-m-Schritten bis zur Leitplanke)
                var esc = null;
                [1, -1].forEach(function (sd) {
                  for (var off2 = p.lim + 0.5; off2 <= railLim(i, sd) - 0.3 + 1e-9; off2 += 0.5) {
                    var cand = sd * off2;
                    if (!laneFree(i, cand, 3)) continue;
                    if (esc === null || Math.abs(cand - c.d) < Math.abs(esc - c.d)) esc = cand;
                    break;
                  }
                });
                if (esc !== null) { p.dT = esc; p.detourT = 3; p.detourJ = ahead >= 0 && isWreck(ahead) ? ahead : -1; p.detourAge = 0; p.stuck = 0; }
              }
              if (p.detourJ >= 0 || (p.detourT > 0 && Math.abs(p.dT) > p.lim)) {
                // auf dem Umweg: Seite halten, aber immer mit genug Abstand zum Wrack (es kann verrutscht sein)
                if (p.detourJ >= 0) {
                  var wj = cars[p.detourJ], sdd = p.dT >= wj.d ? 1 : -1;
                  var need = wj.d + sdd * ((p.w + P[p.detourJ].w) / 2 + 0.6);
                  var cap = sdd * (railLim(i, sdd) - 0.3);
                  if (sdd * need > sdd * p.dT) p.dT = sdd > 0 ? Math.min(need, cap) : Math.max(need, cap);
                }
              } else if (outside) {
                // zurück: zum nächsten Fahrbahnrand, eingefädelt wird nur in eine freie Lücke (Schritt 2)
                p.dT = (c.d > 0 ? 1 : -1) * (p.lim - 0.3);
              } else if (p.slowT <= 0) {               // auch im Ziel: Wracks umfahren
                // Überholen: Auto dicht vorn ist langsamer oder hält auf → Seite wechseln, wenn dort Platz ist
                var wreckAhead = ahead >= 0 && isWreck(ahead);
                var wantOv = ahead >= 0 && ag < minGap(i, ahead) + 4 + Math.max(0, c.v - cars[ahead].v) * 2.5 &&
                    (cars[ahead].v < c.v * 0.99 || cars[ahead].v < freeV * 0.95 || cars[ahead].state !== 'run');
                // laufendes Manöver halten (Hysterese): die gewählte Seite bleibt, bis das Auto überholt ist, davonzieht,
                // die Spur dort zugeht oder OV_MAX s um sind – sonst springt das Ziel jeden Schritt zwischen Überholspur
                // und Ideallinie hin und her (neben dem Auto ist es nicht mehr „vorn“, also zurück, also wieder vorn …)
                var held = false;
                if (p.ovJ >= 0) {
                  var oj = p.ovJ, og = gap(c, cars[oj]);
                  p.ovAge += DT;
                  // der Überholte rückt seitlich nach: auf derselben Seite weiter ausweichen, solange Platz ist (nicht die Seite wechseln)
                  var clr = (P[i].w + P[oj].w) / 2 + 0.3;
                  if (Math.abs(p.ovD - cars[oj].d) < clr) {
                    var osd = p.ovD >= cars[oj].d ? 1 : -1;
                    p.ovD = clamp(cars[oj].d + osd * (clr + 0.4), -p.lim, p.lim);
                  }
                  if (og > -(minGap(i, oj) + 1) && og < p.ovG + 5 && p.ovAge < OV_MAX && !(wantOv && ahead !== oj && latOverlap(i, ahead, p.ovD)) &&
                      Math.abs(p.ovD - cars[oj].d) >= clr && laneFree(i, p.ovD, 0.5)) {
                    p.dT = p.ovD; held = true;
                  } else p.ovJ = -1;
                }
                if (held) {
                  // Seite steht
                } else if (wantOv) {
                  var off = (P[i].w + P[ahead].w) / 2 + 0.8, best = null, bestSc = 0;
                  var cands = [cars[ahead].d + off, cars[ahead].d - off, 0, p.lim * 0.5, -p.lim * 0.5].map(function (x) { return clamp(x, -p.lim, p.lim); });
                  // vor einem Wrack notfalls durch den Auslauf (Grenze: Leitplanke hier und am Wrack)
                  if (wreckAhead) [1, -1].forEach(function (sd) {
                    var rl = Math.min(railLim(i, sd), HALF + runAt(cars[ahead].s, sd) - p.w / 2 - 0.1) - 0.3;
                    if (rl > p.lim) cands.push(sd * Math.min(rl, Math.max(p.lim + 0.5, Math.abs(cars[ahead].d + sd * off))));
                  });
                  cands.forEach(function (cand) {
                    if (Math.abs(cand - cars[ahead].d) < (P[i].w + P[ahead].w) / 2 + 0.3) return;
                    // frei bis mindestens zum Auto vorn: sonst pendelt die Wahl zwischen zwei Autos nebeneinander
                    if (!laneFree(i, cand, Math.max(0.5 + c.v * 0.2, ag - minGap(i, ahead) + 1))) return;
                    var sc = Math.abs(cand - c.d) + (Math.abs(cand) > p.lim + 1e-9 ? 4 : 0);   // Fahrbahn bevorzugt
                    if (best === null || sc < bestSc) { best = cand; bestSc = sc; }
                  });
                  if (best !== null) {
                    p.dT = best;
                    if (Math.abs(best) > p.lim + 1e-9) { p.detourT = Math.max(p.detourT, 1); if (p.detourJ !== ahead) p.detourAge = 0; p.detourJ = ahead; }
                    else if (!isWreck(ahead)) { p.ovJ = ahead; p.ovD = best; p.ovAge = 0; p.ovG = ag; }
                  }
                } else if (time > 4 && laneFree(i, clamp(line, -p.lim, p.lim), 2)) {
                  p.dT = clamp(line, -p.lim, p.lim);
                }
                // Hindernis (Spieler) dicht vorn und langsamer: außen herum, Seite halten bis vorbei (wie ovJ)
                if (obst.length) {
                  if (p.obsT > 0) {
                    p.obsT -= DT;
                    if (obsLaneFree(i, p.obsD, 0.5) && laneFree(i, p.obsD, 0.5)) p.dT = p.obsD; else p.obsT = 0;
                  } else if (oAhead && oag < obsGap(i, oAhead) + 4 + Math.max(0, c.v - oAhead.v) * 2.5 &&
                             (oAhead.v < c.v * 0.99 || oAhead.v < freeV * 0.95) && (ahead < 0 || oag < ag)) {
                    var oo = (P[i].w + oAhead.w) / 2 + 0.8, ob = null;
                    [oAhead.d + oo, oAhead.d - oo].forEach(function (cand) {
                      cand = clamp(cand, -p.lim, p.lim);
                      if (Math.abs(cand - oAhead.d) < (P[i].w + oAhead.w) / 2 + 0.3) return;
                      if (!laneFree(i, cand, 2) || !obsLaneFree(i, cand, Math.max(0.5 + c.v * 0.2, oag - obsGap(i, oAhead) + 1))) return;
                      if (ob === null || Math.abs(cand - c.d) < Math.abs(ob - c.d)) ob = cand;
                    });
                    if (ob !== null) { p.dT = ob; p.obsD = ob; p.obsT = 3; }
                  }
                }
                // Ölfleck voraus: ausweichen, wenn gesehen (nicht jeder sieht ihn) und Platz ist
                for (h = 0; h < hazards.length; h++) {
                  hz = hazards[h];
                  var ha = gap(c, hz), need = hz.r + p.w / 2 + 0.4;
                  if (hz.src === c.id || ha < -(hz.r + p.st.len * 0.5) || ha > 6 + c.v * 1.2 || Math.abs(p.dT - hz.d) >= need) continue;
                  var akey = h * 1000 + c.lap;
                  if (p.avoidKey !== akey) { p.avoidKey = akey; p.avoidOk = rnd() < OIL_SEE; }
                  if (!p.avoidOk) continue;
                  var alt = null, altSc = 0;
                  [hz.d + need + 0.2, hz.d - need - 0.2].forEach(function (cand) {
                    cand = clamp(cand, -p.lim, p.lim);
                    if (Math.abs(cand - hz.d) < need) return;
                    // freie Seite bevorzugt; ist keine frei, trotzdem hin (Schritt 2 lenkt nur in Lücken)
                    var sc = Math.abs(cand - c.d) + (laneFree(i, cand, 0.5) ? 0 : 100);
                    if (alt === null || sc < altSc) { alt = cand; altSc = sc; }
                  });
                  if (alt !== null) p.dT = alt;
                }
              }
            }
          }
          if (c.lap > p.pushLap) { p.pushLap = c.lap; p.push = p.form * (0.985 + rnd() * 0.03); }
          p.accel = (c.v - v0) / DT;
        }
        // 2) Seitlich bewegen (nur in freie Spur, Schwere drängen) und vorwärts
        for (i = 0; i < cars.length; i++) {
          c = cars[i]; p = P[i];
          var lo = -p.lim, hi = p.lim, railHi = railLim(i, 1), railLo = -railLim(i, -1), canLeave = freeLat(i);
          if (canLeave) { hi = Math.max(hi, railHi); lo = Math.min(lo, railLo); }
          var err = clamp(p.dT, lo, hi) - c.d, steerDd;
          if (p.offTo !== null || (c.state !== 'run' && c.state !== 'done') || p.detourJ >= 0 ||
              Math.abs(c.d) > p.lim + 1e-9 || Math.abs(p.dT) > p.lim + 1e-9) {
            // Abflug (rutscht mit festem Tempo nach außen), Dreher, Crash, Wrack, Umweg/Rückweg durch den Auslauf:
            // wie bisher direkt, ohne Schwung
            var lm = p.offTo !== null ? p.offLat : 2 + 0.15 * c.v;
            steerDd = clamp(err, -lm * DT, lm * DT); p.latV = steerDd / DT;
          } else {
            // gelenkt: Seitentempo höchstens 2 + 0,15 · v, aber weich auf- und abgebaut (Seitenbeschleunigung
            // LAT_ACC, rechtzeitig vor dem Ziel abgebremst) statt sprunghaft – kein Zucken, kein Pendeln
            var latMax = 2 + 0.15 * c.v, ae = Math.abs(err);
            var want = (err > 0 ? 1 : -1) * Math.min(latMax, Math.sqrt(2 * LAT_ACC * ae), ae / DT);
            p.latV += clamp(want - p.latV, -LAT_ACC * DT, LAT_ACC * DT);
            steerDd = p.latV * DT;
            if (steerDd * err > 0 && Math.abs(steerDd) > ae) { steerDd = err; p.latV = err / DT; }   // nicht übers Ziel
          }
          var dd = steerDd + p.pushV * DT;
          // Schub klingt ab (im Kies schneller)
          if (p.pushV !== 0) {
            var fr = PUSH_FRIC * (c.off ? 1.6 : 1) * DT;
            p.pushV = Math.abs(p.pushV) <= fr ? 0 : p.pushV - (p.pushV > 0 ? fr : -fr);
          }
          var nd = c.d + dd;
          if (dd !== 0) {
            var bl = blockers(i, nd);
            if (bl.length) {
              var heavy = c.state === 'run' && !c.off && p.pushV === 0 && bl.every(function (j2) {
                return p.mass >= HEAVY * P[j2].mass;
              });
              // deutlich schwerer (Bus gegen Kleinwagen): drängt einfach rein und schubst den anderen weg
              // (selbst bleibt es diesen Schritt stehen – keine Überlappung)
              if (heavy) bl.forEach(function (j2) { contact(i, j2, 1.5 + 0.5 * Math.abs(steerDd) / DT, 'side'); });
              nd = c.d; p.latV = 0;
              if (!heavy) {
                p.pushV = 0;
                // Wrack, das nicht an den Rand rutschen kann (Auto daneben): an den anderen Rand
                if ((c.state === 'crash' || p.parked) && !frozen(i) && c.v < 2 && Math.abs(p.dT) >= p.lim - 1e-9) p.dT = -p.dT;
              }
            }
          }
          if (obst.length && nd !== c.d && obsBlocks(i, nd)) { nd = c.d; p.latV = 0; p.pushV = 0; }
          // Leitplanke: wer mit Schwung hineinrutscht, ist raus
          if (nd >= railHi || nd <= railLo) {
            var hard = (p.offTo !== null || Math.abs(p.pushV) > 1.5) && c.v > RAIL_V && c.state === 'run' && !sim.done;
            nd = clamp(nd, railLo, railHi); p.latV = 0;
            if (hard) railCrash(i);
            else { p.offTo = null; p.pushV = 0; }
          }
          p.dDot = (nd - c.d) / DT;
          c.d = clamp(nd, Math.min(lo, c.d), Math.max(hi, c.d));
          c.s += c.v * DT;
          // im Auslauf: wird er nach vorn schmaler, bleibt das Auto vor der Leitplanke
          if (Math.abs(c.d) > p.lim) c.d = clamp(c.d, -railLim(i, -1), railLim(i, 1));
        }
        // 3) Keine Durchdringung: hinteres Auto zurücksetzen und bremsen; Auffahren mit Schwung = Kontakt
        for (var it = 0; it < 2; it++) {
          for (i = 0; i < cars.length; i++) {
            for (j = 0; j < cars.length; j++) {
              if (i === j || !latOverlap(i, j, cars[i].d)) continue;
              var gg = gap(cars[i], cars[j]), mg = minGap(i, j);
              if (gg >= 0 && gg < mg) {          // j vor i, zu dicht
                var closing = cars[i].v - cars[j].v;
                if (bullies(i, j)) {                 // Schwerer schiebt den Leichten vor sich her und zur Seite
                  if (it === 0) contact(i, j, Math.max(2, closing + 1.5), 'shove');
                  cars[j].s += Math.min(mg - gg, STEP_S);
                  continue;
                }
                if (it === 0 && closing > CONTACT_MIN && !sim.done) {
                  // Einschlag in ein Wrack: Schubs, mit Schwung ein Crash
                  if (frozen(j) && closing >= HARD_PUSH && cars[i].state === 'run') startEvent(i, cars[i], P[i], 'crash');
                  contact(i, j, closing, 'rear');
                }
                // ein stehendes Wrack wird nicht zurückgeschoben – dann rückt das vordere Auto auf
                if (frozen(i) && !frozen(j)) cars[j].s += Math.min(mg - gg, STEP_S);
                else cars[i].s -= Math.min(mg - gg, STEP_S);
                if (cars[i].v > cars[j].v) cars[i].v = cars[j].v;
              }
            }
          }
        }
        // 3b) nicht in ein Hindernis hineinfahren (Spieler vorn, gleiche Spur): zurücksetzen, Tempo angleichen
        for (i = 0; i < cars.length && obst.length; i++) {
          if (cars[i].state === 'dnf') continue;
          for (j = 0; j < obst.length; j++) {
            var ob2 = obst[j], g3 = gap(cars[i], ob2), mg3 = obsGap(i, ob2) - 0.4;
            // nur echtes Auffahren (höchstens 0,8 m tief), in kleinen Schritten: zieht der Spieler von der Seite herüber, steckt
            // das Auto tief „drin“ und wird vom Kontakt seitlich weggedrückt (Car Drive giveHit) statt hinter ihn gesetzt
            if (g3 >= 0 && g3 < mg3 && mg3 - g3 < 0.8 && Math.abs(cars[i].d - ob2.d) < (P[i].w + ob2.w) / 2 - 0.15) { cars[i].s -= Math.min(mg3 - g3, 0.05); if (cars[i].v > ob2.v) cars[i].v = Math.max(0, ob2.v); }
          }
        }
        // 4) Runden, Ziel, Darstellung
        for (i = 0; i < cars.length; i++) {
          c = cars[i]; p = P[i];
          // Runde nie zurückzählen (Auffahrschutz kann ein Auto knapp hinter die Linie zurücksetzen)
          c.lap = Math.max(c.lap, c.s < 0 ? 0 : Math.min(laps, Math.floor(c.s / L) + 1));
          finishCheck(c, p, sim);
          if (c.place !== null && c.state === 'run') c.state = 'done';
          // Abflug = Wagenmitte verlässt den Asphalt (egal ob gerutscht oder geschubst)
          var nowOff = Math.abs(c.d) > HALF;
          if (nowOff && !c.off && !sim.done) { counts.offs++; emit('off', i); }
          c.off = nowOff;
          var tp = T.at(c.s), crv = tp.curv;
          // Schräglage aus der Seitenbewegung, geglättet (sonst zuckt ein langsames Auto beim Spurwechsel)
          // (begrenzt auf ±0,7 rad und 0,12 rad je Schritt: Schubser und Abflüge drehen das Auto, ohne zu rucken)
          var latT = clamp(Math.atan2(p.dDot, Math.max(c.v, 4)), -0.7, 0.7);
          var latPrev = p.latAng;
          p.latAng += clamp((latT - p.latAng) * Math.min(1, DT * 10), -0.12, 0.12);
          var latAng = p.latAng;
          // Krümmung aus der Änderung des Seitenwinkels je gefahrenem Meter (geglättet), nicht der Winkel selbst
          var latK = (latAng - latPrev) / (Math.max(c.v, 4) * DT);
          p.latCurv += (clamp(latK, -0.15, 0.15) - p.latCurv) * Math.min(1, DT * 6);
          // Darstellung als Einspurmodell (reine Ausgabe – Fahrdynamik, Kollisionen und s/d hängen nicht davon ab):
          // die Vorderachse folgt der Fahrlinie (s + Radstand/2, d), die Hinterachse wird wie an einer Deichsel
          // nachgezogen (Traktrix) und schneidet Kurven innen. Wird das Auto zurückversetzt (Auffahrschutz) oder
          // bei kaum Fahrt seitlich versetzt, wandert das Heck mit, statt das Auto zu drehen.
          var F = worldAt(c.s + p.wb / 2, c.d), ux = Math.cos(p.hdg), uz = -Math.sin(p.hdg);
          var mvx = F[0] - p.fx, mvz = F[1] - p.fz, hx = F[0] - p.rx, hz = F[1] - p.rz, hl = Math.sqrt(hx * hx + hz * hz);
          if (mvx * ux + mvz * uz < 0 || hl < 0.5 * p.wb) { p.rx += mvx; p.rz += mvz; }
          else {
            var crab = clamp(1 - c.v / 5, 0, 1), lat = mvx * -uz + mvz * ux;
            p.rx += -uz * lat * crab; p.rz += ux * lat * crab;
            hx = F[0] - p.rx; hz = F[1] - p.rz; hl = Math.sqrt(hx * hx + hz * hz);
            p.rx = F[0] - hx / hl * p.wb; p.rz = F[1] - hz / hl * p.wb;
          }
          p.fx = F[0]; p.fz = F[1];
          p.hdg += wrapAngle(Math.atan2(-(F[1] - p.rz), F[0] - p.rx) - p.hdg);   // stetig, ohne 2π-Sprung
          c.x = (F[0] + p.rx) / 2; c.z = (F[1] + p.rz) / 2;                     // Wagenmitte zwischen den Achsen
          // yaw = Richtung Hinter- → Vorderachse (+ Dreher/Crash), leicht geglättet gegen Mikro-Zittern
          c.yaw += wrapAngle(p.hdg + p.yawOff - c.yaw) * Math.min(1, DT * YAW_SMOOTH);
          // Ackermann: Lenkwinkel = atan(Radstand · Krümmung der Vorderachs-Bahn), max. ±0,42 rad
          var crvF = crvAt(c.s + p.wb / 2), kF = crvF / Math.max(0.2, 1 - crvF * c.d) + p.latCurv;
          var wb = c.state === 'spin' ? -p.yawOff * 0.15 : Math.atan(p.wb * kF);
          c.steer += (clamp(wb, -MAX_STEER, MAX_STEER) - c.steer) * Math.min(1, DT * 8);
          c.spin = mod(c.spin + c.v * DT / p.wheelR, TWO_PI);
          var soft = 1.3 - p.st.susp, bump = bumpAt(c.s) + (c.off ? 0.6 : 0);   // im Kies holpert es
          var rollT = clamp(c.v * c.v * crv * 0.012 * soft, -0.12, 0.12);
          var pitchT = clamp(p.accel * 0.006 * soft, -0.08, 0.08) + Math.sin(c.s * 1.7) * bump * soft * 0.025 * Math.min(1, c.v / 8);
          p.rollV += ((rollT - c.roll) * 60 - p.rollV * 10) * DT;
          p.pitchV += ((pitchT - c.pitch) * 80 - p.pitchV * 11) * DT;
          c.roll += p.rollV * DT; c.pitch += p.pitchV * DT;
        }
        // 5) Ende
        if (!sim.done) {
          var open = 0;
          for (i = 0; i < cars.length; i++) if (cars[i].place === null && !P[i].parked) open++;
          if (open === 0 || time >= deadline - 1e-9 || time >= maxTime - 1e-9) {
            sim.done = true;
            for (i = 0; i < cars.length; i++) {
              if (cars[i].place === null && !P[i].parked) emit('dnf', i, null, { reason: 'time' });
              if (cars[i].place === null && cars[i].state !== 'spin' && cars[i].state !== 'crash') cars[i].state = 'dnf';
            }
          }
        }
        // 6) Positionen (mit Hysterese) und Überholmanöver
        var prevRank = [];
        for (i = 0; i < order.length; i++) prevRank[order[i]] = i;
        var changed = true;
        while (changed) {
          changed = false;
          for (var o = 0; o + 1 < order.length; o++) {
            if (passes(order[o + 1], order[o])) { var tmp = order[o]; order[o] = order[o + 1]; order[o + 1] = tmp; changed = true; }
          }
        }
        for (i = 0; i < order.length; i++) cars[order[i]].pos = i + 1;
        if (!wasDone) {
          for (var ra = 0; ra < order.length; ra++) {          // a jetzt vor b, vorher dahinter
            for (var rb = ra + 1; rb < order.length; rb++) {
              var A = order[ra], B = order[rb];
              if (prevRank[A] > prevRank[B] && !P[A].parked && !P[B].parked) emit('overtake', A, B);
            }
          }
        }
        sim.time = time;
      },
      fastForward: function (t) {
        var target = Math.round(t / DT);
        while (steps < target) sim.step();
      },
      standings: function () {
        return order.map(function (i) { return cars[i].id; });
      },
      result: function () {
        return allCars.map(function (c) { return { id: c.id, place: c.place }; });
      }
    };

    return sim;
  }

  // ---- Nachfahrer: die KI übernimmt ein selbst gesteuertes Auto (Chatrennen, Verbindung weg) ----
  // Eigenständig und deterministisch: nur Strecke, Werte des Autos, Übernahme-Zustand und Zeit – keine anderen Autos,
  // kein Zufall. Ideallinie und Tempoprofil wie in create() (Tagesform 1, kein Pech), feste Schritte DT ab snap.t.
  // snap = { t, prog (= s), x, z (→ Seitenversatz), speed } oder { t, s, d, speed } (Startplatz aus der Sim).
  function follower(Tin, st, snap, opts) {
    var T = typeof Tin === 'object' && Tin ? Tin : track(Tin | 0);
    var raw = T._raw, n = raw.n, ds = raw.ds, L = T.len, HALF = T.width / 2;
    opts = opts || {};
    var laps = opts.laps || 3, w = carWidth(st.len), lim = HALF - w / 2 - 0.1, wb = wheelbase(st.len), wheelR = clamp(0.07 * st.len, 0.3, 0.55);
    var prof = new Float64Array(n), k, pass;
    for (k = 0; k < n; k++) {
      prof[k] = Math.min(st.vmax, cornerV(st, raw.CRV[k])) * (1 - 0.06 * raw.BUMP[k] * (1.1 - st.susp));
    }
    for (pass = 0; pass < 2; pass++) for (k = n - 1; k >= 0; k--) {
      var nx = prof[(k + 1) % n]; prof[k] = Math.min(prof[k], Math.sqrt(nx * nx + 2 * st.brake * ds));
    }
    var LINE = racingLine(raw);
    function lerpAt(A, s) { var u = mod(s, L) / ds, i0 = Math.floor(u) % n, f = u - Math.floor(u); return A[i0] + (A[(i0 + 1) % n] - A[i0]) * f; }
    function railAt(s, sd) { var u = mod(s, L) / ds, i0 = Math.floor(u) % n, A = sd > 0 ? raw.RUNL : raw.RUNR; return HALF + Math.min(A[i0], A[(i0 + 1) % n]) - w / 2 - 0.1; }
    var t0 = isFinite(+snap.t) ? +snap.t : 0, s0, d0;
    if (snap.s != null && isFinite(+snap.s)) { s0 = +snap.s; d0 = +snap.d || 0; }
    else {
      s0 = +snap.prog || 0;
      var a0 = T.at(s0);
      d0 = isFinite(+snap.x) && isFinite(+snap.z) ? (snap.x - a0.x) * a0.nx + (snap.z - a0.z) * a0.nz : 0;
    }
    d0 = clamp(d0, -railAt(s0, -1), railAt(s0, 1));
    var c;
    function reset() {
      c = { s: s0, d: d0, v: Math.max(0, +snap.speed || 0), time: t0, steps: 0, finish: null, lap: 0, yaw: T.at(s0).yaw, lat: 0, latV: 0,
        steer: 0, spin: 0, roll: 0, pitch: 0, x: 0, z: 0, off: false };
      pose();
    }
    function pose() {
      var a = T.at(c.s);
      c.x = a.x + a.nx * c.d; c.z = a.z + a.nz * c.d;
      c.yaw = c.yaw + wrapAngle(a.yaw + c.lat - c.yaw);
      c.lap = c.s < 0 ? 0 : Math.min(laps, Math.floor(c.s / L) + 1);
      c.off = Math.abs(c.d) > HALF;
    }
    function step() {
      var cruise = c.finish !== null;
      var line = lerpAt(LINE, c.s + 10);
      var target = lerpAt(prof, c.s) * (cruise ? 0.75 : 0.97);
      if (c.off) target = Math.min(target, GRAVEL_V);
      var vtop = st.vmax / SLIP_BONUS;
      if (c.v < target) {
        var acc = st.acc * (1 - Math.pow(c.v / vtop, DRAG_EXP));
        if (c.v < 8 && c.s < L) acc *= st.launch;
        if (c.off) acc *= 0.5;
        c.v = Math.min(target, c.v + Math.max(acc, 0.3) * DT);
      } else c.v = Math.max(target, c.v - (c.off ? GRAVEL_DECEL : st.brake * 1.3) * DT);
      var dT = Math.abs(c.d) > lim ? (c.d > 0 ? 1 : -1) * (lim - 0.3) : clamp(line, -lim, lim);
      // Seitenbewegung wie in create(): höchstens 2 + 0,15 · v, weich mit LAT_ACC auf- und abgebaut
      var err = dT - c.d, ae = Math.abs(err), want = (err > 0 ? 1 : -1) * Math.min(2 + 0.15 * c.v, Math.sqrt(2 * LAT_ACC * ae), ae / DT);
      c.latV += clamp(want - c.latV, -LAT_ACC * DT, LAT_ACC * DT);
      var dd = c.latV * DT;
      if (dd * err > 0 && Math.abs(dd) > ae) { dd = err; c.latV = err / DT; }
      c.d += dd;
      c.lat += (clamp(Math.atan2(dd / DT, Math.max(c.v, 4)), -0.5, 0.5) - c.lat) * Math.min(1, DT * 10);
      var sPrev = c.s;
      c.s += c.v * DT;
      c.steps++;
      c.time = t0 + c.steps * DT;
      if (c.finish === null && c.s >= laps * L) c.finish = Math.round((c.time - (c.s - laps * L) / Math.max(c.s - sPrev, 1e-6) * DT) * 1000) / 1000;
      var crv = lerpAt(raw.CRV, c.s + wb / 2);
      c.steer += (clamp(Math.atan(wb * crv), -MAX_STEER, MAX_STEER) - c.steer) * Math.min(1, DT * 8);
      c.spin = mod(c.spin + c.v * DT / wheelR, TWO_PI);
      c.roll += (clamp(c.v * c.v * lerpAt(raw.CRV, c.s) * 0.012 * (1.3 - st.susp), -0.12, 0.12) - c.roll) * Math.min(1, DT * 6);
      pose();
    }
    reset();
    return {
      laps: laps,
      // Zustand zur Zeit t (Rennsekunden); vor snap.t steht das Auto am Übernahme-Punkt
      at: function (t) {
        if (t < c.time - 1e-9) reset();
        var target = Math.floor((t - t0) / DT + 1e-6);
        var guard = 0;
        while (c.steps < target && guard++ < 20000) step();
        return c;
      },
      // Zielzeit (Rennsekunden) bis höchstens tMax rechnen, sonst null
      finishBy: function (tMax) { this.at(tMax); return c.finish !== null && c.finish <= tMax ? c.finish : null; }
    };
  }
  function follow(T, st, snap, t, opts) { var f = follower(T, st, snap, opts); var q = f.at(t); return Object.assign({}, q); }

  return {
    follower: follower, follow: follow,
    DT: DT, WIDTH: WIDTH, MAX_TIME: MAX_TIME,
    // fünf kuratierte Strecken, Reihenfolge fest (neue werden hinten angehängt)
    TRACKS: [1, 2, 3, 4, 5],
    HEAVY_PUSH: HEAVY_PUSH, REAL: REAL, REF: REF, lapTime: lapTime, agility: agility, LAYOUTS: LAYOUTS, carWidth: carWidth, wheelbase: wheelbase, rng: rng, track: track, stats: stats, create: create
  };
});

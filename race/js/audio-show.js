/* Race – Ton zur Schau auf „Dustline“: Frachtflugzeug, Raketen, Einschläge, Leuchtfackeln, landende Kisten, Gefechte am Rand, Sandsturm und die Wüste selbst.
 *   createShowSound({ gen, loops, shots, set, shot, out, inn, plain }) → (show, cam, me, dt, inside)   inside = 2: Kamera im Auto
 * Alles berechnet, keine Aufnahmen. Schall braucht Zeit: der Knall kommt nach dem Blitz, das Flugzeug hört man dort, wo es eben noch war,
 * und beim Überflug fällt der Ton (Doppler). show.ears(cam) liefert, was gerade zu hören ist (dustline-show.js). */
const { sin, exp, min, max, random, hypot, PI } = Math, clamp = (x, a, b) => min(b, max(a, x)), rnd = () => random() * 2 - 1, W = 2 * PI, C = 343;

export function createShowSound({ gen, loops, shots, set, shot, out, inn, plain = false }) {
  // Schleife ohne Knack an der Naht: etwas länger rechnen und das Ende in den Anfang blenden
  const loop = (sec, f) => { const x = 0.4, b = gen(sec + x, f), d = b.getChannelData(0), sr = b.sampleRate, k = Math.round(x * sr), n = Math.round(sec * sr); for (let i = 0; i < k; i++) { const u = i / k; d[i] = d[i] * Math.sqrt(u) + d[n + i] * Math.sqrt(1 - u); } return { b, ls: 0, le: sec }; };
  // Zwei Sternmotoren, leicht verstimmt (Schwebung); Blattfolge 62 Hz, dazu Auspuff-Grollen und Luftrauschen
  loops.plane = loop(8, (d, n, sr) => { let a = 0, l = 0; const H = [1, 0.8, 0.62, 0.42, 0.3, 0.2, 0.13, 0.08]; for (let i = 0; i < n; i++) { const t = i / sr; let y = 0; for (let h = 0; h < 8; h++) y += H[h] * (sin(W * 62 * (h + 1) * t + h * h) + 0.85 * sin(W * 63.25 * (h + 1) * t + h * 1.7)); const g = 0.72 + 0.28 * sin(W * 15.5 * t) * sin(W * 7.75 * t + 1), x = rnd(); a += (x - a) * 0.035; l += (x - l) * 0.2; d[i] = y * 0.3 * g + a * 1.1 * g + l * 0.05; } });
  // Triebwerk der Rakete: raues Fauchen mit Heulton
  if (!plain) loops.rocket = loop(2, (d, n, sr) => { let a = 0, b = 0, v = 0; for (let i = 0; i < n; i++) { const t = i / sr, x = rnd(), f = 2 * sin(PI * 940 / sr); a += f * v; v += f * (x - a - 0.3 * v); b += (x - b) * 0.12; d[i] = v * 0.7 + b * 0.8 + 0.12 * sin(W * 612 * t + 2.2 * sin(W * 9 * t)); } });
  // brennende Leuchtfackel: Zischen mit Knistern
  if (!plain) loops.flare = loop(3, (d, n, sr) => { let a = 0, k = 0; for (let i = 0; i < n; i++) { const x = rnd(); a += (x - a) * 0.4; if (random() < 45 / sr) k = 0.5 + random(); k *= 1 - 260 / sr; d[i] = (x - a) * 0.4 * (0.8 + 0.2 * sin(W * 3 * i / sr)) + k * rnd() * 1.3; } });
  // Sturm: tiefes Tosen in Böen, darüber ein wanderndes Heulen
  if (!plain) loops.storm = loop(12, (d, n, sr) => { let a = 0, b = 0, c = 0, l = 0, v = 0; for (let i = 0; i < n; i++) { const t = i / sr, x = rnd(), g = 0.68 + 0.2 * sin(W * t / 4) + 0.12 * sin(W * t / 1.5 + 2); a += (x - a) * 0.03; b += (a - b) * 0.09; c += (x - c) * 0.11; const f = 2 * sin(PI * (330 + 130 * sin(W * t / 6) + 60 * sin(W * t / 2.4 + 1)) / sr); l += f * v; v += f * (x * 0.16 - l - 0.045 * v); d[i] = (b * 7 + c * 0.7) * g + v * 0.32 * g * g; } });
  // Sandkörner auf Blech und Scheibe
  if (!plain) loops.sand = loop(4, (d, n, sr) => { let a = 0, k = 0, p = 0, f = 0; for (let i = 0; i < n; i++) { const x = rnd(); a += (x - a) * 0.5; if (random() < 520 / sr) { k = 0.25 + 0.75 * random() ** 3; f = 2400 + 3800 * random(); p = 0; } k *= 1 - 900 / sr; p += f / sr; d[i] = (x - a) * 0.2 + k * (sin(W * p) * 0.6 + rnd() * 0.6); } });
  // Wüste: leiser warmer Wind und ferne Zikaden statt Wald und Vögel
  if (!plain) loops.desert = loop(12, (d, n, sr) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / sr, x = rnd(), z = max(0, sin(W * t / 3)) ** 2 * (0.5 + 0.5 * sin(W * 38 * t)); a += (x - a) * 0.06; b += (a - b) * 0.3; d[i] = b * (0.8 + 0.35 * sin(W * t / 6)) + 0.035 * z * sin(W * 4300 * t) + 0.02 * z * sin(W * 4755 * t); } });
  // Einschlag: harter Knall, Druckwelle, langes Rollen und herabprasselnde Steine
  shots.blast = [0, 1].map((k) => gen(3.4, (d, n, sr) => { let a = 0, b = 0, c = 0, p = 0; for (let i = 0; i < n; i++) { const t = i / sr, x = rnd(); a += (x - a) * 0.25; b += (x - b) * 0.028; c += (b - c) * 0.12; p += (27 + 58 * exp(-t * 9) + k * 4) / sr; d[i] = a * 1.5 * exp(-t * 26) + sin(W * p) * 1.1 * exp(-t * 3.6) + b * 3.4 * exp(-t * 3) + c * 6 * exp(-t * 1.1) * (0.7 + 0.3 * sin(W * (2.3 + k) * t)) + (t > 0.5 && random() < 60 / sr ? rnd() * 0.8 * exp(-(t - 0.5) * 1.6) : 0); } }));
  shots.thud = [0, 1].map((k) => gen(0.7, (d, n, sr) => { let a = 0, p = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd() - a) * 0.1; p += (44 + 50 * exp(-t * 22) + k * 7) / sr; d[i] = sin(W * p) * exp(-t * 8) + a * 1.8 * exp(-t * 14); } }));
  // Kiste setzt auf: dumpfer Schlag und Knacken der Bretter; Schirm öffnet sich: Stoffschlag
  // Feuerstoß eines Gewehrs, 3 bis 6 Schuss: Knall, Druckwelle und Nachhall aus der Wüste; zweimal mit anderem Kaliber
  if (!plain) shots.burst = [0, 1, 2, 3].map((k) => gen(1.5, (d, n, sr) => { let a = 0, b = 0, c = 0; const Z = Array.from({ length: 3 + k }, (_, i) => i * (k % 2 ? 0.105 : 0.088)); for (let i = 0; i < n; i++) { const t = i / sr, x = rnd(); a += (x - a) * 0.5; b += (x - b) * 0.09; c += (b - c) * 0.12; let y = 0, r = 0; for (const z of Z) { const u = t - z; if (u < 0) break; y += (x - a) * 1.5 * exp(-u * 210) + a * 1.6 * exp(-u * 75) + sin(W * (150 - 340 * min(u, 0.2)) * u) * 0.9 * exp(-u * 42); r += exp(-u * 5.5); } d[i] = y + (b * 0.5 + c * 1.6) * r * 0.55; } }));
  if (!plain) {
    // Panzerkanone: peitschender Knall, tiefer Schlag, kurzes Rollen über die Ebene
    shots.cannon = [0, 1].map((k) => gen(2.2, (d, n, sr) => { let a = 0, b = 0, c = 0, p = 0; for (let i = 0; i < n; i++) { const t = i / sr, x = rnd(); a += (x - a) * 0.4; b += (x - b) * 0.05; c += (b - c) * 0.14; p += (34 + 90 * exp(-t * 26) + k * 5) / sr; d[i] = (x - a) * 1.3 * exp(-t * 90) + a * 1.7 * exp(-t * 34) + sin(W * p) * 1.2 * exp(-t * 6.5) + (b * 1.6 + c * 4.5) * exp(-t * 2.4) * (0.75 + 0.25 * sin(W * (3 + k) * t)); } }));
    // Hubschrauber: Schlag jedes Blatts (rund 19 je Sekunde), darüber Turbine
    loops.rotor = loop(4, (d, n, sr) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / sr, x = rnd(), u = (t * 19) % 1, h = exp(-u * 9); a += (x - a) * 0.16; b += (x - b) * 0.03; d[i] = sin(W * (74 - 34 * u) * u / 19 * 4) * h * 1.5 + a * h * 1.5 + b * 2.2 * (0.6 + 0.4 * h) + 0.05 * sin(W * 1180 * t) + 0.035 * sin(W * 1770 * t) + (x - a) * 0.03; } });
    // Panzer: Turbine und rasselnde Kette
    loops.tank = loop(4, (d, n, sr) => { let a = 0, b = 0, k = 0; for (let i = 0; i < n; i++) { const t = i / sr, x = rnd(), u = (t * 11) % 1; a += (x - a) * 0.2; b += (x - b) * 0.02; k = exp(-u * 16); d[i] = b * 5 * (0.8 + 0.2 * sin(W * 5.5 * t)) + sin(W * 41 * t) * 0.3 + k * (a * 1.3 + 0.25 * sin(W * 620 * t) + 0.18 * sin(W * 1130 * t)) + 0.04 * sin(W * 860 * t); } });
  }
  shots.crate = [0, 1].map((k) => gen(0.6, (d, n, sr) => { let a = 0, p = 0; const T = [0, 0.045 + k * 0.02, 0.11]; for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd() - a) * 0.08; p += (58 + 40 * exp(-t * 30)) / sr; let y = sin(W * p) * exp(-t * 12) + a * 2 * exp(-t * 10); T.forEach((s, j) => { const u = t - s; if (u > 0) y += (sin(W * (310 + j * 145) * u) + 0.6 * sin(W * (742 + j * 90) * u)) * 0.45 * exp(-u * 48); }); d[i] = y; } }));
  shots.chute = [0, 1].map(() => gen(0.45, (d, n, sr) => { let a = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd() - a) * 0.22; d[i] = a * (exp(-(((t - 0.05) / 0.025) ** 2)) * 1.6 + 0.5 * exp(-t * 9) * (0.6 + 0.4 * sin(W * 24 * t))); } }));

  let pd = -1, dop = 1, wait = [], clock = 0; const at = (p, cam) => { const e = cam.matrixWorld.elements, x = p[0] - cam.position.x, y = p[1] - cam.position.y, z = p[2] - cam.position.z, d = hypot(x, y, z) || 1; return { d, pan: clamp((x * e[0] + y * e[1] + z * e[2]) / d, -1, 1) }; };
  const far = (d, ref, end) => ref / max(ref, d) * clamp((end - d) / (end * 0.3), 0, 1);   // laute Quellen tragen weit
  const KIND = { boom: ['blast', 1.05, 70, 900, 1], flare: ['thud', 0.5, 40, 450, 1.1], land: ['crate', 0.7, 16, 260, 1], open: ['chute', 0.45, 45, 400, 1], gun: ['burst', 0.5, 26, 420, 1], mortar: ['blast', 0.62, 42, 650, 1.25], cannon: ['cannon', 0.8, 60, 900, 1], launch: ['chute', 0.7, 40, 500, 1.6] };
  return (show, cam, me, dt, inside) => {
    const q = cam && show?.ears?.(cam); if (!q) return; clock += dt; const cab = inside === 2;
    set('desert', (cab ? 0.02 : 0.05) * clamp(1.1 - me.speed / 45, 0.12, 1), 1, 9000, -0.25, out, 0.5);
    // Flugzeug: Ort zur Zeit des Abstrahlens, Tonhöhe aus der Annäherung
    if (q.plane) { const p = q.plane, a = at([p.x, p.y, p.z], cam), l = a.d / C, b = at([p.x - p.vx * l, p.y, p.z - p.vz * l], cam); if (pd > 0 && dt > 0) { const v = clamp((b.d - pd) / dt, -130, 130); dop += (C / (C + v) - dop) * min(1, dt * 5); } pd = b.d; set('plane', 0.62 * far(b.d, 115, 1000), dop, 7500 / (1 + b.d / 220), b.pan * 0.8, out, 0.12); } else { pd = -1; dop = 1; set('plane', 0, 1, 2000, 0, out, 0.5); }
    for (let i = 0; i < 3; i++) { const r = q.rockets[i], a = r && r.on ? at(r.p, cam) : null; set('rocket#' + i, a && r.on === 1 ? 0.6 * far(a.d, 38, 420) * min(1, r.t * 4) : 0, 1.25 - 0.32 * min(1, (r?.t || 0) / 2.1), a ? 12000 / (1 + a.d / 120) : 4000, a ? a.pan : 0, out, 0.05); set('flare#' + i, a && r.on === 2 && !r.big ? 0.34 * far(a.d, 14, 200) * clamp((14 - r.t) / 1.5, 0, 1) : 0, 1, a ? 13000 / (1 + a.d / 60) : 4000, a ? a.pan : 0, out, 0.1); }
    if (!plain) { const B = q.battle; for (let i = 0; i < 2; i++) { const h = B?.air[i], a = h ? at([h.x, h.y, h.z], cam) : null; if (a) { const v = clamp(((h.x - cam.position.x) * h.vx + (h.z - cam.position.z) * h.vz) / a.d, -60, 60); set('rotor#' + i, 0.6 * far(a.d, 42, 520), C / (C + v), 9000 / (1 + a.d / 130), a.pan * 0.85, out, 0.12); } else set('rotor#' + i, 0, 1, 2000, 0, out, 0.5); }
      let g = 0, x = 0, b = 1e9; for (const u of B?.tracks || []) { const a = at([u.x, u.y, u.z], cam), k = far(a.d, 20, 260); g += k * k; x += a.pan * k * k; b = min(b, a.d); } set('tank', 0.42 * min(1.2, Math.sqrt(g)), 0.94, 5200 / (1 + min(b, 400) / 70), g ? x / g * 0.8 : 0, out, 0.2); }
    // Knall und Aufschlag kommen erst an, wenn der Schall da ist
    for (const e of q.events.splice(0)) { const a = at(e.p, cam); wait.push({ k: e.k, p: e.p, t: clock + a.d / C }); }
    wait = wait.filter((e) => { if (e.t > clock) return true; const K = KIND[e.k], a = at(e.p, cam), g = K[1] * far(a.d, K[2], K[3]); shot(K[0], g, K[4], out, a.pan * 0.85, 15000 / (1 + a.d / 110)); if (e.k === 'boom' && a.d < 160) shot('thud', 0.55 * (1 - a.d / 160), 0.8, inn, 0, 300); return false; });
    // Sturm: schon vor der Front als fernes Tosen von hinten, mittendrin laut; Körner prasseln nur, wo Staub ist
    const s = q.storm, n = s ? s.near : 0, i = s ? s.in : 0; set('storm', 0.12 * n + 0.62 * i, 0.9 + 0.2 * i, 600 + 1500 * n + 6500 * i, s ? s.pan * (1 - i) * 0.8 : 0, out, 0.4); set('storm#b', 0.2 * i, 0.62, 260, 0, inn, 0.4); set('sand', i * (cab ? 0.17 : 0.1) * (0.5 + 0.5 * clamp(me.speed / 40, 0, 1)), 0.9 + 0.35 * clamp(me.speed / 60, 0, 1), cab ? 5200 : 12000, 0.1, inn, 0.25);
  };
}

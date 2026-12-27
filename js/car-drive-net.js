/* Car Drive Mehrspieler: Netz-Client für den WS-Dienst (drive_ws.py) – ohne DOM, ohne three.js.
 * Läuft im Browser (window.CarDriveNet) und in Node ≥ 22 (globales WebSocket; Rauchtest scripts/check_car_drive_mp.js).
 *
 *   CarDriveNet.connect({ url, ticket, onMessage(msg), onState(open bool), WebSocket? }) → net
 *       url = wss://<host>/drive-ws/<code>; die erste Nachricht ist {t: 'hello', ticket}. Bricht die Verbindung
 *       unerwartet ab, verbindet net bis zu 5× neu (gleiches Ticket); onMessage bekommt alle Server-Nachrichten.
 *   net.send(obj)                 beliebige Nachricht (join, leave …), still verworfen, wenn nicht verbunden
 *   net.sendState(st, force)      eigener Zustand {x, z, yaw, roll, pitch, steer, speed, prog, t, spin, vx, vz, r}, im Mittel
 *                                 30 Hz (fester Takt statt Mindestabstand, sonst wären es bei 60 Bildern/s nur ~23);
 *                                 trägt ts (Server-Uhr beim Senden) und pg (eigener Ping, ms) mit
 *   net.serverNow()               Server-Uhr (s) aus dem Ping mit der kürzesten Laufzeit der letzten 15 Pings; Korrekturen laufen
 *                                 weich ein (höchstens CLOCK_SLEW s je s), damit fremde Autos nicht rucken
 *   net.delay()                   Puffer (s), um den fremde Autos hinter der Server-Uhr gezeigt werden: passt sich dem
 *                                 gemessenen Netz-Zittern der anderen an (MIN_DELAY…MAX_DELAY, Start 0,1 s), je Bild aufrufen
 *   net.sample(id, at, T)         Fremdauto zum Server-Zeitpunkt `at` (Standard: serverNow() − delay()), interpoliert
 *                                 zwischen den gepufferten Zuständen. Fehlen Daten, fährt es bis EXT_MAX (3) s mit dem letzten
 *                                 Tempo weiter – mit Strecke T (CarRaceSim.track) entlang der Kurve und mit gleichem
 *                                 Seitenabstand, sonst geradeaus (höchstens 0,5 s). Kommen wieder Daten, wird der Versatz
 *                                 über SMOOTH s ausgeglichen statt zu springen. → {x, z, yaw, …, ts, lag (s ohne Daten)}
 *   net.predict(id, T)            Fremdauto auf JETZT (Server-Uhr) vorausgesagt: letzter Zustand + Tempo × Alter entlang
 *                                 der Strecke (höchstens PRED_MAX s, wie extrapolate), Sprünge bei neuen Zuständen über
 *                                 PRED_SMOOTH s ausgeglichen. Für Kontakte und die Anzeige in der Nähe – der Puffer
 *                                 (sample) zeigt die Vergangenheit, man würde sonst einen Geist rammen. → wie sample
 *   CarDriveNet.extrapolate(a, dt, T)  Zustand a um dt s weiter (entlang T, sonst geradeaus) → neuer Zustand. Richtung aus
 *                                 vx/vz (im Drift nicht die Blickrichtung), Quertempo und Drehrate r klingen ab (LAT_TAU, YAW_TAU)
 *   net.ping()                    eigener Ping {ms, jitter} (geglättet, alle 2 s gemessen) oder null
 *   net.peerPing(id)              Ping eines anderen Fahrers (ms, vom Server einmal pro Sekunde verteilt) oder null
 *   net.lag(id)                   wie lange (s) zum aktuellen Anzeigezeitpunkt schon Daten dieses Fahrers fehlen
 *   net.ids()                     IDs mit gepufferten Zuständen
 *   net.close()
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CarDriveNet = api;
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';
  var DELAY = 0.1, RATE = 1 / 30, KEEP = 60;
  var MIN_DELAY = 0.06, MAX_DELAY = 0.35, EXT_MAX = 3.0, SMOOTH = 0.3, PING_EVERY = 2000, PRED_MAX = 0.6, PRED_SMOOTH = 0.15;
  var CLOCK_SLEW = 0.03, CLOCK_SNAP = 0.25, CLOCK_N = 15, LAT_TAU = 0.3, YAW_TAU = 0.25;
  function nowS() { return (typeof performance !== 'undefined' && performance.timeOrigin ? performance.timeOrigin + performance.now() : Date.now()) / 1000; }
  function wrapAngle(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function rnd(v) { return typeof v === 'number' && isFinite(v) ? Math.round(v * 1000) / 1000 : undefined; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  // Felder eines Zustands im Server-Batch [id, ts, x, z, yaw, roll, pitch, steer, speed, prog, spin, vx, vz, r]
  var F = ['x', 'z', 'yaw', 'roll', 'pitch', 'steer', 'speed', 'prog', 'spin', 'vx', 'vz', 'r'];

  // Zustand a um dt s weiterfahren: entlang der Strecke T (Tempo längs, Seitenabstand läuft mit dem Quertempo mit),
  // sonst geradeaus in Fahrtrichtung. Ohne vx/vz (alter Stand) gilt Blickrichtung × Tempo.
  function extrapolate(a, dt, T) {
    var o = {}, v = Math.max(0, a.speed || 0);
    F.forEach(function (f) { o[f] = a[f]; });
    if (o.vx == null || o.vz == null) { o.vx = Math.cos(a.yaw) * v; o.vz = -Math.sin(a.yaw) * v; }
    if (!(dt > 0)) return o;
    var r = a.r || 0, turn = YAW_TAU * (1 - Math.exp(-dt / YAW_TAU));
    if (T && T.at) {
      var A = T.at(a.prog), side = (a.x - A.x) * A.nx + (a.z - A.z) * A.nz;
      var cy = Math.cos(A.yaw), sy = Math.sin(A.yaw), vs = o.vx * cy - o.vz * sy, vd = o.vx * A.nx + o.vz * A.nz;
      // außen ist der Weg länger als auf der Mittellinie, innen kürzer
      var rate = vs / Math.max(0.3, 1 - (A.curv || 0) * side), B = T.at(a.prog + rate * dt);
      var side2 = side + vd * LAT_TAU * (1 - Math.exp(-dt / LAT_TAU)), dy = wrapAngle(B.yaw - A.yaw);
      o.x = B.x + B.nx * side2; o.z = B.z + B.nz * side2; o.prog = a.prog + rate * dt;
      o.yaw = a.yaw + dy + (r - dy / dt) * turn;       // Drehrate über die der Strecke hinaus klingt ab
      var c = Math.cos(dy), n = Math.sin(dy), vx = o.vx;
      o.vx = vx * c + o.vz * n; o.vz = o.vz * c - vx * n;
    } else {
      o.x += o.vx * dt; o.z += o.vz * dt; o.prog += v * dt; o.yaw = a.yaw + r * turn;
    }
    return o;
  }

  function connect(opts) {
    var WS = opts.WebSocket || (typeof WebSocket !== 'undefined' ? WebSocket : null);
    var ws = null, open = false, closed = false, tries = 0, nextSend = 0, offset = 0, offTo = 0, offAt = 0, clock = [], pingT = null;
    var buf = {}, jt = {}, vis = {}, peer = {}, pv = {};
    var rttS = null, jit = 0, dly = DELAY, dlyAt = 0, tgt = DELAY, tgtAt = 0;
    // Puffer-Ziel: je Fahrer Paketabstand + Streuung der Ankunftsverspätung (90 %-Wert − kleinster Wert)
    function target(now) {
      var best = 0;
      Object.keys(jt).forEach(function (id) {
        var j = jt[id];
        if (now - j.at > 3 || j.L.length < 5) return;
        var L = j.L.slice().sort(function (a, b) { return a - b; });
        best = Math.max(best, j.gap + (L[Math.floor(L.length * 0.9)] - L[0]) + 0.015);
      });
      return best > 0 ? Math.max(MIN_DELAY, Math.min(MAX_DELAY, best)) : DELAY;
    }
    var net = {
      send: function (o) { if (open && ws) try { ws.send(JSON.stringify(o)); } catch (e) { /* weg */ } },
      sendState: function (st, force) {
        var t = nowS();
        // fester Takt mit 4 ms Spielraum: nextSend rückt um RATE weiter, der Schnitt bleibt 30 Hz bei jeder Bildrate
        if (!force && t < nextSend - 0.004) return false;
        nextSend = Math.max(nextSend + RATE, t);
        // Rennzeit heißt im Protokoll rt (t ist der Nachrichtentyp)
        net.send({ t: 's', x: st.x, z: st.z, yaw: st.yaw, roll: st.roll, pitch: st.pitch, steer: st.steer,
          speed: st.speed, prog: st.prog, spin: st.spin, vx: rnd(st.vx), vz: rnd(st.vz), r: rnd(st.r), rt: st.t, ts: Math.round(net.serverNow() * 1000) / 1000,
          pg: rttS != null ? Math.round(rttS * 1000) : undefined });
        return true;
      },
      serverNow: function () {
        var t = nowS(), d = offTo - offset;
        if (d) { var m = CLOCK_SLEW * Math.max(0, t - offAt); offset += Math.max(-m, Math.min(m, d)); }
        offAt = t;
        return t + offset;
      },
      delay: function () {
        var t = nowS();
        if (t - tgtAt > 0.25) { tgt = target(t); tgtAt = t; }
        var dt = dlyAt ? Math.min(0.2, t - dlyAt) : 0;
        dlyAt = t;
        // schnell vergrößern (sonst läuft der Puffer leer), langsam verkleinern
        dly += (tgt - dly) * Math.min(1, dt * (tgt > dly ? 3 : 0.5));
        return dly;
      },
      sample: function (id, at, T) {
        var b = buf[id];
        if (!b || !b.length) return null;
        if (at == null) at = net.serverNow() - net.delay();
        var i = b.length - 1;
        while (i > 0 && b[i].ts > at) i--;
        var a = b[i], c = b[i + 1], o = {}, ext = 0;
        if (c && c.ts > a.ts && at >= a.ts) {
          var k = Math.min(1, (at - a.ts) / (c.ts - a.ts));
          F.forEach(function (f) { o[f] = f === 'yaw' || f === 'spin' ? a[f] + wrapAngle(c[f] - a[f]) * k : lerp(a[f], c[f], k); });
        } else {
          // nach dem letzten Zustand: mit dem letzten Tempo weiterfahren (entlang der Strecke), dann stehen lassen
          ext = Math.max(0, at - a.ts);
          o = extrapolate(a, Math.min(T && T.at ? EXT_MAX : 0.5, ext), T);
        }
        // weicher Ausgleich: Ende des Weiterfahrens oder neuer Stand mitten drin → Versatz über SMOOTH s abbauen
        var w = vis[id];
        if (w && w.ext && (!ext || w.base !== a.ts)) {
          var cx = w.x - o.x, cz = w.z - o.z;
          if (cx * cx + cz * cz < 225) { w.cx = cx; w.cz = cz; w.cy = wrapAngle(w.yaw - o.yaw); w.cAt = at; }
          else w.cAt = null;
        }
        if (!w) w = vis[id] = { cAt: null };
        if (w.cAt != null) {
          var q = 1 - (at - w.cAt) / SMOOTH;
          if (q <= 0) w.cAt = null;
          else { q = Math.min(1, q); o.x += w.cx * q; o.z += w.cz * q; o.yaw += w.cy * q; }
        }
        w.ext = ext > 0; w.base = a.ts; w.x = o.x; w.z = o.z; w.yaw = o.yaw;
        o.ts = a.ts; o.lag = ext;
        return o;
      },
      predict: function (id, T) {
        var b = buf[id];
        if (!b || !b.length) return null;
        var a = b[b.length - 1], now = net.serverNow(), age = Math.max(0, now - a.ts);
        var o = extrapolate(a, Math.min(PRED_MAX, age), T), w = pv[id], t = nowS();
        // neuer Zustand: Versatz zur alten Voraussage über PRED_SMOOTH s abbauen (kein Ruck im Kontakt)
        if (w && w.base !== a.ts) {
          var cx = w.x - o.x, cz = w.z - o.z;
          if (cx * cx + cz * cz < 25) { w.cx = cx; w.cz = cz; w.cy = wrapAngle(w.yaw - o.yaw); w.cAt = t; } else w.cAt = null;
        }
        if (!w) w = pv[id] = { cAt: null };
        if (w.cAt != null) {
          var q = 1 - (t - w.cAt) / PRED_SMOOTH;
          if (q <= 0) w.cAt = null; else { o.x += w.cx * q; o.z += w.cz * q; o.yaw += w.cy * q; }
        }
        w.base = a.ts; w.x = o.x; w.z = o.z; w.yaw = o.yaw;
        o.ts = a.ts; o.lag = age;
        return o;
      },
      ping: function () { return rttS == null ? null : { ms: Math.round(rttS * 1000), jitter: Math.round(jit * 1000) }; },
      peerPing: function (id) { var v = peer[id]; return v == null ? null : v; },
      lag: function (id) {
        var b = buf[id];
        return b && b.length ? Math.max(0, net.serverNow() - dly - b[b.length - 1].ts) : 0;
      },
      ids: function () { return Object.keys(buf); },
      forget: function (id) { delete buf[id]; delete jt[id]; delete vis[id]; delete pv[id]; },
      close: function () { closed = true; if (pingT) clearInterval(pingT); try { if (ws) ws.close(); } catch (e) { /* */ } },
      isOpen: function () { return open; }
    };
    function ping() { net.send({ t: 'ping', c: nowS(), pg: rttS != null ? Math.round(rttS * 1000) : undefined }); }
    function onMsg(ev) {
      var m;
      try { m = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data)); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'pong' && typeof m.c === 'number') {
        var t = nowS(), rtt = t - m.c;
        if (rtt >= 0 && rtt < 10 && typeof m.s === 'number') {
          clock.push({ rtt: rtt, off: m.s - (m.c + rtt / 2) }); if (clock.length > CLOCK_N) clock.shift();
          net.serverNow();     // bisherige Korrektur bis jetzt anrechnen
          offTo = clock.reduce(function (a, b) { return b.rtt < a.rtt ? b : a; }).off;
          // die ersten Pings und grobe Abweichungen sofort, danach weich
          if (clock.length <= 5 || Math.abs(offTo - offset) > CLOCK_SNAP) offset = offTo;
        }
        if (rtt >= 0 && rtt < 10) {
          if (rttS == null) rttS = rtt;
          else { jit += (Math.abs(rtt - rttS) - jit) * 0.25; rttS += (rtt - rttS) * 0.25; }
        }
        return;
      }
      if (m.t === 'welcome' && typeof m.now === 'number' && !clock.length) offset = offTo = m.now - nowS();
      if (m.t === 'S' && Array.isArray(m.d)) {
        var arr = net.serverNow(), live = !m.pg;     // mit pg = volle Liste (1 Hz), nicht für die Zitter-Messung
        m.d.forEach(function (r) {
          if (!Array.isArray(r) || r.length < 11) return;
          var id = String(r[0]), b = buf[id] || (buf[id] = []), ts = +r[1];
          if (b.length && b[b.length - 1].ts >= ts) return;      // unverändert
          var s = { ts: ts }, prev = b.length ? b[b.length - 1].ts : null;
          F.forEach(function (f, i) { s[f] = +r[i + 2] || 0; });
          if (r.length < 14) { s.vx = Math.cos(s.yaw) * s.speed; s.vz = -Math.sin(s.yaw) * s.speed; }   // alter Dienst
          b.push(s); if (b.length > KEEP) b.shift();
          if (!live) return;
          var j = jt[id] || (jt[id] = { L: [], gap: RATE, at: 0 });
          j.L.push(arr - ts); if (j.L.length > 60) j.L.shift();
          if (prev != null) j.gap += (Math.max(0, Math.min(0.5, ts - prev)) - j.gap) * 0.1;
          j.at = nowS();
        });
        if (m.pg && typeof m.pg === 'object') peer = m.pg;
      }
      if (m.t === 'phase' && m.phase === 'countdown') { buf = {}; jt = {}; vis = {}; pv = {}; }
      if (opts.onMessage) opts.onMessage(m);
    }
    function start() {
      if (!WS) { if (opts.onMessage) opts.onMessage({ t: 'error', msg: 'WebSocket is not available' }); return; }
      ws = new WS(opts.url);
      ws.onopen = function () {
        open = true; tries = 0;
        ws.send(JSON.stringify({ t: 'hello', ticket: opts.ticket }));
        clock = []; nextSend = 0;
        [0, 150, 300, 600, 1000].forEach(function (d) { setTimeout(ping, d + 50); });
        if (pingT) clearInterval(pingT);
        pingT = setInterval(ping, PING_EVERY);
        if (opts.onState) opts.onState(true);
      };
      ws.onmessage = onMsg;
      ws.onclose = function (ev) {
        open = false;
        if (pingT) { clearInterval(pingT); pingT = null; }
        if (opts.onState) opts.onState(false, ev && ev.code);
        // 4000+ = vom Server bewusst beendet (Raum zu, Ticket ungültig …): nicht neu verbinden
        if (closed || (ev && ev.code >= 4000) || tries >= 5) { if (opts.onMessage && !closed) opts.onMessage({ t: 'gone', code: ev && ev.code }); return; }
        tries++;
        setTimeout(function () { if (!closed) start(); }, 1500 * tries);
      };
      ws.onerror = function () { /* onclose folgt */ };
    }
    start();
    return net;
  }

  return { connect: connect, extrapolate: extrapolate, PRED_MAX: PRED_MAX, DELAY: DELAY, RATE: RATE, MIN_DELAY: MIN_DELAY, MAX_DELAY: MAX_DELAY, EXT_MAX: EXT_MAX };
});

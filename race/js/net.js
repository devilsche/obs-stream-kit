/* Race – Mehrspieler: Verbindung zum Dienst (race_ws.py), gemeinsame Uhr, Binärformat, Vorhersage. Ohne DOM und three.js, läuft auch in Node.
 *
 *   const net = connect({ url, ticket, onText(msg), onStates(ts, [Datensatz]), onLink('open' | 'retry' | 'lost'), hello? })
 *     net.send(obj) · net.states(ts, liste)   Text bzw. Fahrzustände senden
 *     net.now()                               Server-Uhr in s (kürzeste Laufzeit der letzten Pings, Korrekturen laufen weich ein)
 *     net.rtt                                 Ping in s oder null
 *   pack(ts, liste) / unpack(puffer)          Gegenstück zu race_srv/wire.py
 *   createTrack()                             Zustände eines Fremdautos: push(ts, rec), at(t, out) – zwischen zwei Meldungen kubisch
 *                                             (Hermite), danach Totrechnung mit Tempo, Beschleunigung und Kurvenradius
 */
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = (a) => a - TAU * Math.round(a / TAU);
export const RATE = 1 / 30, HEAD = 10, REC = 46, EXT = 0.45;   // EXT: länger blind weiterrechnen lohnt nicht, dann fährt die KI

/* ---------- Binärformat ---------- */
const i16 = (v) => clamp(Math.round(v), -32767, 32767), i8 = (v) => clamp(Math.round(v), -127, 127), u8 = (v) => clamp(Math.round(v), 0, 255);
export function pack(ts, list) {
  const b = new ArrayBuffer(HEAD + REC * list.length), d = new DataView(b); d.setUint8(0, 1); d.setUint8(1, list.length); d.setFloat64(2, ts, true); let o = HEAD;
  for (const r of list) {
    d.setUint8(o, r.slot); d.setUint8(o + 1, (r.resets & 3) | (r.held ? 4 : 0) | (r.hand ? 8 : 0) | (r.air ? 16 : 0) | (r.rev ? 32 : 0) | (r.wreck ? 64 : 0) | (r.horn ? 128 : 0));
    d.setFloat32(o + 2, r.x, true); d.setFloat32(o + 6, r.y, true); d.setFloat32(o + 10, r.z, true);
    [r.qx, r.qy, r.qz, r.qw].forEach((v, n) => d.setInt16(o + 14 + n * 2, i16(v * 32767), true)); [r.vx, r.vy, r.vz].forEach((v, n) => d.setInt16(o + 22 + n * 2, i16(v * 100), true));
    [r.wx, r.wy, r.wz].forEach((v, n) => d.setInt16(o + 28 + n * 2, i16(v * 1000), true)); d.setInt16(o + 34, i16(r.ax * 100), true); d.setInt16(o + 36, i16(r.az * 100), true);
    d.setInt8(o + 38, i8(r.wheel * 204)); d.setInt8(o + 39, i8(r.steer * 127)); d.setUint8(o + 40, u8(r.throttle * 255)); d.setUint8(o + 41, u8(r.brake * 255));
    d.setUint8(o + 42, u8(r.rpm * 255)); d.setInt8(o + 43, r.gear); d.setUint8(o + 44, u8(r.damage * 255)); d.setUint8(o + 45, r.lost); o += REC;
  }
  return b;
}
export function unpack(buf) {
  const d = new DataView(buf), n = buf.byteLength > HEAD ? d.getUint8(1) : 0, out = []; if (!n || buf.byteLength !== HEAD + n * REC) return null; let o = HEAD;
  for (let k = 0; k < n; k++, o += REC) {
    const f = d.getUint8(o + 1), s = (p, m) => d.getInt16(o + p, true) / m; let q = [s(14, 32767), s(16, 32767), s(18, 32767), s(20, 32767)]; const l = Math.hypot(...q); q = l > 0.5 ? q.map((v) => v / l) : [0, 0, 0, 1];
    out.push({ slot: d.getUint8(o), resets: f & 3, held: !!(f & 4), hand: f & 8 ? 1 : 0, air: !!(f & 16), rev: !!(f & 32), wreck: !!(f & 64), horn: !!(f & 128), x: d.getFloat32(o + 2, true), y: d.getFloat32(o + 6, true), z: d.getFloat32(o + 10, true),
      qx: q[0], qy: q[1], qz: q[2], qw: q[3], vx: s(22, 100), vy: s(24, 100), vz: s(26, 100), wx: s(28, 1000), wy: s(30, 1000), wz: s(32, 1000), ax: s(34, 100), az: s(36, 100),
      wheel: d.getInt8(o + 38) / 204, steer: d.getInt8(o + 39) / 127, throttle: d.getUint8(o + 40) / 255, brake: d.getUint8(o + 41) / 255, rpm: d.getUint8(o + 42) / 255, gear: d.getInt8(o + 43), damage: d.getUint8(o + 44) / 255, lost: d.getUint8(o + 45) });
  }
  return { ts: d.getFloat64(2, true), list: out };
}

/* ---------- Vorhersage ---------- */
export const yawOf = (r) => Math.atan2(2 * (r.qx * r.qz + r.qw * r.qy), 1 - 2 * (r.qx * r.qx + r.qy * r.qy));
// Zustand r um t Sekunden weiterrechnen: Kreisbogen mit gleichbleibender Längs- und Querbeschleunigung; wer bremst, bleibt stehen
export function dead(r, t, o) {
  let x = r.x, z = r.z, v = Math.hypot(r.vx, r.vz), th = v > 0.3 ? Math.atan2(r.vx, r.vz) : 0; const yaw = yawOf(r);
  const al = v > 0.3 ? (r.vx * r.ax + r.vz * r.az) / v : 0, om = v > 4 ? clamp((r.vz * r.ax - r.vx * r.az) / (v * v), -1.6, 1.6) : 0, n = Math.max(1, Math.ceil(t / 0.03)), h = t / n;
  for (let k = 0; k < n; k++) { const a = Math.exp(-(k + 0.5) * h / 0.35) * al, vm = Math.max(0, v + a * h / 2), tm = th + om * h / 2; x += Math.sin(tm) * vm * h; z += Math.cos(tm) * vm * h; v = Math.max(0, v + a * h); th += om * h; }
  o.x = x; o.z = z; o.y = r.y + r.vy * Math.min(t, 0.1); o.vx = Math.sin(th) * v; o.vz = Math.cos(th) * v; o.vy = r.vy; o.wy = om + (r.wy - om) * Math.exp(-t / 0.3); o.yaw = yaw + om * t + (r.wy - om) * 0.3 * (1 - Math.exp(-t / 0.3)); return o;
}
function hermite(a, b, t, o) {
  const h = b.ts - a.ts, u = (t - a.ts) / h, u2 = u * u, u3 = u2 * u, p = (k, v) => (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * h * a[v] + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * b[v], m = (k) => a[k] + (b[k] - a[k]) * u;
  o.x = p('x', 'vx'); o.y = p('y', 'vy'); o.z = p('z', 'vz'); o.vx = m('vx'); o.vy = m('vy'); o.vz = m('vz'); o.wy = m('wy'); const ya = yawOf(a); o.yaw = ya + wrap(yawOf(b) - ya) * u; return o;
}
export function createTrack() {
  const B = [];
  return {
    get last() { return B[B.length - 1] || null; }, size: () => B.length, clear() { B.length = 0; },
    push(ts, r) { const l = B[B.length - 1]; if (l && ts <= l.ts) return false; r.ts = ts; B.push(r); if (B.length > 24) B.shift(); return true; },
    // → o mit x y z vx vy vz yaw wy und age (s seit der letzten Meldung, negativ = zwischen zwei Meldungen) oder null
    at(t, o) {
      const l = B[B.length - 1]; if (!l) return null; o.age = t - l.ts; o.rec = l; if (t >= l.ts) return dead(l, Math.min(o.age, EXT), o);
      for (let i = B.length - 2; i >= 0; i--) if (B[i].ts <= t) { const a = B[i], b = B[i + 1]; o.rec = a; if (a.resets !== b.resets || b.ts - a.ts > 0.6) return dead(a, Math.min(t - a.ts, EXT), o); return hermite(a, b, t, o); }
      o.rec = B[0]; return dead(B[0], 0, o);
    }
  };
}

/* ---------- Verbindung ---------- */
const mono = () => (performance.timeOrigin + performance.now()) / 1000;
export function connect(opt) {
  const WS = opt.WebSocket || globalThis.WebSocket; let ws = null, open = false, over = false, tries = 0, off = 0, goal = 0, at = 0, pings = [], timer = null, rtt = null;
  const net = {
    get rtt() { return rtt; }, get open() { return open; },
    send(o) { if (open) ws.send(JSON.stringify(o)); return open; }, states(ts, list) { if (open && list.length) ws.send(pack(ts, list)); },
    now() { const t = mono(), m = 0.02 * Math.max(0, t - at); off += clamp(goal - off, -m, m); at = t; return t + off; },
    close() { over = true; clearInterval(timer); if (ws) ws.close(); }
  };
  const ping = () => net.send({ t: 'ping', c: mono(), rtt: rtt === null ? undefined : Math.round(rtt * 1000) });
  function text(m) {
    if (m.t === 'welcome' && !pings.length) { off = goal = m.now - mono(); }
    if (m.t === 'pong') {
      const t = mono(), d = t - m.c; if (!(d >= 0 && d < 10)) return; pings.push({ d, off: m.s - (m.c + d / 2) }); if (pings.length > 15) pings.shift(); rtt = rtt === null ? d : rtt + (d - rtt) * 0.25;
      net.now(); goal = pings.reduce((a, b) => (b.d < a.d ? b : a)).off; if (pings.length <= 5 || Math.abs(goal - off) > 0.25) off = goal; return;
    }
    opt.onText(m);
  }
  function start() {
    ws = new WS(opt.url); ws.binaryType = 'arraybuffer';
    ws.onopen = () => { open = true; pings = []; ws.send(JSON.stringify({ t: 'hello', ticket: opt.ticket, ...opt.hello })); [30, 160, 300, 500, 800].forEach((d) => setTimeout(ping, d)); clearInterval(timer); timer = setInterval(ping, 2000); if (opt.onLink) opt.onLink('open'); };
    ws.onmessage = (e) => { tries = 0; if (typeof e.data === 'string') { let m; try { m = JSON.parse(e.data); } catch { return; } text(m); } else { const u = unpack(e.data); if (u) opt.onStates(u.ts, u.list); } };
    // Codes ab 4000 hat der Dienst bewusst gesetzt (Raum zu, Anmeldung abgelaufen): dann nicht neu verbinden
    ws.onclose = (e) => { open = false; clearInterval(timer); if (over) return; if (e.code >= 4000 || tries >= 12) { over = true; if (opt.onLink) opt.onLink('lost', e.code); return; } tries++; if (opt.onLink) opt.onLink('retry', tries); setTimeout(() => { if (!over) start(); }, Math.min(4000, 400 * tries)); };
    ws.onerror = () => { /* onclose folgt */ };
  }
  start(); return net;
}

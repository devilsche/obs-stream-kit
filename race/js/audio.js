/* Race – Ton: Motoren (js/car-engine-audio.js, berechneter Klang) mit Drehzahl und Last direkt aus der Physik. */
const KEY = { m3: '1990-bmw-m3-sport-evolution', sf90: '2023-ferrari-sf90-xx-stradal' };
export function createAudio(vol) {
  const S = window.CarRaceSound && window.CarRaceSound.create({ enabled: true, volume: vol }); if (!S) return null;
  // echte Aufnahmen für Schläge, Reifen, Kies und Wind (js/car-drive-sounds.js) statt der erzeugten Geräusche
  if (window.CarDriveSounds) window.CarDriveSounds.create(S);
  let E = null; try { E = window.CarEngineAudio.create(S, { synth: true }); } catch (e) { console.warn('Motorklang aus:', e); }
  const V = new Map(); S.setVolume(vol); let lastHit = 0;
  return {
    resume: () => S.resume(), volume: (v) => S.setVolume(v), beep: () => S.beep(), go: () => S.go(), lap: (b) => S.jingle(b),
    cars(cars, me, cam, dt) {
      if (E) for (const c of cars) {
        let v = V.get(c); if (!v) { v = E.voice(c.spec.engine, { gain: c === me ? 0.85 : 0.6, seed: KEY[c.kind] || c.kind, lite: c !== me }); V.set(c, v); if (!v) continue; }
        const s = c.cur, dx = s.x - cam.position.x, dy = s.y - cam.position.y, dz = s.z - cam.position.z, d = Math.hypot(dx, dy, dz) || 1, e = cam.matrixWorld.elements, o = { speed: Math.abs(c.fwd) / 90, throttle: c.gas, rpm: c.rpm, load: c.gas * c.tc, on: !(c.dmg.wreck && c.wreckT > 0.4) };
        if (c !== me) { o.dist = d; o.ref = 7; o.pan = Math.max(-0.9, Math.min(0.9, (dx * e[0] + dy * e[1] + dz * e[2]) / d)); o.radial = -((s.vx - me.cur.vx) * dx + (s.vz - me.cur.vz) * dz) / d; } v.update(dt, o);
      }
      const sl = Math.max(...me.slip), road = me.surf.filter((x) => x < 2).length / 4, k = me.surf.filter((x) => x === 1).length / 4;
      S.skid(me.air ? 0 : Math.min(1, Math.max(0, sl - 0.2) * 0.9 + Math.max(...me.slide) * 0.9) * road); S.rumble(me.air ? 0 : Math.min(1, ((1 - road) + k * 0.8) * me.speed / 22), me.surf.includes(3) ? 'gravel' : 'grass'); S.wind(me.speed / 85); S.tyres(me.air ? 0 : me.speed / 85 * road);
    },
    hit(v, slide) { const t = performance.now(); if (v > 0.8 && v < 2.2 && t - lastHit > 160) { S.crash(Math.min(0.25, v / 11)); lastHit = t; } S.scrape(Math.min(1, slide / 30)); }, quiet: () => S.scrape(0),
    // Treffer mit Schaden: Stärke nach verlorenem Tempo, fremde Unfälle leiser mit der Entfernung
    crash(h, d, mine) { const t = performance.now(), k = Math.min(1, h.dv / 13) / (1 + d * 0.07); if (k < 0.04 || (!mine && t - lastHit < 90)) return; lastHit = t; S.crash(Math.max(0.1, k)); if (mine && h.dv > 9 && S.thud) S.thud(true, h.dv); },
    stop() { V.forEach((v) => v && v.stop()); V.clear(); S.silence(); [S.skid, S.rumble, S.wind, S.tyres, S.scrape].forEach((f) => f(0)); }, ctx: S.ctx, count: () => V.size, out: S.out
  };
}

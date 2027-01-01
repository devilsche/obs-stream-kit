/* Race – misst, wie schnell die KI jedes Auto auf Hard wirklich fährt, geteilt durch die gerechnete Runde (ai.js lapTime): zweite fliegende Runde, allein.
 *   node scripts/build_race_pace.mjs [auto,auto … | all] [Ende]     alle Autos auf allen Strecken, trocken und bei Regen (rund 8 Minuten auf 9 Kernen), oder nur die genannten und nur Strecken, deren Kennung so endet (-rain); schreibt race/js/ai-pace.js
 * Nach Änderungen an Physik, Fahrdaten oder KI neu ausführen: Im Einzelrennen stellen match() und level() die Gegner damit auf die Bestzeit des Spielers ein. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFile } from 'node:child_process';
const ROOT = path.resolve(path.dirname(process.argv[1]), '..'), B = ROOT + '/race', { SPECS } = await import(B + '/js/specs.js'), TRACKS = Object.keys((await import(B + '/js/track.js')).TRACKS), glb = (id) => `${ROOT}/data/race/${id}.glb`;
if (process.argv[2] === '-run') {
  const [, , , t, ids] = process.argv, { build } = await import(B + '/js/track.js'), { createWorld, DT } = await import(B + '/js/physics.js'), A = await import(B + '/js/ai.js'), init = (await import(B + '/vendor/jolt-physics.wasm.js')).default, bin = readFileSync(B + '/vendor/jolt-physics.wasm.wasm'), T = build(t);
  for (const id of ids.split(',')) {
    const b = readFileSync(glb(id)), dims = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))).scenes[0].extras, W = createWorld(await init({ wasmBinary: bin }), T), c = W.add(SPECS[id], dims, { i: T.N - 20, q: 0 }), drive = A.createDriver(T, c, 1, 1); let last = c.loc.s, n = 0, t0 = 0, lap = 0;
    for (let x = 0; x < 0.5; x += DT) W.tick(); c.held = false; for (let x = 0; x < 500; x += DT) { drive(DT, W.cars); W.tick(); if (last > T.length * 0.9 && c.loc.s < 99) { if (++n === 3) { lap = x - t0; break; } t0 = x; } last = c.loc.s; } console.log(t, id, (lap / A.lapTime(T, SPECS[id])).toFixed(3));
  }
} else {
  const file = B + '/js/ai-pace.js', { PACE } = await import(file).catch(() => ({ PACE: {} })), ids = (process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : Object.keys(SPECS)).filter((id) => existsSync(glb(id))), jobs = TRACKS.filter((t) => !process.argv[3] || t.endsWith(process.argv[3])).flatMap((t) => Array.from({ length: Math.ceil(ids.length / 8) }, (_, k) => [t, ids.slice(k * 8, k * 8 + 8).join()])), out = { ...PACE };
  for (const id of ids) out[id] = TRACKS.map((_, k) => PACE[id]?.[k] || 1);
  await Promise.all(Array.from({ length: Math.max(1, os.cpus().length - 3) }, async () => { while (jobs.length) { const j = jobs.shift(); await new Promise((ok, no) => execFile(process.execPath, [process.argv[1], '-run', ...j], (e, txt) => { if (e) return no(e); for (const l of txt.trim().split('\n')) { const [t, id, r] = l.split(' '); if (+r > 0.8) out[id][TRACKS.indexOf(t)] = +r; else console.log('keine Runde:', l); } ok(); })); } }));
  writeFileSync(file, `/* Race – Runde der KI auf Hard, geteilt durch die gerechnete, je Auto auf ${TRACKS.join(', ')}. Geschrieben von scripts/build_race_pace.mjs, nicht von Hand ändern. */\nexport const TRACKS = ${JSON.stringify(TRACKS)};\nexport const PACE = {\n${Object.keys(out).filter((id) => SPECS[id]).map((id) => `  ${id}: ${JSON.stringify(out[id])}`).join(',\n')}\n};\n`); console.log(ids.length, 'Autos geschrieben');
}

/* Race – nimmt die Streckenflüge für das Menü auf (race/js/trackpick.js): je Strecke drei kurze Flüge, 1280×720, dazu ein Standbild.
 *   python3 scripts/race_dev.py 8097 &   node scripts/build_race_clips.mjs http://127.0.0.1:8097/ [Strecke …]
 * Ergebnis: data/race/track-<id>.avif (bewegtes Bild) und .webp (nicht im Repo, wie die Modelle). Braucht google-chrome und ffmpeg. Nach Umbauten an einer Strecke neu laufen lassen. */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { TRACKS } from '../race/js/track.js';
const [base, ...want] = process.argv.slice(2), out = new URL('../data/race/', import.meta.url).pathname, FPS = 24, CRF = '48', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
if (!base) { console.log('Adresse des Testservers fehlt'); process.exit(1); }
// [Beginn in m, Höhe über der Fahrbahn, Tempo in m/s, Versatz zur Seite, Sekunden]
const FLY = { forest: [[3600, 7, 42, 0, 3], [860, 5, 34, 2, 3], [2250, 12, 38, 0, 3]], coast: [[0.02, 7, 42, 0, 3], [0.34, 9, 38, 2, 3], [0.66, 12, 40, 0, 3]], dustline: [[0.02, 6, 40, 0, 3], [0.36, 8, 38, 2, 3], [0.7, 11, 42, 0, 3]], ridge: [[500, 8, 34, 2, 3], [1480, 12, 34, 0, 3], [2700, 14, 38, 0, 3]] };
const ff = (args, pipe) => new Promise((ok, no) => { const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: [pipe ? 'pipe' : 'ignore', 'inherit', 'inherit'] }); p.on('exit', (c) => (c ? no(new Error('ffmpeg ' + c)) : ok())); if (pipe) pipe(p.stdin); });
for (const id of want.length ? want : Object.keys(TRACKS)) {
  const dir = mkdtempSync(tmpdir() + '/race-clip-'), port = 9970 + Object.keys(TRACKS).indexOf(id);
  const ch = spawn('google-chrome', ['--headless=new', '--mute-audio', '--use-angle=gl-egl', '--ignore-gpu-blocklist', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  try {
    let t; for (let i = 0; i < 80 && !t; i++) { await sleep(150); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page'); } catch { /* startet noch */ } }
    const ws = new WebSocket(t.webSocketDebuggerUrl), wait = {}; let n = 0; await new Promise((r) => { ws.onopen = r; }); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (wait[d.id]) { wait[d.id](d.result); delete wait[d.id]; } };
    const send = (method, params = {}) => new Promise((r) => { wait[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); }), ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'Fehler im Spiel'); return r.result.value; };
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }); await send('Page.navigate', { url: `${base}?auto&gfx=high&track=${id}` });
    for (let i = 0; ; i++) { await sleep(300); if (await ev("!!window.__race && __race.state === 'menu' && !!__race.stage && document.getElementById('wait').hidden").catch(() => false)) break; if (i > 300) throw new Error('Spiel lädt nicht'); }
    await ev(`(() => { const r = __race, T = r.game.T, W = r.world, c = r.cam, s = document.createElement('canvas'), x = s.getContext('2d'), V = r.THREE.Vector3; s.width = 1280; s.height = 720; r.skip(true); r.stage.root.visible = false;
      const at = (m, h, q) => { const u = ((m % T.length) + T.length) % T.length / T.ds, i = Math.floor(u) % T.N, j = (i + 1) % T.N, f = u - Math.floor(u), L = (A) => A[i] + (A[j] - A[i]) * f; return new V(L(T.X) - L(T.TZ) * q, L(T.Y) + h, L(T.Z) + L(T.TX) * q); };
      const soft = (m, h, q) => { const p = new V(); for (let k = -4; k <= 4; k++) p.add(at(m + k * 5, h, q)); return p.multiplyScalar(1 / 9); };
      window.__shot = (m, h, q, cut) => { c.position.copy(soft(m, h, q)); c.up.set(0, 1, 0); c.lookAt(soft(m + 48, h * 0.25 + 1, 0)); c.fov = 58; c.near = 0.12; c.updateProjectionMatrix(); c.updateMatrixWorld(true); if (cut) r.post.cut(); for (let k = cut ? 3 : 1; k--;) { W.update(1 / ${FPS}, c, c.position); r.post.render(W.scene, c, [], 1 / ${FPS}, 0); } x.drawImage(r.R.domElement, 0, 0, 1280, 720); return s.toDataURL('image/jpeg', 0.93).slice(23); }; return T.length; })()`);
    const len = await ev('__race.game.T.length'), film = `${out}track-${id}.avif`, raw = dir + '/raw.mkv';
    await ff(['-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c', 'copy', raw], async (to) => {
      for (const [a, h, v, q, sec] of FLY[TRACKS[id].base || id]) for (let k = 0; k < sec * FPS; k++) to.write(Buffer.from(await ev(`__shot(${(a < 1 ? a * len : a) + v * k / FPS}, ${h}, ${q}, ${k === 0})`), 'base64')); to.end(); });
    await Promise.all([ff(['-i', raw, '-vf', 'hqdn3d=2', '-c:v', 'libsvtav1', '-preset', '8', '-crf', CRF, '-pix_fmt', 'yuv420p', '-loop', '0', film]), ff(['-i', raw, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '74', `${out}track-${id}.webp`])]); console.log('fertig', id);
  } catch (e) { console.error('FEHLER', id, e.message); process.exitCode = 1; } finally { ch.kill(); await sleep(400); rmSync(dir, { recursive: true, force: true }); }
}

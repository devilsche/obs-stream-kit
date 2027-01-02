/* Race – Wächter über Grafikspeicher und Bildrate: führt die Auflösung nach, meldet Einbrüche an /perf, Infofeld (Taste I). */
import { $, P } from './core.js';
const BUDGET = 900;   // MB Grafikspeicher: darüber wird gewarnt und die Auflösung gesenkt
export function createPerf({ R, W, world, post, mirrors, Q, gfx, resize, info, gpu }) {
  const gl = R.getContext(), canvas = R.domElement;
  let mem = { tex: 0, geo: 0, rt: 0, all: 0 }, scale = Q.scale, upAt = -1e9, hold = 0, back = 4000, good = 0, long = 0, was = 0, vain = 0, win = { t: 0, n: 0, max: 0, cpu: 0 }, fps = 0, low = 0, cpu = 0, best = 0, slow = 0, last = -1e9, log = null, calls = 0, tris = 0, wait = 0;
  function memory() {
    const tx = new Set(), ge = new Set(); let t = 0, g = 0; world.scene.traverse((o) => { if (o.geometry) ge.add(o.geometry); for (const m of [o.material].flat()) if (m) { for (const k in m) if (m[k] && m[k].isTexture) tx.add(m[k]); if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v && v.isTexture) tx.add(v); } } });
    tx.forEach((x) => { if (x.isDepthTexture) return; const i = x.image; if (i && i.width) t += i.width * i.height * 4 * 1.33; }); t += 1024 * 1024 * 4 * 1.33 * 7; ge.forEach((x) => { for (const k in x.attributes) g += x.attributes[k].array.byteLength; if (x.index) g += x.index.array.byteLength; });
    const M = 1 / 1048576; mem = { tex: t * M, geo: g * M, rt: (post.bytes() + mirrors.bytes + Q.shadow * Q.shadow * 8 + world.farBytes) * M }; mem.all = mem.tex + mem.geo + mem.rt; return mem;
  }
  const pct = (a, p) => { const s = [...a].sort((x, y) => y - x); return s.length ? +(1000 / s[Math.floor(s.length * p)]).toFixed(1) : 0; };
  function summary() { memory(); const i = R.info, f = log || [], h = performance.memory; return { avg: f.length ? +(1000 * f.length / f.reduce((a, b) => a + b, 0)).toFixed(1) : 0, low1: pct(f, 0.01), worst: f.length ? Math.max(...f.slice(5)) : 0, cpu: +cpu.toFixed(2), w: canvas.width, h: canvas.height, scale: +scale.toFixed(2), gfx, mem: Math.round(mem.all), geo: i.memory.geometries, tex: i.memory.textures, calls, tris, heap: h ? Math.round(h.usedJSHeapSize / 1048576) : 0, phys: Math.round(W.free() / 1024), ...info(), gpu }; }
  function report(kind, d = summary()) { const b = JSON.stringify({ kind, ...d }); console.info('perf ' + b); if (!P.has('nolog')) fetch('perf', { method: 'POST', body: b }).catch(() => {}); }
  function watch(dt, ms, racing) {
    win.t += dt; win.n++; win.max = Math.max(win.max, dt); win.cpu += ms; if (log && racing) { log.push(Math.round(dt * 1e4) / 10); if (log.length > 40000) log.splice(0, 20000); } if (win.t < 1) return;
    fps = win.n / win.t; low = 1 / win.max; cpu = win.cpu / win.n; win = { t: 0, n: 0, max: 0, cpu: 0 }; if (!racing || document.hidden) return; best = Math.max(best, fps);
    // Auflösung nachführen: lieber etwas weicher als ruckeln, sobald wieder Luft ist zurück. Meist bremst nur kurz etwas anderes auf dem Rechner (ein Programm wird gebaut, ein zweites Spiel startet)
    // Ob die Grafik bremst, zeigt nur der Versuch (die Rechenzeit steigt mit, wenn der Treiber auf die Grafik wartet): zweimal ohne Wirkung → Schluss und zurück
    const now = performance.now(), cap = Math.min(60, +$('fps').value || 60), floor = long >= 8 ? 0.55 : 0.7; if (fps < cap * 0.84) { slow++; good = 0; if (scale <= 0.7) long++; } else { slow = vain = 0; good = fps > cap * 0.965 ? good + 1 : 0; if (good > 2) long = 0; }
    if (slow >= 2 && scale > floor + 0.001 && vain < 2) {
      slow = 0; if (now - upAt < 15000) back = Math.min(60000, back * 2); hold = now + back; vain = was && fps < was * 1.04 ? vain + 1 : 0; was = fps;   // hält das Anheben nicht, wird der nächste Versuch später
      scale = vain < 2 ? Math.max(floor, scale - 0.1) : Math.min(Q.scale, scale + 0.2); resize();
    } else if (good >= 3 && scale < Q.scale && now > hold) { good = 0; scale = Math.min(Q.scale, scale + 0.15); upAt = now; was = 0; resize(); } else if (scale >= Q.scale && now - upAt > 60000) back = 4000;
    if (fps < 20 && fps < best * 0.5 && performance.now() - last > 20000) { last = performance.now(); report('drop', { fps: +fps.toFixed(1), best: +best.toFixed(1), ...summary() }); }
  }
  // wann dieser Stand auf den Server kam (app/views_race_net.py), in der Zeit des Betrachters
  const live = window.__RACE_NET__?.live, stand = live ? `Live since ${new Date(live.at * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} (${live.rev})` : 'Local version';
  function show(dt, me) {
    calls = R.info.render.calls; tris = R.info.render.triangles; if ($('debug').hidden || (wait -= dt) > 0) return; wait = 0.3; const m = memory(), h = performance.memory;
    $('debug').textContent = `${stand}\n${fps.toFixed(0)} fps, lowest ${low.toFixed(0)}, script ${cpu.toFixed(1)} ms\n${canvas.width} x ${canvas.height} (${Math.round(scale * 100)} %), ${calls} draw calls, ${(tris / 1e6).toFixed(2)} M triangles\nGraphics memory about ${m.all.toFixed(0)} of ${BUDGET} MB (textures ${m.tex.toFixed(0)}, models ${m.geo.toFixed(0)}, buffers ${m.rt.toFixed(0)})\nObjects: ${R.info.memory.geometries} models, ${R.info.memory.textures} textures${h ? ', heap ' + Math.round(h.usedJSHeapSize / 1048576) + ' MB' : ''}\n${gpu}` + (me ? `\nrpm ${me.rpm.toFixed(0)}, slip ${me.slip.map((x) => x.toFixed(2)).join(' ')}, drift ${(me.beta * 57.3).toFixed(0)}, off ${me.loc.q.toFixed(1)} m` : '');
  }
  return { memory, summary, report, watch, show, start() { log = []; was = vain = slow = good = long = hold = 0; back = 4000; if (scale < Q.scale) { scale = Q.scale; resize(); } }, get scale() { return scale; } };
}

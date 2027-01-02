/* Race – Viewer: ein Fahrzeug in Ruhe ansehen, mit derselben Bühne und Grafik wie im Rennen. Klasse, Auto, Lack und Fahrer wählt das Menü.
 *   createViewer({ cam, post, still }) → { on, inside, toggle(an?), drive(stage, dt), look(stage, dt), choose(id) }
 *   drive() stellt Lenkung und Räder nach der Physik, look() setzt die Kamera (statt camera.show).
 * Ziehen dreht, Rad oder zwei Finger zoomen, Pfeiltasten und +/− auf der Bühne, H blendet die Leisten aus.
 * Notizen je Auto: net/notes (Testserver) bzw. window.__RACE_NET__.notes (app/views_race_net.py, nur Admin). */
import * as THREE from 'three';
import { $, P, clamp, ease } from './core.js';
const VIEWS = { orbit: [0.7, 0.24], front: [0, 0.12], side: [Math.PI / 2, 0.1], rear: [Math.PI, 0.14], top: [Math.PI / 2, 1.45], fwheel: [1.15, 0.06], rwheel: [2, 0.06], inside: [0, 0] };

export function createViewer({ cam, post, still }) {
  const canvas = $('view'), at = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(), st = { x: 0, v: 0 }, touch = new Map();
  let on = false, mode = 'orbit', yaw = 0.7, pitch = 0.24, zoom = 1, rot = 0, id = null, notes = null, seen = null, crew = null, gap = 0;
  const cfg = window.__RACE_NET__, url = cfg ? cfg.notes : 'net/notes', inside = () => on && mode === 'inside';

  function view(m) { mode = m; [yaw, pitch] = VIEWS[m]; zoom = 1; seen = null; post.cut(); for (const b of $('vwViews').children) b.setAttribute('aria-pressed', b.value === m); if (m !== 'orbit') $('vwTurn').checked = false; }
  function bars(show) { document.body.classList.toggle('bare', !show); $('vwShow').hidden = show; if (on) (show ? $('vwHide') : $('vwShow')).focus(); }
  function toggle(v = !on) {
    if (v === on) return; on = v; $('fRace').hidden = on; $('fView').hidden = !on; $('bViewer').setAttribute('aria-pressed', on); canvas.tabIndex = on ? 0 : -1; canvas.setAttribute('aria-label', on ? 'Vehicle. Arrow keys turn it, plus and minus zoom.' : 'Race view');
    if (on) { view('orbit'); if (url && !notes) load(); } else { document.body.classList.remove('bare'); $('vwShow').hidden = true; seen = null; post.cut(); } }
  $('bViewer').addEventListener('click', () => toggle()); $('vwHide').addEventListener('click', () => bars(false)); $('vwShow').addEventListener('click', () => bars(true));
  for (const b of $('vwViews').children) b.addEventListener('click', () => view(b.value)); $('vwZero').addEventListener('click', () => { $('vwSteer').value = 0; });
  if (still) $('vwTurn').checked = false;

  /* ---------- Kamera von Hand ---------- */
  const turn = (dx, dy) => { $('vwTurn').checked = false; yaw += dx; pitch = clamp(pitch + dy, inside() ? -1.1 : -0.02, inside() ? 1.1 : 1.5); }, near = (f) => { zoom = clamp(zoom * f, 0.35, 2.2); };
  canvas.addEventListener('pointerdown', (e) => { if (!on || e.button > 0) return; touch.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    const p = touch.get(e.pointerId); if (!on || !p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
    if (touch.size > 1) { const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) near(gap / Math.max(20, d)); gap = d; } else turn(-dx * 0.006, dy * 0.005);
  });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { touch.delete(e.pointerId); gap = 0; });
  canvas.addEventListener('wheel', (e) => { if (!on) return; e.preventDefault(); near(Math.exp(clamp(e.deltaY, -120, 120) * 0.0012)); }, { passive: false });
  canvas.addEventListener('keydown', (e) => { if (!on) return; const k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key]; if (k) turn(...k); else if (e.key === '+' || e.key === '=') near(0.9); else if (e.key === '-') near(1.11); else return; e.preventDefault(); });
  addEventListener('keydown', (e) => { if (!on || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'radio' || document.querySelector('dialog[open]')) return; if (e.key.toLowerCase() === 'h') bars(document.body.classList.contains('bare')); else if (e.key === 'Escape' && document.body.classList.contains('bare')) bars(true); });

  /* ---------- Notizen ---------- */
  const said = (t) => { $('vwSaid').textContent = t; }, fill = () => { $('vwNote').value = notes?.[id]?.text || ''; said(''); };
  async function load() { try { const r = await fetch(url), d = await r.json(); if (!r.ok || !d.ok) throw 0; notes = d.notes; $('vwNotes').hidden = false; fill(); } catch { $('vwNotes').hidden = true; } }
  $('vwSave').addEventListener('click', async () => { const car = id; said('Saving'); try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ car, text: $('vwNote').value }) }), d = await r.json(); if (!r.ok || !d.ok) throw 0; notes = d.notes; said('Saved'); } catch { said('Could not save the note. Try again.'); } });

  return {
    get on() { return on; }, get inside() { return inside(); }, toggle, view, aim(y, p) { yaw = y; pitch = p; },
    choose(car) { if (car === id) return; id = car; if (notes) fill(); },
    drive(s, dt) {
      if (!on) return; const v = s.v; ease(st, $('vwSteer').value / 100 * 0.6, 12, dt); v.steer = st.x; if ($('vwSpin').checked) rot = (rot + dt * 7) % (Math.PI * 2); for (let n = 0; n < 4; n++) v.rot[n] += rot;
    },
    look(s, dt, mirror) {
      post.opts.blur = 0; const v = s.v, q = s.root.quaternion.set(v.qx, v.qy, v.qz, v.qw), b = s.tpl.box, w = s.tpl.wheels; if ($('vwTurn').checked && mode === 'orbit' && !touch.size) yaw += dt * 0.25;
      if (seen !== s || crew !== s.driver) { seen = s; crew = s.driver; s.cockpit(inside(), mirror); }
      if (inside()) {
        cam.fov = clamp(62 * zoom, 30, 85); at.set(...s.spec.eye); dir.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch) - 0.13, Math.cos(yaw) * Math.cos(pitch)); cam.position.copy(at).applyQuaternion(q).add(up.set(v.x, v.y, v.z)); at.copy(dir).applyQuaternion(q).add(cam.position);
      } else {
        const wh = mode === 'fwheel' ? w.FL : mode === 'rwheel' ? w.RL : null, len = Math.max(b.z1 - b.z0, 2.6), wide = innerWidth > 1100 && !document.body.classList.contains('bare') ? (innerWidth - 700) / innerWidth : 0.9; cam.fov = 34;
        const r = (wh ? 1.9 + wh.r * 1.5 : Math.max(4.4, (len * 0.5 + 0.35) / (Math.tan(cam.fov * Math.PI / 360) * cam.aspect * wide) + 0.7, b.y1 * 2.6)) * zoom; if (wh) at.set(wh.x, wh.r, wh.z); else at.set(0, (b.y0 + b.y1) / 2 * 0.9, (b.z0 + b.z1) / 2);
        dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(r).add(at); dir.y = Math.max(dir.y, 0.12); at.applyQuaternion(q).add(up.set(v.x, v.y, v.z)); cam.position.copy(dir.applyQuaternion(q)).add(up);
      }
      cam.up.set(0, 1, 0); cam.lookAt(at); cam.updateProjectionMatrix();
    },
    off(s) { if (s && seen === s) s.cockpit(false, null); seen = null; }, wanted: P.has('viewer')
  };
}

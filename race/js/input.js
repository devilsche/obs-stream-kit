/* Race – Eingaben: Tastatur, Gamepad (Fahren, Umschauen, Menüs), rechte Maustaste zum Umschauen.
 *   createInput({ driving(), armed(), action(name) })  → { drive(c, dt), active(), look(), menu(dt), clear() }
 * action: 'view' | 'reset' | 'item' | 'second' | 'gift' | 'pause' | 'info'
 * armed() = Fahrmodus mit Waffen: F oder LB halten feuert (input.fire), G oder RB nimmt die zweite Waffe; die Handbremse liegt dann nur auf A
 * X oder Steuerkreuz hoch = Geschenk eines Zuschauers einsetzen (ohne Waffen geht auch F oder LB) */
import { $, clamp, ease } from './core.js';
const MAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'h', KeyQ: 'ql', KeyE: 'qr', KeyB: 'qb', KeyH: 'horn', KeyF: 'fire' };
const TYPING = /^(INPUT|SELECT|TEXTAREA)$/;

export function createInput({ driving, armed = () => false, action }) {
  const keys = new Set(), soft = { t: 0, b: 0 }, wheel = { x: 0, v: 0 }, mouse = { x: 0, y: 0, on: false }, was = {}; let beep = 0;
  // Nur Geräte mit Standard-Belegung (sonst lägen Gas und Lenkung auf beliebigen Achsen); bei mehreren gilt das zuletzt benutzte
  const busy = (p) => p.buttons.some((b) => b.pressed || b.value > 0.2) || p.axes.some((a) => Math.abs(a) > 0.4); let cur = -1, used = false;
  const pad = () => { const l = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected !== false && p.mapping === 'standard') : [], g = l.find((p) => p.index === cur); if (g && (l.length < 2 || busy(g))) return g; const n = l.find(busy) || g || l[0] || null; cur = n ? n.index : -1; return n; };
  // je Bild einmal für alle Knöpfe: was beim Umschalten zwischen Fahrt und Menü noch gehalten wird (Handbremse!), gilt nicht als neuer Druck
  const EDGE = [0, 1, 3, 4, 5, 9, 12]; let hit = {}; const edges = (g) => { hit = {}; for (const n of EDGE) { const p = !!g?.buttons[n]?.pressed; hit[n] = p && !was[n]; was[n] = p; } };

  const down = new Set();   // während der Fahrt gedrückte Tasten: gehören bis zum Loslassen zur Fahrt, auch wenn inzwischen ein Menü offen ist (Leertaste auf „Race again“)
  addEventListener('keydown', (e) => {
    if (!driving() && down.has(e.code)) { if (e.repeat) { e.preventDefault(); return; } down.delete(e.code); }
    if (e.code === 'KeyI' && !e.repeat && !TYPING.test(e.target.tagName)) action('info');
    if (!driving() || TYPING.test(e.target.tagName)) return; if (MAP[e.code]) { keys.add(MAP[e.code]); down.add(e.code); e.preventDefault(); } if (e.repeat) return;
    if (e.code === 'KeyC') action('view'); else if (e.code === 'KeyR') action('reset'); else if (e.code === 'KeyF') action('item'); else if (e.code === 'KeyG') action('second'); else if (e.code === 'KeyX') action('gift'); else if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); action('pause'); }
  });
  addEventListener('keyup', (e) => { keys.delete(MAP[e.code]); if (down.delete(e.code) && !driving()) e.preventDefault(); });
  addEventListener('blur', () => down.clear()); const let_go = () => { keys.clear(); mouse.on = false; mouse.x = mouse.y = 0; }; addEventListener('blur', let_go);
  addEventListener('contextmenu', (e) => { if (driving()) e.preventDefault(); });
  addEventListener('pointerdown', (e) => { if (e.button === 2 && driving()) mouse.on = true; });
  addEventListener('pointerup', (e) => { if (e.button === 2) { mouse.on = false; mouse.x = mouse.y = 0; } });
  addEventListener('pointermove', (e) => { if (mouse.on) { mouse.x = clamp(mouse.x + e.movementX / 420, -1, 1); mouse.y = clamp(mouse.y - e.movementY / 420, -1, 1); } });

  /* Fahren: Tasten kennen nur ganz oder gar nicht – Pedale laufen kurz an, die Lenkung baut sich weich auf und ab (keine Rampe mit Ecken, die sieht man im Cockpit als Ruck) */
  function drive(c, dt) {
    const g = pad(); let t = keys.has('u') ? 1 : 0, b = keys.has('d') ? 1 : 0, s = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), h = keys.has('h') ? 1 : 0, an = false; if (keys.has('horn') || g?.buttons[2]?.pressed) beep = 0.14; else beep = Math.max(0, beep - dt);   // kurzes Antippen reicht noch für eine Meldung an die anderen
    if (g) {
      const x = g.axes[0], dz = 0.09, a = Math.abs(x) > dz ? Math.sign(x) * Math.pow((Math.abs(x) - dz) / (1 - dz), 1.5) : 0; if (a) { s = a; an = true; }
      const tr = (n) => clamp((g.buttons[n].value - 0.05) / 0.9, 0, 1); t = Math.max(t, tr(7)); b = Math.max(b, tr(6)); if (a || t || b) used = true; if (g.buttons[0].pressed || (g.buttons[5].pressed && !armed())) h = 1;
    }
    const to = (k, v, up, dn) => { soft[k] += clamp(v - soft[k], -dn * dt, up * dt); return soft[k]; };
    c.input.throttle = to('t', t, 7, 12); c.input.brake = to('b', b, 7, 14); c.input.steer = clamp(ease(wheel, s, an ? 38 : 12.5, dt), -1, 1); c.input.hand = h; c.input.fast = false; c.input.horn = beep > 0; c.input.fire = armed() && (keys.has('fire') || !!g?.buttons[4]?.pressed);
  }
  // Greift gerade jemand ein? Gehaltene Fahrtaste, Pedal, Lenkung oder Knopf; Umschauen zählt nicht
  const active = () => { if (['u', 'd', 'l', 'r', 'h', 'horn', 'fire'].some((k) => keys.has(k))) return true; const g = pad(); return !!g && (Math.abs(g.axes[0]) > 0.2 || [0, 2, 4, 5, 6, 7].some((n) => g.buttons[n].pressed || g.buttons[n].value > 0.1)); };
  // Knöpfe während der Fahrt (auch für Zuschauer)
  function buttons() { const g = pad(); edges(g); if (!g) { if (used) { used = false; action('pause'); } return; } if (hit[3]) action('view'); if (hit[1]) action('reset'); if (hit[4]) action('item'); if (hit[5]) action('second'); if (hit[12]) action('gift'); if (hit[9]) action('pause'); }   // Gamepad abgezogen oder leer: anhalten

  /* Umschauen: Q / E / B halten, rechter Stick (gedrückt = zurück), rechte Maustaste ziehen. x + = rechts, y + = oben, je −1…1 */
  function look() {
    const g = pad(), o = { x: mouse.x, y: mouse.y, back: keys.has('qb'), key: 0 };
    if (g && g.axes.length > 3) { const l = Math.hypot(g.axes[2], g.axes[3]); if (l > 0.15) { const f = Math.min(1, (l - 0.15) / 0.8) / l; o.x = g.axes[2] * f; o.y = -g.axes[3] * f; } o.back ||= !!g.buttons[11]?.pressed; }
    o.key = (keys.has('qr') ? 1 : 0) - (keys.has('ql') ? 1 : 0); return o;
  }

  /* Menüs mit dem Gamepad: Steuerkreuz oder linker Stick wandern, A wählt, B schließt, Start startet; links/rechts stellt Auswahlfelder um */
  let wait = 0;
  function menu(dt) {
    const g = pad(); edges(g); if (!g) { used = false; return; } const root = [...document.querySelectorAll('dialog[open]')].pop() || [$('results'), $('menu')].find((e) => e && !e.hidden); if (!root) return;
    const a = hit[0], b = hit[1], st = hit[9], up = g.buttons[12].pressed || g.axes[1] < -0.6, dn = g.buttons[13].pressed || g.axes[1] > 0.6, lf = g.buttons[14].pressed || g.axes[0] < -0.6, rt = g.buttons[15].pressed || g.axes[0] > 0.6;
    wait = up || dn || lf || rt ? wait - dt : 0; const dir = wait <= 0 && (up ? [0, -1] : dn ? [0, 1] : lf ? [-1, 0] : rt ? [1, 0] : null); if (!a && !b && !st && !dir) return; document.body.classList.add('pad');
    const all = [...root.querySelectorAll('button, select, input, a[href]')].filter((e) => !e.disabled && e.closest('label, button, a')?.getClientRects().length), cur = all.includes(document.activeElement) ? document.activeElement : null;
    if (b && root.tagName === 'DIALOG') { root.dispatchEvent(new Event('cancel', { cancelable: true })) && root.close(); return; }
    if (st && root === $('menu')) { if (!$('go').disabled) $('go').click(); return; } if (st && root.id === 'pause') { root.close(); return; }
    if (!cur) { (root.querySelector('input:checked') || all[0])?.focus(); wait = 0.25; return; } if (a) { if (cur.tagName !== 'SELECT') cur.click(); return; } if (!dir) return; wait = wait < 0 || !wait ? 0.2 : wait;
    if (dir[0] && cur.tagName === 'SELECT') { const n = clamp(cur.selectedIndex + dir[0], 0, cur.length - 1); if (n !== cur.selectedIndex) { cur.selectedIndex = n; cur.dispatchEvent(new Event('change', { bubbles: true })); } return; }
    if (dir[0] && cur.type === 'range') { cur.value = +cur.value + dir[0] * 10; cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); return; }
    const at = (e) => { const r = (e.closest('label') || e).getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; }, [x, y] = at(cur); let best = null, bd = 1e9;
    for (const e of all) { if (e === cur) continue; const [u, v] = at(e), f = (u - x) * dir[0] + (v - y) * dir[1], s = Math.abs((u - x) * dir[1]) + Math.abs((v - y) * dir[0]); if (f < 4) continue; const d = f + s * 2.2; if (d < bd) { bd = d; best = e; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
  }
  addEventListener('keydown', () => document.body.classList.remove('pad'), true); addEventListener('pointerdown', () => document.body.classList.remove('pad'), true);
  return { drive, active, buttons, look, menu, clear(keep) { if (!keep) let_go(); used = false; soft.t = soft.b = wheel.x = wheel.v = 0; } };
}

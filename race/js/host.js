/* Race – Raum des Streamers: öffnen, weitergeben, schließen; im Raum für alle der Link, für Zuschauer das Abmelden.
 *   mount(game, platz)   aus main.js; window.__RACE_NET__ = { mode: solo | room, host, code, url, user, logout } (app/views_race_net.py) */
import { el, store } from './core.js';
import { SKIES, TRACKS, fits, skyOf } from './track.js';

export function mount(game, place) {
  const cfg = window.__RACE_NET__; if (!cfg || (cfg.mode !== 'room' && !cfg.host)) return; const inside = cfg.mode === 'room'; let room = inside ? { code: cfg.code, url: cfg.url } : null, sure = false;
  const btn = (text, f, gold) => { const b = el('button', { type: 'button', class: gold ? 'btn gold' : 'btn', text }); b.onclick = f; return b; };
  const open = btn(inside ? 'Share room' : 'Host multiplayer', () => { sure = false; if (!inside) { track.value = TRACKS[game.track].base || game.track; sky.value = store.get('weather', '') || skyOf(game.track); sync(true); } say.textContent = ''; draw(); dlg.showModal(); if (!inside) ask(); else if (cfg.host) api().then((r) => rules(r.rules)); }), dlg = el('dialog', { class: 'box-d', id: 'host', 'aria-labelledby': 'hoTitle' }), title = el('h2', { id: 'hoTitle' }), text = el('p', { class: 'note' }), say = el('p', { class: 'note say', role: 'status' });
  const cls = el('select', {}, ...Object.keys(game.CLASSES).filter((c) => game.cars(c).length).map((c) => new Option(game.CLASSES[c], c))), laps = el('select', {}, ...[1, 2, 3, 5, 8, 10, 15, 20].map((n) => new Option(String(n), String(n), n === 3, n === 3))), track = el('select', {}, ...Object.values(TRACKS).filter((d) => !d.base).map((d) => new Option(d.name, d.id, d.id === game.T.base, d.id === game.T.base))), sky = el('select', {}, ...Object.entries(SKIES).map(([k, t]) => new Option(t, k)), new Option('Random', 'random')), setup = el('div', { class: 'pick' }, el('label', { class: 'field' }, 'Track ', track), el('label', { class: 'field' }, 'Weather ', sky), el('label', { class: 'field' }, 'Class ', cls), el('label', { class: 'field' }, 'Laps ', laps));
  // Manche Strecken gibt es nur für eine Klasse: die jeweils andere Auswahl zieht mit
  const sync = (byTrack) => { if (fits(track.value, cls.value)) return; if (byTrack) cls.value = TRACKS[track.value].only[0]; else track.value = Object.keys(TRACKS).find((t) => fits(t, cls.value)); }; track.onchange = () => sync(true); cls.onchange = () => sync(false); sync(true);
  // Was Zuschauer im Chat mit !gp open dürfen; gilt sofort und bleibt gespeichert
  const vOpen = el('select', {}, new Option('Allowed', '1'), new Option('Only mods and me', '0')), vLaps = el('select', {}, ...[1, 2, 3, 5, 8, 10, 15, 20].map((n) => new Option(String(n), String(n)))), viewers = el('fieldset', { class: 'viewers' }, el('legend', { text: 'Viewers in chat (!gp open)' }), el('div', { class: 'pick' }, el('label', { class: 'field' }, 'Open races ', vOpen), el('label', { class: 'field' }, 'Laps at most ', vLaps))); viewers.hidden = true;
  const rules = (r) => { viewers.hidden = !r; if (!r) return; const v = String(r.laps); if (![...vLaps.options].some((o) => o.value === v)) vLaps.add(new Option(v, v)); vLaps.value = v; vOpen.value = r.open ? '1' : '0'; vLaps.disabled = !r.open; };
  vOpen.onchange = vLaps.onchange = async () => { const r = await api({ cmd: 'rules', open: vOpen.value === '1', laps: +vLaps.value }); say.textContent = r.say || ''; if (r.ok) rules(r.rules); };
  const link = el('input', { type: 'text', readOnly: true }), share = el('label', { class: 'field' }, 'Room link ', link);
  const bOpen = btn('Open room', () => run({ cmd: 'open', cls: cls.value, laps: +laps.value, track: track.value, weather: sky.value }), true), bGo = btn('Enter room', () => { location.href = room.enter || room.url; }, true), bCopy = btn('Copy link', copy, inside), bShut = btn('Close room', () => { if (!sure) { sure = true; draw(); return; } run({ cmd: 'close' }); }), bDone = btn('Done', () => dlg.close()), out = el('p', { class: 'note' });
  if (inside && cfg.logout) out.append(`Signed in as ${cfg.user}. `, el('a', { class: 'credits', href: cfg.logout, text: 'Sign out' }));
  dlg.append(title, text, setup, share, viewers, say, el('div', { class: 'acts' }, bOpen, bGo, bCopy, bShut, bDone), out); document.body.append(dlg); place.append(open);

  function draw() {
    title.textContent = room ? 'Room ' + room.code : 'Host multiplayer'; text.textContent = room ? cfg.lobby ? 'This link never changes. It opens your lobby page: viewers join there or wait for the next room.' : 'Everyone with this link can join after signing in with Twitch.' : 'Your viewers join with a link and race against you in the browser.';
    setup.hidden = bOpen.hidden = !!room; share.hidden = bCopy.hidden = !room; bGo.hidden = !room || inside; bShut.hidden = !room || !cfg.host; bShut.textContent = sure ? 'Close it for everyone' : 'Close room'; link.value = room ? room.url : ''; out.hidden = !cfg.logout;
  }
  const busy = (on) => { for (const b of [bOpen, bShut]) b.disabled = on; };
  async function api(body) { try { return await (await fetch(cfg.host, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})).json(); } catch { return { ok: false, offline: true, say: 'The server does not answer.' }; } }
  async function ask() { const r = await api(); rules(r.rules); room = r.ok ? r : null; if (r.offline) say.textContent = r.say; else if (!room) cls.value = game.choice().cls; draw(); }
  async function run(body) {
    busy(true); say.textContent = body.cmd === 'open' ? 'Opening the room' : 'Closing the room'; const r = await api(body); busy(false); sure = false; say.textContent = r.ok ? '' : r.say;
    if (r.ok && body.cmd === 'close') { room = null; if (inside) { location.href = cfg.lobby || new URL('../', cfg.url).href; return; } say.textContent = r.say; } if (r.ok && body.cmd === 'open') room = r; draw(); if (r.ok) (room ? bGo : bOpen).focus();
  }
  async function copy() { try { await navigator.clipboard.writeText(room.url); say.textContent = 'Link copied.'; } catch { link.focus(); link.select(); say.textContent = 'Press Ctrl+C to copy the link.'; } }
  draw();
}

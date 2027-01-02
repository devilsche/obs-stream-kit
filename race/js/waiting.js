/* Race – Lobby-Seite eines Kanals (waiting.html, app/views_race_net.py lobby()): zeigt vorher, ob ein Raum offen ist, mit Strecke, Klasse und Fahrern.
 * Ist keiner offen, wartet sie; öffnet einer, während man wartet, geht es angemeldet von selbst hinein. Nach dem Rennen führt das Spiel hierher zurück. */
import { claim, take, taken } from './onetab.js';
const $ = (id) => document.getElementById(id), cfg = JSON.parse($('cfg').textContent), key = location.pathname, EVERY = 3000;
const put = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; }, show = (id, on) => { $(id).hidden = !on; };
let room = null, seen = false, gone = false, away = false, timer = 0, busy = false; const signed = !!(cfg.host || cfg.user);

/** Was zeigt die Seite? r = Antwort von …/state (null = keine Antwort), was = war vorher schon bekannt, dass nichts offen ist → { head, text, room, join, enter } */
export function plan(r, was, signed, host) {
  if (!r || !r.ok) return { head: 'Race lobby', text: 'The race server does not answer. This page keeps trying.' };
  if (!r.open) return { head: 'No room is open', text: host ? 'Open a room, or wait here: when one opens, you get in by yourself.' : signed ? 'Stay on this page. When the next room opens, you get in by yourself.' : 'Sign in now, then you get in by yourself when the next room opens.' };
  const live = r.phase !== 'lobby' && r.phase !== 'done'; return { head: live ? 'A race is running' : 'A room is open', text: live ? 'You can watch now and take a seat after the finish.' : signed ? 'Join and pick your vehicle.' : 'Sign in with Twitch to join.', room: true, join: live ? 'Watch race' : 'Join room', enter: was && signed };
}
function enter() { if (gone || !room) return; gone = true; try { sessionStorage.setItem('race.back', 'seat'); } catch { /* dann von Hand */ } const u = new URL(room.url, location.origin); if (room.track) u.searchParams.set('track', room.track); location.assign(u); }   // gleich mit der Strecke des Raums, sonst lüde die Seite zweimal
function draw(p) {
  put('head', p.head); put('text', p.text); show('room', !!p.room); show('sign', !signed); show('join', !!p.join && signed); if (p.join) put('join', p.join); show('open', !!cfg.host && !p.room); show('here', false); show('solo', !!cfg.solo); if (!p.room) return;
  put('track', room.trackName + (room.random ? ' (random weather)' : '')); put('cls', room.cls); put('laps', String(room.laps)); put('count', room.players + (room.max ? ' of ' + room.max : '') + (room.watching ? `, ${room.watching} watching` : ''));
  const src = `models/track-${room.track}.webp`; if ($('pic').getAttribute('src') !== src) $('pic').src = src; const l = JSON.stringify(room.drivers || []); if ($('drivers').dataset.k !== l) { $('drivers').dataset.k = l; $('drivers').replaceChildren(...(room.drivers || []).map((d) => { const li = document.createElement('li'), s = document.createElement('span'); s.textContent = d.car ? ', ' + d.car : ''; li.append(d.name, s); return li; })); }
}
async function look() {
  clearTimeout(timer); if (gone || away) return; let r = null; try { r = await (await fetch(cfg.state, { cache: 'no-store' })).json(); } catch { /* gleich noch einmal */ } if (gone || away) return;
  const p = plan(r, seen, signed, !!cfg.host); room = r?.open ? r : null; if (r?.ok) seen = !r.open; if (!busy) draw(p); if (p.enter && !busy) { put('text', 'Entering the room'); enter(); return; } timer = setTimeout(look, EVERY);
}
function other(text) { away = true; clearTimeout(timer); put('head', 'Already open in your other tab'); put('text', text); for (const id of ['room', 'sign', 'join', 'open', 'solo']) show(id, false); show('here', true); document.title = 'Other tab – ' + cfg.name; }
function stay() { claim(key, () => { if (!gone) other('You continue in another tab. You can close this one.'); }); look(); }

$('sign').href = cfg.login; if (cfg.solo) $('solo').href = cfg.solo; $('join').onclick = enter; $('pic').onerror = () => { $('pic').hidden = true; }; $('pic').onload = () => { $('pic').hidden = false; };
$('here').onclick = () => { take(key); away = false; history.replaceState(null, '', location.pathname); document.title = cfg.name + ' – Race lobby'; stay(); $('head').focus(); };
$('open').onclick = async () => { busy = true; $('open').disabled = true; put('text', 'Opening the room'); let r; try { r = await (await fetch(cfg.host, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cmd: 'open' }) })).json(); } catch { r = { say: 'The server does not answer.' }; } busy = false; $('open').disabled = false; if (r.ok) { room = { url: r.enter, track: r.room?.settings?.track }; enter(); } else put('text', r.say || 'The room could not be opened.'); };
if (cfg.user) { $('who').hidden = false; const a = document.createElement('a'); a.href = cfg.logout; a.textContent = 'Sign out'; $('who').append(`Signed in as ${cfg.user}. `, a); }
addEventListener('pageshow', (e) => { if (e.persisted) { gone = false; look(); } });
if (location.hash === '#other') other('You continue in another tab. You can close this one.'); else if (await taken(key)) other('Go back to that tab to keep your seat, or continue here instead.'); else stay();

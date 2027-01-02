/* Race – Übertragung für OBS (effects/race-live.html): fragt, ob ein Raum offen ist, sieht als „view“ zu und schaltet die Anzeigen.
 *   kein Raum → unsichtbar, nichts geladen · Raum offen → Lobby · Rennen → 3D-Bild mit Rangliste, Fahrer, Karte · Ziel → Siegerehrung → Ergebnis, danach ausgeblendet
 * Adresse: mode=full|panel (panel = ohne 3D) · side=left|right · gfx=low|mid|high · cam=auto|leader|host · view=tv|top|film · sound=0|1 · volume=0..1
 *          pip=1: oben links bleibt ein Loch von 640×360 für das verkleinerte Spiel (OBS schiebt es dorthin), Lobby und Rangliste rücken darunter
 *          sbaction=Name: Aktion in Streamer.bot, die das Spiel verkleinert (Standard „Race GP Scene“), sbws=Adresse seines WebSocket-Servers auf diesem Rechner
 *
 * Das 3D-Bild (stage.html) läuft in einem Rahmen: er entsteht, wenn ein Raum da ist, und wird danach weggeworfen. So gibt der Browser
 * Grafikspeicher, Physik und Modelle sicher frei, auch nach Stunden. Fällt das 3D aus, laufen die Anzeigen ohne Bild weiter.
 * Die Verbindung heilt von selbst: net.js verbindet kurz nach, sonst fragt poll() wieder nach dem Raum. */
import { $, P, el, fmt } from './core.js';
import { build, known, TRACKS } from './track.js';
import { connect } from './net.js';
import { GIFTS } from './gifts.js';
import { SPECS } from './specs.js';
import { createModel } from './live-model.js';
import { card, winners, LENGTH } from './podium-card.js';

const FULL = P.get('mode') !== 'panel', POLL = 4000, RESULTS = 20000, LAST = 3500, FRESH = 5, CLASS = { classic: 'Classics', muscle: 'Muscle', sport: 'Sports', super: 'Supercars', gt: 'Race cars', tuning: 'Tuning', small: 'Small tuning', bus: 'Bus race', truck: 'Trucks', pubg: 'PUBG', nice: 'Armed cruisers' }, STATUS = { dnf: 'Did not finish', invalid: 'Not counted' };
const PIP = P.get('pip') === '1', API = (window.__SERVE_BASE__ || '/') + 'api/race/live', live = $('live'), later = new Set(); let T = build(), M = createModel(T);
const after = (ms, f) => { const t = setTimeout(() => { later.delete(t); f(); }, ms); later.add(t); return t; }, quiet = () => { later.forEach(clearTimeout); later.clear(); };
let net = null, code = '', url = '', room = null, race = null, startAt = null, view = 'off', shown = null, over = '', linkAt = 0, dents = [], armLog = [];
live.dataset.mode = FULL ? 'full' : 'panel'; live.dataset.side = P.get('side') === 'right' ? 'right' : 'left'; live.dataset.pip = PIP ? 'on' : 'off';
const put = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; }, laps = (n) => n + (n === 1 ? ' lap' : ' laps'), carName = (id) => SPECS[id]?.name || id || '';
const show = (v) => { if (v === view) return; view = v; live.dataset.view = v; }, pic = (on) => { live.dataset.pic = on ? 'on' : 'off'; if (on) live.dataset.load = 'off'; };
// pip: beim Start rutscht zuerst das Spiel in sein Fenster (Streamer.bot fragt in der Lobby jede Sekunde nach, der Filter braucht 0,7 s), erst dann kommt das Rennbild; so lange steht eine ruhige Fläche dahinter
const SHRINK = 3800; let shrink = 0;
// Der Raum geht auch ohne !gp open auf (Lobby-Seite): deshalb stößt die Quelle die Aktion selbst an. Läuft sie schon, tut ein zweiter Aufruf nichts. Nur in OBS, nur auf diesem Rechner
function nudge() {
  if (!PIP || !window.obsstudio) return; let ws; const at = P.get('sbws') || 'ws://127.0.0.1:8080/'; if (!/^ws:\/\/(127\.0\.0\.1|localhost)[:/]/.test(at)) return;
  try { ws = new WebSocket(at); } catch { return; } const t = setTimeout(() => ws.close(), 5000), end = () => { clearTimeout(t); ws.close(); };
  ws.onopen = () => { ws.send(JSON.stringify({ request: 'DoAction', id: 'race-scene', action: { name: P.get('sbaction') || 'Race GP Scene' } })); }; ws.onerror = () => { clearTimeout(t); console.warn('Race live: Streamer.bot not reachable, the game stays full size'); };
  ws.onmessage = ({ data }) => { try { const m = JSON.parse(data); if (m.id !== 'race-scene') return; if (m.status !== 'ok') console.warn('Race live: Streamer.bot did not run the action –', m.error || m.status); end(); } catch { end(); } };
}

/* ---------- 3D-Bild ---------- */
let sign = '';   // Schriftzug am Berg von Coast, kommt mit der Auskunft zum Raum
const stage = { fr: null, api: null, on: false, races: 0, fails: 0, want: null };
function openStage() {
  if (!FULL || stage.fr || stage.fails > 2) return; const q = new URLSearchParams({ gfx: P.get('gfx') || 'mid', sound: P.get('sound') || '0', volume: String((+P.get('volume') || 0.5) * (typeof window.__SOUND_LEVEL__ === 'number' ? window.__SOUND_LEVEL__ : 1)), cam: P.get('cam') || 'auto', view: P.get('view') || 'tv', side: PIP ? '0.1' : '0', track: T.id }); if (sign) q.set('sign', sign); if (P.has('manual')) q.set('manual', '1');
  const fr = stage.fr = el('iframe', { title: 'Race picture', tabIndex: -1, src: new URL('../stage.html?' + q, import.meta.url).href }); $('scene').append(fr); stage.races = 0;
  fr.onload = async () => {
    try { const api = fr.contentWindow.__stage; if (!api) throw new Error('stage did not start'); await Promise.race([api.ready, new Promise((_, no) => setTimeout(() => no(new Error('stage timed out')), 90000))]); if (stage.fr !== fr) return; stage.api = api; api.onshot((s) => { shown = s; driver(); }); if (room) api.warm(room.settings.cls); api.onlost(() => broken('graphics context lost')); startStage(); }
    catch (e) { if (stage.fr === fr) broken(e.message); }
  };
}
function broken(why) { console.error('Race live: 3D off –', why); stage.fails++; closeStage(); after(8000, () => { if (room) openStage(); }); }
function closeStage() { try { tell(); } catch { /* Rahmen schon weg */ } const { fr, api } = stage; stage.fr = stage.api = null; stage.on = false; pic(false); if (!fr) return; try { if (api) api.free(); fr.onload = null; fr.src = 'about:blank'; } catch { /* Rahmen schon weg */ } setTimeout(() => fr.remove(), 50); }
async function startStage() {
  const api = stage.api, r = race; if (!api || !r || stage.want === r.race_id) return; stage.want = r.race_id; stage.on = false; let at = null, link = net;   // letzte Startzeit und Uhr: beim Ausblenden läuft das Bild einfach weiter
  const t0 = shrink; try { await api.begin(r, { now: () => ((link = net || link) ? link.now() : Date.now() / 1000), startAt: () => (startAt === null ? at : (at = startAt)), rows: M.rows, host: () => room?.list.find((m) => m.host)?.id }); if (stage.api !== api) return; if (PIP) { await new Promise((f) => setTimeout(f, Math.max(0, t0 + SHRINK - performance.now()))); if (stage.api !== api) return; } for (const d of dents) api.dent({ ...d, old: true }); stage.on = true; stage.races++; stage.fails = 0; if (race && race.race_id === r.race_id && view !== 'off') { pic(true); if (view === 'lobby') show('race'); } }
  catch (e) { if (stage.api === api && race === r) { console.error(e); broken(e.message); } } finally { if (stage.want === r.race_id && !stage.on) stage.want = null; }
}
// Wie flüssig das Bild in OBS lief: data/drive-logs/race-perf.jsonl, wie bei den Fahrern
function tell() { const a = stage.api, d = a && a.perf; if (!d || stage.told === a.meterId) return; stage.told = a.meterId; fetch(API.replace(/live$/, 'perf'), { method: 'POST', body: JSON.stringify({ kind: 'overlay', ...d }) }).catch(() => {}); }
function endStage() { stage.on = false; stage.want = null; if (stage.api) { try { tell(); stage.api.end(); } catch (e) { console.error(e); } if (stage.races >= FRESH) closeStage(); } }   // nach einigen Rennen ganz frisch anfangen, während nichts zu sehen ist

// Andere Strecke: neue Linie für Stand und Karte; das Bild entsteht mit ihr neu, so bleibt von der alten nichts im Speicher
function course(id) { if (!id || id === T.id) return; if (!known(id)) { console.error('Race live: unknown track', id); return; } T = build(id); M = createModel(T); road = null; closeStage(); }

/* ---------- Ablauf ---------- */
function off() { live.dataset.load = 'off'; quiet(); C.hide(); show('off'); pic(false); race = null; startAt = null; dents = []; shown = null; $('flash').classList.remove('show'); $('lights').classList.remove('show'); }
function closeRoom() { gone = false; off(); helpOff(); room = null; over = ''; code = ''; if (net) net.close(); net = null; setTimeout(() => { if (!room) { M.clear(); closeStage(); stage.fails = 0; } }, 1300); }   // erst ausblenden, dann freigeben
// Siegerehrung und Ergebnis laufen immer zu Ende, auch wenn der Raum schon wieder in der Lobby oder zu ist; finale() holt das danach nach
let gone = false; const ending = () => !!race && over === race.race_id && view !== 'off' && later.size > 0;
function finale() { if (gone) closeRoom(); else if (room?.phase === 'lobby') lobby(room); }
function lobby(m) {
  if (m.phase === 'lobby' && ending()) { room = m; return; }
  if (m.phase === 'lobby' || !race) course(m.settings.track);
  if (stage.api && room?.settings.cls !== m.settings.cls) stage.api.warm(m.settings.cls);
  room = m; if (m.phase === 'lobby') { live.dataset.load = 'off'; if (race) { race = null; startAt = null; quiet(); C.hide(); pic(false); setTimeout(() => { if (!race) endStage(); }, 1300); } drawLobby(); show('lobby'); openStage(); }
  else if (m.phase !== 'done' || race) drawLobby();
}
function started(m) {
  const fresh = !race || race.race_id !== m.race_id; if (m.race_id === over) return; course(m.track); race = m; startAt = m.start_at; M.begin(m); if (!fresh) { m.armLog = armLog; if (m.arms) { const s = { k: 'sync', ...m.arms }; armLog.push(s); if (stage.api) stage.api.arm(s); } if (stage.api) stage.api.own(m.own); board(); return; }
  nudge(); quiet(); C.hide(); if (pic_on()) pic(false); armLog = []; m.armLog = armLog; dents = []; shown = null; $('bdBest').hidden = true; if (PIP) { shrink = performance.now(); live.dataset.load = 'on'; } board(); if (FULL && !stage.api) openStage(); if (stage.api) startStage(); if (!FULL || stage.fails > 2) show('race'); else { drawLobby(); show('lobby'); }
}
function results(m) {
  if (!race || race.race_id !== m.race_id || over === m.race_id) return; over = m.race_id; drawResults(m);
  const top = winners(m.list), tail = () => { show('results'); after(RESULTS, () => { show('off'); pic(false); race = null; startAt = null; dents = []; setTimeout(() => { if (!race) endStage(); finale(); }, 1300); }); };
  after(pic_on() ? LAST : 800, () => { if (!top.length) { tail(); return; } if (pic_on()) try { stage.api.podium(top); } catch (e) { console.error('Siegerehrung:', e); } show('podium'); C.show(top); after(LENGTH * 1000, () => { C.hide(); tail(); }); });
}
const C = card(live, carName), pic_on = () => live.dataset.pic === 'on';

function text(m) {
  if (m.t === 'lobby') lobby(m); else if (m.t === 'race') started(m); else if (m.t === 'go') startAt = m.start_at;
  else if (m.t === 'zone') { if (race?.zone) race.zone.push(m.ev); if (stage.api) stage.api.zone(m.ev); }
  else if (m.t === 'gift') { if (race?.gifts) race.gifts.push(m.ev); if (stage.api) stage.api.gift(m.ev); if (m.ev.k === 'gift') flash(`${m.ev.by} sent ${race?.cars.find((c) => c.slot === m.ev.slot)?.name || 'a driver'} a ${GIFTS[m.ev.w].toLowerCase()}`); }
  else if (m.t === 'arm') { armLog.push(m); if (stage.api) stage.api.arm(m); }
  else if (m.t === 'own') { M.owners(m.list); if (stage.api) stage.api.own(m.list); } else if (m.t === 'dent') { dents.push(m); if (dents.length > 60) dents.shift(); if (stage.on) stage.api.dent(m); }
  else if (m.t === 'lap') { const rec = M.lap(m); if (stage.api) stage.api.lap(m); if (m.rec) flash(`New ${m.rec} record ${fmt(m.time)}  ${race?.cars.find((c) => c.slot === m.slot)?.name || ''}`, true); else if (rec) flash(`Fastest lap ${fmt(rec.time)}  ${rec.name}`); board(); } else if (m.t === 'results') results(m); else if (m.t === 'closed') { if (ending()) { gone = true; if (net) net.close(); net = null; linkAt = 0; helpOff(); } else closeRoom(); }
}
function states(ts, l) { M.push(ts, l); if (stage.api && stage.want) stage.api.states(ts, l); }

// Raum suchen; steht die Verbindung, ist hier nichts zu tun
async function poll() {
  let wait = POLL;
  if (!net) try {
    const r = await fetch(API, { cache: 'no-store' }); if (r.status === 403 || r.status === 404) wait = 60000; const d = r.ok ? await r.json() : null;
    if (d && d.open) { if (code && d.code !== code) closeRoom(); code = d.code; url = d.url; enter(d); } else if (d && room && !gone) closeRoom(); else if (!r.ok) wait = Math.max(wait, 10000);
  } catch { wait = 8000; }
  setTimeout(poll, wait);
}
// Reserve: rechnet die KI-Autos, wenn niemand das Spiel offen hat (carrier.js); fällt sie aus, versucht sie es mit frischer Anmeldung wieder
let help = null; const helpOff = () => { if (help) help.terminate(); help = null; };
function helpOn(d) {
  helpOff(); let w; try { w = help = new Worker(new URL('./carrier.js', import.meta.url), { type: 'module' }); } catch (e) { console.error('Race live: no reserve –', e.message); return; }
  const again = (why) => { if (help !== w) return; console.warn('Race live: reserve restarts –', why); helpOff(); setTimeout(async () => { if (help || !room) return; try { const r = await (await fetch(API, { cache: 'no-store' })).json(); if (r.open && r.code === code && !help) helpOn(r); } catch { again2(); } }, 5000); }, again2 = () => setTimeout(() => { if (!help && room) helpOn(d); }, 8000);
  w.onerror = (e) => again(e.message || 'worker failed'); w.onmessage = ({ data }) => { if (data.t === 'lost' || data.t === 'error') again(data.msg || 'connection lost'); }; w.postMessage({ url: new URL(d.ws, location.href).href.replace(/^http/, 'ws'), ticket: d.ticket });
}
function enter(d) {
  nudge();
  if (!help) helpOn(d);
  sign = d.sign || ''; const n = net = connect({ url: new URL(d.ws, location.href).href.replace(/^http/, 'ws'), ticket: d.ticket, onText: (m) => { linkAt = 0; if (net === n) text(m); }, onStates: (ts, l) => { if (net === n) states(ts, l); },
    onLink: (s) => { if (net !== n) return; if (s === 'open') linkAt = 0; else { linkAt ||= performance.now(); if (s === 'lost') { n.close(); net = null; } } } });
}

/* ---------- Anzeigen ---------- */
// Mit genug Zuschauern startet es von selbst, wenn niemand mehr dazukommt (race_srv/room.py auto_at)
function waiting(busy) {
  const v = room.viewers || 0, need = room.need || 0, left = room.auto_at && net ? Math.ceil(room.auto_at - net.now()) : null, late = !busy && room.settings.held && room.phase === 'lobby' ? 'The streamer starts the race' : !busy && need ? (v < need ? need === 1 ? 'Waiting for a viewer to join' : `Waiting for viewers, ${v} of ${need} are here` : left > 0 ? `Starts in ${left} s if nobody else joins` : left === null ? `${v} ${v === 1 ? 'viewer is' : 'viewers are'} here` : 'Starting soon') : ''; put('lbWait', late); $('lbWait').hidden = !late;
}
function drawLobby() {
  const s = room.settings, busy = !['lobby', 'done'].includes(room.phase), on = room.list.filter((m) => m.playing); put('lbTitle', busy ? 'Race is about to start' : 'Race room open'); put('lbRace', `${TRACKS[s.track]?.name || T.name}, ${CLASS[s.cls] || s.cls}, ${laps(s.laps)}`); put('lbUrl', url.replace(/^https?:\/\//, '').replace(/\/$/, ''));
  const key = JSON.stringify([on, busy]); if ($('lbList').dataset.k !== key) { $('lbList').dataset.k = key; $('lbList').replaceChildren(...on.map((m) => { const st = m.chat && !m.online ? 'AI drives' : busy || m.ready || m.host ? 'Ready' : 'Choosing'; return el('li', {}, el('b', { text: m.name }), el('span', { text: carName(m.car) + (m.loan ? ' (free car)' : '') }), el('i', { class: st === 'Choosing' ? 'dim' : 'ok', text: st })); })); }
  waiting(busy);
  put('lbFill', !on.length ? 'No drivers yet' : s.fill > on.length ? `AI fills the grid up to ${s.fill} vehicles` : `${on.length} of ${s.max} seats taken`);
}
const items = new Map();
function board() {
  if (!race) return; const rows = M.rows(), box = $('bdList'), first = rows[0]; if (!first) return; const ids = new Set(rows.map((r) => r.slot)); for (const [k, e] of items) if (!ids.has(k)) { e.li.remove(); items.delete(k); }
  box.dataset.n = String(rows.length); for (const r of rows) {
    let e = items.get(r.slot); if (!e || e.race !== race.race_id) { if (e) e.li.remove(); const p = el('b'), n = el('span', { class: 'who' }, el('span', { text: r.name }), el('small', { text: 'BOT' })), g = el('em'), li = el('li', {}, p, el('i'), n, g); li.dataset.slot = r.slot; e = { li, p, g, race: race.race_id }; items.set(r.slot, e); box.append(li); paint(li, SPECS[r.car]?.colors[r.color] || '#888888'); }
    const g = r.done ? (r.place === 1 ? 'Finished' : '+' + r.gap.toFixed(1)) : r.place === 1 ? 'Leader' : !r.seen || M.time(net ? net.now() : 0) < 4 ? '' : r.laps ? '+' + laps(r.laps) : '+' + r.gap.toFixed(1); if (e.li.dataset.row !== String(r.place - 1)) e.li.dataset.row = String(r.place - 1); if (e.p.textContent !== String(r.place)) e.p.textContent = r.place; if (e.g.textContent !== g) e.g.textContent = g; if (e.li.classList.contains('bot') !== !!r.bot) e.li.classList.toggle('bot', !!r.bot); e.li.classList.toggle('in', !!r.done && rows.some((o) => !o.done)); e.li.classList.toggle('on', pic_on() && shown?.slot === r.slot);
  }
  put('bdLap', first.done ? 'Finish' : `Lap ${Math.min(race.laps, Math.max(1, first.lap + 1))} / ${race.laps}`); const f = M.fastest; $('bdBest').hidden = !f; if (f) { put('bdBestTime', fmt(f.time)); put('bdBestName', f.name); }
}
// Lackfarbe je Zeile über eine eigene Regel im Stylesheet statt über ein style-Attribut
const inks = new Map(), sheet = new CSSStyleSheet(); document.adoptedStyleSheets = [sheet];
function paint(li, hex) { const h = /^#[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : '#888888', k = h.slice(1); if (!inks.has(k)) { inks.set(k, 1); sheet.insertRule(`.board li[data-ink="${k}"] { --paint: ${h}; }`); } li.dataset.ink = k; }
function driver() {
  const r = shown && M.rows().find((x) => x.slot === shown.slot); if (!r) return; put('drPlace', String(r.place)); put('drName', r.name); $('drBot').hidden = !r.bot; put('drCar', carName(r.car) + (r.bot && r.human ? ', driven by the AI' : ''));
  const rows = M.rows(), a = rows[r.place - 2], b = rows[r.place], ok = M.time(net ? net.now() : 0) > 4 && !r.done, t = ok && a && !a.done ? ['+' + r.ahead.toFixed(1), 'behind ' + a.name] : ok && b && r.place === 1 ? [b.ahead.toFixed(1), 'ahead of ' + b.name] : ['', '']; put('drGap', t[0]); put('drGapTo', t[1]);
}
let flashT = null; let recT = 0; function flash(t, rec = false) { if (!rec && performance.now() < recT) return; if (rec) recT = performance.now() + 9000; put('flash', t); $('flash').classList.toggle('rec', rec); $('flash').classList.add('show'); clearTimeout(flashT); flashT = setTimeout(() => $('flash').classList.remove('show'), rec ? 9000 : 5000); }   // ein Rekord bleibt länger stehen, eine schnellste Runde verdrängt ihn nicht
let lit = ''; function lamps(t) { const n = t < -3 || t > 2 || view !== 'race' ? '' : t >= 0 ? 'go' : t >= -1 ? '5' : t >= -2 ? '4' : '2'; if (n === lit) return; lit = n; if (n) $('lights').dataset.n = n; $('lights').classList.toggle('show', !!n); }

const cv = $('map'), g2 = cv.getContext('2d'), SC = cv.width; let road = null, bx = 0, bz = 0, ms = 1; const mp = (x, z) => [SC / 2 - (x - bx) * ms, SC / 2 - (z - bz) * ms];
function map() {
  if (!road) { const [x0, z0, x1, z1] = T.bounds; bx = (x0 + x1) / 2; bz = (z0 + z1) / 2; ms = (SC - 44) / Math.max(x1 - x0, z1 - z0); road = new Path2D(); for (let i = 0; i <= T.N; i += 3) road.lineTo(...mp(T.X[i % T.N], T.Z[i % T.N])); road.closePath(); } const css = getComputedStyle(live), gold = css.getPropertyValue('--theme-accent').trim() || '#f2b705';
  g2.clearRect(0, 0, SC, SC); g2.lineJoin = 'round'; for (const [w, s] of [[11, 'rgba(0,0,0,.6)'], [5, '#f3f3f5']]) { g2.lineWidth = w; g2.strokeStyle = s; g2.stroke(road); } const [a, b] = mp(T.X[0], T.Z[0]); g2.fillStyle = gold; g2.fillRect(a - 9, b - 2, 18, 4);
  g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.font = '700 13px "DM Sans", Arial, sans-serif'; for (const r of M.rows().filter((r) => r.seen).reverse()) { const me = shown?.slot === r.slot, [x, y] = mp(r.x, r.z); g2.beginPath(); g2.arc(x, y, me ? 12 : 9, 0, 7); g2.fillStyle = me ? gold : '#17181f'; g2.fill(); g2.lineWidth = 2; g2.strokeStyle = me ? '#101216' : '#f3f3f5'; g2.stroke(); g2.fillStyle = me ? '#101216' : '#f3f3f5'; g2.fillText(r.place, x, y + 1); }
}
function drawResults(m) {
  put('rsRace', `${TRACKS[m.track]?.name || T.name}, ${CLASS[m.cls] || m.cls}, ${laps(m.laps)}`); const first = m.list[0]?.time || 0, best = Math.min(...m.list.filter((r) => r.best && r.status !== 'invalid').map((r) => r.best));
  $('rsRows').replaceChildren(...m.list.map((r) => el('tr', {}, el('td', { text: r.place ? String(r.place) : '–' }), el('th', { scope: 'row' }, r.name, ...(!r.human ? [el('small', { text: 'AI' })] : r.chat ? [el('small', { text: 'driven by the AI' })] : r.helped ? [el('small', { text: 'with AI help' })] : [])), el('td', { text: carName(r.car) }),
    el('td', { class: 'n', text: r.place ? (r.place === 1 || !first ? fmt(r.time) : '+' + (r.time - first).toFixed(3)) : STATUS[r.status] || '' }), el('td', { class: 'n', text: (r.best ? fmt(r.best) : '–') + (r.best && r.best === best ? ' (fastest)' : '') }))));
}

setInterval(() => {
  // länger ohne Verbindung: ausblenden statt ein stehendes Rennen zu zeigen; kommt sie wieder, schaltet die nächste Nachricht zurück
  if (linkAt && performance.now() - linkAt > 12000 && view !== 'off') { show('off'); pic(false); } else if (!linkAt && view === 'off' && race && race.race_id !== over && (stage.on || !FULL || stage.fails > 2)) { show('race'); pic(stage.on); }
  if (view === 'lobby' && room) waiting(!['lobby', 'done'].includes(room.phase));
  if (view !== 'race' || !race) { lamps(-9); return; } const t = M.time(net ? net.now() : 0); lamps(t); put('bdTime', t > 0 ? fmt(t).slice(0, -2) : '0:00.0'); board(); if (pic_on()) { driver(); map(); }
}, 200);
show('off'); live.dataset.view = 'off'; pic(false); poll();
window.__live = { get M() { return M; }, get T() { return T; }, stage, get help() { return help; }, get net() { return net; }, get view() { return view; }, get race() { return race; }, get room() { return room; }, get shown() { return shown; } };   // Zugriff für Prüfläufe

/* Race – Mehrspieler im Browser: Raum betreten, Lobby, Rennen anstoßen, Übernahme und Rückkehr, Ergebnis.
 *   mount(game, platz)      von main.js aufgerufen; game = Schnittstelle dort, platz = <div id="mp"> im Menü
 * Den Raum nennt die Seite über window.__RACE_NET__ = { ticket, login } (app/views_race_net.py). Ohne diese Angabe fragt lobby.js nach
 * net/ticket: das gibt es nur auf dem Testserver (scripts/race_dev.py). Kommt nichts Brauchbares, bleibt der Mehrspieler unsichtbar. */
import { P, el, store, fmt } from './core.js';
import { claim } from './onetab.js';
import { connect } from './net.js';
import { createSync } from './netphys.js';
import { mountGame } from './podium.js';
import { createShop } from './shop.js';
import { SKIES, TRACKS, known, skyOf } from './track.js';
import { reload } from './trackpick.js';

const LEVEL = [['0.2', 'Easy'], ['0.6', 'Medium'], ['1', 'Hard']], DAMAGE = [['1', 'Full'], ['0.45', 'Light'], ['0', 'Off']], STATUS = { dnf: 'Did not finish', invalid: 'Not counted' };

export async function mount(game, place) {
  document.head.append(el('link', { rel: 'stylesheet', href: 'podium.css' })); const podium = mountGame(game);
  const cfg = window.__RACE_NET__ || {}, id = store.get('netId', '') || Math.random().toString(36).slice(2, 12).padEnd(10, '0'); let tab = ''; try { tab = sessionStorage.getItem('race.tab') || id + Math.random().toString(36).slice(2, 6); sessionStorage.setItem('race.tab', tab); } catch { tab = id; }
  const ask = async (name) => { const r = await fetch((cfg.ticket || 'net/ticket') + '?' + new URLSearchParams({ id: tab.replace(/[^a-z0-9]/g, '').slice(0, 20), name })); return r.headers.get('Content-Type')?.includes('json') ? r.json() : null; };
  // Feste Lobby-Seite des Kanals (app/views_race_net.py): dorthin geht es, wenn der Raum zu ist. Das Fenster fürs Streamen (?follow) wechselt selbst
  const home = cfg.mode === 'room' && !P.has('follow') ? cfg.lobby : null, goHome = () => { if (home) location.replace(home); return !!home; };
  if (home) claim(home, () => location.replace(home + '#other'));
  let info; try { info = await ask(store.get('netName', '')); } catch { return; } if (!info || (!info.ok && !info.signin && !cfg.ticket)) return;
  document.head.append(el('link', { rel: 'stylesheet', href: 'lobby.css' }));

  let net = null, S = null, me = null, room = null, race = null, own = [], startAt = null, pings = {}, mySlot = -1, loading = false, quit = false, linked = 'off', watch = false, done = false, sentPick = '', seat = false, pay = 0;
  const T = game.T, playing = () => room?.list.find((p) => p.id === me?.id && p.playing), idle = () => !room || room.phase === 'lobby' || room.phase === 'done', inRace = () => ['race', 'pause', 'wait'].includes(game.state) && !!S;

  /* ---------- Aufbau ---------- */
  const pick = (label, opts, key) => { const s = el('select', {}, ...opts.map(([v, t]) => new Option(t, v))); s.onchange = () => net.send({ t: 'set', [key]: isNaN(+s.value) ? s.value : +s.value }); return [el('label', { class: 'field' }, label + ' ', s), s]; }, range = (a, b, f = String) => Array.from({ length: b - a + 1 }, (_, k) => [String(a + k), f(a + k)]);
  const [fCls, sCls] = pick('Class', [], 'cls'), [fTrack, sTrack] = pick('Track', [], 'track'), [fSky, sSky] = pick('Weather', [...Object.entries(SKIES), ['random', 'Random']], 'weather'), [fLaps, sLaps] = pick('Laps', [1, 2, 3, 5, 8, 10, 15, 20].map((n) => [String(n), String(n)]), 'laps'), [fFill, sFill] = pick('AI fills the grid up to', range(0, 10, (n) => (n < 2 ? 'No AI drivers' : n + ' vehicles')).filter(([v]) => v !== '1'), 'fill'), [fLevel, sLevel] = pick('AI level', LEVEL, 'level'), [fDam, sDam] = pick('Damage', DAMAGE, 'damage'), [fDrops, sDrops] = pick('Red zone and supply drops', [['1', 'On'], ['0', 'Off']], 'drops'), [fArms, sArms] = pick('Weapons (Have a nice day)', [['1', 'On'], ['0', 'Off']], 'weapons'), [fItems, sItems] = pick('Viewer items (bits and channel points)', [['0', 'Off'], ['1', 'On']], 'items'); sTrack.onchange = sSky.onchange = () => net.send({ t: 'set', track: sTrack.value, weather: sSky.value }); sItems.onchange = () => net.send({ t: 'set', items: sItems.value === '1' }); sDrops.onchange = () => net.send({ t: 'set', drops: sDrops.value === '1' }); sArms.onchange = () => net.send({ t: 'set', weapons: sArms.value === '1' }); let armLog = [];
  const open = el('button', { type: 'button', class: 'btn', text: 'Multiplayer' }), dlg = el('dialog', { class: 'box-d lobby', 'aria-labelledby': 'lTitle' }), title = el('h2', { id: 'lTitle', text: 'Multiplayer' }), say = el('p', { class: 'note', role: 'status' }), link = el('p', { class: 'note' }), rules = el('p', { class: 'rules' });
  const nameIn = el('input', { type: 'text', maxLength: 24, autocomplete: 'nickname', value: store.get('netName', '') }), enter = el('form', { class: 'enter' }, el('label', { class: 'field' }, 'Driver name ', nameIn), el('button', { type: 'submit', class: 'btn gold', text: 'Enter room' }), el('button', { type: 'button', class: 'btn', text: 'Close', onclick: () => dlg.close() })), bSign = el('button', { type: 'button', class: 'btn', text: 'Close', onclick: () => dlg.close() }), sign = el('a', { class: 'btn gold', href: cfg.login || '#', text: 'Sign in with Twitch' });
  const host = el('fieldset', { class: 'host' }, el('legend', { text: 'Race settings' }), el('div', { class: 'row' }, fTrack, fSky, fCls, fLaps, fFill, fLevel, fDam, fDrops, fArms, fItems)), rows = el('tbody'), table = el('div', { class: 'table', role: 'region', 'aria-label': 'Drivers in this room' }, el('table', {}, el('caption', { class: 'sr', text: 'Drivers in this room' }), el('thead', {}, el('tr', {}, ...['Driver', 'Vehicle', 'Status', 'Ping'].map((t) => el('th', { scope: 'col', text: t, class: t === 'Ping' ? 'n' : '' })))), rows));
  const btn = (text, f, gold) => { const b = el('button', { type: 'button', class: gold ? 'btn gold' : 'btn', text }); b.onclick = f; return b; };
  const bReady = btn('Ready', () => net.send({ t: 'ready', on: !playing()?.ready }), true), bStart = btn('Start race', () => net.send({ t: 'start', force: bStart.dataset.force === '1' }), true), bHold = btn('Hold lobby', () => net.send({ t: 'set', held: !room?.settings.held })), bCar = btn('Choose vehicle', () => dlg.close()), bWatch = btn('Watch only', () => { seat = false; if (playing()) net.send({ t: 'leave' }); else { sentPick = ''; join(); } }), bBack = btn('Rejoin race', () => { quit = false; run(); }, true), bLobby = btn('End race', () => net.send({ t: 'lobby' })), bAgain = btn('Race again', () => net.send({ t: 'again' }), true), bShut = btn('Close', () => dlg.close()), bOut = btn('Leave room', () => { drop(); if (!goHome()) dlg.close(); });
  const acts = el('div', { class: 'acts' }, bBack, bStart, bAgain, bHold, bReady, bCar, bWatch, bLobby, bOut, bShut), wait = el('p', { class: 'rules' }), inside = el('div', { class: 'room' }, rules, host, table, wait, acts);
  // Der Host startet jederzeit; mit genug Zuschauern geht es von selbst los, wenn niemand mehr dazukommt (room.py auto_at)
  const waiting = () => { const a = !!room && idle(), n = room?.need || 0, v = room?.viewers || 0; wait.hidden = !a || !n && !room.settings.held; if (wait.hidden) return; if (room.phase === 'done') { wait.textContent = room.settings.held ? 'The race is over. This room stays open and goes back to the lobby in a moment.' : 'The race is over and this room is closing. ' + (me?.host ? 'Race again or go back to the lobby to keep it.' : 'The next race needs a new room.'); return; } if (room.settings.held) { const h = 'This lobby is on hold. It stays open until the host starts the race.'; if (wait.textContent !== h) wait.textContent = h; return; } const s = room.auto_at && net ? Math.ceil(room.auto_at - net.now()) : null, t = v < n ? n === 1 ? 'The race starts by itself soon after a viewer joins. The host can start it at any time. If nothing happens for 5 minutes, the room closes.' : `${v} of ${n} viewers are here. With ${n} the race starts by itself, the host can start it at any time.` : s === null ? `${v} ${v === 1 ? 'viewer is' : 'viewers are'} here. The host can start the race.` : s > 0 ? `The race starts in ${s} s if nobody else joins.` : 'The race starts as soon as someone can run it.'; if (wait.textContent !== t) wait.textContent = t; }; setInterval(() => { if (dlg.open) waiting(); }, 500);
  const shop = info.shop ? createShop({ game, url: info.shop, cls: () => room?.settings.cls || game.choice().cls }) : null; if (shop) acts.insertBefore(shop.button, bWatch);
  dlg.append(title, link, say, enter, el('div', { class: 'acts' }, sign, bSign), inside); document.body.append(dlg); place.append(open); open.onclick = () => { draw(); dlg.showModal(); };
  enter.onsubmit = (e) => { e.preventDefault(); store.set('netName', nameIn.value.trim()); go(); };
  // Solange man in einem Raum ist, startet der große Knopf im Menü kein Einzelrennen, sondern führt zurück in die Lobby
  document.getElementById('menu').addEventListener('submit', (e) => { if (!net) return; e.preventDefault(); e.stopImmediatePropagation(); draw(); dlg.showModal(); }, true);
  // Gegner, Runden und Schaden gelten nur fürs Einzelrennen, im Raum regelt das die Lobby (Ausblenden: lobby.css)
  const goText = () => setTimeout(() => { document.body.classList.toggle('in-room', !!net); const b = document.getElementById('go'); if (!b.disabled) b.textContent = net ? 'Back to lobby' : 'Start race'; });

  /* ---------- Anzeige ---------- */
  function draw() {
    const p = playing(), h = !!me?.host, st = room?.settings, busy = !idle(), past = room?.phase === 'done', signin = !net && info.signin; enter.hidden = !!net || signin; enter.querySelector('label').hidden = !info.test; sign.hidden = !signin; bSign.hidden = !signin; inside.hidden = !room; title.textContent = room ? 'Room ' + me.code : 'Multiplayer';
    link.textContent = net ? (linked === 'open' ? (net.rtt === null ? 'Connected' : `Connected, ping ${Math.round(net.rtt * 1000)} ms`) : 'Connection lost, reconnecting') : info.test ? 'Test room, open to everyone on this network.' : signin ? 'Sign in to join this room.' : info.ok ? '' : info.error || 'This room is not open.'; enter.querySelector('button').disabled = !info.ok;
    open.textContent = room ? ((n) => `Room ${me.code}, ${n} ${n === 1 ? 'driver' : 'drivers'}`)(room.list.filter((x) => x.playing).length) : 'Multiplayer'; if (!room) return;
    const opt = (s, v) => { v = String(v); if (![...s.options].some((o) => o.value === v)) s.add(new Option(v, v)); if (s.value !== v) s.value = v; }; if (sCls.dataset.k !== String(st.classes)) { sCls.dataset.k = String(st.classes); sCls.replaceChildren(...st.classes.map((c) => new Option(game.CLASSES[c] || c, c))); } opt(sCls, st.cls); const ts = (st.tracks || []).filter((t) => known(t) && !TRACKS[t].base); if (sTrack.dataset.k !== String(ts)) { sTrack.dataset.k = String(ts); sTrack.replaceChildren(...ts.map((t) => new Option(TRACKS[t].name, t))); } opt(sTrack, TRACKS[st.track || T.id]?.base || st.track || T.id); opt(sSky, st.random ? 'random' : skyOf(st.track || T.id)); fTrack.hidden = ts.length < 2; opt(sLaps, st.laps); opt(sFill, st.fill === 1 ? 0 : st.fill); opt(sLevel, st.level); opt(sDam, st.damage); fDrops.hidden = typeof st.drops !== 'boolean'; opt(sDrops, st.drops === false ? 0 : 1); fArms.hidden = typeof st.weapons !== 'boolean'; opt(sArms, st.weapons ? 1 : 0); fItems.hidden = typeof st.items !== 'boolean'; opt(sItems, st.items ? 1 : 0); host.hidden = !h; host.disabled = busy || past; rules.hidden = h;
    rules.textContent = `${TRACKS[st.track]?.name || T.name}${st.random ? ' (random weather)' : ''}, ${game.CLASSES[st.cls] || st.cls}, ${st.laps} ${st.laps === 1 ? 'lap' : 'laps'}, damage ${DAMAGE.find(([v]) => +v === st.damage)?.[1].toLowerCase()}, ${st.fill > 1 ? `AI fills the grid up to ${st.fill}` : 'no AI drivers'}${st.drops ? ', red zone and supply drops' : ''}${st.armed ? ', weapons on' : ''}${st.items ? ', viewer items' : ''}`;
    rows.replaceChildren(...[...room.list].sort((a, b) => b.playing - a.playing).map((x) => { const s = x.moving ? 'Loading the track' : x.chat && x.playing && !x.online ? 'AI drives (chat)' : !x.online ? 'Offline' : !x.playing ? 'Watching' : busy ? 'Racing' : x.ready || x.host ? 'Ready' : 'Choosing', c = game.SPECS[x.car]; return el('tr', { class: x.id === me.id ? 'me' : '' }, el('th', { scope: 'row', text: x.name + (x.host ? ' (host)' : '') }), el('td', { text: x.playing ? (c ? c.name : x.car) + (x.loan ? ' (free car)' : '') : '–' }), el('td', { class: s === 'Ready' ? 'ok' : '', text: s }), el('td', { class: 'n', text: pings[x.id] === undefined ? '–' : pings[x.id] + ' ms' })); }));
    const open2 = room.list.filter((x) => x.playing && (x.online || x.moving) && !x.host && !x.ready).length; bStart.hidden = !h || busy || past; waiting(); bStart.dataset.force = open2 ? '1' : '0'; bStart.textContent = open2 ? `Start without waiting (${open2} not ready)` : 'Start race';
    bHold.hidden = !h || st.held === undefined; bHold.textContent = busy || past ? (st.held ? 'Close room after race' : 'Keep room open') : st.held ? 'Release lobby' : 'Hold lobby'; bAgain.hidden = !h || !(busy || past); bAgain.textContent = past ? 'Race again' : 'Restart race';
    bReady.hidden = !p || busy || past || h; bReady.textContent = p?.ready ? 'Not ready' : 'Ready'; bCar.hidden = !p || busy || past; bWatch.hidden = busy || past; bWatch.textContent = p ? 'Watch only' : 'Take a seat'; bBack.hidden = !race || !busy || inRace() || loading; bBack.textContent = mySlot >= 0 ? 'Rejoin race' : 'Watch race'; bLobby.hidden = !h || !(busy || past); bLobby.textContent = past ? 'Back to lobby' : 'End race';
    if (table.scrollHeight > table.clientHeight + 1) table.tabIndex = 0; else table.removeAttribute('tabindex');   // lange Liste: mit den Pfeiltasten zu rollen
  }

  /* ---------- Raum ---------- */
  // Andere Strecke im Raum: Seite mit ihr neu laden und von selbst wieder eintreten; der Server hält den Platz so lange (room.py hold)
  let moving = false, shut = false;
  function follow(id) {
    if (moving) return true; if (!id || id === T.id) return false; if (!known(id)) { say.textContent = 'This room uses a track this page does not know. Reload the page to get the latest version.'; return false; }
    if (inRace()) return false;      // erst Siegerehrung und Ergebnis zu Ende sehen, dann nachziehen (state unten)
    moving = true; try { sessionStorage.setItem('race.back', playing() || !room ? 'seat' : 'watch'); } catch { /* dann von Hand */ } say.textContent = 'Loading ' + TRACKS[id].name; quit = true; reload(id); return true;
  }
  async function go() {
    say.textContent = 'Connecting'; try { info = await ask(nameIn.value.trim()) || { ok: false }; } catch { info = { ok: false, error: 'The server does not answer.' }; } if (!info.ok) { if (!info.signin && !info.offline && info.gone && goHome()) return; say.textContent = ''; draw(); return; }
    game.lockTrack('room'); net = connect({ url: (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + info.ws, ticket: info.ticket, onText: text, onStates: (ts, l) => S && S.push(ts, l), onLink: (s) => { linked = s; if (s === 'retry' && playing()) seat = true; if (s === 'retry' && inRace()) game.message('Connection lost\nReconnecting', 4); if (s === 'lost') { const end = done && game.state === 'race'; if (inRace() && !end) game.stop(); drop(); if (shut && !end && goHome()) return; say.textContent = say.dataset.last || 'The connection to the room was lost.'; if (!dlg.open && !end) dlg.showModal(); } draw(); } }); goText();
  }
  function drop() { if (inRace()) { net.send({ t: 'quit' }); game.stop(); } stopSync(); if (net) net.close(); net = room = race = null; me = null; mySlot = -1; seat = false; game.lockTrack(null); game.lockClass(null); goText(); draw(); }
  // Im Menü sind nur die Autos wählbar, die man hier fahren darf: freie und eigene; der Host fährt alles
  function fence() { if (room) game.lockClass(room.settings.cls, me?.garage ? [...(room.settings.free || []), ...me.garage] : null, room.settings.armed); }
  function join() { const c = game.choice(), key = JSON.stringify(c); if (!net || !idle() || room?.phase === 'done' || key === sentPick) return; sentPick = key; net.send({ t: 'join', car: c.id, color: Math.max(0, game.SPECS[c.id].colors.indexOf(c.color)), who: c.who, outfit: c.outfit, stick: !!c.stick, deco: c.deco, tyre: c.tyre }); }
  game.on('choice', () => { if (net && room && playing()) join(); }); game.on('state', (s) => { if (s === 'menu') { if (shut && goHome()) return; stopSync(); goText(); if (net && room && idle()) follow(room.settings.track); } });
  let resting = false; game.on('idle', (on) => { resting = on; if (net) net.send({ t: 'idle', on }); });
  game.on('item', () => { if (S && net) net.send({ t: 'use' }); }); game.on('present', () => { if (S && net) net.send({ t: 'use', gift: true }); });
  game.on('leave', () => { if (!net) return; if (race && room && !idle()) { quit = true; net.send({ t: 'quit' }); } stopSync(); draw(); dlg.showModal(); });

  function text(m) {
    if (m.t === 'welcome') { me = m; say.textContent = ''; say.dataset.last = ''; }
    else if (m.t === 'lobby') { if (follow(m.settings.track)) return; const first = !room, cls = room?.settings.cls; room = m; if (cls !== m.settings.cls) { fence(); sentPick = ''; if (!first && playing()) join(); } if (first && idle() && !watch) join(); watch = false;
      // Nach einem Verbindungsabbruch hat der Dienst den Platz freigegeben: wer einen hatte, setzt sich wieder
      if (seat && idle()) { seat = false; if (!playing()) { sentPick = ''; join(); } }
      // Zurück in der Lobby ohne Ergebnis: der Host hat das Rennen beendet, hier läuft es sonst ohne Gegner weiter
      if (m.phase === 'lobby') { const cut = inRace() && !done; race = null; if (cut) { game.stop(); stopSync(); say.textContent = 'The host ended the race.'; if (!dlg.open) dlg.showModal(); } } draw(); }
    else if (m.t === 'garage') { me.garage = m.list; fence(); if (shop) shop.load(); sentPick = ''; if (playing() && idle()) join(); draw(); }
    else if (m.t === 'joined' || m.t === 'denied') { say.textContent = m.msg === 'joined' || m.msg === 'car changed' ? '' : m.msg[0].toUpperCase() + m.msg.slice(1) + '.'; }
    else if (m.t === 'race') { const fresh = !race || race.race_id !== m.race_id; race = m; own = m.own; startAt = m.start_at; mySlot = m.cars.find((c) => c.uid === me.id)?.slot ?? -1; if (!fresh && m.arms) { const s = { k: 'sync', ...m.arms }; armLog.push(s); game.arm(s); } if (fresh) { armLog = []; quit = done = false; run(); } else if (S) { owners(); net.send({ t: 'loaded', race_id: m.race_id }); } draw(); }
    else if (m.t === 'zone') { if (race?.zone) race.zone.push(m.ev); game.zone(m.ev); }
    else if (m.t === 'gift') { if (race?.gifts) race.gifts.push(m.ev); game.gift(m.ev); }
    else if (m.t === 'arm') { armLog.push(m); game.arm(m); }
    else if (m.t === 'go') startAt = m.start_at; else if (m.t === 'own') { own = m.list; owners(); }
    else if (m.t === 'bump') { if (S) S.bump(m); } else if (m.t === 'dent') { if (S) S.dent(m); }
    else if (m.t === 'form') { if (race) { race.form = m.list; m.list.forEach(pace); } }
    else if (m.t === 'lap') { const c = m.man && S?.car(m.slot); if (c) game.form?.lap(c, m.time, m.lap); lap(m); } else if (m.t === 'results') { if (race && race.race_id === m.race_id) { done = true; pay = m.list.find((r) => r.uid === me.id)?.coins || 0; if (pay && shop) shop.earned(); final(m.list.map((r) => ({ uid: r.uid, driver: r.name, name: r.name + (r.helped && r.human ? ' (with AI help)' : ''), car: r.car, place: r.place ?? '–', time: r.place ? r.time : 0, best: r.best || 0, status: STATUS[r.status] || '' }))); } }
    else if (m.t === 'pings') { pings = m.list; if (dlg.open) draw(); } else if (m.t === 'closed' || m.t === 'error') { if (m.t === 'closed') shut = true; say.dataset.last = m.msg[0].toUpperCase() + m.msg.slice(1) + '.'; say.textContent = say.dataset.last; }
  }

  /* ---------- Rennen ---------- */
  // während des Ladens beendet oder verlassen: kein Fehler; läuft schon das nächste Rennen, dieses laden
  const over = () => { if (race) run(); else if (net && !quit) { say.textContent = 'The host ended the race.'; draw(); if (!dlg.open) dlg.showModal(); } };
  async function run() {
    if (loading || !race || moving) return; if (race.track && race.track !== T.id) { follow(race.track); return; } loading = true; stopSync(); if (dlg.open) dlg.close(); const r = race;
    try {
      const list = await game.begin({ cls: r.cls, laps: r.laps, damage: r.damage, zone: r.zone || false, arms: r.arms ? { start: r.arms, log: armLog, send: (m) => net && net.send(m) } : null, gifts: r.gifts ? { log: r.gifts, send: (m) => net && net.send(m) } : null, net: true, clock: () => (startAt === null || !net ? -9 : (S ? S.time : net.now()) - startAt),
        cars: r.cars.map((c) => ({ id: c.car, slot: c.slot, color: game.SPECS[c.car]?.colors[c.color] || '#888888', mine: c.uid === me.id, name: c.name, remote: own.find((o) => o[0] === c.slot)?.[1] !== me.id, skill: c.skill, uid: c.uid, who: c.who, outfit: c.outfit, stick: c.stick, deco: c.deco || undefined, tyre: c.tyre })) });
      loading = false; if (!net || race !== r && race?.race_id !== r.race_id) { game.stop(); over(); return; }
      game.setNet({}); S = createSync({ W: game.W, T, now: net.now, states: net.states, send: net.send }); S.attach(list); owners(); for (const [slot, prog, n, fin, best] of race.at || []) { const c = S.car(slot); if (c && prog > 0) { c.net.prog = prog; c.lap = n + 1; if (fin) c.done = fin; if (best) c.best = best; } } (race.form || []).forEach(pace); net.send({ t: 'loaded', race_id: r.race_id });
      if (dlg.open) dlg.close();
    } catch (e) { loading = false; if (!net || race !== r) { over(); return; }
      console.error(e); say.textContent = 'The race could not be loaded on this computer.'; if (net) net.send({ t: 'quit' }); if (!dlg.open) dlg.showModal(); draw(); }
  }
  function stopSync() { if (S) { S.detach(); S = null; } }
  function owners() { if (S && me) { S.owners(own, me.id); game.form?.set(); } }
  const pace = ([slot, id, t]) => { const c = S?.car(slot); if (c) game.form?.know(c, t, game.SPECS[id]); };   // Bestrunden der Menschen: danach richten sich die Gegner
  // Fährt gerade die KI mein Auto (Aussetzer, Fenster im Hintergrund, Rückkehr)? Dann zurückholen, sobald dieser Rechner wieder mitläuft
  setInterval(() => {
    if (!S || !net?.open || document.hidden || quit || done) return; const o = own.find((x) => x[0] === mySlot), c = S.car(mySlot); if (o && o[2] && c && !c.done && (o[1] === me.id || o[1] === null || c.net.track.size() > 2)) { net.send({ t: 'claim' }); if (resting) net.send({ t: 'idle', on: true }); }
    for (const x of S.cars) if (x.net.prog && x.net.track.size() > 2 && !x.ghost) { x.prog = x.net.prog + Math.max(0, wrap(x.loc.s - x.net.prog % T.length)); x.lastS = x.loc.s; x.net.prog = 0; }
  }, 400);
  const wrap = (d) => d - T.length * Math.round(d / T.length);
  // Der Server zählt: seine Zeiten ersetzen die eigenen
  function lap(m) {
    const c = S?.car(m.slot); if (!c) return; if (m.ok) c.best = c.nb = Math.min(c.nb || 1e9, m.time); if (m.finish) c.done = m.finish; if (!m.ok && c.mine) game.message('Lap not counted', 3);
    else if (m.rec) game.message(`${c.mine ? 'New' : `${c.name}: new`} ${m.rec} record\n${fmt(m.time)}`, 4); else if (m.cut && c.mine) game.message('Off the track: this lap is no record', 4);
  }
  // Endstand: erst die Siegerehrung, dann die Tafel. Die Autos stehen dabei auf jedem Rechner für sich, das Netz ist fertig
  function final(list) { if (!inRace()) return; if (game.state !== 'race') { result(list); return; } stopSync(); podium.play(list, () => { if (game.state !== 'race') return; game.finish(list); document.getElementById('rMenu').focus(); if (pay && shop) document.getElementById('rSub').textContent += `. You earn ${pay} coins`; }); }
  function result(list) { if (inRace()) game.finish(list); }

  draw(); window.__raceNet = { get S() { return S; }, get net() { return net; }, get room() { return room; }, get race() { return race; }, get own() { return own; }, go, send: (o) => net.send(o), dlg };   // Zugriff für Prüfläufe
  let back = null; try { back = sessionStorage.getItem('race.back'); sessionStorage.removeItem('race.back'); } catch { /* ohne Speicher */ }
  if (back && info.ok) { watch = back === 'watch'; draw(); dlg.showModal(); go(); } else if (cfg.ticket && (info.ok || info.signin)) { draw(); dlg.showModal(); }
}

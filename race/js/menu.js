/* Race – Menü: Klasse → Auto → Lack und Fahrer, Rennoptionen; dazu Einstellungen, Pause und Ergebnistafel.
 *   createMenu({ start, show, paint, audio, again, leave, resume, restart }) → { open(), close(), choice(), setClass(), lock(), results(), … }
 * Jede Wahl wird je Klasse bzw. je Auto gemerkt (core.js store). */
import { fits } from './track.js';
import { CHOICE, TYRES, rig, tyred } from './tyres.js';
import { $, P, el, fmt, nth, store, still, bus } from './core.js';
import { SPECS } from './specs.js';
import * as GA from './garage.js';
const num = (x) => Math.round(x).toLocaleString('en-US');

export function createMenu(on) { let { track } = on;
  const form = $('menu'), key = (k) => k + '.' + cls; let cls = store.get('cls', 'classic'), id = null, locked = null, armed = true, may = null, crew = {}, listed = false;

  /* ---------- Klassen ---------- */
  function classes() {
    const list = Object.keys(GA.CLASSES).filter((c) => GA.cars(c).length); const free = list.filter((c) => fits(track, c)); if (!locked && !free.includes(cls)) cls = free[0] || list[0];
    $('classes').replaceChildren(...list.map((c) => { const n = GA.cars(c).length, i = el('input', { type: 'radio', name: 'cls', value: 'cls-' + c, checked: c === cls, disabled: locked ? c !== locked : !fits(track, c) }); i.onchange = () => setClass(c); return el('label', {}, i, el('b', { text: GA.CLASSES[c] }), el('span', { text: locked || fits(track, c) ? (n === 1 ? '1 vehicle' : n + ' vehicles') : 'Not on this track' })); }));
  }
  const nice = () => (locked ? armed : $('mode').value === 'nice');   // Waffen an? Im Raum entscheidet der Host
  function setClass(c, want) {
    if (!(c in GA.CLASSES) || !GA.cars(c).length || (locked ? c !== locked : !fits(track, c))) return; cls = c; store.set('cls', c); const l = GA.cars(c).filter((k) => !may || may.includes(k)); if (!l.length) l.push(...GA.cars(c)); const old = want || store.get('car.' + c, l[0]); id = l.includes(old) ? old : l[0];
    for (const i of form.querySelectorAll('[name=car]')) { const no = !!may && SPECS[i.value].cls === c && !may.includes(i.value), t = i.parentElement.querySelector('.need'); i.disabled = no; if (no && !t) i.parentElement.append(el('span', { class: 'need', text: 'Not yours yet, see Garage in the lobby' })); else if (!no && t) t.remove(); }
    for (const i of form.querySelectorAll('[name=cls]')) i.checked = i.value === 'cls-' + c; for (const e of $('cars').children) e.hidden = e.dataset.cls !== c;
    crew = { who: store.get('who.' + c, GA.homeCrew(c)), outfit: store.get('outfit', 'knight'), stick: store.get('stick', '0') === '1', deco: store.get('deco', 'none') }; if (!(crew.deco in GA.DECOS)) crew.deco = 'none'; if (!(crew.who in GA.DRIVERS)) crew.who = 'man'; crewForm(); modeNote(); pick(id);
  }

  /* ---------- Autos ---------- */
  function list() {
    $('cars').replaceChildren(...GA.cars().map((c) => { const s = SPECS[c], i = el('input', { type: 'radio', name: 'car', value: c }); i.onchange = () => (s.cls === cls ? pick(c) : setClass(s.cls, c)); const l = el('label', {}, i, el('b', { text: s.name }), el('span', { text: `${s.year}, ${num(s.power)} hp, ${s.drive.toLowerCase()}` })); l.dataset.cls = s.cls; let t = 0; l.onpointerenter = () => { t = setTimeout(() => GA.peek(c), 120); }; l.onpointerleave = () => clearTimeout(t); return l; }));
  }
  function pick(c) {
    id = c; store.set(key('car'), c); const s = SPECS[c]; for (const i of form.querySelectorAll('[name=car]')) i.checked = i.value === c; paints(); $('plateName').textContent = s.name;
    form.querySelector(`[name=car][value="${c}"]`)?.closest('label').scrollIntoView({ block: 'nearest' });
    // Balken im Vergleich zum Besten der Klasse
    const all = GA.cars(cls).map((k) => SPECS[k]), pw = (x) => x.power / x.mass * 1000, row = (id2, v, f, t) => { $(id2).max = Math.max(...all.map(f)); $(id2).value = v; $(id2 + 'T').textContent = t; };
    row('sPow', s.power, (x) => x.power, num(s.power) + ' hp'); row('sTor', s.torque, (x) => x.torque, num(s.torque) + ' Nm'); row('sPw', pw(s), pw, num(pw(s)) + ' hp/t'); $('sMass').textContent = num(s.mass) + ' kg'; $('sGears').textContent = s.gears.length + ' gears, ' + s.drive.toLowerCase(); rubber(); on.show(); bus.emit('choice', choice());
  }
  const color = () => { const c = store.get('color.' + id, ''); return SPECS[id].colors.includes(c) ? c : SPECS[id].colors[0]; };
  function paints() {
    $('paints').replaceChildren(...SPECS[id].colors.map((c, n) => { const NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'), ci = document.createElementNS(NS, 'circle'); sv.setAttribute('viewBox', '0 0 32 32'); sv.setAttribute('aria-hidden', 'true'); for (const [k, v] of [['cx', 16], ['cy', 16], ['r', 16], ['fill', c]]) ci.setAttribute(k, v); sv.append(ci);
      const i = el('input', { type: 'radio', name: 'paint', checked: c === color(), 'aria-label': 'Paint ' + (n + 1) }); i.onchange = () => { store.set('color.' + id, c); on.paint(c); bus.emit('choice', choice()); }; return el('label', {}, sv, i); }));
  }

  /* ---------- Reifen: je Auto gemerkt, für Regen getrennt ---------- */
  function rubber() {
    const s = SPECS[id], k = store.get('tyre.' + (on.course?.wet ? 'wet.' : on.course?.snow ? 'snow.' : '') + id, ''), auto = on.course ? rig(on.course, s).tyre : s.tyre, name = (t) => (TYRES[t] || TYRES.road).name, sel = $('tyre');
    sel.replaceChildren(...Object.entries(CHOICE).filter(([c]) => c !== s.tyre).map(([c, t]) => new Option(c === '' ? `${t} (${name(auto)})` : c === 'own' ? `${t} (${name(s.tyre)})` : t, c, false, c === k))); if (sel.value !== k) sel.value = ''; $('sTyre').textContent = name(on.course ? rig(on.course, tyred(s, sel.value)).tyre : tyred(s, sel.value).tyre);
  }
  $('tyre').addEventListener('change', () => { store.set('tyre.' + (on.course?.wet ? 'wet.' : on.course?.snow ? 'snow.' : '') + id, $('tyre').value); rubber(); bus.emit('choice', choice()); });

  /* ---------- Fahrer ---------- */
  async function crewForm() {
    for (const i of form.querySelectorAll('[name=who]')) i.checked = i.value === crew.who; $('stick').checked = crew.stick; $('deco').value = crew.deco; const duck = crew.who === 'duck' || crew.stick; $('outfitRow').hidden = !duck; if (!duck || listed) return; listed = true;
    const o = await GA.outfits(); if (!o.some(([, k]) => k === crew.outfit)) crew.outfit = 'none'; $('outfit').replaceChildren(...o.map(([t, k]) => new Option(t, k, false, k === crew.outfit)));
  }
  const crewed = () => { crewForm(); on.show(); bus.emit('choice', choice()); };
  $('who').append(...Object.entries(GA.DRIVERS).map(([k, t]) => { const i = el('input', { type: 'radio', name: 'who', value: k }); i.onchange = () => { crew.who = k; store.set(key('who'), k); crewed(); }; return el('label', {}, i, el('b', { text: t })); }));
  $('deco').append(...Object.entries(GA.DECOS).map(([k, t]) => el('option', { value: k, text: t }))); $('deco').onchange = (e) => { crew.deco = e.target.value; store.set('deco', crew.deco); crewed(); };
  $('stick').onchange = (e) => { crew.stick = e.target.checked; store.set('stick', crew.stick ? 1 : 0); crewed(); }; $('outfit').onchange = (e) => { crew.outfit = e.target.value; store.set('outfit', crew.outfit); crewed(); };

  /* ---------- Optionen ---------- */
  for (const [k, d] of [['mode', 'race'], ['opp', '3'], ['laps', '3'], ['level', '0.6'], ['hurt', '1'], ['vol', '60'], ['blur', still ? '0' : '60'], ['names', '1'], ['guide', '0'], ['storm', '1'], ['war', '1'], ['zone', '1'], ['fps', '0']]) { const e = $(k); e.value = P.get(k) ?? store.get(k, d); if (e.value === '') e.value = d; e.addEventListener('change', () => store.set(k, e.value)); }
  // Die bewaffnete Klasse merkt sich ihre eigene Wahl und beginnt mit Waffen; in einem Raum entscheidet der Host (lock)
  const modes = { [GA.ARMED]: P.get('mode') === 'race' ? 'race' : store.get('mode.nice', 'nice'), other: $('mode').value }, kind = () => (cls === GA.ARMED ? cls : 'other'), modeNote = () => { const m = $('mode'); m.value = modes[kind()]; $('modeNote').hidden = m.value !== 'nice'; }; modeNote(); $('mode').addEventListener('change', () => { modes[kind()] = $('mode').value; store.set('mode', modes.other); store.set('mode.nice', modes[GA.ARMED]); modeNote(); on.show(); });
  $('gfx').addEventListener('change', () => { store.set('gfx', $('gfx').value); location.reload(); }); $('vol').addEventListener('input', () => on.volume($('vol').value / 100)); $('blur').addEventListener('input', () => on.blur($('blur').value / 60));
  const dialog = (d, b) => { for (const x of document.querySelectorAll(b)) x.addEventListener('click', () => $(d).showModal()); }; dialog('settings', '.bSettings'); dialog('controls', '.bControls'); for (const b of document.querySelectorAll('.shut')) b.addEventListener('click', () => b.closest('dialog').close());
  form.addEventListener('submit', (e) => { e.preventDefault(); on.start(); });

  /* ---------- Pause ---------- */
  let act = null; const pause = $('pause'); pause.addEventListener('close', () => { const a = act; act = null; if (a) a(); else on.resume(); });
  const does = (b, f) => $(b).addEventListener('click', () => { act = f; pause.close(); }); $('pGo').addEventListener('click', () => pause.close()); does('pRe', () => on.restart()); does('pMenu', () => on.leave());
  function openPause(net) { $('pTitle').textContent = net ? 'Race menu' : 'Paused'; $('pNote').hidden = !net; $('pRe').hidden = !!net; $('pMenu').textContent = net ? 'Leave race' : 'Back to menu'; pause.showModal(); $('pGo').focus(); }

  /* ---------- Ergebnis: rows = [{ place, name, car, time, gap, best, status, mine }] ---------- */
  $('rAgain').addEventListener('click', () => on.restart()); $('rMenu').addEventListener('click', () => on.leave());
  function results(rows, o = {}) {
    const me = rows.find((r) => r.mine), first = $('results').hidden; $('rTitle').textContent = o.title || (me && me.time ? nth(me.place) + ' place' : 'Results'); $('rSub').textContent = o.sub || ''; $('rAgain').hidden = !!o.net; const fast = Math.min(...rows.map((r) => r.best || 1e9));
    $('rRows').replaceChildren(...rows.map((r) => el('tr', { class: r.mine ? 'me' : '' }, el('td', { text: String(r.place) }), el('th', { scope: 'row', text: r.name }), el('td', { text: SPECS[r.car]?.name || r.car || '' }), el('td', { class: 'n t', text: r.time ? fmt(r.time) : r.status || 'On track' }), el('td', { class: 'n', text: r.place === 1 || !r.gap ? (r.time && r.place === 1 ? 'Winner' : '–') : '+' + (r.gap < 60 ? r.gap.toFixed(3) : fmt(r.gap)) }), el('td', { class: 'n' + (r.best && r.best === fast ? ' fast' : ''), text: fmt(r.best) + (r.best && r.best === fast ? ' (fastest)' : '') }))));
    $('results').hidden = false; if (first) (o.net ? $('rMenu') : $('rAgain')).focus();
  }

  const choice = () => ({ cls, id, color: color(), who: crew.who, outfit: crew.outfit, stick: crew.stick, deco: crew.deco, tyre: store.get('tyre.' + (on.course?.wet ? 'wet.' : on.course?.snow ? 'snow.' : '') + id, '') });
  return {
    ready() { list(); classes(); setClass(cls); }, choice,
    // andere Strecke vorgemerkt: Klassen und Reifen richten sich danach
    course(t) { track = t.id; on.course = t; classes(); setClass(cls); },
    setClass, results, pause: openPause, closePause() { act = () => {}; if (pause.open) pause.close(); act = null; },
    // l = Autos, die man in diesem Raum fahren darf (null = alle), arms = fahren dort Waffen mit?
    lock(c, l = null, arms = true) { const old = nice(); armed = !!arms; const was = String(may); locked = c && c in GA.CLASSES ? c : null; may = locked ? l : null; classes(); if ((locked && cls !== locked) || String(may) !== was) setClass(locked || cls); else if (old !== nice()) on.show(); },
    options: () => ({ opp: +$('opp').value, laps: +$('laps').value, level: +$('level').value, damage: +$('hurt').value, nice: nice() }),
    open() { form.hidden = false; $('results').hidden = true; }, close() { form.hidden = true; $('results').hidden = true; }, busy(t) { $('go').disabled = !!t; $('go').textContent = t || 'Start race'; },
    soon(on) { $('go').disabled = false; $('go').textContent = on ? 'Starts when ready' : 'Start when ready'; }
  };
}

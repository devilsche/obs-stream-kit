/* Prüft race/js/lobby.js ohne Browser (Aufruf durch test_race_lobby_js.py): Fantasie-DOM, Fantasie-WebSocket, leeres Rennen.
 * Ausgabe: eine JSON-Zeile je Fall. */
import { register } from 'node:module';
// wie die importmap in race/index.html: 'three' liegt in race/vendor (lobby.js lädt über podium.js auch cars.js)
const vendor = new URL('../../race/vendor/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => s === 'three' ? { url: '${vendor}three.module.js', shortCircuit: true } : s.startsWith('three/addons/') ? { url: '${vendor}addons/' + s.slice(13), shortCircuit: true } : n(s, c)`));
class Node { constructor(tag) { this.tag = tag; this.kids = []; this.dataset = {}; this.hidden = false; this.textContent = ''; this.value = ''; this.open = false; this.classList = { toggle() {}, add() {}, remove() {} }; }
  append(...k) { this.kids.push(...k); } replaceChildren(...k) { this.kids = k; } add(o) { this.kids.push(o); } get options() { return this.kids; } setAttribute(k, v) { this['@' + k] = v; } removeAttribute(k) { delete this['@' + k]; } addEventListener() {} querySelector() { return new Node('x'); }
  showModal() { this.open = true; } close() { this.open = false; } focus() {} }
const ids = {}; globalThis.window = globalThis; globalThis.__RACE_NET__ = { ticket: '/t', login: '/l' }; globalThis.location = { search: '', protocol: 'http:', host: 'x' }; globalThis.matchMedia = () => ({ matches: false });
globalThis.document = { createElement: (t) => new Node(t), getElementById: (i) => ids[i] || (ids[i] = new Node(i)), head: new Node('head'), body: new Node('body'), hidden: false }; globalThis.Option = class { constructor(t, v) { this.text = t; this.value = v; } };
const mem = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; }; for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, k, { value: mem(), configurable: true });
globalThis.fetch = async () => ({ headers: { get: () => 'application/json' }, json: async () => ({ ok: true, ws: '/race-ws/A', ticket: 'x' }) });
const socks = []; globalThis.WebSocket = class { constructor() { socks.push(this); this.sent = []; setTimeout(() => this.onopen()); } send(d) { if (typeof d === 'string') this.sent.push(JSON.parse(d)); } close() {} };
const nap = (ms) => new Promise((f) => setTimeout(f, ms)), { mount } = await import('../../race/js/lobby.js');

const subs = {}, calls = [], choice = { id: 'm3', color: '#1', who: 'man', outfit: 'none', stick: false }; let state = 'menu';
const J = { Vec3: class {}, GroupFilterTable: class { AddRef() {} Release() {} }, destroy() {} };
const game = { T: { length: 1000 }, W: { J, hits: [], dents: [], step() {} }, SPECS: { m3: { name: 'M3', colors: ['#1'] } }, CLASSES: { classic: 'Classics' }, get state() { return state; }, choice: () => choice, lockClass() {}, lockTrack() {}, track: "forest", setNet() {}, message() {},
  on: (n, f) => { subs[n] = f; }, begin: async () => { state = 'race'; return []; }, stop() { calls.push('stop'); state = 'menu'; subs.state('menu'); }, finish() { calls.push('finish'); } };
await mount(game, new Node('mp')); const L = globalThis.__raceNet, settings = { cls: 'classic', classes: ['classic'], laps: 3, fill: 6, level: 0.6, damage: 1 };
const lobby = (phase, playing) => ({ t: 'lobby', phase, settings, list: [{ id: 'me', name: 'Me', online: true, playing, car: 'm3' }] }), race = { t: 'race', race_id: 'r1', phase: 'race', start_at: 1, laps: 3, cls: 'classic', damage: 1, cars: [], own: [], at: [] };
const last = () => socks[socks.length - 1], get = (m) => last().onmessage({ data: JSON.stringify(m) }), joins = () => last().sent.filter((m) => m.t === 'join').length, hello = async () => { await nap(5); get({ t: 'welcome', id: 'me', host: false, code: 'A', now: 1 }); };
const again = async () => { const n = socks.length; last().onclose({ code: 1006 }); while (socks.length === n) await nap(20); await hello(); };

await L.go(); await hello(); get(lobby('lobby', false)); const first = joins(); get(lobby('lobby', true));
await again(); get(lobby('lobby', false)); console.log(JSON.stringify({ first, back: joins() })); get(lobby('lobby', true));
// zuschauen heißt zuschauen, auch nach einem Abbruch
get(lobby('lobby', false)); await again(); get(lobby('lobby', false)); console.log(JSON.stringify({ watcher: joins() }));
// der Host beendet das Rennen
get(race); await nap(20); const running = !!L.S && state === 'race'; get(lobby('lobby', false)); console.log(JSON.stringify({ running, calls: [...calls], state, S: !!L.S, dlg: L.dlg.open }));
// normales Ende: das Ergebnis bleibt stehen
calls.length = 0; get({ ...race, race_id: 'r2' }); await nap(20); get({ t: 'results', race_id: 'r2', list: [] }); get(lobby('done', false)); get(lobby('lobby', false)); console.log(JSON.stringify({ end: [...calls] })); process.exit(0);

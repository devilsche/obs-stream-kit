/* Race – ein Tab je Kanal: wer den Link im Chat noch einmal anklickt, soll nicht zweimal im Rennen sitzen. Ein Link kann keinen offenen Tab nach vorn holen,
 * deshalb meldet sich der ältere Tab, und der neue bietet an, dort weiterzumachen oder hier zu übernehmen.
 *   claim(kanal, weg)              dieser Tab gehört zum Kanal (Adresse der Lobby-Seite); weg() = ein anderer Tab übernimmt
 *   taken(kanal) → Promise<bool>   ist schon ein Tab offen?      take(kanal) alle anderen sollen gehen */
const open = () => (typeof BroadcastChannel === 'function' ? new BroadcastChannel('race-lobby') : null), me = Math.random().toString(36).slice(2);
let bc = null;
export function claim(key, away) { bc ||= open(); if (!bc) return; bc.onmessage = ({ data: d }) => { if (d.key !== key || d.from === me) return; if (d.t === 'who') bc.postMessage({ t: 'here', key, from: me }); else if (d.t === 'take') away(); }; }
export function taken(key, wait = 250) { const c = open(); if (!c) return Promise.resolve(false); return new Promise((ok) => { const end = (v) => { c.close(); ok(v); }; c.onmessage = ({ data: d }) => { if (d.t === 'here' && d.key === key && d.from !== me) end(true); }; c.postMessage({ t: 'who', key, from: me }); setTimeout(() => end(false), wait); }); }
export function take(key) { const c = open(); if (c) { c.postMessage({ t: 'take', key, from: me }); c.close(); } }

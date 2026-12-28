/* Race – Lackwahl für Gegner: die Farbe, die sich am deutlichsten von allen schon vergebenen unterscheidet.
 * Beim gleichen Modell zählt der Abstand voll, bei anderen Fahrzeugen zur Hälfte. race_srv/room.py rechnet genauso. */
const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
export function gap(a, b) { const [r, g, u] = rgb(a), [x, y, z] = rgb(b), m = (r + x) / 2; return Math.sqrt((2 + m / 256) * (r - x) ** 2 + 4 * (g - y) ** 2 + (2 + (255 - m) / 256) * (u - z) ** 2); }
export function fresh(id, colors, used) { let best = colors[0], far = -1; for (const c of colors) { let d = 1e9; for (const [k, u] of used) d = Math.min(d, gap(c, u) * (k === id ? 1 : 2)); if (d > far) { far = d; best = c; } } return best; }

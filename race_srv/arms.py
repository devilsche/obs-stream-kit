"""Race Mehrspieler: Fahrmodus „Have a nice day“ – Maschinengewehr, Raketen, Minen, Öl und Reparatur.

Der Rechner des Schützen entscheidet, ob er trifft, der des Getroffenen rechnet den Schaden (race/js/guns.js). Der Server führt, was alle gleich
sehen müssen: Abholpunkte, Vorrat, Minen, Öl und Abschüsse. Er lässt nur durch, was möglich ist: höchstens so viele Treffer, wie die Waffe
schießt, nur in Reichweite, nur Waffen, die jemand hat. Zahlen und Orte kommen über race/net.json ("arms").
"""
import math

NEAR = 30.0              # so weit darf eine Meldung wegen Laufzeit neben der letzten bekannten Lage liegen (m)
BLAME = 6.0              # so lange zählt ein Treffer als Ursache eines Totalschadens (s)


def _num(v, lo=-1e5, hi=1e5):
    ok = isinstance(v, (int, float)) and not isinstance(v, bool) and lo <= v <= hi
    return float(v) if ok else None


def _int(v, hi=2 ** 53):
    return v if isinstance(v, int) and not isinstance(v, bool) and 0 <= v < hi else None


class Arms:
    def __init__(self, track, rules, rng):
        self.tr, self.r, self.rng = track, rules, rng
        self.picks = [[rng.choice(rules["names"]), 0.0] for _ in track.arms]     # was dort liegt, ab wann
        self.items, self.belts = {}, {}         # Startplatz → [Waffe, Anzahl] | Schüsse
        self.laid, self.rockets = {}, {}        # Nummer → Meldung (Minen, Öl) | (Startplatz, Zeit)
        self.ammo, self.blame, self.down = {}, {}, set()

    def state(self, t):
        """Stand für jemanden, der dazukommt."""
        self._tidy(t)
        return {"pick": self.picks, "items": [[s, *i] for s, i in self.items.items()], "belts": [[s, n] for s, n in self.belts.items()],
                "laid": list(self.laid.values())}

    def _tidy(self, t):
        self.laid = {k: m for k, m in self.laid.items() if t < m["at"] + self.r[m["w"]]["life"]}
        self.rockets = {k: v for k, v in self.rockets.items() if t < v[1] + self.r["rocket"]["life"] + 2}

    def moved(self, t, c, x0, z0, wreck, half=0.95):
        """Auto c ist von (x0, z0) nach c.last gefahren. → Ereignisse (Abholpunkt, Abschuss)"""
        out = []
        if wreck and c.slot not in self.down:
            self.down.add(c.slot)
            self.items.pop(c.slot, None)
            self.belts.pop(c.slot, None)
            by, at = self.blame.pop(c.slot, (None, -99.0))
            out.append({"t": "arm", "k": "kill", "slot": c.slot, "by": by if t - at < BLAME else None})
        if not wreck:
            self.down.discard(c.slot)
        if wreck or t <= 0:
            return out
        x, z = c.last[1], c.last[2]
        dx, dz = x - x0, z - z0
        l2 = dx * dx + dz * dz
        for n, (px, pz) in enumerate(self.tr.arms):
            if t < self.picks[n][1] or abs(px - x) > 40 or abs(pz - z) > 40:
                continue
            f = min(1.0, max(0.0, ((px - x0) * dx + (pz - z0) * dz) / l2)) if 0 < l2 < 900 else 1.0
            if math.hypot(x0 + dx * f - px if l2 < 900 else x - px, z0 + dz * f - pz if l2 < 900 else z - pz) > self.r["grab"] + half:
                continue
            w = self.picks[n][0]
            self.picks[n] = [self.rng.choice(self.r["names"]), round(t + self.r["back"], 2)]
            if w == "fix":
                c.dents, c.dmg = [], None
            elif w == "belt":
                self.belts[c.slot] = self.r["belt"]["shots"]
            else:
                self.items[c.slot] = [w, self.r[w]["n"]]
            out.append({"t": "arm", "k": "take", "slot": c.slot, "n": n, "w": w, "next": self.picks[n][0], "at": self.picks[n][1]})
        return out

    def _shots(self, slot, n, t):
        """Wie viele von n Treffern die Waffe in dieser Zeit abgeben konnte."""
        tok, at = self.ammo.get(slot, (6.0, t))
        tok = min(6.0, tok + max(0.0, t - at) / self.r["gun"]["every"] * 1.1)
        k = min(n, int(tok))
        extra = min(n - k, self.belts.get(slot, 0))
        if extra:
            self.belts[slot] -= extra
        self.ammo[slot] = (tok - k, t)
        return k + extra

    @staticmethod
    def _gap(a, x, z):
        return math.hypot(a.last[1] - x, a.last[2] - z) if a.last else 1e9

    def handle(self, t, uid, m, cars):
        """Meldung eines Rechners prüfen; cars = Startplatz → Car. → Nachricht an alle anderen oder None"""
        k = m.get("k")
        if t <= 0:
            return None

        def mine(slot):
            c = cars.get(slot) if _int(slot, 99) is not None else None
            return c if c and c.owner == uid and c.last else None

        if k == "gun":
            rows, g = m.get("g"), []
            if not isinstance(rows, list) or len(rows) > 10:
                return None
            for r in rows:
                if not isinstance(r, list) or len(r) != 3 or not isinstance(r[2], list) or len(r[2]) > 10:
                    return None
                c, hits = mine(r[0]), []
                if not c or c.finish is not None:
                    continue
                for h in r[2]:
                    if not isinstance(h, list) or len(h) != 2 or _int(h[0], 99) is None or _int(h[1], 100) is None:
                        return None
                    o = cars.get(h[0])
                    if not o or o is c or not o.last or self._gap(c, o.last[1], o.last[2]) > self.r["gun"]["range"] + NEAR:
                        continue
                    n = self._shots(c.slot, h[1], t)
                    if n:
                        self.blame[o.slot] = (c.slot, t)
                        hits.append([o.slot, n])
                g.append([c.slot, 1 if r[1] else 0, hits])
            return {"t": "arm", "k": "gun", "g": g} if g else None

        if k == "use":
            c, w, i = mine(m.get("slot")), m.get("w"), _int(m.get("id"))
            have = self.items.get(c.slot) if c else None
            if not have or have[0] != w or i is None or c.finish is not None or i in self.laid or i in self.rockets:
                return None
            if w == "rocket":
                v = {a: _num(m.get(a)) for a in ("x", "y", "z", "yaw", "v")}
                to = _int(m.get("to"), 99)
                if None in v.values() or self._gap(c, v["x"], v["z"]) > NEAR or not 0 < v["v"] < 220:
                    return None
                self.rockets[i] = (c.slot, t)
                out = {"slot": c.slot, "w": w, "id": i, "to": -1 if to is None else to, **{a: round(b, 3) for a, b in v.items()}}
            else:
                s, q = _num(m.get("s")), _num(m.get("q"), -7, 7)
                if s is None or q is None or abs(self.tr.step(c.last[3], s % self.tr.length)) > NEAR:
                    return None
                out = {"slot": c.slot, "w": w, "id": i, "s": round(s % self.tr.length, 2), "q": round(q, 2), "at": round(t, 2)}
                self._tidy(t)
                self.laid[i] = out
            have[1] -= 1
            if have[1] <= 0:
                del self.items[c.slot]
            return {"t": "arm", "k": "use", **out}

        if k == "boom":
            i = _int(m.get("id"))
            r = self.rockets.get(i) if i is not None else None
            v = {a: _num(m.get(a)) for a in ("x", "y", "z")}
            c = mine(r[0]) if r else None
            if not c or None in v.values() or self._gap(c, v["x"], v["z"]) > 700:
                return None
            del self.rockets[i]
            return self._blast(t, i, "rocket", c.slot, v, cars)

        if k == "trip":
            c, i = mine(m.get("slot")), _int(m.get("id"))
            h = self.laid.get(i) if i is not None else None
            if not c or not h or h["w"] != "mine":
                return None
            j = int(h["s"] / self.tr.ds) % self.tr.n
            v = {"x": self.tr.x[j] - self.tr.tz[j] * h["q"], "y": self.tr.y[j] + 0.3, "z": self.tr.z[j] + self.tr.tx[j] * h["q"]}
            if self._gap(c, v["x"], v["z"]) > NEAR:
                return None
            del self.laid[i]
            return self._blast(t, i, "mine", h["slot"], v, cars)
        return None

    def _blast(self, t, i, w, by, v, cars):
        for o in cars.values():
            if o.last and self._gap(o, v["x"], v["z"]) < self.r[w]["reach"] + 6:
                self.blame[o.slot] = (by, t)
        return {"t": "arm", "k": "boom", "id": i, "w": w, "by": by, **{a: round(b, 2) for a, b in v.items()}}

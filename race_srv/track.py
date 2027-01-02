"""Race Mehrspieler: Strecke und Grenzwerte je Auto aus race/net.json.

Der Server rechnet keine Physik. Er kennt aber Mittellinie und Leitplanken und zählt daraus Fortschritt und Runden
selbst; was ein Client über seine Runde behauptet, spielt keine Rolle.
"""
import json
import math
import os

from race_srv.garage import FREE

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, "race", "net.json")
CLASSES = ("classic", "muscle", "sport", "super", "gt", "tuning", "small", "bus", "truck", "pubg", "nice")
CELL = 24.0
MARGIN = 0.94      # gerechnete Bestrunde auf der Ideallinie aus net.json, mit Reserve für sehr gute Fahrer; Sprünge und Tempo prüft room.state() ohnehin
CUT = 6.5 + 1.1 + 1.0      # halbe Fahrbahn + Randstein (track.js HALF, KERB) + 1 m: weiter außen steht das ganze Auto neben der Strecke


SKIES = {"sun": "", "dusk": "-dusk", "night": "-night", "fog": "-fog", "rain": "-rain", "snow": "-snow"}      # Wetter → Endung der Strecke, wie under() in race/js/track.js


class Track:
    """locate(x, z, hint) → (i, s, q, y): nächster Stützpunkt, Weg ab Start (m), seitlicher Abstand (+ rechts), Höhe."""

    def __init__(self, d):
        self.n, self.ds, self.length = int(d["n"]), float(d["ds"]), float(d["length"])
        self.x, self.y, self.z, self.left, self.right = d["x"], d["y"], d["z"], d["left"], d["right"]
        n = self.n
        self.tx, self.tz = [], []
        for i in range(n):
            a, b = (i + 1) % n, (i - 1) % n
            dx, dz = self.x[a] - self.x[b], self.z[a] - self.z[b]
            m = math.hypot(dx, dz) or 1.0
            self.tx.append(dx / m)
            self.tz.append(dz / m)
        self.only = d.get("only")          # Klassen, die hier fahren dürfen; None = alle
        self.spots = d.get("spots")        # Orte für Redzone und Kisten (zone.py); None = gibt es hier nicht
        self.arms = d.get("arms") or []   # Abholpunkte der Waffen [x, z] (arms.py)
        self.cells = {}
        for i in range(n):
            self.cells.setdefault((math.floor(self.x[i] / CELL), math.floor(self.z[i] / CELL)), []).append(i)

    def _near(self, x, z, hint):
        best, bd = -1, 1e18
        if hint is not None:
            for k in range(hint - 14, hint + 15):
                i = k % self.n
                d = (self.x[i] - x) ** 2 + (self.z[i] - z) ** 2
                if d < bd:
                    best, bd = i, d
            if bd < 625:
                return best
        cx, cz = math.floor(x / CELL), math.floor(z / CELL)
        best, bd = -1, 1e18
        for a in range(-2, 3):
            for b in range(-2, 3):
                for i in self.cells.get((cx + a, cz + b), ()):
                    d = (self.x[i] - x) ** 2 + (self.z[i] - z) ** 2
                    if d < bd:
                        best, bd = i, d
        return best if best >= 0 else (hint or 0)

    def locate(self, x, z, hint=None):
        i = self._near(x, z, hint)
        dx, dz = x - self.x[i], z - self.z[i]
        along = dx * self.tx[i] + dz * self.tz[i]
        return i, (i * self.ds + along) % self.length, -dx * self.tz[i] + dz * self.tx[i], self.y[i]

    def rail(self, i, q):
        return self.left[i] if q < 0 else self.right[i]

    def step(self, a, b):
        """Weg von s = a nach b auf dem kürzeren Weg um den Kurs (m, + = vorwärts)."""
        d = b - a
        if d > self.length / 2:
            d -= self.length
        elif d < -self.length / 2:
            d += self.length
        return d


class Data:
    """Inhalt von race/net.json: tracks {id: Track}, cars {id: {cls, name, mass, vtop, lap, colors}}."""

    def __init__(self, raw):
        # Regenfassungen (base) teilen sich Verlauf und Leitplanken mit der trockenen Strecke
        built = {k: Track(v) for k, v in raw["tracks"].items() if "base" not in v}
        self.tracks = {k: built[v.get("base", k)] for k, v in raw["tracks"].items()}
        self.base = {k: v.get("base", k) for k, v in raw["tracks"].items()}
        self.cars = raw["cars"]
        self.zone = raw.get("zone")
        self.arms = raw.get("arms")

    def under(self, track, sky):
        """Dieselbe Strecke bei diesem Wetter (Schlüssel aus SKIES); gibt es sie so nicht, bleibt die Sonne."""
        b = self.base[track]
        return b + SKIES[sky] if b + SKIES[sky] in self.tracks else b

    def skies(self, track):
        """Wetter, das es auf dieser Strecke gibt."""
        b = self.base[track]
        return [k for k, e in SKIES.items() if b + e in self.tracks]

    def fits(self, track, cls):
        """Darf diese Klasse auf dieser Strecke fahren? (only in race/js/tracks/<id>.js)"""
        only = self.tracks[track].only
        return not only or cls in only

    def of_class(self, cls):
        """Autos einer Klasse, schwächstes zuerst."""
        return sorted((k for k, c in self.cars.items() if c["cls"] == cls), key=lambda k: (self.cars[k]["vtop"], k))

    def free(self, cls):
        """Autos der Klasse, die jeder ohne Kauf fahren darf (garage.py FREE)."""
        cars = self.of_class(cls)
        return [k for k in FREE.get(cls, ()) if k in cars] or cars[:2]

    def classes(self):
        return [c for c in CLASSES if any(v["cls"] == c for v in self.cars.values())]

    def vtop(self, car):
        return self.cars[car]["vtop"]

    def min_lap(self, car, track):
        """Kürzer kann eine ehrliche Runde nicht sein (s)."""
        return self.cars[car]["lap"].get(track, 0.0) * MARGIN


_cache = {}


def load(path=PATH):
    """Liest race/net.json neu, wenn sich die Datei geändert hat."""
    m = os.path.getmtime(path)
    if _cache.get("key") != (path, m):
        with open(path, encoding="utf-8") as f:
            _cache["data"] = Data(json.load(f))
        _cache["key"] = (path, m)
    return _cache["data"]

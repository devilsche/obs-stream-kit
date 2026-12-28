"""Race Mehrspieler: Räume, Phasen, Prüfung, Runden und Wertung (reine Logik, ohne Netz).

Ein Raum je Tenant (Code aus 6 Zeichen), bis MAX_CARS Autos plus Zuschauer.

Phasen:  lobby → load (alle laden Strecke und Autos) → countdown (gemeinsamer Start zur Server-Zeit start_at)
         → race → done (Ergebnis) → lobby

Jedes Auto hat einen Startplatz (slot) und genau einen Rechner, der es fährt (owner). Menschen fahren ihr eigenes Auto,
der Träger (carrier: der Host, sonst ein anderer Fahrer) rechnet die KI-Autos und jedes Auto, dessen Fahrer weg ist.
owner wechselt im laufenden Rennen (Abbruch → KI, Rückkehr → Mensch); Meldungen eines anderen Rechners zählen nicht.

Geprüft wird jede Meldung:
  - Absender ist owner, Zeit liegt nahe der Server-Uhr und läuft vorwärts
  - Tempo ≤ Höchsttempo des Autos × SPEED_MARGIN + SPEED_SLACK, Sprung ≤ Tempo-Grenze × dt + JUMP_MAX
    (nach „Recover“ RESET_MAX), Lage innerhalb der Leitplanken + OFF_MAX
  - Fortschritt und Runden zählt der Server selbst aus der Lage (track.py); die Rundenzeit entsteht zwischen zwei Meldungen
    genau auf der Linie und muss über der Mindestzeit des Autos liegen
Verstöße machen die laufende Runde ungültig, ein Fahrer mit ungültiger Runde bekommt keinen Platz.

Treffer (bump) zwischen zwei Rechnern: nur wenn beide Autos wirklich beieinander sind, höchstens so hart, wie ihr
Tempounterschied hergibt, und mit begrenzter Rate; nur der Rechner des Getroffenen erfährt davon.
"""
import math
import random
import re
import secrets
import time

from race_srv import track as trk

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CODE_LEN = 6
MAX_CARS = 10
MAX_CLIENTS = 60
LAPS_MIN, LAPS_MAX = 1, 20
LOAD_MAX = 40.0          # so lange wird auf langsame Rechner gewartet
LOAD_END = 120.0         # hat bis dahin niemand fertig geladen, geht es zurück in die Lobby
COUNTDOWN = 5.0
TAKEOVER_GAP = 3.0       # so lange ohne Meldung → KI übernimmt
FINISH_WINDOW = 60.0     # so lange dürfen die anderen nach dem Sieger noch ins Ziel
EMPTY_END = 20.0         # Rennen ohne einen Fahrer (getrennt oder ausgestiegen) endet nach dieser Zeit
ROOM_TTL = 1800.0
STAMP_BACK, STAMP_AHEAD = 3.0, 0.15
SPEED_MARGIN, SPEED_SLACK = 1.12, 6.0
JUMP_MAX, RESET_MAX, OFF_MAX = 6.0, 40.0, 8.0
JUMP_START = 1.5         # so weit darf ein Auto vor dem Start rollen (m)
BUMP_NEAR = 18.0         # so nah müssen sich zwei Autos bei einem Treffer sein (m, Mitte zu Mitte)
BUMP_SLACK = 5.0
BUMP_RATE, BUMP_BURST = 12.0, 12.0
DENTS_KEEP = 10
DAMAGE = (0.0, 0.45, 1.0)
LEVELS = (0.2, 0.6, 1.0)
WHO = ("man", "hippie", "duck")
NAMES = ("Rossi", "Lang", "Weber", "Costa", "Novak", "Berg", "Moreau", "Kelly", "Sato", "Lund", "Pires", "Voss")
_OUTFIT = re.compile(r"^[a-zA-Z0-9_-]{1,40}$")


def num(v, lo=None, hi=None):
    """Endliche Zahl aus Fremddaten (optional begrenzt) oder None. bool und Text gelten nicht als Zahl."""
    try:
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
            return None
    except OverflowError:          # ganze Zahl mit Hunderten Stellen
        return None
    if lo is not None:
        v = max(lo, v)
    return min(hi, v) if hi is not None else v


def near_value(v, allowed, default):
    v = num(v)
    return default if v is None else min(allowed, key=lambda a: abs(a - v))


class Member:
    """Eine angemeldete Person im Raum (Zuschauer, bis sie mit join einen Platz nimmt)."""

    def __init__(self, ident):
        self.id = str(ident["id"])
        self.name = (str(ident.get("display") or ident.get("login") or self.id))[:40]
        self.login = str(ident.get("login") or "")[:40]
        self.host = ident.get("role") == "host"
        self.garage = ident.get("garage")      # None = alle Autos
        self.conns = 0
        self.playing = False
        self.car, self.color, self.who, self.outfit, self.stick, self.loan = None, 0, "man", "none", False, False
        self.ready = False
        self.away = False                      # im laufenden Rennen ausgestiegen (quit), bis der Rechner wieder geladen hat
        self.loaded = None                     # race_id, für das dieser Rechner fertig geladen hat
        self.ping = None
        self.joined = 0.0

    @property
    def online(self):
        return self.conns > 0

    def public(self):
        return {"id": self.id, "name": self.name, "host": self.host, "online": self.online, "playing": self.playing,
                "car": self.car, "color": self.color, "who": self.who, "outfit": self.outfit, "stick": self.stick,
                "loan": self.loan, "ready": self.ready, "ping": self.ping}


class Car:
    """Ein Auto im laufenden Rennen."""

    def __init__(self, slot, uid, member, car, color, name, skill):
        self.slot, self.uid, self.car, self.color, self.name, self.skill = slot, uid, car, color, name, skill
        self.human = member is not None
        self.who, self.outfit, self.stick = (member.who, member.outfit, member.stick) if member else ("man", "none", False)
        self.owner = None           # uid des Rechners, der dieses Auto gerade fährt
        self.ai = not self.human    # fährt gerade die KI?
        self.helped = False         # ein Mensch, für den die KI einen Teil gefahren ist
        self.at = None              # Empfangszeit der letzten Meldung
        self.ts = 0.0
        self.last = None            # (t, x, z, s, i)
        self.vel = (0.0, 0.0)
        self.raw = None
        self.resets = None
        self.base = None            # Weg auf dem Startplatz
        self.prog = None            # Weg seit der Startlinie (m), auf dem Startplatz negativ
        self.lap, self.lap_t0, self.lap_bad, self.lap_ai = 0, None, False, False
        self.laps = []              # [(Zeit, gültig, KI)]
        self.finish = None
        self.reasons = []
        self.dents, self.dmg = [], None

    def flag(self, why):
        self.lap_bad = True
        if why not in self.reasons:
            self.reasons.append(why)

    def spec(self):
        return {"slot": self.slot, "uid": self.uid, "car": self.car, "color": self.color, "name": self.name, "who": self.who,
                "outfit": self.outfit, "stick": self.stick, "human": self.human, "skill": self.skill}


class Room:
    def __init__(self, code, tenant, data, now, rng=None):
        self.code, self.tenant, self.data = code, tenant, data
        self.rng = rng or random.SystemRandom()
        self.members, self.cars = {}, {}
        self.phase, self.race_id, self.start_at, self.phase_at = "lobby", None, None, now
        self.first_finish = self.results = None
        self.track = next(iter(data.tracks))
        self.laps, self.damage, self.level, self.fill = 3, 1.0, 0.6, 6
        cl = data.classes()
        self.cls = "classic" if "classic" in cl else cl[0]
        self.created = self.active = now
        self.empty_at = None
        self.bumps = {}

    # ---- Auskunft ----
    def settings(self):
        return {"cls": self.cls, "track": self.track, "laps": self.laps, "damage": self.damage, "level": self.level,
                "fill": self.fill, "classes": self.data.classes(), "cars": self.data.of_class(self.cls),
                "tracks": list(self.data.tracks), "max": MAX_CARS}

    def info(self):
        host = next((m.name for m in self.members.values() if m.host), None)
        return {"code": self.code, "phase": self.phase, "settings": self.settings(), "host": host, "race_id": self.race_id,
                "players": sum(m.playing for m in self.members.values()), "watching": sum(m.online and not m.playing for m in self.members.values())}

    def lobby_msg(self):
        return {"t": "lobby", "phase": self.phase, "settings": self.settings(), "list": [m.public() for m in self.members.values() if m.online or m.playing]}

    def race_msg(self):
        return {"t": "race", "race_id": self.race_id, "phase": self.phase, "start_at": self.start_at, "laps": self.laps, "track": self.track,
                "damage": self.damage, "cls": self.cls, "cars": [c.spec() for c in self.cars.values()], "own": self.own_list(),
                "at": [[c.slot, round(c.prog, 1), c.lap, c.finish, min((t for t, ok, _ in c.laps if ok), default=None)] for c in self.cars.values() if c.prog is not None]}

    def own_list(self):
        return [[c.slot, c.owner, c.ai] for c in self.cars.values()]

    # ---- Mitglieder ----
    def enter(self, ident, now):
        self.active = now
        m = self.members.get(str(ident["id"]))
        if m is None:
            m = self.members[str(ident["id"])] = Member(ident)
        else:
            m.garage, m.host = ident.get("garage"), ident.get("role") == "host"
        m.conns += 1
        m.loaded = None
        return m

    def exit(self, uid, now):
        """Eine Verbindung weniger. Im Rennen bleibt der Platz, in der Lobby wird er frei."""
        self.active = now
        m = self.members.get(uid)
        if not m:
            return
        m.conns = max(0, m.conns - 1)
        if m.conns:
            return
        m.ready, m.loaded, m.ping = False, None, None
        if uid not in {c.uid for c in self.cars.values()} or self.phase in ("lobby", "done"):
            if not m.host:
                self.members.pop(uid, None)
            else:
                m.playing = False

    def choices(self, m):
        """Autos, die jemand in der Klasse des Raums fahren darf. → (Liste, Leihauto?)"""
        cars = self.data.of_class(self.cls)
        mine = cars if m.garage is None else [c for c in cars if c in m.garage]
        return (mine, False) if mine else (cars[:1], True)

    def join(self, uid, msg, now):
        """Platz nehmen oder Auto wechseln. → (ok, Meldung)"""
        self.active = now
        m = self.members.get(uid)
        if not m:
            return False, "not in this room"
        if self.phase not in ("lobby", "done"):
            return False, "race running, join the next one"
        if not m.playing and sum(x.playing for x in self.members.values()) >= MAX_CARS:
            return False, "grid full"
        cars, loan = self.choices(m)
        want = msg.get("car")
        if want is not None and not isinstance(want, str):
            return False, "pick a car"
        car = want if want in cars else (m.car if m.car in cars else cars[0])
        m.car, m.loan = car, loan
        colors = self.data.cars[car]["colors"]
        m.color = int(num(msg.get("color"), 0, len(colors) - 1) or 0)
        m.who = msg.get("who") if msg.get("who") in WHO else "man"
        o = msg.get("outfit")
        m.outfit = o if isinstance(o, str) and _OUTFIT.match(o) else "none"
        m.stick = msg.get("stick") is True
        if not m.playing:
            m.playing, m.ready, m.joined = True, False, now
        if want is not None and want != car:
            return True, "that car is not in your garage, you got " + self.data.cars[car]["name"]
        return True, "loan car: " + self.data.cars[car]["name"] if loan else "joined"

    def leave(self, uid):
        m = self.members.get(uid)
        if not m or not m.playing or self.phase not in ("lobby", "done"):
            return False
        m.playing = m.ready = False
        return True

    def ready(self, uid, on):
        m = self.members.get(uid)
        if not m or not m.playing or self.phase not in ("lobby", "done"):
            return False
        m.ready = bool(on)
        return True

    def is_host(self, uid):
        m = self.members.get(uid)
        return bool(m and m.host)

    def configure(self, msg, now):
        """Einstellungen des Hosts; Unbekanntes wird übergangen, ein Klassenwechsel setzt alle Fahrer neu."""
        if self.phase not in ("lobby", "done"):
            return False
        self.active = now
        if msg.get("cls") in self.data.classes() and msg["cls"] != self.cls:
            self.cls = msg["cls"]
            for m in self.members.values():
                if m.playing:
                    cars, m.loan = self.choices(m)
                    m.car, m.color, m.ready = (m.car if m.car in cars else cars[0]), 0, False
        if isinstance(msg.get("track"), str) and msg["track"] in self.data.tracks:
            self.track = msg["track"]
        v = num(msg.get("laps"), LAPS_MIN, LAPS_MAX)
        self.laps = int(v) if v is not None else self.laps
        v = num(msg.get("fill"), 0, MAX_CARS)
        self.fill = int(v) if v is not None else self.fill
        self.damage = near_value(msg.get("damage"), DAMAGE, self.damage)
        self.level = near_value(msg.get("level"), LEVELS, self.level)
        return True

    # ---- Ablauf ----
    def start(self, now, force=False):
        if self.phase not in ("lobby", "done"):
            return False, "race already running"
        ms = sorted((m for m in self.members.values() if m.playing and m.online), key=lambda m: m.joined)
        if not ms:
            return False, "nobody on the grid"
        wait = [m.name for m in ms if not m.ready and not m.host]
        if wait and not force:
            return False, "waiting for " + ", ".join(wait)
        # nach einem Rennen startet der Letzte vorn, sonst gilt die Reihenfolge der Anmeldung; KI füllt hinten auf
        if self.results:
            pos = {r["uid"]: k for k, r in enumerate(self.results["list"])}
            ms.sort(key=lambda m: -pos.get(m.id, -1))
        self.cars = {}
        for m in ms:
            self.cars[len(self.cars)] = Car(len(self.cars), m.id, m, m.car, m.color, m.name, self.level)
        pool = self.data.of_class(self.cls)
        names = self.rng.sample(NAMES, len(NAMES))
        k = 0
        while len(self.cars) < min(self.fill, MAX_CARS):
            s, car = len(self.cars), pool[k % len(pool)]
            taken = [(c.car, c.color) for c in self.cars.values()]      # möglichst kein Lack doppelt
            color = min(range(len(self.data.cars[car]["colors"])), key=lambda n: (taken.count((car, n)), n))
            self.cars[s] = Car(s, "ai-%d" % k, None, car, color, names[k], round(max(0.0, self.level - 0.05 * k), 2))
            k += 1
        for m in self.members.values():
            m.loaded, m.away = None, False
        self.race_id = "race-%s-%s" % (self.code, secrets.token_hex(5))
        self.phase, self.phase_at, self.start_at = "load", now, None
        self.first_finish = self.results = self.empty_at = None
        self.bumps = {}
        self.active = now
        self._owners(now)
        return True, "loading"

    def loaded(self, uid, race_id):
        m = self.members.get(uid)
        if not m or race_id != self.race_id or self.phase == "lobby":
            return False
        m.loaded, m.away = race_id, False
        return True

    def back_to_lobby(self, now):
        self.phase, self.phase_at, self.start_at = "lobby", now, None
        self.cars = {}
        self._tidy()

    def _tidy(self):
        """Nach dem Rennen: niemand ist mehr bereit, wer weg ist, gibt seinen Platz frei (der Host bleibt Mitglied)."""
        for m in list(self.members.values()):
            m.ready = False
            if not m.online:
                if m.host:
                    m.playing = False
                else:
                    self.members.pop(m.id)

    def carrier(self, now):
        """Wer KI-Autos rechnet: verbundener, fertig geladener Fahrer, dessen Meldungen ankommen; bevorzugt der bisherige, dann der Host."""
        live = []
        for c in self.cars.values():
            m = self.members.get(c.uid)
            if m and m.online and not (self.phase in ("race", "done") and (c.ai or m.loaded != self.race_id or self._stale(c, now))):
                live.append(m)
        if not live:
            return None
        cur = next((c.owner for c in self.cars.values() if c.ai and c.owner), None)
        return min(live, key=lambda m: (m.loaded != self.race_id, m.id != cur, not m.host, m.ping or 0)).id

    def _stale(self, c, now):
        return now - max(c.at or 0.0, self.start_at or now) > TAKEOVER_GAP

    def _owners(self, now):
        """Jedem Auto seinen Rechner geben. → True, wenn sich etwas geändert hat."""
        before = self.own_list()
        for c in self.cars.values():
            m = self.members.get(c.uid) if c.human else None
            if self.phase in ("load", "countdown"):
                c.ai = not c.human
            elif self.phase == "race" and c.human and not c.ai and (not m or self._stale(c, now)):   # kurze Aussetzer überbrückt die Vorhersage
                c.ai = c.lap_ai = True
                if c.finish is None:
                    c.helped = True
            if not c.ai:
                c.owner = c.uid
        car = self.carrier(now)
        for c in self.cars.values():
            if c.ai and (c.owner != car):
                c.owner, c.at = car, now
        return self.own_list() != before

    def claim(self, uid, now):
        """Fahrer übernimmt sein Auto wieder von der KI."""
        m = self.members.get(uid)
        c = next((c for c in self.cars.values() if c.uid == uid), None)
        if not m or not c or not c.human or not c.ai or not m.online or m.loaded != self.race_id or self.phase != "race":
            return False
        c.ai, c.owner, c.at = False, uid, now
        self._owners(now)
        return True

    def quit(self, uid, now):
        """Fahrer steigt mitten im Rennen aus: die KI fährt weiter, bis er zurückkommt."""
        m = self.members.get(uid)
        c = next((c for c in self.cars.values() if c.uid == uid), None)
        if not m or not c or self.phase not in ("load", "countdown", "race"):
            return False
        m.loaded, m.away = None, True
        if self.phase == "race" and not c.ai:
            c.ai = c.lap_ai = True
            c.helped = c.finish is None or c.helped
            self._owners(now)
        return True

    def tick(self, now):
        """Phasen und Besitz weiterschieben. → Nachrichten an alle."""
        out = []
        if self.phase == "load":
            ds = [self.members.get(c.uid) for c in self.cars.values() if c.human]
            ds = [m for m in ds if m and m.online and not m.away]
            wait = now - self.phase_at
            if (not ds and wait > EMPTY_END) or (wait > LOAD_END and not any(m.loaded == self.race_id for m in ds)):
                self.back_to_lobby(now)
                return [self.lobby_msg()]
            if ds and (all(m.loaded == self.race_id for m in ds) or (wait > LOAD_MAX and any(m.loaded == self.race_id for m in ds))):
                self.phase, self.phase_at, self.start_at = "countdown", now, now + COUNTDOWN
                self._owners(now)
                out.append(self.race_msg())
        elif self.phase == "countdown" and now >= self.start_at:
            self.phase, self.phase_at = "race", now
            for c in self.cars.values():
                c.at = c.at or now
            out.append({"t": "go", "race_id": self.race_id, "start_at": self.start_at})
        if self.phase == "race":
            if self._owners(now):
                out.append({"t": "own", "list": self.own_list()})
            live = any(m and m.online and not m.away for m in (self.members.get(c.uid) for c in self.cars.values() if c.human))
            self.empty_at = None if live else (self.empty_at or now)
            left = [c for c in self.cars.values() if c.finish is None]
            people = [c for c in left if c.human]
            ref = max(self.data.min_lap(c.car, self.track) for c in self.cars.values())
            if (not left or (self.first_finish is not None and now > self.first_finish + (FINISH_WINDOW if people else 15.0))
                    or (self.empty_at and now - self.empty_at > EMPTY_END) or now > self.start_at + self.laps * ref * 4 + 120):
                self.results = self._results()
                self.phase, self.phase_at = "done", now
                out.append(dict(self.results, t="results"))
                self._tidy()
                out.append(self.lobby_msg())
        return out

    # ---- Zustände ----
    def stamp(self, ts, now):
        return ts if now - STAMP_BACK <= ts <= now + STAMP_AHEAD else now

    def state(self, uid, ts, s, now):
        """Einen Fahrzustand prüfen und übernehmen. → (weiterleiten?, Ereignisse)"""
        c = self.cars.get(s.slot)
        if c is None or c.owner != uid or self.phase not in ("countdown", "race", "done"):
            return False, []
        if ts <= c.ts:
            return False, []
        tr = self.data.tracks[self.track]
        cap = self.data.vtop(c.car) * SPEED_MARGIN + SPEED_SLACK
        i, sp, q, y = tr.locate(s.x, s.z, c.last[4] if c.last else None)
        if abs(q) > tr.rail(i, q) + OFF_MAX or not -30 < s.y - y < 60 or s.speed > cap * 1.5:
            c.flag("off the map" if s.speed <= cap * 1.5 else "speed")
            return False, []                 # so etwas sieht kein anderer
        self.active = now
        c.at = now
        reset = c.resets is not None and s.resets != c.resets
        c.resets = s.resets
        if reset:
            c.dents, c.dmg = [], None
        t = ts - self.start_at
        prev, c.ts, c.last, c.raw, c.vel = c.last, ts, (ts, s.x, s.z, sp, i), s.raw, (s.vx, s.vz)
        if prev is None:
            c.prog = c.base = tr.step(0.0, sp)
            if c.prog > JUMP_START + cap * max(0.0, t):
                c.flag("jump")
            elif c.prog > 0 and self.phase == "race":
                c.lap_t0 = 0.0          # schon über der Linie: Runde 1 zählt ab dem Start, sonst wäre sie kürzer als eine Runde
            return True, []
        dt, dist = ts - prev[0], math.hypot(s.x - prev[1], s.z - prev[2])
        d = tr.step(prev[3], sp)
        p0 = c.prog
        c.prog += d
        if self.phase != "race" or c.finish is not None:
            if t < 0 and c.prog - c.base > JUMP_START:
                c.flag("jump start")
            return True, []
        if s.speed > cap:
            c.flag("speed")
        if dist > cap * dt + (RESET_MAX if reset else JUMP_MAX) or abs(d) > cap * dt * 1.6 + (RESET_MAX if reset else 12.0):
            c.flag("jump")
        out = []
        while c.finish is None:
            # erst die Startlinie (ab dort läuft Runde 1), dann jede volle Runde; Zeit genau auf der Linie
            goal = 0.0 if c.lap_t0 is None else (c.lap + 1) * tr.length
            if c.prog < goal:
                break
            f = (goal - p0) / (c.prog - p0) if c.prog > p0 else 1.0
            at = max(0.0, t - dt * (1 - min(1.0, max(0.0, f))))
            if c.lap_t0 is None:
                c.lap_t0 = at
                continue
            lt = at - c.lap_t0
            if lt < self.data.min_lap(c.car, self.track):
                c.flag("lap time")
            c.lap += 1
            ok = not c.lap_bad
            c.laps.append((round(lt, 3), ok, c.lap_ai))
            c.lap_t0, c.lap_bad, c.lap_ai = at, False, c.ai
            ev = {"t": "lap", "slot": c.slot, "lap": c.lap, "time": round(lt, 3), "ok": ok}
            if c.lap >= self.laps:
                c.finish = round(at, 3)
                ev["finish"] = c.finish
                if self.first_finish is None:
                    self.first_finish = now
            out.append(ev)
        return True, out

    def bump(self, uid, msg, now):
        """Treffer prüfen. → (uid des Empfängers, Nachricht) oder None."""
        if self.phase != "race":
            return None
        a, b = msg.get("from"), msg.get("to")
        if not all(isinstance(v, int) and not isinstance(v, bool) for v in (a, b)) or a == b:
            return None
        ca, cb = self.cars.get(a), self.cars.get(b)
        if not ca or not cb or ca.owner != uid or cb.owner in (None, uid) or not ca.last or not cb.last:
            return None
        f = {k: num(msg.get(k)) for k in ("v", "nx", "ny", "nz", "x", "y", "z", "ts")}
        if any(v is None or abs(v) > 1e12 for v in f.values()):
            return None
        n = math.sqrt(f["nx"] ** 2 + f["ny"] ** 2 + f["nz"] ** 2)
        if not 0.5 < n < 2 or f["v"] <= 0:
            return None
        n = max(n, 1e-6)
        tok, at = self.bumps.get(uid, (BUMP_BURST, now))
        tok = min(BUMP_BURST, tok + (now - at) * BUMP_RATE)
        if tok < 1:
            self.bumps[uid] = (tok, now)
            return None
        self.bumps[uid] = (tok - 1, now)
        ts = self.stamp(f["ts"], now)
        # beide Autos auf denselben Zeitpunkt rechnen
        def pos(c):
            dt = max(-0.5, min(0.5, ts - c.last[0]))
            return c.last[1] + c.vel[0] * dt, c.last[2] + c.vel[1] * dt
        pa, pb = pos(ca), pos(cb)
        if math.hypot(pa[0] - pb[0], pa[1] - pb[1]) > BUMP_NEAR or math.hypot(f["x"] - pb[0], f["z"] - pb[1]) > BUMP_NEAR:
            return None
        rel = math.hypot(ca.vel[0] - cb.vel[0], ca.vel[1] - cb.vel[1])
        v = min(f["v"], rel + BUMP_SLACK)
        return cb.owner, {"t": "bump", "from": a, "to": b, "v": round(v, 2), "nx": round(f["nx"] / n, 3), "ny": round(f["ny"] / n, 3), "nz": round(f["nz"] / n, 3),
                          "x": round(f["x"], 2), "y": round(f["y"], 2), "z": round(f["z"], 2), "ts": round(ts, 3)}

    def dent(self, uid, msg):
        """Dellen und Schadensstand eines Autos vom Rechner, der es fährt. → Nachricht an alle anderen oder None."""
        slot = msg.get("slot")
        c = self.cars.get(slot) if isinstance(slot, int) and not isinstance(slot, bool) else None
        if not c or c.owner != uid or self.phase not in ("race", "done") or self.damage <= 0:
            return None
        rows = msg.get("d")
        if not isinstance(rows, list) or len(rows) > DENTS_KEEP:
            return None
        clean = []
        for r in rows:
            if not isinstance(r, list) or len(r) != 9:
                return None
            r = [num(v, -40, 40) for v in r]
            if any(v is None for v in r):
                return None
            clean.append([round(v, 3) for v in r[:8]] + [int(num(r[8], -1, 3))])
        dm = msg.get("dmg")
        if not isinstance(dm, list) or len(dm) != 15:
            return None
        dm = [num(v, -1, 1) for v in dm]
        if any(v is None for v in dm):
            return None
        c.dmg = [round(v, 3) for v in dm]
        c.dents = (c.dents + clean)[-DENTS_KEEP:]
        return {"t": "dent", "slot": slot, "d": clean, "dmg": c.dmg}

    def scars(self):
        """Schäden aller Autos für jemanden, der dazukommt."""
        return [{"t": "dent", "slot": c.slot, "d": c.dents, "dmg": c.dmg, "old": True} for c in self.cars.values() if c.dmg]

    def ping(self, uid, v):
        m, v = self.members.get(uid), num(v, 0, 5000)
        if m and v is not None:
            m.ping = int(v)

    # ---- Wertung ----
    def _results(self):
        cs = list(self.cars.values())

        def status(c):
            if any(not ok for _, ok, _ in c.laps) or (c.finish is None and c.lap_bad):
                return "invalid"
            return "finished" if c.finish is not None else "dnf"
        st = {c.slot: status(c) for c in cs}
        rank = {"finished": 0, "dnf": 1, "invalid": 2}
        cs.sort(key=lambda c: (rank[st[c.slot]], c.finish if st[c.slot] == "finished" else 0, -(c.prog or 0)))
        out, place = [], 0
        for c in cs:
            fin = st[c.slot] == "finished"
            place += fin
            out.append({"slot": c.slot, "uid": c.uid, "name": c.name, "car": c.car, "human": c.human, "place": place if fin else None,
                        "time": c.finish, "best": min((t for t, ok, ai in c.laps if ok), default=None), "laps": len(c.laps),
                        "status": st[c.slot], "helped": c.helped, "reasons": list(c.reasons)})
        return {"race_id": self.race_id, "cls": self.cls, "track": self.track, "laps": self.laps, "list": out}


class Hub:
    """Alle Räume: Code → Room, Tenant → Code."""

    def __init__(self, loader=trk.load, rng=None):
        self.rooms, self.by_tenant, self.loader, self.rng = {}, {}, loader, rng or random.SystemRandom()

    def open(self, tenant, now, code=None):
        """Neuer Raum; ein offener desselben Tenants wird geschlossen. → (Room, alter Room | None)"""
        data = self.loader()            # zuerst: fehlt race/net.json, bleibt der offene Raum bestehen
        old = self.close(tenant)
        while not code or code in self.rooms:
            code = "".join(self.rng.choice(CODE_ALPHABET) for _ in range(CODE_LEN))
        r = self.rooms[code] = Room(code, tenant, data, now)
        self.by_tenant[tenant] = code
        return r, old

    def get(self, code):
        return self.rooms.get(str(code or "").upper())

    def of_tenant(self, tenant):
        return self.rooms.get(self.by_tenant.get(tenant))

    def close(self, tenant):
        return self.rooms.pop(self.by_tenant.pop(tenant, None), None)

    def sweep(self, now):
        gone = [r for r in self.rooms.values() if not any(m.online for m in r.members.values()) and now - r.active > ROOM_TTL]
        for r in gone:
            self.close(r.tenant)
        return gone


def now():
    return time.time()

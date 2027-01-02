"""Race Mehrspieler: Räume, Phasen, Prüfung, Runden und Wertung (reine Logik, ohne Netz).

Ein Raum je Tenant (Code aus 6 Zeichen), bis MAX_CARS Autos plus Zuschauer.

Phasen:  lobby → load (alle laden Strecke und Autos) → countdown (gemeinsamer Start zur Server-Zeit start_at)
         → race → done (Ergebnis, nimmt niemanden mehr an) → nach CLOSE_AFTER schließt der Dienst den Raum

Jedes Auto hat einen Startplatz (slot) und genau einen Rechner, der es fährt (owner). Menschen fahren ihr eigenes Auto,
der Träger (carrier: der Host, sonst ein anderer Fahrer) rechnet die KI-Autos und jedes Auto, dessen Fahrer weg ist.
Ist weder ein Fahrer noch der Host da, springt eine Übertragung ein (helpers, OBS-Quelle „Race live“): sie ist kein Mitglied, zählt nirgends mit
und rechnet nur, was ihr zugeteilt ist. Es rechnet immer genau eine; schweigt sie, kommt die nächste dran.
owner wechselt im laufenden Rennen (Abbruch → KI, Rückkehr → Mensch); Meldungen eines anderen Rechners zählen nicht.

Geprüft wird jede Meldung:
  - Absender ist owner, Zeit liegt nahe der Server-Uhr und läuft vorwärts
  - Tempo ≤ Höchsttempo des Autos × SPEED_MARGIN + SPEED_SLACK, Sprung ≤ Tempo-Grenze × dt + JUMP_MAX
    (nach „Recover“ RESET_MAX), Lage innerhalb der Leitplanken + OFF_MAX
  - Fortschritt und Runden zählt der Server selbst aus der Lage (track.py); die Rundenzeit entsteht zwischen zwei Meldungen
    genau auf der Linie und muss über der Mindestzeit des Autos liegen
Verstöße machen die laufende Runde ungültig, ein Fahrer mit ungültiger Runde bekommt keinen Platz.

Anmeldung per Chat (seat/unseat): ein Platz ohne Rechner (Member.chat). Die KI fährt das Auto unter seinem Namen (Car.bot), bis
die Person den Link öffnet und geladen hat; danach ist es ein gewöhnlicher Fahrer. Vor dem Start übernommen zählt voll, später wie jede
KI-Hilfe (helped, keine Bestzeit). Irgendein Rechner muss die KI-Autos rechnen: sitzt niemand sonst am Steuer, macht das der Host, auch
wenn er nur zuschaut. Nach dem Rennen sind die Plätze per Chat wieder frei.

Treffer (bump) zwischen zwei Rechnern: nur wenn beide Autos wirklich beieinander sind, höchstens so hart, wie ihr
Tempounterschied hergibt, und mit begrenzter Rate; nur der Rechner des Getroffenen erfährt davon.
"""
import math
import os
import random
import re
import secrets
import time

from race_srv import arms, gifts, results, shop, track as trk, zone

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CODE_LEN = 6
MAX_CARS = 10
MAX_CLIENTS = 60
LAPS_MIN, LAPS_MAX, LAPS_START = 1, 20, 3
LOAD_MAX = 40.0          # so lange wird auf langsame Rechner gewartet
LOAD_END = 120.0         # hat bis dahin niemand fertig geladen, geht es zurück in die Lobby
COUNTDOWN = 5.0
MIN_VIEWERS = int(os.environ.get("RACE_MIN_VIEWERS", "1"))      # ab so vielen Zuschauern (ohne den Streamer) startet ein Rennen von selbst
AUTO_START = 60.0        # sind genug da und kommt so lange niemand dazu, startet es von selbst
TAKEOVER_GAP = 3.0       # so lange ohne Meldung → KI übernimmt
FINISH_LAPS = 2.0        # Notbremse: so viele Mindestrunden nach dem Sieger ist spätestens Schluss (sonst zählt _passed)
FINISH_AI = 15.0         # sind alle Menschen im Ziel, bekommt die KI höchstens so lange nach dem Sieger
FINISH_VIEW = 5.0        # so lange sieht der letzte Mensch im Ziel noch seinen Platz, bevor die Ehrung kommt
HELPER_REST = 15.0       # Übertragung, die nichts mehr meldet, wird so lange übergangen
HOLD, HOLD_START = 45.0, 20.0      # nach einem Streckenwechsel lädt jede Seite neu: so lange bleibt der Platz; so lange lässt sich nicht starten
EMPTY_END = 20.0         # Rennen ohne einen Fahrer (getrennt oder ausgestiegen) endet nach dieser Zeit
ROOM_TTL = 1800.0
LOBBY_MAX = 300.0        # so lange tut sich in der Lobby nichts (niemand kommt, geht oder stellt um): Raum zu
KEEP_MAX = 4 * 3600.0     # angehaltene Lobby: erst nach dieser Zeit ohne jede Regung zu, damit eine vergessene nicht ewig offen bleibt
CLOSE_AFTER = 35.0       # nach dem Rennen: Siegerehrung und Ergebnis der Übertragung (LAST, LENGTH, RESULTS in race/js/live.js) laufen noch durch
STAMP_BACK, STAMP_AHEAD = 3.0, 0.15
SPEED_MARGIN, SPEED_SLACK = 1.2, 6.0      # im Windschatten geht es bis zu 20 % schneller (TOW in race/js/physics.js)
JUMP_MAX, RESET_MAX, OFF_MAX = 6.0, 40.0, 8.0
JUMP_START = 1.5         # so weit darf ein Auto vor dem Start rollen (m)
BUMP_NEAR = 18.0         # so nah müssen sich zwei Autos bei einem Treffer sein (m, Mitte zu Mitte)
BUMP_SLACK = 5.0
BUMP_RATE, BUMP_BURST = 12.0, 12.0
DENTS_KEEP = 10
DAMAGE = (0.0, 0.45, 1.0)
OVER = "the race is over, this room is closing"
LEVELS = (0.2, 0.6, 1.0)
WHO = ("man", "woman", "hippie", "duck")
def paint_gap(a, b):
    """Farbabstand zweier #rrggbb, wie gap() in race/js/paint.js."""
    (r, g, u), (x, y, z) = ([int(h[k:k + 2], 16) for k in (1, 3, 5)] for h in (a, b))
    m = (r + x) / 2
    return ((2 + m / 256) * (r - x) ** 2 + 4 * (g - y) ** 2 + (2 + (255 - m) / 256) * (u - z) ** 2) ** 0.5


TYRES = ("", "own", "rain", "winter", "offroad")      # Reifenwahl, wie CHOICE in race/js/tyres.js
DECOS = ("mix", "none", "twotone", "accent", "luckor", "entry", "hoxbox", "luke", "sunset", "surf", "flower", "stripes", "flames", "skull", "heritage", "works", "endure", "shards", "duck", "ducks")      # wie DESIGNS in race/js/livery.js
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
        self.deco = "none"          # Folierung
        self.tyre = ""              # Reifen: "" = Automatik (race/js/tyres.js CHOICE)
        self.ready = False
        self.chat = False                      # Platz per Chat genommen: bleibt auch ohne Verbindung, die KI fährt
        self.away = False                      # im laufenden Rennen ausgestiegen (quit), bis der Rechner wieder geladen hat
        self.loaded = None                     # race_id, für das dieser Rechner fertig geladen hat
        self.ping = None
        self.joined = 0.0
        self.hold = 0.0                        # bis dahin bleibt der Platz, während der Rechner die neue Strecke lädt
        self.sub = 0                           # Sub-Stufe (0, 1000, 2000, 3000), kommt mit !gp join

    @property
    def online(self):
        return self.conns > 0

    def public(self):
        return {"id": self.id, "name": self.name, "host": self.host, "online": self.online, "playing": self.playing,
                "car": self.car, "color": self.color, "who": self.who, "outfit": self.outfit, "stick": self.stick, "deco": self.deco,
                "loan": self.loan, "ready": self.ready, "ping": self.ping, "chat": self.chat, "moving": bool(self.hold and self.playing and not self.online)}


class Car:
    """Ein Auto im laufenden Rennen."""

    def __init__(self, slot, uid, member, car, color, name, skill):
        self.slot, self.uid, self.car, self.color, self.name, self.skill = slot, uid, car, color, name, skill
        self.human = member is not None
        self.login = member.login if member else ""
        self.who, self.outfit, self.stick = (member.who, member.outfit, member.stick) if member else ("woman" if slot % 2 else "man", "none", False)      # KI: gemischtes Feld
        self.tyre = member.tyre if member else ""
        self.deco = member.deco if member else None      # None: das Spiel sucht für KI-Autos selbst etwas aus
        self.owner = None           # uid des Rechners, der dieses Auto gerade fährt
        self.bot = bool(member and member.chat and not member.online)   # Platz per Chat, noch niemand am Steuer
        self.ai = not self.human or self.bot    # fährt gerade die KI?
        self.helped = False         # ein Mensch, für den die KI einen Teil gefahren ist
        self.behind, self.passed = {}, False        # Runden Rückstand auf die Autos im Ziel, seitdem überholt? (Room._passed)
        self.idle = False           # verbunden, drückt aber nichts: sein eigener Rechner lässt die KI fahren
        self.at = None              # Empfangszeit der letzten Meldung
        self.ts = 0.0
        self.last = None            # (t, x, z, s, i)
        self.vel = (0.0, 0.0)
        self.raw = None
        self.q = 0.0                # seitlicher Abstand zur Mitte bei der letzten Meldung
        self.resets = None
        self.base = None            # Weg auf dem Startplatz
        self.prog = None            # Weg seit der Startlinie (m), auf dem Startplatz negativ
        self.lap, self.lap_t0, self.lap_bad, self.lap_ai = 0, None, False, False
        self.lap_gift = False       # in dieser Runde mit einem geschenkten Boost gefahren: kein Rekord
        self.lap_cut, self.clean = False, None      # neben der Strecke gewesen; beste Runde, die als Rekord zählt
        self.laps = []              # [(Zeit, gültig, KI)]
        self.finish = None
        self.sub = member.sub if member else 0      # Sub-Stufe aus dem Chat, nur für die Coins
        self.reasons = []
        self.dents, self.dmg = [], None

    def flag(self, why):
        self.lap_bad = True
        if why not in self.reasons:
            self.reasons.append(why)

    def spec(self):
        return {"slot": self.slot, "uid": self.uid, "car": self.car, "color": self.color, "name": self.name, "who": self.who,
                "outfit": self.outfit, "stick": self.stick, "deco": self.deco, "tyre": self.tyre, "human": self.human, "skill": self.skill}


class Room:
    def __init__(self, code, tenant, data, now, rng=None):
        self.code, self.tenant, self.data = code, tenant, data
        self.rng = rng or random.SystemRandom()
        self.members, self.cars = {}, {}
        self.phase, self.race_id, self.start_at, self.phase_at = "lobby", None, None, now
        self.first_finish = self.results = None
        self.human_finish = 0.0     # wann der bisher letzte Mensch ins Ziel kam
        self.track = next(iter(data.tracks))
        self.random = False         # Wetter auslosen, nach jedem Rennen neu
        self.laps, self.damage, self.level, self.fill = LAPS_START, 1.0, 0.6, 6
        cl = data.classes()
        self.cls = "classic" if "classic" in cl else cl[0]
        self.created = self.active = now
        self.empty_at = None
        self.held = False           # angehalten: startet nur auf Ansage des Streamers, schließt nicht nach LOBBY_MAX und bleibt auch nach dem Rennen offen
        self.grid = []              # Plätze per Chat im gefahrenen Rennen: bei einer Wiederholung sitzen sie wieder
        self.last_join = None       # letzter neuer Platz seit dem vorigen Rennen; ohne ihn startet nichts von selbst
        self.bumps = {}
        self.drops, self.zone = True, None      # Redzone und Kisten erlaubt? · laufendes Rennen (zone.py)
        self.weapons, self.arms = None, None    # Waffen: Wahl des Hosts, None = wie die Klasse es vorgibt · laufendes Rennen (arms.py)
        self.items, self.gifts, self.queue = False, None, []      # Hilfen von Zuschauern erlaubt? · laufendes Rennen (gifts.py) · was noch zu verteilen ist (gehört dem Kanal, nicht dem Raum)
        self.helpers = {}           # Übertragungen, die KI-Autos rechnen können: ID → {loaded, bad}

    # ---- Auskunft ----
    def viewers(self):
        """Zuschauer mit Platz, am Steuer oder per Chat; der Streamer zählt nicht mit."""
        return sum(m.playing and not m.host and (m.online or m.chat) for m in self.members.values())

    def auto_at(self):
        """Zeitpunkt, an dem das Rennen von selbst startet, oder None."""
        ok = self.phase == "lobby" and not self.held and self.last_join is not None and self.viewers() >= max(1, MIN_VIEWERS)
        return self.last_join + AUTO_START if ok else None

    def settings(self):
        return {"cls": self.cls, "track": self.track, "laps": self.laps, "damage": self.damage, "level": self.level,
                "fill": self.fill, "classes": self.data.classes(), "cars": self.data.of_class(self.cls), "free": self.data.free(self.cls),
                "tracks": list(self.data.tracks), "random": self.random, "max": MAX_CARS, "drops": self.drops if self._zoned() else None,
                "weapons": self._armed() if self.data.arms else None, "armed": self._armed(), "held": self.held, "items": self.items}

    def info(self):
        host = next((m.name for m in self.members.values() if m.host), None)
        return {"code": self.code, "phase": self.phase, "settings": self.settings(), "viewers": self.viewers(), "need": MIN_VIEWERS, "auto": self.auto_at() is not None, "host": host, "race_id": self.race_id,
                "drivers": [{"name": m.name, "car": m.car} for m in self.members.values() if m.playing], "players": sum(m.playing for m in self.members.values()), "watching": sum(m.online and not m.playing for m in self.members.values())}

    def lobby_msg(self):
        return {"t": "lobby", "phase": self.phase, "settings": self.settings(), "viewers": self.viewers(), "need": MIN_VIEWERS, "auto_at": self.auto_at(), "list": [m.public() for m in self.members.values() if m.online or m.playing]}

    def _always(self):
        """Klasse, die von sich aus mit Waffen fährt."""
        return bool(self.data.arms and self.cls == self.data.arms.get("cls"))

    def _armed(self):
        """Fahren hier Waffen mit? Der Host entscheidet, sonst die Klasse; mit Waffen ohne Redzone."""
        return self._always() if self.weapons is None else bool(self.data.arms and self.weapons)

    def _hurt(self):
        return max(self.damage, self.data.arms["least"]) if self._armed() else self.damage

    def _zoned(self):
        """Gibt es hier Redzone und Kisten? Auf jeder Strecke, aber nur in einer Klasse (ZONED in race/js/zone.js)."""
        z = self.data.zone
        return bool(z and not self._armed() and self.cls == z.get("cls") and self.data.tracks[self.track].spots)

    def race_msg(self):
        return {"t": "race", "race_id": self.race_id, "phase": self.phase, "start_at": self.start_at, "laps": self.laps, "track": self.track,
                "damage": self._hurt() if self.arms else self.damage, "cls": self.cls, "zone": self.zone.log if self.zone else None, "gifts": self.gifts.log if self.gifts else None,
                "arms": self.arms.state(self.active - self.start_at if self.start_at else 0.0) if self.arms else None, "cars": [c.spec() for c in self.cars.values()], "own": self.own_list(), "form": self.form,
                "at": [[c.slot, round(c.prog, 1), c.lap, c.finish, min((t for t, ok, _ in c.laps if ok), default=None)] for c in self.cars.values() if c.prog is not None]}

    def _passed(self, people):
        """Auf wen wartet das Rennen noch? Auf jeden Menschen unterwegs, bis ihn ein Auto überholt, das schon im Ziel war (die fahren mit der KI weiter)."""
        done = [f for f in self.cars.values() if f.finish is not None and f.prog is not None]
        size = self.data.tracks[self.track].length
        for c in people:
            for f in done:
                laps = math.floor((f.prog - (c.prog or 0.0)) / size)     # so viele Runden liegt c zurück; eine mehr als beim Zieleinlauf von f = überholt
                if laps > c.behind.setdefault(f.slot, laps):
                    c.passed = True
        return [c for c in people if not c.passed]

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
        m.loaded, m.hold = None, 0.0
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
        if m.hold > now and m.playing and self.phase in ("lobby", "done"):
            return      # lädt nur die neue Strecke (die Seite baut sich dafür neu auf)
        if uid not in {c.uid for c in self.cars.values()} or self.phase in ("lobby", "done"):
            self._gone(m)

    def _gone(self, m):
        """Jemand ist nicht mehr verbunden: ein Platz per Chat bleibt, sonst wird er frei (der Host bleibt Mitglied)."""
        if m.chat and m.playing:
            return
        if m.host:
            m.playing = False
        else:
            self.members.pop(m.id, None)

    def choices(self, m):
        """Autos, die jemand in der Klasse des Raums fahren darf, eigene zuerst (das erste ist die Vorgabe)."""
        cars = self.data.of_class(self.cls)
        if m.garage is None:
            return cars
        mine = [c for c in cars if c in m.garage]
        return mine + [c for c in self.data.free(self.cls) if c not in mine]

    @staticmethod
    def borrowed(m):
        """Fährt jemand ein freies Auto, das ihm nicht gehört?"""
        return m.garage is not None and m.car not in m.garage

    def join(self, uid, msg, now):
        """Platz nehmen oder Auto wechseln. → (ok, Meldung)"""
        self.active = now
        m = self.members.get(uid)
        if not m:
            return False, "not in this room"
        if self.phase != "lobby":
            return False, OVER if self.phase == "done" else "race running, join the next one"
        if not m.playing and sum(x.playing for x in self.members.values()) >= MAX_CARS:
            return False, "grid full"
        cars = self.choices(m)
        want = msg.get("car")
        if want is not None and not isinstance(want, str):
            return False, "pick a car"
        car = want if want in cars else (m.car if m.car in cars else cars[0])
        m.car = car
        m.loan = self.borrowed(m)
        colors = self.data.cars[car]["colors"]
        m.color = int(num(msg.get("color"), 0, len(colors) - 1) or 0)
        m.who = msg.get("who") if msg.get("who") in WHO else "man"
        o = msg.get("outfit")
        m.outfit = o if isinstance(o, str) and _OUTFIT.match(o) else "none"
        m.stick = msg.get("stick") is True
        m.deco = msg.get("deco") if msg.get("deco") in DECOS else "none"
        m.tyre = msg.get("tyre") if msg.get("tyre") in TYRES else ""
        if not m.playing:
            m.playing, m.ready, m.joined = True, False, now
            self.last_join = now
        if want is not None and want != car:
            return True, "that car is not in your garage, you got " + self.data.cars[car]["name"]
        return True, "joined"

    def leave(self, uid):
        m = self.members.get(uid)
        if not m or not m.playing or self.phase not in ("lobby", "done"):
            return False
        m.playing = m.ready = m.chat = False
        return True

    # ---- Plätze per Chat ----
    def grant(self, uid, garage):
        """Garage hat sich geändert (Kauf): ab sofort wählbar, der Platz bleibt."""
        m = self.members.get(uid)
        if m and m.garage is not None:
            m.garage = garage
            m.loan = m.playing and self.borrowed(m)
        return bool(m)

    def seat(self, ident, now, car=None, sub=None):
        """Platz für jemanden, der nur im Chat schreibt. → (Ergebnis joined | changed | already | running | over | full, Member | None)"""
        m = self.members.get(str(ident["id"]))
        if m and sub is not None:
            m.sub = sub
        if self.phase == "done":
            return "over", m
        if self.phase not in ("lobby", "done"):
            return ("already" if str(ident["id"]) in {c.uid for c in self.cars.values()} else "running"), m
        if m and m.playing:
            if not car or m.online or not m.chat:
                return "already", m
            m.garage, was = ident.get("garage"), m.car      # anderes Auto für den Platz per Chat
            self.join(m.id, {"car": car, "who": m.who}, now)
            m.deco, m.color = None, self._free_color(m)
            return "changed" if m.car != was else "already", m
        if sum(x.playing for x in self.members.values()) >= MAX_CARS:
            return "full", None
        self.active = now
        if m is None:
            m = self.members[str(ident["id"])] = Member(ident)
        elif not m.online:
            m.garage, m.host = ident.get("garage"), ident.get("role") == "host"
        m.sub = sub or 0
        self.join(m.id, {"who": "hippie" if self.cls == "bus" else "man", **({"car": car} if car else {})}, now)
        m.chat, m.deco, m.color = True, None, self._free_color(m)      # keine Folierung gewählt: das Spiel sucht eine aus
        return "joined", m

    def unseat(self, uid, now):
        """Platz wieder abgeben. → left | none | running"""
        m = self.members.get(uid)
        if self.phase not in ("lobby", "done"):
            return "running" if uid in {c.uid for c in self.cars.values()} else "none"
        if not m or not m.playing:
            return "none"
        self.active = now
        self.leave(uid)
        if not m.online:
            self._gone(m)
        return "left"

    def _free_color(self, m):
        """Lack, der sich am besten von denen der anderen Angemeldeten abhebt."""
        return self._paint(m.car, [(x.car, self.data.cars[x.car]["colors"][x.color]) for x in self.members.values() if x.playing and x is not m])

    def ready(self, uid, on):
        m = self.members.get(uid)
        if not m or not m.playing or self.phase != "lobby":
            return False
        m.ready = bool(on)
        return True

    def is_host(self, uid):
        m = self.members.get(uid)
        return bool(m and m.host)

    def configure(self, msg, now):
        """Einstellungen des Hosts; Unbekanntes wird übergangen, ein Klassenwechsel setzt alle Fahrer neu."""
        if isinstance(msg.get("held"), bool) and msg["held"] != self.held:      # auch während des Rennens: soll der Raum danach bleiben?
            self.held, self.active = msg["held"], now
            if not self.held and self.last_join is not None:
                self.last_join = now        # losgelassen: die Minute beginnt neu, statt sofort zu starten
            if self.phase != "lobby":
                return True
        if isinstance(msg.get("items"), bool) and msg["items"] != self.items:      # aus gilt sofort, an ab dem nächsten Rennen
            self.items, self.active = msg["items"], now
            if self.phase != "lobby":
                return True
        if self.phase != "lobby":
            return False
        self.active = now
        # Wetter: mit Angabe gilt es für die genannte oder die aktuelle Strecke, eine Strecke ohne Angabe ist wörtlich gemeint
        sky, at = msg.get("weather"), msg.get("track") if isinstance(msg.get("track"), str) and msg["track"] in self.data.tracks else None
        if isinstance(sky, str) and (sky == "random" or sky in trk.SKIES):
            self.random = sky == "random"
            msg = dict(msg, track=self._sky(at or self.track) if self.random else self.data.under(at or self.track, sky))
        elif at:
            self.random = False
        # Strecke nur für bestimmte Klassen: die gewählte Strecke zieht die Klasse mit, eine andere Klasse führt zurück auf eine offene Strecke
        want = msg.get("track") if isinstance(msg.get("track"), str) and msg["track"] in self.data.tracks else None
        cls = msg.get("cls") if isinstance(msg.get("cls"), str) and msg["cls"] in self.data.classes() else None
        if not self.data.fits(want or self.track, cls or self.cls):
            msg = dict(msg)
            if want:
                msg["cls"] = self.data.tracks[want].only[0]
            else:
                msg["track"] = next(t for t in self.data.tracks if self.data.fits(t, cls))
        if msg.get("cls") in self.data.classes() and msg["cls"] != self.cls:
            was = self._always()
            self.cls = msg["cls"]
            if was != self._always():
                self.weapons = None         # die Wahl galt für die andere Art Klasse
            for m in self.members.values():
                if m.playing:
                    cars = self.choices(m)
                    m.car, m.color, m.ready = (m.car if m.car in cars else cars[0]), 0, False
                    m.loan = self.borrowed(m)
                    if m.chat and not m.online:
                        m.color, m.who = self._free_color(m), "hippie" if self.cls == "bus" else "man"
        if isinstance(msg.get("track"), str) and msg["track"] in self.data.tracks and msg["track"] != self.track:
            self._move(msg["track"], now)
        v = num(msg.get("laps"), LAPS_MIN, LAPS_MAX)
        self.laps = int(v) if v is not None else self.laps
        v = num(msg.get("fill"), 0, MAX_CARS)
        self.fill = int(v) if v is not None else self.fill
        self.damage = near_value(msg.get("damage"), DAMAGE, self.damage)
        self.level = near_value(msg.get("level"), LEVELS, self.level)
        if isinstance(msg.get("drops"), bool):
            self.drops = msg["drops"]
        if isinstance(msg.get("weapons"), bool):
            self.weapons = msg["weapons"]
        return True

    def _sky(self, track):
        return self.data.under(track, self.rng.choice(self.data.skies(track)))

    def _move(self, track, now):
        """Andere Strecke: alle Seiten laden neu, so lange bleibt jeder Platz reserviert."""
        self.track = track
        for m in self.members.values():
            m.ready = False
            if m.playing and (m.online or m.hold):
                m.hold = now + HOLD

    def _paint(self, car, used=None):
        """Lack eines KI-Gegners: am weitesten weg von allen schon vergebenen, gleiches Modell zählt voll (wie race/js/paint.js)."""
        used = [(c.car, self.data.cars[c.car]["colors"][c.color]) for c in self.cars.values()] if used is None else used
        cols = self.data.cars[car]["colors"]
        return max(range(len(cols)), key=lambda n: (min((paint_gap(cols[n], u) * (1 if k == car else 2) for k, u in used), default=0), -n))

    # ---- Ablauf ----
    def start(self, now, force=False):
        if self.phase != "lobby":
            return False, OVER if self.phase == "done" else "race already running"
        ms = sorted((m for m in self.members.values() if m.playing and (m.online or m.chat)), key=lambda m: m.joined)
        # Wer ausdrücklich startet, bekommt sein Rennen, auch allein oder nur mit KI; die Mindestzahl gilt nur für den Start von selbst (auto_at)
        if not any(m.online for m in ms) and not any(m.host and m.online for m in self.members.values()) and not self.helpers:
            return False, "nobody to run the race"      # alle nur im Chat: es fehlt ein Rechner, der die Autos fährt
        wait = [m.name for m in ms if m.online and not m.ready and not m.host] + [m.name for m in self.members.values() if m.hold > now and m.playing and not m.online]
        if any(m.hold - HOLD + HOLD_START > now and m.playing and not m.online for m in self.members.values()):
            return False, "drivers are loading the track"
        if wait and not force:
            return False, "waiting for " + ", ".join(wait)
        # Startplätze in der Reihenfolge der Anmeldung; KI füllt hinten auf
        self.cars = {}
        for m in ms:
            self.cars[len(self.cars)] = Car(len(self.cars), m.id, m, m.car, m.color, m.name, self.level)
        pool = self.data.of_class(self.cls)
        names = self.rng.sample(NAMES, len(NAMES))
        k = 0
        while len(self.cars) < min(self.fill if ms else max(self.fill, 4), MAX_CARS):
            s, car = len(self.cars), pool[k % len(pool)]
            color = self._paint(car)
            self.cars[s] = Car(s, "ai-%d" % k, None, car, color, names[k], round(max(0.0, self.level - 0.03 * k), 2))
            k += 1
        for m in self.members.values():
            m.loaded, m.away, m.hold = None, False, 0.0
        for h in self.helpers.values():
            h.update(loaded=None, bad=0.0)
        self.race_id, self.tops = "race-%s-%s" % (self.code, secrets.token_hex(5)), None      # tops: Bestzeiten, trägt der Dienst beim Start ein
        self.phase, self.phase_at, self.start_at = "load", now, None
        self.first_finish = self.results = self.empty_at = self.last_join = None
        self.form = []              # [[Platz, Auto, beste Runde]] der Menschen: Maßstab der Gegner (race/js/ai.js createForm)
        self.human_finish = 0.0
        self.bumps = {}
        tr = self.data.tracks[self.track]
        self.zone = zone.Zone(tr, self.data.zone, self.laps, self.rng) if self.drops and self._zoned() else None
        self.arms = arms.Arms(tr, self.data.arms, self.rng) if self._armed() else None
        self.gifts = gifts.Gifts(tr.length, self.laps, self.damage > 0 or self.arms is not None, self.rng) if self.items else None
        self.active = now
        self._owners(now)
        return True, "loading"

    def loaded(self, uid, race_id, now=None):
        m = self.members.get(uid)
        if not m or race_id != self.race_id or self.phase == "lobby":
            return False
        m.loaded, m.away = race_id, False
        c = next((c for c in self.cars.values() if c.uid == uid and c.bot), None)
        if c:       # rechtzeitig am Steuer: vor dem Start gehört ihm sein Auto ganz, später holt er es mit claim
            c.bot = False
            if self.phase in ("load", "countdown"):
                self._owners(now if now is not None else self.active)
        return True

    def again(self, now):
        """Dasselbe noch einmal, mit denselben Fahrern: nach dem Ziel, mitten im Rennen oder aus der Lobby. → wie start()"""
        if self.phase != "lobby":
            self.back_to_lobby(now, False)      # gleiches Wetter: sonst müssten erst alle neu laden
        return self.start(now, True)

    def back_to_lobby(self, now, roll=True):
        grid, self.grid = self.grid if self.phase == "done" else [], []
        self.phase, self.phase_at, self.start_at = "lobby", now, None
        self.cars, self.zone, self.arms, self.gifts = {}, None, None, None
        self._tidy()
        for m in grid:
            if m.id not in self.members:
                self.members[m.id] = m
                m.playing = m.chat = True
        if roll and self.random:
            track = self._sky(self.track)
            if track != self.track:
                self._move(track, now)

    def _tidy(self, over=False):
        """Niemand ist mehr bereit, wer weg ist, gibt seinen Platz frei. over = Rennen gefahren: auch die Plätze per Chat enden."""
        for m in list(self.members.values()):
            m.ready = False
            m.chat = m.chat and not over
            if not m.online:
                self._gone(m)

    def carrier(self, now):
        """Wer KI-Autos rechnet: verbundener, fertig geladener Fahrer, dessen Meldungen ankommen; bevorzugt der bisherige, dann der Host."""
        live = []
        for c in self.cars.values():
            m = self.members.get(c.uid)
            if m and m.online and not c.bot and not (self.phase in ("race", "done") and (c.ai or m.loaded != self.race_id or self._stale(c, now))):
                live.append(m)
        if not live:
            m = self._spare()
            return m.id if m else self._helper(now)
        cur = next((c.owner for c in self.cars.values() if c.ai and c.owner), None)
        return min(live, key=lambda m: (m.loaded != self.race_id, m.id != cur, not m.host, m.ping or 0)).id

    def _spare(self):
        """Der Host als Zuschauer mit offenem Rennen: sein Rechner springt ein, wenn kein Fahrer die KI-Autos rechnen kann."""
        mine = {c.uid for c in self.cars.values()}
        return next((m for m in self.members.values() if m.host and m.online and not m.away and m.id not in mine
                     and (self.phase == "load" or m.loaded == self.race_id)), None)

    # ---- Übertragungen als Reserve ----
    def help_in(self, hid):
        self.helpers[hid] = {"loaded": None, "bad": 0.0}

    def help_out(self, hid):
        self.helpers.pop(hid, None)

    def help_loaded(self, hid, race_id):
        if hid not in self.helpers or race_id != self.race_id or self.phase == "lobby":
            return False
        self.helpers[hid]["loaded"] = race_id
        return True

    def _helper(self, now):
        """Die Übertragung, die rechnet: fertig geladen, nicht verstummt, bevorzugt die bisherige."""
        ok = [h for h, d in self.helpers.items() if d["loaded"] == self.race_id]
        cur = next((c.owner for c in self.cars.values() if c.ai and c.owner in ok), None)
        return min(ok, key=lambda h: (self.helpers[h]["bad"] > now, h != cur)) if ok else None

    def _silent(self, now):
        """Meldet die rechnende Übertragung nichts mehr (OBS hat sie angehalten), kommt die nächste dran."""
        for h, d in self.helpers.items():
            mine = [c for c in self.cars.values() if c.owner == h]
            if mine and all(self._stale(c, now) for c in mine):
                d["bad"] = now + HELPER_REST

    def _stale(self, c, now):
        return now - max(c.at or 0.0, self.start_at or now) > TAKEOVER_GAP

    def _owners(self, now):
        """Jedem Auto seinen Rechner geben. → True, wenn sich etwas geändert hat."""
        before = self.own_list()
        for c in self.cars.values():
            m = self.members.get(c.uid) if c.human else None
            if self.phase in ("load", "countdown"):
                c.ai = not c.human or c.bot
            elif self.phase == "race" and c.human and not c.ai and (not m or self._stale(c, now)):   # kurze Aussetzer überbrückt die Vorhersage
                c.ai = c.lap_ai = True
                if c.finish is None:
                    c.helped = True
            if not c.ai:
                c.owner = c.uid
        if self.phase == "race":
            self._silent(now)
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
        c.ai, c.owner, c.at, c.idle = False, uid, now, False
        self._owners(now)
        return True

    def idle(self, uid, on):
        """Fahrer drückt nichts mehr, die KI fährt auf seinem Rechner (main.js REST), bis er wieder eingreift: zählt als KI-Hilfe."""
        c = next((c for c in self.cars.values() if c.uid == uid), None)
        if not c or not c.human or self.phase != "race" or c.finish is not None:
            return False
        c.idle = bool(on)
        if on:
            c.helped = c.lap_ai = True
        return True

    def quit(self, uid, now):
        """Fahrer steigt mitten im Rennen aus: die KI fährt weiter, bis er zurückkommt."""
        m = self.members.get(uid)
        c = next((c for c in self.cars.values() if c.uid == uid), None)
        if m and m.host and not c and self.phase in ("load", "countdown", "race"):      # der Host hört auf zuzuschauen
            m.loaded, m.away = None, True
            return self._owners(now)
        if not m or not c or self.phase not in ("load", "countdown", "race"):
            return False
        m.loaded, m.away = None, True
        if self.phase == "race" and not c.ai:
            c.ai = c.lap_ai = True
            c.helped = c.finish is None or c.helped
            self._owners(now)
        return True

    def spent(self, now):
        """Rennen gefahren und Ergebnis gezeigt: der Raum kann zu. Für das nächste Rennen wird ein neuer geöffnet."""
        return self.phase == "done" and not self.held and now - self.phase_at >= CLOSE_AFTER

    def stale(self, now):
        """In der Lobby passiert nichts mehr, es sind nicht genug für ein Rennen gekommen: der Raum kann zu."""
        return self.phase == "lobby" and now - max(self.active, self.phase_at) >= (KEEP_MAX if self.held else LOBBY_MAX)

    def tick(self, now):
        """Phasen und Besitz weiterschieben. → Nachrichten an alle."""
        out = []
        late = [m for m in self.members.values() if m.hold and m.hold <= now]
        for m in late:              # nicht wiedergekommen: Platz frei
            m.hold = 0.0
            if not m.online and self.phase in ("lobby", "done"):
                self._gone(m)
                out = [self.lobby_msg()]
        at = self.auto_at()
        if at is not None and now >= at and self.start(now, True)[0]:      # klappt es noch nicht (Strecke lädt, kein Rechner da), wieder beim nächsten Takt
            return out + [self.race_msg(), self.lobby_msg()]
        if self.phase == "done" and self.held and now - self.phase_at >= CLOSE_AFTER:      # angehaltener Raum: zurück in die Lobby statt zu
            self.back_to_lobby(now)
            return out + [self.lobby_msg()]
        if self.phase == "load":
            ds = [self.members.get(c.uid) for c in self.cars.values() if c.human and not c.bot]
            ds = [m for m in ds if m and m.online and not m.away] or [m for m in [self._spare()] if m]
            wait = now - self.phase_at
            ready = self._helper(now)           # eine Übertragung kann einspringen; auf sie wartet nur, wer sonst niemanden hat
            if (not ds and not ready and wait > (LOAD_MAX if self.helpers else EMPTY_END)) or (not ready and wait > LOAD_END and not any(m.loaded == self.race_id for m in ds)):
                self.back_to_lobby(now)
                return [self.lobby_msg()]
            if (ds and (all(m.loaded == self.race_id for m in ds) or (wait > LOAD_MAX and any(m.loaded == self.race_id for m in ds)))) or (ready and (not ds or wait > LOAD_MAX)):
                self.phase, self.phase_at, self.start_at = "countdown", now, now + COUNTDOWN
                self._owners(now)
                out.append(self.race_msg())
        elif self.phase == "countdown" and now >= self.start_at:
            self.phase, self.phase_at = "race", now
            for c in self.cars.values():
                c.at = c.at or now
                if c.bot:
                    c.helped = c.lap_ai = True
            out.append({"t": "go", "race_id": self.race_id, "start_at": self.start_at})
        if self.phase == "race":
            if self.zone:
                out += [{"t": "zone", "ev": e} for e in self.zone.tick(now - self.start_at, self.cars.values())]
            if self.gifts:
                out += [{"t": "gift", "ev": e} for e in self.gifts.tick(now - self.start_at, self.cars.values(), self.queue if self.items else [])]
            if self._owners(now):
                out.append({"t": "own", "list": self.own_list()})
            live = any(m and m.online and not m.away for m in (self.members.get(c.uid) for c in self.cars.values() if c.human))
            # nur Plätze per Chat unterwegs: das Rennen läuft, solange der zuschauende Host es rechnet
            live = live or bool(any(c.bot for c in self.cars.values()) and self._spare() and any(now - c.at < TAKEOVER_GAP for c in self.cars.values()))
            live = live or any(c.owner in self.helpers and now - c.at < TAKEOVER_GAP for c in self.cars.values())      # die Übertragung fährt es zu Ende
            self.empty_at = None if live else (self.empty_at or now)
            left = [c for c in self.cars.values() if c.finish is None]
            people = self._passed([c for c in left if c.human])
            ref = max(self.data.min_lap(c.car, self.track) for c in self.cars.values())
            if (not left or (self.first_finish is not None and now > (self.first_finish + FINISH_LAPS * ref if people else max(self.first_finish + FINISH_AI, self.human_finish + FINISH_VIEW)))
                    or (self.empty_at and now - self.empty_at > EMPTY_END) or now > self.start_at + self.laps * ref * 4 + 120):
                self.results = self._results()
                self.phase, self.phase_at = "done", now
                out.append(dict(self.results, t="results"))
                self.grid = [m for m in self.members.values() if m.chat and m.playing and not m.online]
                self._tidy(True)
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
        cap = self.data.vtop(c.car) * SPEED_MARGIN * (1 + max(x.faster(c.slot, ts - self.start_at) if x else 0.0 for x in (self.zone, self.gifts))) + SPEED_SLACK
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
        q0, c.q = c.q, q
        c.lap_cut = c.lap_cut or abs(q) > trk.CUT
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
        if self.zone and not reset:
            out = [{"t": "zone", "ev": e} for e in self.zone.passed(t, c, list(self.cars.values()), prev[3], q0, q, s.speed, self.data.cars[c.car].get("half", zone.HALF_CAR))]
        if self.arms:
            x0, z0 = (s.x, s.z) if reset else (prev[1], prev[2])
            out += self.arms.moved(t, c, x0, z0, bool(s.flags & 64), self.data.cars[c.car].get("half", zone.HALF_CAR))
        while c.finish is None:
            # erst die Startlinie (ab dort läuft Runde 1), dann jede volle Runde; Zeit genau auf der Linie
            goal = 0.0 if c.lap_t0 is None else (c.lap + 1) * tr.length
            if c.prog < goal:
                break
            f = (goal - p0) / (c.prog - p0) if c.prog > p0 else 1.0
            at = max(0.0, t - dt * (1 - min(1.0, max(0.0, f))))
            if c.lap_t0 is None:
                c.lap_t0, c.lap_cut = at, False
                continue
            lt = at - c.lap_t0
            if lt < self.data.min_lap(c.car, self.track):
                c.flag("lap time")
            c.lap += 1
            ok = not c.lap_bad
            lt = round(lt, 3)
            c.laps.append((lt, ok, c.lap_ai))
            ev = {"t": "lap", "slot": c.slot, "lap": c.lap, "time": lt, "ok": ok, "man": c.human and not c.lap_ai, **self._record(c, lt, ok and c.human and not c.helped and not c.lap_gift)}
            c.lap_t0, c.lap_bad, c.lap_ai, c.lap_cut = at, False, c.ai or c.idle, False
            c.lap_gift = bool(self.gifts and self.gifts.boosted(c.slot, at))      # brennt über die Linie hinaus
            if c.lap >= self.laps:
                c.finish = round(at, 3)
                ev["finish"] = c.finish
                if self.first_finish is None:
                    self.first_finish = now
                if c.human:
                    self.human_finish = now
            out.append(ev)
        return True, out

    def use(self, uid, now, gift=False):
        """Ein Fahrer setzt sein Powerup ein: erst das aus der Kiste, dann ein Geschenk; gift = nur das Geschenk. → Nachrichten an alle"""
        c = next((c for c in self.cars.values() if c.uid == uid and c.owner == uid and not c.ai), None)
        if not c or self.phase != "race":
            return []
        l = self.zone.use(now - self.start_at, c) if self.zone and not gift else []
        return [{"t": "zone", "ev": e} for e in l] or [{"t": "gift", "ev": e} for e in (self.gifts.use(now - self.start_at, c) if self.gifts else [])]

    def shield(self, uid, slot, now):
        """Das Schild eines Autos hat gehalten, sagt der Rechner, der es fährt. → Nachrichten an alle"""
        c = self.cars.get(slot) if isinstance(slot, int) and not isinstance(slot, bool) else None
        if not c or c.owner != uid or not self.gifts or self.phase != "race":
            return []
        return [{"t": "gift", "ev": e} for e in self.gifts.broken(now - self.start_at, slot)]

    def gift(self, kind, w, by, to=None, n=1):
        """Hilfe eines Zuschauers annehmen: kommt in die Warteschlange, oder die Kanalpunkte gehen zurück. → (Ergebnis wie in gifts.say, Name des Fahrers)"""
        pts, name = kind == "points", to
        if not self.items:
            return "off", to
        if len(self.queue) + n > gifts.KEEP:
            return "queue", to
        busy = self.phase in ("load", "countdown", "race")
        if pts and (self.phase == "done" or (busy and not self.gifts)):
            return "closed", to
        if pts and not to:
            return "noname", to
        if pts and w != "boost" and not (self.damage > 0 or self._armed()):
            return "nodamage", to
        what = "ok"
        if to:
            if busy:
                names = {c.slot: [c.name, c.login] for c in self.cars.values()}
            else:      # in der Lobby: wer schon sitzt, und die Fahrer der KI
                names = {m.id: [m.name, m.login] for m in self.members.values() if m.playing}
                names.update({x: [x] for x in NAMES})
            k = gifts.find(names, to)
            if k is not None:
                name = to = names[k][0]
                if self.gifts and busy:
                    c = self.cars[k]
                    wait = sum(gifts.find(names, g.get("to")) == k for g in self.queue)
                    full = not self.gifts.room_for(c) or self.gifts.got.get(k, 0) + wait >= gifts.MOST
                else:
                    full = sum(gifts.find(names, g.get("to")) == k for g in self.queue) >= gifts.MOST
                if full:
                    if pts:
                        return "full", name
                    what, to = "last", None
            elif pts:
                return "unknown", to
            else:
                what, to = "last", None
        self.queue += [{"w": w, "by": by, "to": to} for _ in range(n)]
        if self.phase == "done" or (busy and (not self.gifts or not any(self.gifts.room_for(c) for c in self.cars.values()))):
            what = "later"
        return what, name

    def arm(self, uid, msg, now):
        """Schüsse, Raketen, Minen eines Rechners prüfen. → Nachricht an alle anderen oder None"""
        return self.arms.handle(now - self.start_at, uid, msg, self.cars) if self.arms and self.phase == "race" else None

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
        if not c or c.owner != uid or self.phase not in ("race", "done") or (self.damage <= 0 and not self.arms):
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
    def know(self, top):
        """Bestzeiten vom Dienst (results.load_tops). → Nachricht an alle mit den Bestrunden der Menschen im Feld oder None"""
        best = top.pop("drivers", None) or {}
        self.tops = top
        self.form = [[c.slot, *best[str(c.uid)]] for c in self.cars.values() if c.human and str(c.uid) in best]
        return {"t": "form", "list": self.form} if self.form else None

    def _record(self, c, t, fair):
        """Rekord? → {"rec": "track" | "class"}; wäre es einer, das Auto war aber neben der Strecke: {"cut": True}. tops trägt der Dienst ein."""
        if not fair:
            return {}
        if not c.lap_cut:
            c.clean = min(t, c.clean or t)
        if self.tops is None or not str(c.uid).isdigit():
            return {}
        rec = results.beats(self.tops, t)
        if not rec:
            return {}
        if c.lap_cut:
            return {"cut": True}
        self.tops = {"track": min(t, self.tops["track"] or t), "class": t}
        return {"rec": rec}

    def _results(self):
        cs = list(self.cars.values())

        def status(c):
            if any(not ok for _, ok, _ in c.laps) or (c.finish is None and c.lap_bad):
                return "invalid"
            return "finished" if c.finish is not None else "dnf"
        st = {c.slot: status(c) for c in cs}
        rank = {"finished": 0, "dnf": 1, "invalid": 2}
        cs.sort(key=lambda c: (rank[st[c.slot]], c.finish if st[c.slot] == "finished" else 0, -(c.prog or 0)))
        out, place, any_in = [], 0, "finished" in st.values()
        for c in cs:
            fin = st[c.slot] == "finished"
            place += fin
            out.append({"slot": c.slot, "uid": c.uid, "name": c.name, "car": c.car, "human": c.human, "place": place if fin else None,
                        "time": c.finish, "best": min((t for t, ok, ai in c.laps if ok), default=None), "clean": c.clean, "laps": len(c.laps),
                        "status": st[c.slot], "helped": c.helped, "chat": c.bot, "reasons": list(c.reasons)})
            if c.human:
                out[-1]["coins"] = shop.earn(st[c.slot], place if fin else None, c.sub, any_in)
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

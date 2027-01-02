"""Race Mehrspieler (race_srv/): Lobby, Ablauf, Prüfung der Zustände, Runden, Treffer, Übernahme, Wertung, Tickets, Binärformat."""
import math
import random
import struct
from types import SimpleNamespace

import pytest

from race_srv import auth, room as rm, track as trk, wire, zone

T0 = 1_000_000.0
DATA = trk.load()
TR = DATA.tracks["forest"]


def ident(uid, role="viewer", garage=None):
    return {"id": uid, "login": uid, "display": uid.upper(), "role": role, "garage": garage, "tid": 7, "code": "X"}


def make(n=2, fill=0, cls=None, laps=1):
    r = rm.Room("ABCDEF", 7, DATA, T0)
    for k in range(n):
        r.enter(ident("u%d" % k, "host" if k == 0 else "viewer"), T0)
    r.configure({"cls": cls or "classic", "fill": fill, "laps": laps}, T0)
    for k in range(n):
        assert r.join("u%d" % k, {}, T0 + k * 0.01)[0]
        r.ready("u%d" % k, True)
    return r


def running(n=2, **kw):
    r = make(n, **kw)
    assert r.start(T0)[0]
    for k in range(n):
        assert r.loaded("u%d" % k, r.race_id)
    r.tick(T0 + 1)
    assert r.phase == "countdown"
    return r


def rec(slot, s, q=0.0, v=40.0, resets=0, flags=0, dy=0.0):
    """Datensatz an Streckenmeter s (darf negativ sein)."""
    f = (s % TR.length) / TR.ds
    i, k = int(f) % TR.n, f - int(f)
    j = (i + 1) % TR.n
    x = TR.x[i] + (TR.x[j] - TR.x[i]) * k - TR.tz[i] * q
    z = TR.z[i] + (TR.z[j] - TR.z[i]) * k + TR.tx[i] * q
    c = lambda a: int(round(a * 100))
    return wire.State(wire.REC.pack(slot, (resets & 3) | flags, x, TR.y[i] + dy, z, 0, 0, 0, 32767, c(TR.tx[i] * v), 0, c(TR.tz[i] * v), 0, 0, 0, 0, 0, 0, 0, 255, 0, 128, 3, 0, 0))


def lap(r, slot, uid, dist, v, t=0.0, s=-8.0, other=()):
    """Fährt gleichmäßig dist Meter mit 10 Meldungen/s. → (Ereignisse, Rennzeit)"""
    out, n = [], int(dist / v * 10)
    for k in range(n + 1):
        now = r.start_at + t + k * 0.1
        if r.phase == "countdown":
            r.tick(now)
        for o_slot, o_uid in other:
            r.state(o_uid, now, rec(o_slot, s - 30, 2.0, 0.1), now)
        ok, ev = r.state(uid, now, rec(slot, s + v * k * 0.1, 0.0, v), now)
        assert ok
        out += ev
    return out, t + n * 0.1


# ---- Strecke und Binärformat ----

def test_track_locates_points_and_counts_across_the_line():
    for i in (0, 5, TR.n // 2, TR.n - 1):
        s = rec(0, i * TR.ds, 3.0)
        j, sp, q, _ = TR.locate(s.x, s.z)
        assert abs(TR.step(i * TR.ds, sp)) < 0.5 and abs(q - 3) < 0.1
    assert TR.step(TR.length - 3, 4) == pytest.approx(7)
    assert TR.step(4, TR.length - 3) == pytest.approx(-7)


def test_wire_rejects_everything_malformed():
    raw = rec(1, 10).raw
    good = wire.HEAD.pack(1, 1, 5.0) + raw
    ts, l = wire.unpack(good)
    assert ts == 5.0 and l[0].slot == 1 and len(wire.pack(ts, [raw])) == len(good)
    nan = wire.HEAD.pack(1, 1, 5.0) + raw[:2] + struct.pack("<f", math.nan) + raw[6:]
    far = wire.HEAD.pack(1, 1, 5.0) + raw[:2] + struct.pack("<f", 1e9) + raw[6:]
    for bad in (b"", good[:-1], good + b"\0", wire.HEAD.pack(2, 1, 5.0) + raw, wire.HEAD.pack(1, 2, 5.0) + raw + raw, wire.HEAD.pack(1, 1, math.inf) + raw,
                wire.HEAD.pack(1, 0, 1.0), nan, far, wire.HEAD.pack(1, 1, 5.0) + bytes([200]) + raw[1:], wire.HEAD.pack(1, 11, 5.0) + raw * 11):
        assert wire.unpack(bad) is None


# ---- Lobby ----

def test_free_cars_garage_and_class_change():
    r = rm.Room("ABCDEF", 7, DATA, T0)
    r.enter(ident("h", "host"), T0)
    r.enter(ident("a", garage=["m3", "sf90"]), T0)
    r.enter(ident("b", garage=[]), T0)
    assert r.join("a", {"car": "m3", "color": 99, "who": "duck", "outfit": "<x>"}, T0) == (True, "joined")
    a, b = r.members["a"], r.members["b"]
    assert a.car == "m3" and a.color == len(DATA.cars["m3"]["colors"]) - 1 and a.who == "duck" and a.outfit == "none" and not a.loan
    ok, msg = r.join("b", {"car": "m3"}, T0)
    assert ok and msg.startswith("that car is not") and b.loan and b.car == "b2002"      # nicht gekauft: das erste freie
    assert r.join("b", {"car": "e190"}, T0) == (True, "joined") and b.car == "e190" and b.loan
    assert r.settings()["free"] == ["b2002", "e190"] and r.join("a", {"car": "b2002"}, T0)[1] == "joined" and a.car == "b2002" and a.loan
    r.join("a", {"car": "m3"}, T0)
    r.ready("a", True)
    assert r.configure({"cls": "super", "laps": 999, "fill": "x", "damage": 0.4, "level": math.nan}, T0)
    assert a.car == "sf90" and not a.ready and b.loan and b.car in DATA.of_class("super") and r.laps == rm.LAPS_MAX and r.damage == 0.45
    assert r.configure({"cls": "spaceship"}, T0) and r.cls == "super"
    assert r.join("a", {"car": "f849"}, T0)[1].startswith("that car is not") and a.car == "sf90"


def test_two_free_cars_in_every_class():
    from race_srv import garage
    for cls in DATA.classes():
        assert len(DATA.free(cls)) == 2 and DATA.free(cls) == list(garage.FREE[cls]) and len(DATA.of_class(cls)) >= 4


def test_grid_full_start_needs_ready_and_ai_fills_up():
    r = make(10, fill=10)
    r.enter(ident("late"), T0)
    assert r.join("late", {}, T0) == (False, "grid full")
    r = make(3, fill=8)
    r.ready("u1", False)
    assert r.start(T0) == (False, "waiting for U1")
    assert r.start(T0, force=True)[0] and len(r.cars) == 8
    assert [c.human for c in r.cars.values()] == [True] * 3 + [False] * 5
    assert all(c.owner == ("u%d" % c.slot if c.human else "u0") for c in r.cars.values())
    assert not r.join("late", {}, T0)[0] and not r.configure({"laps": 5}, T0)
    assert len({c.slot for c in r.cars.values()}) == 8


def test_woman_can_be_picked_and_ai_field_is_mixed():
    r = make(1, fill=6)
    assert r.join("u0", {"who": "woman"}, T0)[0] and r.members["u0"].who == "woman"
    r.join("u0", {"who": "robot"}, T0)
    assert r.members["u0"].who == "man"
    assert {rm.Car(s, "ai-1", None, "m3", 0, "x", 0.5).who for s in range(4)} == {"man", "woman"}


def test_waits_for_slow_loaders_then_starts_without_them():
    r = make(2)
    r.start(T0)
    r.loaded("u0", "race-old")
    assert r.members["u0"].loaded is None
    r.loaded("u0", r.race_id)
    assert r.tick(T0 + 5) == [] and r.phase == "load"
    assert r.tick(T0 + rm.LOAD_MAX + 1)[0]["start_at"] == T0 + rm.LOAD_MAX + 1 + rm.COUNTDOWN
    now = r.start_at + 0.01
    assert r.tick(now)[0]["t"] == "go"
    for k in range(40):
        r.state("u0", now + k * 0.1, rec(0, -8 + k), now + k * 0.1)
        evs = r.tick(now + k * 0.1)
        if evs:
            break
    assert evs[0]["t"] == "own" and [1, "u0", True] in evs[0]["list"] and r.cars[1].helped


# ---- Runden und Prüfung ----

def test_clean_lap_is_timed_on_the_line():
    r = running(2)
    evs, t = lap(r, 0, "u0", TR.length + 12, 30.0, other=[(1, "u1")])
    assert [e["t"] for e in evs] == ["lap"]
    e = evs[0]
    assert e["ok"] and e["time"] == pytest.approx(TR.length / 30, abs=0.02) and e["finish"] == pytest.approx((TR.length + 8) / 30, abs=0.02)
    assert r.cars[0].reasons == []


def record_lap(v, tops, q=0.0):
    r = rm.Room("ABCDEF", 7, DATA, T0)
    r.enter(ident("1", "host"), T0)      # Rekorde gibt es nur für echte Twitch-Konten
    r.configure({"cls": "classic", "fill": 0, "laps": 1}, T0)
    r.join("1", {}, T0)
    r.ready("1", True)
    assert r.start(T0)[0] and r.loaded("1", r.race_id)
    r.tick(T0 + 1)
    r.tops, now = tops, r.start_at
    r.tick(now)
    evs = []
    for k in range(int((TR.length + 12) / v * 10) + 1):
        ok, ev = r.state("1", now + k * 0.1, rec(0, -8.0 + v * k * 0.1, q if 100 < k < 110 else 0.0, v), now + k * 0.1)
        assert ok
        evs += ev
    return r, evs[0]


def test_opponents_learn_the_best_laps_of_humans_only():
    """Maßstab der Gegner: Bestrunden der Menschen im Feld beim Start, gefahrene Runden danach; was die KI fuhr, zählt nicht."""
    r = running(1, fill=4, laps=3)
    ev = r.know({"track": 90.0, "class": 90.0, "drivers": {"u0": ["m3", 95.5], "fremd": ["m3", 80.0]}})
    assert ev == {"t": "form", "list": [[0, "m3", 95.5]]} and r.race_msg()["form"] == ev["list"] and r.tops == {"track": 90.0, "class": 90.0}
    assert r.know({"track": None, "class": None}) is None
    evs, _ = lap(r, 0, "u0", TR.length + 30, 38.0)
    assert [e["man"] for e in evs if e["t"] == "lap"] == [True]
    r = running(1, laps=3)
    r.tick(r.start_at)
    r.idle("u0", True)
    evs, _ = lap(r, 0, "u0", TR.length + 30, 38.0)
    assert [e["man"] for e in evs if e["t"] == "lap"] == [False]


def test_records_are_announced_and_cut_laps_are_not():
    r, e = record_lap(30.0, {"track": 500.0, "class": 600.0})
    assert e["rec"] == "track" and r.tops == {"track": e["time"], "class": e["time"]} and r._results()["list"][0]["clean"] == e["time"]
    assert record_lap(30.0, {"track": 60.0, "class": 600.0})[1]["rec"] == "class"
    assert record_lap(30.0, {"track": None, "class": None})[1]["rec"] == "class"      # erste Runde einer leeren Strecke
    assert "rec" not in record_lap(30.0, {"track": 60.0, "class": 61.0})[1] and "rec" not in record_lap(30.0, None)[1]
    r, e = record_lap(30.0, {"track": 500.0, "class": 600.0}, q=9.5)      # ganzes Auto neben der Strecke: gewertet, aber kein Rekord
    x = r._results()["list"][0]
    assert e["ok"] and e["cut"] and "rec" not in e and x["status"] == "finished" and x["best"] == e["time"] and x["clean"] is None


def test_a_very_fast_but_possible_lap_counts():
    v = TR.length / (DATA.cars["m3"]["lap"]["forest"] * 0.96)      # 4 % unter der gerechneten Bestrunde
    r = running(1)
    r.cars[0].car = "m3"
    evs, _ = lap(r, 0, "u0", TR.length + 12, v)
    assert evs[0]["ok"] and r.cars[0].reasons == []


def test_impossible_lap_teleport_and_foreign_car_do_not_count():
    r = running(2)
    evs, _ = lap(r, 0, "u0", TR.length + 30, 69.0, other=[(1, "u1")])     # schneller, als der Wagen je fahren kann
    assert not evs[0]["ok"] and "lap time" in r.cars[0].reasons
    r = running(2)
    now = r.start_at + 1
    r.tick(now)
    r.state("u0", now, rec(0, 5), now)
    assert r.state("u1", now, rec(0, 6), now) == (False, [])               # fremdes Auto
    assert r.state("u0", now, rec(0, 6), now) == (False, [])               # Zeit läuft nicht weiter
    r.state("u0", now + 0.1, rec(0, 400), now + 0.1)
    assert "jump" in r.cars[0].reasons
    assert not r.state("u0", now + 0.2, rec(0, 402, q=60), now + 0.2)[0]   # hinter der Leitplanke
    assert not r.state("u0", now + 0.3, rec(0, 403, dy=200), now + 0.3)[0]


def test_reset_may_jump_a_little_and_reverse_over_the_line_gives_no_lap():
    r = running(1)
    r.tick(r.start_at)
    t = r.start_at + 0.1
    for k, s in enumerate((-8, -4, 2, -3, 3, -3, 3)):
        r.state("u0", t + k, rec(0, s), t + k)
    assert r.cars[0].lap == 0 and r.cars[0].laps == [] and not r.cars[0].reasons
    r.state("u0", t + 7, rec(0, 30, q=5, resets=1), t + 7)
    assert not r.cars[0].reasons


def test_jump_start_is_flagged():
    r = running(1)
    for k in range(5):
        r.state("u0", r.start_at - 2 + k * 0.1, rec(0, -8 + k), r.start_at - 2 + k * 0.1)
    assert "jump start" in r.cars[0].reasons


def test_stamp_accepts_only_times_near_the_server_clock():
    r = make(1)
    assert r.stamp(T0 - 1, T0) == T0 - 1
    assert r.stamp(T0 + 5, T0) == T0 and r.stamp(T0 - 60, T0) == T0


# ---- Treffer ----

def bump(**kw):
    return dict({"t": "bump", "from": 0, "to": 1, "v": 8.0, "nx": 1.0, "ny": 0.0, "nz": 0.0, "x": 0.0, "y": 1.0, "z": 0.0, "ts": 0.0}, **kw)


def test_bump_needs_contact_and_is_capped_by_the_speed_difference():
    r = running(2)
    now = r.start_at + 5
    r.tick(now)
    a, b = rec(0, 100, -1, 40), rec(1, 101, 1, 38)
    r.state("u0", now, a, now)
    r.state("u1", now, b, now)
    at = {"x": b.x, "z": b.z, "ts": now}
    to, m = r.bump("u0", bump(**at), now)
    assert to == "u1" and 6 < m["v"] <= 2 + rm.BUMP_SLACK + 0.5
    assert r.bump("u1", bump(**at), now) is None                            # nur der Rechner des Autos darf melden
    assert r.bump("u0", bump(**dict(at, x=b.x + 80)), now) is None          # Kontaktpunkt weit weg
    for bad in ({"v": "8"}, {"v": -1}, {"v": math.inf}, {"nx": 0.0}, {"to": 0}, {"to": True}, {"to": 9}, {"to": [1]}):
        assert r.bump("u0", bump(**dict(at, **bad)), now) is None
    n = sum(r.bump("u0", bump(**at), now) is not None for _ in range(50))
    assert n <= rm.BUMP_BURST
    r.state("u1", now + 1, rec(1, 160, 1, 38), now + 1)
    r.state("u0", now + 1, rec(0, 130, 1, 38), now + 1)
    assert r.bump("u0", bump(**dict(at, ts=now + 1)), now + 1) is None      # Autos sind nicht beieinander


def test_dents_only_from_the_owner_and_only_clean_numbers():
    r = running(2)
    r.tick(r.start_at)
    row, dmg = [0.1, 0.5, 2, 0, 0, -1, 5, 0.1, -1], [0.2] * 15
    assert r.dent("u0", {"slot": 0, "d": [row], "dmg": dmg})["d"][0][8] == -1
    assert r.dent("u1", {"slot": 0, "d": [row], "dmg": dmg}) is None
    assert r.dent("u0", {"slot": 0, "d": [row * 2], "dmg": dmg}) is None
    assert r.dent("u0", {"slot": 0, "d": [row] * 11, "dmg": dmg}) is None
    assert r.dent("u0", {"slot": 0, "d": [[math.nan] * 9], "dmg": dmg}) is None
    assert r.dent("u0", {"slot": "0", "d": [row], "dmg": dmg}) is None
    assert r.scars()[0]["slot"] == 0


# ---- Abbruch, Rückkehr, Wertung ----

def test_dropout_ai_takes_over_and_driver_comes_back():
    r = running(2, fill=3)
    now = r.start_at
    r.tick(now)
    r.exit("u1", now + 1)
    evs = []
    for k in range(1, 40):
        n = now + k * 0.1
        for s in (0, 2):
            r.state("u0", n, rec(s, k), n)
        evs += r.tick(n)
    own = [e for e in evs if e["t"] == "own"]
    assert len(own) == 1 and [1, "u0", True] in own[0]["list"]
    assert r.state("u0", n + 0.1, rec(1, 40), n + 0.1)[0]                    # jetzt meldet der Träger das Auto
    assert not r.claim("u1", n)
    r.enter(ident("u1"), n)
    assert not r.claim("u1", n)                                             # erst fertig laden
    r.loaded("u1", r.race_id)
    assert r.claim("u1", n + 0.2) and r.cars[1].owner == "u1" and not r.cars[1].ai
    assert not r.state("u0", n + 0.3, rec(1, 41), n + 0.3)[0]
    assert r.state("u1", n + 0.3, rec(1, 41), n + 0.3)[0]


def test_host_dropout_moves_ai_cars_to_someone_else():
    r = running(3, fill=5)
    now = r.start_at
    r.tick(now)
    r.exit("u0", now)
    for k in range(1, 40):
        n = now + k * 0.1
        for s, u in ((1, "u1"), (2, "u2")):
            r.state(u, n, rec(s, k), n)
        r.tick(n)
    c = {x.slot: x.owner for x in r.cars.values()}
    assert c[1] == "u1" and c[2] == "u2" and c[0] == c[3] == c[4] and c[0] in ("u1", "u2")


def test_results_rank_finishers_and_put_cheaters_last():
    r = running(3)
    lap(r, 0, "u0", TR.length + 12, 29.0, other=[(1, "u1"), (2, "u2")])
    r.cars[1].laps, r.cars[1].finish = [(50.0, False, False)], 51.0
    now = r.start_at + 420
    evs = r.tick(now)
    res = r.results or next(e for e in evs if e["t"] == "results")
    while not r.results:
        now += 10
        r.tick(now)
    res = r.results
    assert [(x["uid"], x["place"], x["status"]) for x in res["list"]] == [("u0", 1, "finished"), ("u2", None, "dnf"), ("u1", None, "invalid")]
    assert r.phase == "done"
    r.back_to_lobby(now)
    assert r.phase == "lobby" and not r.cars and all(not m.ready for m in r.members.values())


def test_race_waits_for_every_human_until_a_finished_car_passes_them():
    r = running(3)
    _, t = lap(r, 0, "u0", TR.length + 12, 29.0, other=[(1, "u1"), (2, "u2")])
    late = {1: 1500.0, 2: 500.0}        # beide noch unterwegs, der Sieger fährt weiter

    def at(k, first):
        now = r.start_at + t + k
        for slot, s in [(0, 4 + first), *late.items()]:
            r.cars[slot].prog, r.cars[slot].at = (TR.length + s if slot == 0 else s), now
        r.tick(now)
        return r.phase

    assert at(70, 50) == "race"         # nach einer Minute ist nicht mehr Schluss
    assert at(75, 700) == "race"        # einer ist überholt, auf den anderen wird gewartet
    assert r.cars[2].passed and not r.cars[1].passed
    assert at(80, 1600) == "done"


def test_last_human_sees_the_place_before_the_podium():
    r = running(1, fill=2)
    _, t = lap(r, 0, "u0", TR.length + 12, 29.0)
    r.first_finish -= 30                # die KI war lange vorher da, eine zweite fährt noch
    r.tick(r.human_finish + 2)
    assert r.phase == "race"
    r.tick(r.human_finish + 6)
    assert r.phase == "done"


def test_empty_race_ends_and_room_expires():
    hub = rm.Hub(loader=lambda: DATA)
    r, old = hub.open(7, T0)
    assert old is None and hub.get(r.code.lower()) is r and hub.of_tenant(7) is r
    r2, old = hub.open(7, T0)
    assert old is r and hub.get(r.code) is None
    assert hub.sweep(T0 + 5) == [] and hub.sweep(T0 + rm.ROOM_TTL + 1) == [r2] and hub.of_tenant(7) is None
    r = running(1)
    r.tick(r.start_at)
    r.exit("u0", r.start_at)
    r.tick(r.start_at + 1)
    r.enter(ident("v"), r.start_at)
    r.tick(r.start_at + 2 + rm.EMPTY_END)
    assert r.phase == "done" and r.results["list"][0]["uid"] == "u0"
    assert list(r.members) == ["u0", "v"] and not r.members["u0"].playing     # Host bleibt Mitglied, sein Platz ist frei


def test_nobody_left_to_drive_does_not_block_the_room():
    r = make(1)                                                             # einziger Fahrer: Laden schlägt fehl (lobby.js sendet quit)
    r.start(T0)
    assert r.quit("u0", T0 + 1)
    r.tick(T0 + 2)
    assert r.phase == "load"
    r.tick(T0 + rm.EMPTY_END + 1)
    assert r.phase == "lobby"
    r = make(1)                                                             # verbunden, wird aber nie fertig
    r.start(T0)
    r.tick(T0 + rm.LOAD_MAX + 1)
    assert r.phase == "load"
    r.tick(T0 + rm.LOAD_END + 1)
    assert r.phase == "lobby"
    r = make(2)                                                             # einer steigt beim Laden aus: der andere wartet nicht auf ihn
    r.start(T0)
    r.quit("u1", T0)
    r.loaded("u0", r.race_id)
    r.tick(T0 + 1)
    assert r.phase == "countdown"
    r = running(1, fill=3, laps=20)                                         # im Rennen ausgestiegen
    t = r.start_at
    r.tick(t)
    r.quit("u0", t + 1)
    r.tick(t + 2)
    r.loaded("u0", r.race_id)                                               # rechtzeitig zurück: es geht weiter
    r.tick(t + 3 + rm.EMPTY_END)
    assert r.phase == "race"
    r.quit("u0", t + 30)
    r.tick(t + 31)
    r.tick(t + 32 + rm.EMPTY_END)
    assert r.phase == "done"


def test_first_report_far_down_the_track_is_no_shortcut():
    r = running(1)
    r.tick(r.start_at)
    half = TR.length / 2 - 30
    v = (TR.length - half + 5) / (DATA.min_lap(r.cars[0].car, "forest") + 2)
    evs, _ = lap(r, 0, "u0", TR.length - half + 20, v, t=0.1, s=half)
    assert not evs[0]["ok"] and "jump" in r.cars[0].reasons
    r = running(2)                                                          # die KI hat ein Auto geholt, von dem noch nie etwas kam: kein Verstoß
    t = r.start_at + 4
    r.tick(r.start_at)
    r.state("u0", t, rec(0, 30), t)
    assert r.cars[0].reasons == [] and r.cars[0].lap_t0 == 0.0


def test_huge_numbers_are_refused_without_an_exception():
    assert rm.num(10 ** 400) is None and rm.num(-10 ** 400, 0, 5) is None
    r = running(2)
    now = r.start_at + 5
    r.tick(now)
    r.state("u0", now, rec(0, 100, -1), now)
    r.state("u1", now, rec(1, 101, 1), now)
    for k in ("nx", "x", "v", "y", "ts"):
        assert r.bump("u0", bump(**{k: 1e300}), now) is None


# ---- Strecken ----

def test_track_change_holds_the_seats_until_the_pages_have_reloaded():
    r = make(3)
    r.configure({"track": "nowhere"}, T0)
    r.configure({"track": ["coast"]}, T0)
    assert r.track == "forest" and r.settings()["tracks"] == ["forest", "coast", "dustline", "ridge", "forest-rain", "coast-rain", "dustline-rain", "ridge-rain", "forest-fog", "coast-fog", "dustline-fog", "ridge-fog", "forest-dusk", "coast-dusk", "dustline-dusk", "ridge-dusk", "forest-night", "coast-night", "dustline-night", "ridge-night", "forest-snow", "ridge-snow"] and r.members["u1"].ready
    r.configure({"track": "coast"}, T0)
    assert r.track == "coast" and not r.members["u1"].ready
    r.exit("u1", T0 + 1)
    r.exit("u2", T0 + 1)
    assert r.members["u1"].public()["moving"] and len(r.lobby_msg()["list"]) == 3
    assert r.start(T0 + 2, True) == (False, "drivers are loading the track")      # auch der Host kann sie jetzt nicht überfahren
    r.enter(ident("u1"), T0 + 8)
    assert r.members["u1"].playing and not r.members["u1"].public()["moving"]
    ok, why = r.start(T0 + 30)
    assert not ok and "U2" in why
    r.tick(T0 + rm.HOLD + 1)
    assert "u2" not in r.members and r.members["u1"].playing      # nicht wiedergekommen: Platz frei
    assert r.start(T0 + rm.HOLD + 2, True)[0] and r.race_msg()["track"] == "coast" and len(r.cars) == 2


def test_laps_and_limits_belong_to_the_track():
    co = DATA.tracks["coast"]
    assert co.length > TR.length and all(DATA.min_lap(c, "coast") > DATA.min_lap(c, "forest") > 60 for c in DATA.cars)
    for i in range(0, co.n, 7):
        assert abs(co.locate(co.x[i], co.z[i])[1] - i * co.ds) < 1.0
    r = make(1)
    r.configure({"track": "coast", "laps": 1}, T0)
    r.ready("u0", True)
    assert r.start(T0)[0] and r.loaded("u0", r.race_id)
    r.tick(T0 + 1)
    v, ds, out = co.length / (DATA.min_lap("m3", "coast") + 20), co.ds, []
    for k in range(int((co.length + 40) / v * 10)):
        now, s = r.start_at + k * 0.1, -8.0 + v * k * 0.1
        r.tick(now)
        f = (s % co.length) / ds
        i, u = int(f) % co.n, f - int(f)
        j, c = (i + 1) % co.n, lambda a: int(round(a * 100))
        st = wire.State(wire.REC.pack(0, 0, co.x[i] + (co.x[j] - co.x[i]) * u, co.y[i], co.z[i] + (co.z[j] - co.z[i]) * u, 0, 0, 0, 32767, c(co.tx[i] * v), 0, c(co.tz[i] * v), 0, 0, 0, 0, 0, 0, 0, 255, 0, 128, 3, 0, 0))
        ok, ev = r.state("u0", now, st, now)
        assert ok
        out += ev
    laps = [e for e in out if e["t"] == "lap"]
    assert len(laps) == 1 and laps[0]["ok"] and laps[0]["finish"]


def test_open_keeps_the_old_room_when_the_track_data_is_missing():
    data = [DATA]
    hub = rm.Hub(loader=lambda: data.pop())
    r, _ = hub.open(7, T0)
    with pytest.raises(IndexError):
        hub.open(7, T0)
    assert hub.of_tenant(7) is r


# ---- Tickets ----

def test_ticket_is_signed_and_bound_to_the_service():
    t = auth.make_ticket(7, "ABCDEF", {"id": 5, "login": "x"}, role="boss", garage=["m3"], secret="s1")
    d = auth.read_ticket(t, "s1")
    assert d["role"] == "viewer" and d["id"] == "5" and d["garage"] == ["m3"]
    assert auth.read_ticket(t, "s2") is None and auth.read_ticket(t + "x", "s1") is None and auth.read_ticket(None, "s1") is None
    assert auth.read_ticket(t, "s1", max_age=-1) is None
    from fx import drive_auth
    assert auth.read_ticket(drive_auth.make_viewer({"id": "5"}, secret="s1"), "s1") is None


def test_dustline_is_for_the_pubg_class_only():
    r = rm.Room("ABCDE", 1, DATA, T0)
    r.configure({"track": "dustline"}, T0)
    assert (r.track, r.cls) == ("dustline", "pubg")
    r.configure({"cls": "bus"}, T0)
    assert r.cls == "bus" and r.track == "forest"
    r.configure({"cls": "bus", "track": "dustline"}, T0)
    assert (r.track, r.cls) == ("dustline", "pubg")
    r.configure({"cls": [1], "track": "coast"}, T0)
    assert (r.track, r.cls) == ("coast", "pubg")


# ---- Redzone, Kisten, Powerups (race_srv/zone.py) ----

DUST = DATA.tracks["dustline"]


def field(n=4, laps=3, seed=3):
    """Zone mit n Autos auf „Dustline“; Auto 0 führt, dahinter je 40 m."""
    z = zone.Zone(DUST, DATA.zone, laps, random.Random(seed))
    cars = [SimpleNamespace(slot=k, finish=None, prog=400.0 - 40 * k, last=(0.0, 0.0, 0.0, 400.0 - 40 * k, 0), vel=(40.0, 0.0), q=0.0, ai=False, dmg=None, dents=[]) for k in range(n)]
    return z, cars


def drive(z, cars, seconds, v=40.0, t0=0.0):
    """Lässt alle gleich schnell fahren (kein Vorbeifahren gemeldet). → Ereignisse"""
    out = []
    for k in range(int(seconds * 5)):
        for c in cars:
            c.prog += v / 5
            c.last = (0.0, 0.0, 0.0, c.prog % DUST.length, 0)
        out += z.tick(t0 + (k + 1) / 5, cars)
    return out


@pytest.mark.parametrize("seed", range(12))
@pytest.mark.parametrize("track", list(DATA.tracks))
def test_zone_keeps_half_of_the_road_free(seed, track, monkeypatch):
    monkeypatch.setitem(globals(), "DUST", DATA.tracks[track])
    z, cars = field(seed=seed)
    ev = drive(z, cars, 3 * DUST.length / 40)
    reds, drops = [e for e in ev if e["k"] == "red"], [e for e in ev if e["k"] == "drop"]
    assert 2 <= len(reds) <= 8 and len(drops) >= 6
    assert [e["e"] for e in ev] == list(range(len(ev))) and ev == z.log
    for e in reds:
        for s, q, r, at in e["hits"]:
            assert at >= e["at"] + 2.3 and abs(q) - r > 0.8 and abs(q) + r < 8
            near = [h for h in e["hits"] if abs(h[0] - s) < 40]
            assert len({h[1] > 0 for h in near}) == 1       # im selben Abschnitt nur eine Fahrbahnhälfte
        assert not any(d["n"] not in e["gone"] and -40 < DUST.step(e["s"], d["s"]) < 155 for d in drops)
    for d in drops:
        assert 150 < d["s"] < DUST.length - 110 and 2.4 <= abs(d["q"]) <= 4.7      # überall auf der Bahn, daneben bleibt eine halbe frei
        assert all(d is o or abs(DUST.step(d["s"], o["s"])) >= 69 for o in drops)


@pytest.mark.parametrize("track", list(DATA.tracks))
def test_zone_goes_on_until_the_end_of_a_long_race(track, monkeypatch):
    monkeypatch.setitem(globals(), "DUST", DATA.tracks[track])
    laps = 12
    z, cars = field(laps=laps)
    ev, t, gone = [], 0.0, set()
    while cars[0].prog < laps * DUST.length:
        new = drive(z, cars, 1, t0=t)
        t += 1
        for d in [d for d in z.drops if d["at"] < t - 60 and d["n"] not in z._open()]:      # irgendwer plündert jede Kiste
            z._put({"k": "loot", "n": d["n"], "slot": 0, "w": "oil", "dur": 0, "gain": 0, "at": t})
        for e in new:
            ev.append(e)
            assert not gone & set(e["gone"])
            gone |= set(e["gone"])
            if e["k"] == "red":         # knapp vor einem Auto: die erste Bombe fällt, bevor es da ist
                assert min(h[3] for h in e["hits"]) < e["at"] + 9
        assert len(z.drops) <= DATA.zone["drop"]["keep"] and len(z.reds) <= DATA.zone["red"]["keep"]
    for k, wait in (("red", 130), ("drop", 75)):
        at = [0.0] + [e["at"] for e in ev if e["k"] == k] + [t]
        assert max(b - a for a, b in zip(at, at[1:])) < wait, k


def crate(z, s=600.0, q=4.0):
    z.drops.append(z._put({"k": "drop", "n": 0, "s": s, "q": q, "at": 5.0}))


def go_by(z, cars, k, q, t=10.0, v=40.0):
    c = cars[k]
    c.prog, c.last = 602.0, (0.0, 0.0, 0.0, 602.0, 0)
    return z.passed(t, c, cars, 598.0, q, q, v)


def test_crate_is_looted_once_and_only_when_passed_closely():
    z, cars = field()
    crate(z)
    assert go_by(z, cars, 3, 0.0) == []                 # zu weit weg
    assert go_by(z, cars, 3, 1.7, t=4.0) == []          # noch in der Luft
    assert go_by(z, cars, 3, 1.7, v=3.0) == []          # im Schritttempo
    for c in cars[:3]:
        c.prog = 900.0
    ev = go_by(z, cars, 3, 1.7)
    assert len(ev) == 1 and ev[0]["k"] == "loot" and ev[0]["w"] in ("power", "speed") and ev[0]["dur"] == 15
    assert ev[0]["gain"] == (0.5 if ev[0]["w"] == "power" else 0.1)
    assert go_by(z, cars, 2, 1.7) == []


def test_leader_gets_oil_and_the_pursuer_a_weaker_boost():
    z, cars = field()
    crate(z)
    ev = go_by(z, cars, 0, 1.7)
    assert ev[0]["w"] == "oil" and ev[0]["gain"] == 0
    use = z.use(11.0, cars[0])
    assert [e["k"] for e in use] == ["use", "oil"] and use[1]["end"] == 41 and z.use(12.0, cars[0]) == []
    z, cars = field()
    crate(z)
    cars[0].prog = 900.0
    ev = go_by(z, cars, 1, 1.7)
    assert ev[0]["dur"] == 8 and ev[0]["gain"] in (0.25, 0.05)


def test_room_runs_the_zone_on_every_track_but_only_for_pubg():
    def start(track, drops=True, cls="pubg"):
        r = make(2, cls=cls)
        r.configure({"track": track, "cls": cls, "drops": drops}, T0)
        for k in range(2):
            r.join("u%d" % k, {}, T0 + 1)
            r.ready("u%d" % k, True)
        assert r.start(T0 + 2)[0]
        return r
    r = start("dustline")
    assert r.settings()["drops"] is True and r.race_msg()["zone"] == [] and r.use("u0", T0 + 3) == []
    for t in ("forest", "coast"):
        assert start(t).race_msg()["zone"] == []
    assert start("dustline", False).race_msg()["zone"] is None
    r = start("forest", cls="classic")
    assert r.settings()["drops"] is None and r.race_msg()["zone"] is None


def test_tyre_choice_reaches_the_race_and_nonsense_becomes_automatic():
    r = make(2)
    r.join("u0", {"tyre": "offroad"}, T0 + 1)
    r.join("u1", {"tyre": ["rain"]}, T0 + 1)
    r.ready("u0", True)
    r.ready("u1", True)
    assert r.start(T0 + 2)[0]
    got = {c.uid: c.spec()["tyre"] for c in r.cars.values()}
    assert got["u0"] == "offroad" and got["u1"] == ""


def test_random_weather_is_drawn_again_after_every_race():
    r = make(2)
    r.rng = type("R", (), {"choice": lambda self, l: self.l.pop(0), "l": ["fog", "rain", "sun"]})()
    r.configure({"track": "coast", "weather": "random"}, T0)
    assert r.track == "coast-fog" and r.settings()["random"]
    r.phase = "done"
    r.back_to_lobby(T0 + 5)
    assert r.track == "coast-rain" and all(m.hold for m in r.members.values() if m.playing)
    r.phase = "done"
    r.back_to_lobby(T0 + 9, False)
    assert r.track == "coast-rain"
    r.configure({"weather": "fog"}, T0 + 10)
    assert r.track == "coast-fog" and not r.settings()["random"]
    r.configure({"weather": "hail"}, T0 + 11)
    assert r.track == "coast-fog"

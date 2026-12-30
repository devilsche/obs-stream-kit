"""Waffen im Mehrspieler (race_srv/arms.py): Abholpunkte, Vorrat, Treffer, Minen, Abschüsse."""
import json

import pytest

from race_srv import room as rm
from tests.fx.test_race_net_room import DATA, T0, make, rec

FOREST = DATA.tracks["forest"]


def go(n=2, cls="nice", weapons=None):
    r = make(n, cls=cls)
    r.configure({"track": "forest", "cls": cls, "weapons": weapons}, T0)
    for i in range(n):
        r.ready("u%d" % i, True)
    assert r.start(T0, True)[0]
    for i in range(n):
        r.loaded("u%d" % i, r.race_id, T0)
    r.tick(T0 + 0.1)
    r.tick(r.start_at + 0.01)
    assert r.phase == "race"
    return r


def at(r, slot, s, t, q=0.0, flags=0):
    ok, ev = r.state("u%d" % slot, r.start_at + t, rec(slot, s, q, flags=flags), r.start_at + t)
    assert ok
    return [e for e in ev if e["t"] == "arm"]


def test_weapons_follow_the_class_until_the_host_switches():
    assert go().race_msg()["arms"]["pick"] and go().race_msg()["damage"] >= DATA.arms["least"]
    assert go(cls="classic").race_msg()["arms"] is None
    r = go(cls="classic", weapons=True)
    assert r.race_msg()["arms"] and r.settings()["weapons"] is True and r.settings()["armed"]
    assert go().settings()["weapons"] is True and go(cls="classic").settings()["weapons"] is False
    r = go(weapons=False)
    assert r.race_msg()["arms"] is None and not r.settings()["armed"]


def test_switching_to_the_armed_class_brings_the_weapons_back():
    r = make(2, cls="classic")
    r.configure({"weapons": False}, T0)
    r.configure({"cls": "nice"}, T0)
    assert r.settings()["armed"]
    r.configure({"weapons": False}, T0)
    r.configure({"cls": "sport"}, T0)
    assert not r.settings()["armed"]
    r = go(cls="classic", weapons=True)
    json.dumps(r.race_msg())


def pick(r, slot, w, t, q=None):
    """Fährt über den ersten Abholpunkt, auf dem w liegt."""
    r.arms.picks[0][0] = w
    x, z = FOREST.arms[0]
    i, s, q0, _ = FOREST.locate(x, z)
    at(r, slot, s - 4, t, q0)
    return s, q0, at(r, slot, s + 1, t + 0.1, q0)


def test_pickup_goes_to_the_first_and_comes_back_later():
    r = go()
    s, q, ev = pick(r, 0, "rocket", 5.0)
    assert [(e["k"], e["slot"], e["w"]) for e in ev] == [("take", 0, "rocket")] and r.arms.items[0] == ["rocket", 3]
    at(r, 1, s - 3, 5.2, q)
    assert not at(r, 1, s + 1, 5.3, q)                       # schon weg
    assert at(r, 1, s + 1.5, 5.4 + DATA.arms["back"], q)


def test_hits_only_in_range_and_not_faster_than_the_gun():
    r = go()
    at(r, 0, 300.0, 5.0)
    at(r, 1, 340.0, 5.0)
    say = lambda n, t, uid="u0": r.arm(uid, {"t": "arm", "k": "gun", "g": [[0, 1, [[1, n]]]]}, r.start_at + t)
    assert say(1, 5.1)["g"] == [[0, 1, [[1, 1]]]]
    assert say(99, 5.2)["g"][0][2][0][1] <= 6
    assert say(1, 5.3, "u1") is None                         # fremdes Auto
    at(r, 1, 900.0, 7.0)
    assert say(1, 9.0)["g"] == [[0, 1, []]]                  # zu weit weg


@pytest.mark.parametrize("m", [{}, {"k": "gun"}, {"k": "gun", "g": [[0]]}, {"k": "gun", "g": [[0, 1, [["x", 1]]]]}, {"k": "gun", "g": [[True, 1, []]]}, {"k": "use", "slot": 0, "w": "rocket", "id": 1},
                               {"k": "use", "slot": 0, "w": ["x"], "id": 1}, {"k": "boom", "id": 5}, {"k": "trip", "id": 5, "slot": 0}, {"k": "boom", "id": "a"}, {"k": "gun", "g": [[0, 1, [[1, 1e400]]]]}])
def test_nonsense_is_dropped(m):
    r = go()
    at(r, 0, 300.0, 5.0)
    at(r, 1, 310.0, 5.0)
    assert r.arm("u0", {"t": "arm", **m}, r.start_at + 6) is None


def test_rocket_needs_ammunition_and_a_wreck_counts_for_the_shooter():
    r = go()
    s, q, _ = pick(r, 0, "rocket", 5.0)
    p = {"x": r.cars[0].last[1], "y": 1.0, "z": r.cars[0].last[2], "yaw": 0.5, "v": 70.0, "to": 1}
    for i in range(3):
        assert r.arm("u0", {"k": "use", "slot": 0, "w": "rocket", "id": i, **p}, r.start_at + 6)["id"] == i
    assert r.arm("u0", {"k": "use", "slot": 0, "w": "rocket", "id": 9, **p}, r.start_at + 6) is None
    at(r, 1, s + 40, 6.0)
    c = r.cars[1]
    boom = {"k": "boom", "id": 1, "x": c.last[1], "y": 1.0, "z": c.last[2]}
    assert r.arm("u1", boom, r.start_at + 6.5) is None       # nur der Schütze
    assert r.arm("u0", boom, r.start_at + 6.5)["by"] == 0 and r.arm("u0", boom, r.start_at + 6.5) is None
    assert [(e["k"], e["slot"], e["by"]) for e in at(r, 1, s + 41, 6.6, flags=64)] == [("kill", 1, 0)]
    assert not at(r, 1, s + 41, 6.7, flags=64)


def test_mine_blows_up_once_for_whoever_drives_over_it():
    r = go()
    s, q, _ = pick(r, 0, "mine", 5.0)
    assert r.arm("u0", {"k": "use", "slot": 0, "w": "mine", "id": 7, "s": s - 3, "q": 1.0, "at": 1}, r.start_at + 5.5)["at"] == 5.5
    assert [m["id"] for m in r.race_msg()["arms"]["laid"]] == [7]
    at(r, 1, s - 200, 6.0)
    trip = {"k": "trip", "id": 7, "slot": 1}
    assert r.arm("u1", trip, r.start_at + 6) is None         # noch weit weg
    at(r, 1, s - 5, 9.0)
    b = r.arm("u1", trip, r.start_at + 9)
    assert b["k"] == "boom" and b["w"] == "mine" and b["by"] == 0 and r.arm("u1", trip, r.start_at + 9) is None

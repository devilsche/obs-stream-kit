"""Race: Hilfen von Zuschauern (race_srv/gifts.py) – lesen, annehmen, verteilen, einsetzen, aufheben."""
import random
from types import SimpleNamespace

import pytest

from race_srv import auth, chat, gifts, prefs
from race_srv.server import RaceServer
from tests.fx.test_race_net_room import T0, TR, make, rec, running

SECRET = "test-secret"


@pytest.mark.parametrize("kind,text,amount,item,want", [
    ("bits", "Cheer25 boost @Ben", 25, None, ("boost", "Ben", None)), ("bits", "Cheer100 repair @Ben!", "100", None, ("fix", "Ben", None)),
    ("bits", "Cheer25 los", 25, None, ("boost", None, None)), ("bits", "Cheer100", 100, None, ("shield", None, None)), ("bits", "Cheer10 boost @Ben", 10, None, ("fix", "Ben", None)),
    ("bits", "Cheer5 boost", 5, None, (None, None, "bits")), ("bits", "Cheer5", 5, None, (None, None, "silent")), ("bits", "x", "%bits%", None, (None, None, "silent")),
    ("points", "@Ben", None, "Boost", ("boost", "Ben", None)), ("points", "Ben", None, "shield", ("shield", "Ben", None)), ("points", "", None, "repair", ("fix", None, None)),
    ("points", "%rawInput%", None, "repair", ("fix", None, None)), ("points", "@Ben", None, None, (None, "Ben", "item")), ("sub", "danke @Ben", None, None, ("boost", "Ben", None)), ("giftsub", "", None, None, ("boost", None, None))])
def test_read(kind, text, amount, item, want):
    assert gifts.read(kind, text, amount, item) == want


def test_find():
    n = {0: ["Ben_TV", "ben_tv"], 1: ["Benno", "benno"], 2: ["Rossi", ""]}
    assert gifts.find(n, "@BEN_tv") == 0 and gifts.find(n, "benn") == 1 and gifts.find(n, "ross") == 2
    assert gifts.find(n, "ben") is None and gifts.find(n, "ro") is None and gifts.find(n, None) is None and gifts.find(n, "") is None


def field(n=3, ai=(), length=1000.0):
    return [SimpleNamespace(slot=k, name="D%d" % k, login="", finish=None, last=(0, 0, 0, 0, 0), prog=100.0 * (n - k), ai=k in ai, dents=[], dmg=None, lap_gift=False) for k in range(n)]


def go(g, cars, queue, t0, t1, step=0.25):
    out, t = [], t0
    while t < t1:
        out += g.tick(t, cars, queue)
        t += step
    return out


def item(w="boost", to=None, by="Anna"):
    return {"w": w, "by": by, "to": to}


def test_rules_of_handing_out():
    g, cars = gifts.Gifts(1000.0, 3, True, random.Random(1)), field()
    q = [item() for _ in range(9)]
    assert go(g, cars, q, 0, 14.9) == [] and len(q) == 9
    l = go(g, cars, q, 15, 120)
    assert [e["slot"] for e in l] == [2, 1, 0, 2, 1, 0] and len(q) == 3      # von hinten, höchstens zwei, der Rest wartet
    by = {}
    for e in l:
        by.setdefault(e["slot"], []).append(e["at"])
    assert all(b - a >= gifts.GAP for a, b in by.values()) and all(b["at"] - a["at"] >= gifts.PAUSE for a, b in zip(l, l[1:]))


def test_named_driver_waits_and_then_falls_back():
    g, cars, q = gifts.Gifts(1000.0, 3, True, random.Random(1)), field(), [item(to="D0"), item(to="D0"), item(to="D0"), item(to="weg")]
    l = go(g, cars, q, 15, 60)
    assert sorted(e["slot"] for e in l) == [0, 0, 2, 2] and not q


def test_nothing_at_the_end_and_boost_without_damage():
    g, cars, q = gifts.Gifts(1000.0, 1, False, random.Random(1)), field(), [item("shield"), item("fix")]
    cars[2].prog, cars[1].finish = 701.0, 50.0
    assert [(e["slot"], e["w"]) for e in go(g, cars, q, 15, 30)] == [(0, "boost")]


def test_ai_uses_it_and_shield_breaks_once():
    g, cars, q = gifts.Gifts(1000.0, 3, True, random.Random(1)), field(1, ai=(0,)), [item("boost")]
    l = go(g, cars, q, 15, 25)
    assert [e["k"] for e in l] == ["gift", "use"] and 1.4 < l[1]["at"] - l[0]["at"] < 5.5 and cars[0].lap_gift
    assert g.faster(0, l[1]["at"] + 1) == gifts.TOP and g.faster(0, l[1]["end"] + 6) == 0.0
    c = field(1)[0]
    g = gifts.Gifts(1000.0, 3, True, random.Random(1))
    go(g, [c], [item("shield")], 15, 16)
    assert g.broken(17, 0) == [] and g.use(17, c)[0]["end"] == 47.0
    assert [e["k"] for e in g.broken(20, 0)] == ["off"] and g.broken(21, 0) == [] and g.use(22, c) == []


def test_repair_heals_and_ai_waits_for_damage():
    g, cars = gifts.Gifts(1000.0, 3, True, random.Random(1)), field(1, ai=(0,))
    assert [e["k"] for e in go(g, cars, [item("fix")], 15, 40)] == ["gift"]
    cars[0].dmg, cars[0].dents = [0.4] + [0] * 14, [1]
    assert [e["k"] for e in go(g, cars, [], 40, 50)] == ["use"] and cars[0].dmg is None and cars[0].dents == []


def test_room_takes_or_returns():
    r = make(2, laps=3)
    assert r.gift("bits", "boost", "Anna", "u1") == ("off", "u1") and not r.queue
    r.configure({"items": True}, T0)
    assert r.settings()["items"] is True
    assert r.gift("points", "boost", "Anna", "nobody")[0] == "unknown" and r.gift("points", "boost", "Anna")[0] == "noname" and not r.queue
    assert r.gift("points", "boost", "Anna", "u1") == ("ok", "U1") and r.gift("points", "boost", "Anna", "rossi") == ("ok", "Rossi")
    assert r.gift("bits", "boost", "Anna", "nobody") == ("last", "nobody") and r.queue[-1]["to"] is None
    assert r.gift("points", "boost", "Cy", "u1")[0] == "ok" and r.gift("points", "boost", "Cy", "u1") == ("full", "U1")
    r.configure({"damage": 0}, T0)
    assert r.gift("points", "shield", "Anna", "u0")[0] == "nodamage" and r.gift("bits", "shield", "Anna", "u0")[0] == "ok"
    assert len(r.queue) == 5


def race(**kw):
    r = make(2, laps=3)
    r.configure({"items": True, **kw}, T0)
    assert r.start(T0)[0] and all(r.loaded("u%d" % k, r.race_id) for k in range(2))
    r.tick(T0 + 1)
    r.tick(r.start_at)
    for k in range(2):
        r.state("u%d" % k, r.start_at + 14.9, rec(k, 300 - 50 * k), r.start_at + 14.9)
    return r


def test_race_deliver_use_record_and_log():
    r = race()
    assert r.race_msg()["gifts"] == []
    r.gift("bits", "boost", "Anna", "u0")
    ev = [m for m in r.tick(r.start_at + 15.1) if m["t"] == "gift"]
    assert ev[0]["ev"]["slot"] == 0 and ev[0]["ev"]["by"] == "Anna"
    assert r.use("u1", r.start_at + 16) == [] and r.use("u0", r.start_at + 16, True)[0]["ev"]["k"] == "use" and r.use("u0", r.start_at + 16) == []
    assert r.cars[0].lap_gift and len(r.race_msg()["gifts"]) == 2
    assert r.shield("u1", 0, r.start_at + 17) == [] and r.shield("u0", "0", r.start_at + 17) == []
    r.gift("bits", "boost", "Anna")
    r.configure({"items": False}, r.start_at + 18)      # mitten im Rennen aus: es kommt nichts mehr, aber nichts geht verloren
    assert not [m for m in r.tick(r.start_at + 40) if m["t"] == "gift"] and len(r.queue) == 1
    r.back_to_lobby(r.start_at + 41)
    assert r.gifts is None and len(r.queue) == 1


def test_points_come_back_when_items_start_later():
    r = running(2, laps=3)
    r.configure({"items": True}, T0 + 2)
    assert r.items and r.gifts is None
    assert r.gift("points", "boost", "Anna", "u1")[0] == "closed" and r.gift("bits", "boost", "Anna", "u1")[0] == "later" and len(r.queue) == 1


@pytest.fixture
def srv(monkeypatch):
    on = {"v": True}
    s = RaceServer(secret=SECRET, clock=lambda: T0, items=lambda t: on["v"])
    monkeypatch.setattr(auth, "call", lambda cmd, timeout=3.0, **p: s.internal(cmd, {k: str(v) for k, v in p.items() if v is not None}))
    return s, on


def test_take_without_room_then_next_race_and_tenants(srv):
    s, on = srv
    a = {"kind": "bits", "amount": "25", "text": "Cheer25 boost @Ben", "user": "Anna"}
    assert gifts.take(1, a) == {"ok": True, "say": "Boost from Anna is saved for the next race.", "refund": False}
    assert gifts.take(1, {"kind": "points", "item": "boost", "text": "@Ben", "user": "Anna"})["refund"] is True
    assert gifts.take(1, {"kind": "giftsub", "count": "5", "user": "Cy"})["ok"] and len(s.stash[1]) == 6 and not s.stash.get(2)
    assert s.internal("open", {"tenant": "1"})["room"]["settings"]["items"] is True and s.hub.of_tenant(1).queue is s.stash[1]
    on["v"] = False
    assert gifts.take(2, a) == {"ok": False, "say": "", "refund": False} and gifts.take(2, {"kind": "points", "item": "boost", "text": "@Ben"})["refund"] is True
    assert gifts.take(1, {"kind": "nix"})["ok"] is False and s.internal("gift", {"tenant": "1", "kind": "bits", "w": "bomb"})["ok"] is False


def test_offline(monkeypatch):
    monkeypatch.setattr(auth, "call", lambda *a, **k: {"ok": False, "error": "race service offline"})
    assert gifts.take(1, {"kind": "points", "item": "boost", "text": "@Ben"})["refund"] is True


def test_chat_switch(tmp_path, monkeypatch, srv):
    monkeypatch.setattr(prefs, "PATH", str(tmp_path / "p.json"))
    s, _ = srv
    s.internal("open", {"tenant": "1", "items": "0"})
    assert chat.parse("items on") == ("items", {"on": True}, None) and chat.parse("items maybe")[2] and not chat.may("items", "1") and chat.may("items", "3")
    assert "Boost 25" in chat.rules("items", 1, on=True)["say"] and prefs.load(1)["items"] is True and s.hub.of_tenant(1).items is True
    assert chat.rules("items", 1)["say"].startswith("Race items are on") and chat.rules("items", 1, on=False)["say"] == "Race items are off." and s.hub.of_tenant(1).items is False


def test_numbers_match_the_game():
    js = open("race/js/gifts.js", encoding="utf-8").read()
    assert "gain: %s, top: %s" % (gifts.GAIN, gifts.TOP) in js and TR.length > 0

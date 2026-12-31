"""Race: Coins, Preise, Kauf und Wertung (race_srv/shop.py, results.ranks, chat.purse). Dieselben Prüfungen mit Postgres: tests/app/test_race_gp.py."""
import datetime
import sqlite3

import pytest

from fx import race_db, race_shop
from race_srv import auth, chat, garage, results, room as rm, shop, track
from tests.fx.test_race_gp import race, row
from tests.fx.test_race_net_live import seat
from tests.fx.test_race_net_room import T0, ident, make

DATA = track.load()


@pytest.fixture
def conn():
    c = sqlite3.connect(":memory:")
    c.row_factory = sqlite3.Row
    c.executescript(results.SCHEMA)
    race_db.init_schema(c)
    yield c
    c.close()


def who(uid, name):
    return chat.user(uid, name)


def test_every_car_has_a_price_and_every_key_leads_back():
    for k in DATA.cars:
        assert 100 <= shop.price(DATA, k) <= 6000 and shop.price(DATA, k) % 10 == 0
        assert garage.cars_of([shop.key_of(k)]) == [k]
    assert shop.price(DATA, "m3") == race_shop.price("1990-bmw-m3-sport-evolution") == 400      # altes Gegenstück: alter Preis
    new = track.Data({"tracks": {}, "cars": {"x1": {"cls": "tuning", "name": "X 1", "power": 600}, "x2": {"cls": "hover", "name": "X 2"}}})
    assert shop.price(new, "x1") == 1200 and shop.price(new, "x2") == 900      # Neues bekommt von selbst einen Preis
    assert garage.cars_of(["gp:naftal", "unbekannt", "2010-bmw-m3-e92", "bmw-m3-competition"]) == ["naftal", "e92"]


def test_find():
    assert shop.find(DATA, "M3")[0] == "m3" and shop.find(DATA, "918")[0] == "p918" and shop.find(DATA, "naftal")[0] == "naftal"
    hit, near = shop.find(DATA, "ferrari")      # mehrere Treffer: höchstens vier Vorschläge, damit die Chat-Antwort kurz bleibt
    assert hit is None and len(near) == 4 and set(near) <= {i for i, c in DATA.cars.items() if "Ferrari" in c["name"]}
    assert shop.find(DATA, "296")[0] == "f296" and shop.find(DATA, "laferrari")[0] == "laferrari" and shop.find(DATA, "917")[0] == "p917"
    assert shop.find(DATA, "raumschiff") == (None, [])


def test_results_carry_coins():
    r = make(2)
    assert seat(r, "77")[0] == "joined"
    r.members["77"].sub = 3000
    r.start(T0)
    a, b, c = (next(c for c in r.cars.values() if c.uid == u) for u in ("u0", "u1", "77"))
    assert [x["coins"] for x in r._results()["list"]] == [0, 0, 0]      # niemand kam an: Abbruch
    a.finish, c.finish = 100.0, 101.0
    b.lap_bad = True
    assert {x["uid"]: x["coins"] for x in r._results()["list"]} == {"u0": 45, "77": 70, "u1": 0}
    b.lap_bad = False
    assert {x["uid"]: x["coins"] for x in r._results()["list"]}["u1"] == 10


def check_money(conn, a, b):
    """a, b = zwei Tenants."""
    race_db.add_coins(conn, a, "1", "Anna", 500)
    conn.execute("INSERT INTO fx_race_garage (tenant_id, user_id, car_key, bought_at) VALUES (?, ?, ?, '2026-01-01')", (a, "1", "2010-bmw-m3-e92"))
    one = race("g1", dict(row("1"), name="Anna", coins=45), dict(row("2", place=2), coins=35), dict(row("ai-0", place=3, human=False), coins=99), dict(row("3", status="invalid", place=None), coins=0))
    assert results.save(conn, a, one) == 3 and results.save(conn, a, one) == 0
    assert [race_db.coins(conn, a, u) for u in ("1", "2", "3", "ai-0")] == [545, 35, 0, 0] and race_db.coins(conn, b, "1") == 0
    # Kauf: genau einmal, nie ins Minus, nur im eigenen Tenant
    assert shop.buy(conn, DATA, a, "1", "m3") == ("ok", 145, 400) and shop.buy(conn, DATA, a, "1", "m3")[0] == "owned"
    assert shop.buy(conn, DATA, a, "1", "e92")[0] == "owned" and shop.buy(conn, DATA, a, "1", "sf90") == ("poor", 145, 2000)
    assert race_db.garage(conn, a, "1") == ["2010-bmw-m3-e92", "1990-bmw-m3-sport-evolution"] and shop.owned(conn, b, "1") == []
    race_db.add_coins(conn, a, "2", "Ben", 300)
    s, left, cost = shop.buy(conn, DATA, a, "2", "naftal")
    assert s == "ok" and left == 335 - cost and race_db.garage(conn, a, "2") == ["gp:naftal"] and shop.owned(conn, a, "2") == ["naftal"]
    v = shop.view(conn, DATA, a, "1")
    assert v["coins"] == 145 and {c["id"] for c in v["cars"] if c["owned"]} == {"m3", "e92"} and len(v["cars"]) == len(DATA.cars)

    say = lambda cmd, w=None, q=None, t=a, **k: chat.purse(cmd, conn, t, DATA, w, q, **k)      # noqa: E731
    anna = who("1", "Anna")
    assert say("coins", anna)["say"].startswith("Anna, you have 145 race coins") and not say("coins")["ok"]
    assert say("buy", anna, "sf90")["status"] == "poor" and "Did you mean" in say("buy", anna, "ferrari")["say"] and say("buy", anna, "t3")["status"] == "poor"
    assert "BMW M3 Sport Evolution (yours)" in say("cars", anna, "classic")["say"] and "BMW M3 E92" in say("cars", anna)["say"] and "Trucks: " in say("cars", anna, cls="truck")["say"]
    assert say("give", q="@anna 100")["coins"] == 245 and say("give", q="anna -9999")["coins"] == 0
    for bad in ("anna", "anna x", "10", "anna 0", "anna 999999", "ann 5", "nobody 5", None):
        assert not say("give", q=bad)["ok"]
    assert not say("give", q="anna 5", t=b)["ok"]
    assert say("give", q="newbie 5", target=who("55", "Newbie"))["coins"] == 5 and race_db.coins(conn, a, "55") == 5
    got = say("buy", dict(anna), "t3") if race_db.add_coins(conn, a, "1", "", 1000) else None
    assert got["ok"] and set(got["garage"]) == {"e92", "m3", "t3"}


def check_ranks(conn, a, b):
    now = datetime.datetime(2026, 5, 20, tzinfo=datetime.timezone.utc).isoformat()
    results.save(conn, a, race("p1", row("1"), row("2", place=2), row("3", status="dnf", place=None)), "2026-04-30T10:00:00+00:00")
    results.save(conn, a, race("p2", row("2"), row("1", place=2)), "2026-05-02T10:00:00+00:00")
    results.save(conn, b, race("p2", row("9")), "2026-05-02T10:00:00+00:00")
    l = results.ranks(conn, a, "all", now=now)
    assert [(r["rank"], r["user_id"], r["points"], r["races"], r["wins"]) for r in l] == [(1, "2", 3, 2, 1), (2, "1", 3, 2, 1), (3, "3", 0, 1, 0)] or [r["points"] for r in l] == [3, 3, 0]
    assert [(r["user_id"], r["points"]) for r in results.ranks(conn, a, "month", now=now)] == [("2", 2), ("1", 0)]
    assert [r["user_id"] for r in results.ranks(conn, b, "all")] == ["9"] and results.ranks(conn, b, "month", now="2026-06-01") == []
    assert chat.purse("top", conn, a, DATA, None, "all")["say"].startswith("All-time ranking: 1. N") and "Nobody" in chat.purse("top", conn, b, DATA, None)["say"]
    assert "2 races, 1 win, 2 on the podium" in chat.purse("stats", conn, a, DATA, who("1", "Anna"))["say"]
    assert "not raced yet" in chat.purse("stats", conn, a, DATA, who("77", "X"))["say"] and conn.execute("SELECT count(*) AS n FROM fx_race_result").fetchone()["n"] == 0


def test_money(conn):
    check_money(conn, 1, 2)


def test_ranks(conn):
    check_ranks(conn, 1, 2)


def test_failed_credit_leaves_no_result(conn):
    conn.execute("DROP TABLE fx_race_wallet")
    with pytest.raises(sqlite3.Error):
        results.save(conn, 1, race("g1", dict(row("1"), coins=45)))
    assert conn.execute("SELECT count(*) AS n FROM race_gp_result").fetchone()["n"] == 0


@pytest.mark.parametrize("text,cmd,opts", [("join m3 evo", "join", {"q": "m3 evo"}), ("join", "join", {}), ("buy 918", "buy", {"q": "918"}), ("garage", "cars", {}), ("top all", "top", {"q": "all"}),
                                           ("give @Anna 50", "give", {"q": "@anna 50"}), ("coins", "coins", {}), ("stats", "stats", {})])
def test_parse_more(text, cmd, opts):
    assert chat.parse(text) == (cmd, opts, None)


def test_only_mods_give():
    assert not chat.may("give", "1") and chat.may("give", "3") and all(chat.may(c, "1") for c in ("coins", "cars", "buy", "top", "stats"))


def test_join_with_a_car_and_after_buying():
    r = make(1, cls="classic")
    assert r.seat(ident("77", garage=[]), T0, "m3") == ("joined", r.members["77"]) and r.members["77"].loan
    assert r.grant("77", ["m3"]) and r.seat(ident("77", garage=["m3"]), T0, "m3", 1000)[0] == "changed"
    m = r.members["77"]
    assert m.car == "m3" and not m.loan and m.sub == 1000 and r.seat(ident("77", garage=["m3"]), T0, "m3")[0] == "already"
    assert not r.grant("niemand", []) and r.grant("u0", []) and r.members["u0"].garage is None      # der Host behält alle


def test_join_says_why_you_got_another_car(monkeypatch):
    def call(cmd, **k):
        return {"ok": True, "what": "joined", "id": "b2002", "car": "BMW 2002 turbo", "loan": True, "online": False, "room": {"code": "ABCDEF", "settings": {"cls": "classic"}}}
    monkeypatch.setattr(auth, "call", call)
    f = lambda q: chat.seat("join", 1, lambda c: "u/" + c, who("5", "Eva"), q=q, data=DATA)["say"]      # noqa: E731
    assert "You do not own the BMW M3 Sport Evolution yet: !gp buy m3 (400 coins)." in f("m3") and "is not in this race (Classics)" in f("sf90")
    assert "I do not know the car" in f("ufo") and "Take the wheel" in f(None)

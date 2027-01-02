"""Race: Chatbefehl !gp, Zuordnung der Garage, Ergebnisse und Bestenliste (sqlite; Postgres in tests/app/test_race_gp.py)."""
import sqlite3

import pytest

from fx import race_db, race_shop
from race_srv import auth, chat, garage, results, track

NEW = track.load()


@pytest.mark.parametrize("text,cmd,opts", [
    ("open bus 3", "open", {"cls": "bus", "laps": 3}), ("OPEN Bulli", "open", {"cls": "bus"}), ("open 5 trucks", "open", {"cls": "truck", "laps": 5}),
    ("open", "open", {}), ("open bus 3 coast", "open", {"cls": "bus", "laps": 3, "track": "coast"}), ("open Coast circuit", "open", {"track": "coast"}), ("open forest", "open", {"track": "forest"}), ("open rain", "open", {"track": "forest-rain"}), ("open rain bus coast 3", "open", {"cls": "bus", "laps": 3, "track": "coast-rain"}), ("open pubg dustline wet", "open", {"cls": "pubg", "track": "dustline-rain"}), ("start", "start", {}), ("close now", "close", {}), ("link", "link", {}), ("", "link", {}), (None, "link", {}), ("%rawInput%", "link", {})])
def test_parse(text, cmd, opts):
    assert chat.parse(text) == (cmd, opts, None)


@pytest.mark.parametrize("text", ["paint m3", "open plane", "open bus 0", "open bus 21", "open bus -1"])
def test_parse_errors(text):
    cmd, _, err = chat.parse(text)
    assert cmd is None and err


def test_tracks_are_the_same_in_chat_and_game_and_an_unknown_one_is_named():
    assert list(chat.TRACKS) == list(NEW.tracks) and set(chat.TRACK_OF.values()) == {t for t in chat.TRACKS if "-" not in t} and not set(chat.TRACK_OF) & set(chat.CLASS_OF)
    src = "".join(open("race/js/tracks/%s.js" % t, encoding="utf-8").read() for t in chat._TRACK_WORDS)
    assert all("name: '%s'" % n.split(", ")[0] in src for n in chat.TRACKS.values())
    err = chat.parse("open bus moonbase")[2]
    assert "moonbase" in err and "coast" in err and "classic" in err and all(t in chat.HELP for t in chat._TRACK_WORDS) and "random]" in chat.HELP


def test_roles():
    assert chat.may("link", "1") and chat.may("open", "1") and chat.may("start", "3") and chat.may("start", "4") and chat.may("start", None)
    assert not any(chat.may("start", r) for r in ("1", "2", "", "%role%"))


def fake(monkeypatch, status, **more):
    seen = []

    def call(cmd, **k):
        seen.append((cmd, k))
        return status if cmd == "status" else more.get(cmd, {"ok": True, "room": status.get("room") or room()})
    monkeypatch.setattr(auth, "call", call)
    return seen


def room(phase="lobby"):
    return {"code": "ABCDEF", "phase": phase, "settings": {"cls": "bus", "laps": 1}}


def url(code):
    return "https://e/race/%s/" % code


def test_open_keeps_the_link_of_an_open_room(monkeypatch):
    seen = fake(monkeypatch, {"ok": False, "error": "no room open"})
    r = chat.run("open", 1, url, cls="bus", laps=1)
    assert r["ok"] and r["say"] == "Forest circuit, Bus race, 1 lap. Type !gp join to take part or drive yourself: https://e/race/ABCDEF/" and seen[-1] == ("open", {"tenant": 1, "cls": "bus", "laps": 1})
    seen = fake(monkeypatch, {"ok": True, "room": room()})
    assert chat.run("open", 1, url, cls="bus")["code"] == "ABCDEF" and seen[-1][0] == "set"
    seen = fake(monkeypatch, {"ok": True, "room": room("race")})
    r = chat.run("open", 1, url, cls="bus")
    assert not r["ok"] and "running" in r["say"] and len(seen) == 1      # laufendes Rennen bleibt unberührt
    seen = fake(monkeypatch, {"ok": True, "room": room("done")})
    assert chat.run("open", 1, url, cls="bus")["ok"] and seen[-1][0] == "open"      # gefahren: neuer Raum, neuer Link
    assert chat.run("start", 1, url, host=True)["say"].startswith("No race room is open.") and chat.run("close", 1, url)["ok"]
    fake(monkeypatch, {}, join={"ok": False, "what": "over", "room": room("done")})
    assert chat.seat("join", 1, url, {"id": "5", "name": "Ann"})["say"] == "No race room is open. Open one with !gp open pubg 3 dustline"


def test_everyone_opens_but_only_mods_change_an_open_room(monkeypatch):
    seen = fake(monkeypatch, {"ok": False, "error": "no room open"})
    assert chat.run("open", 1, url, host=False, cls="bus")["ok"] and seen[-1] == ("open", {"tenant": 1, "cls": "bus", "keep": 1})
    fake(monkeypatch, {"ok": False, "error": "no room open"}, open={"ok": False, "error": "room open", "room": room()})
    assert "already open" in chat.run("open", 1, url, host=False, cls="bus")["say"]      # zwei im selben Moment
    seen = fake(monkeypatch, {"ok": True, "room": room()})
    r = chat.run("open", 1, url, host=False, cls="super")
    assert not r["ok"] and "only mods can change it" in r["say"] and "!gp join" in r["say"] and len(seen) == 1
    assert chat.run("open", 1, url, host=True, cls="super")["ok"] and seen[-1] == ("set", {"tenant": 1, "cls": "super"})
    fake(monkeypatch, {"ok": True, "room": room("race")})
    assert chat.run("open", 1, url, host=False)["say"] == "A race is running. Wait for the finish."


def test_start_close_link_and_offline(monkeypatch):
    fake(monkeypatch, {"ok": False, "error": "no room open"})
    assert all(chat.run(c, 1, url)["say"] == "No race room is open." for c in ("start", "close", "link"))
    assert all(chat.run(c, 1, url, host=True)["say"] == "No race room is open. Open one with !gp open pubg 3 dustline" for c in ("start", "link"))
    assert chat.run("link", 1, url, host=False)["say"] == "No race room is open. Open one with !gp open pubg 3 dustline"
    assert chat.run("close", 1, url, host=True)["say"] == "No race room is open."
    assert chat.parse("open pubg 3 dustline")[2] is None      # der Vorschlag muss selbst gültig sein
    fake(monkeypatch, {"ok": True, "room": room()}, start={"ok": False, "msg": "nobody to run the race", "room": room()})
    assert chat.run("start", 1, url)["say"].startswith("Nobody can run the race yet.")
    assert chat.run("close", 1, url)["say"] == "The race room is closed."
    fake(monkeypatch, {"ok": False, "error": "race service offline"})
    assert chat.run("link", 1, url)["offline"]


def test_garage_map_points_to_real_cars_on_both_sides():
    assert set(garage.MAP) <= set(race_shop.CLASS_OF_KEY)
    assert set(garage.MAP.values()) <= set(NEW.cars)
    assert garage.cars_of(["2010-bmw-m3-e92", "krabby-patty-wagon", "bmw-m3-competition", "ural-4320-soviet-army-truck"]) == ["e92", "ural"]


def row(uid, car="t1", best=100.0, place=1, status="finished", human=True, helped=False):
    return {"slot": 0, "uid": uid, "name": "N" + uid, "car": car, "human": human, "place": place, "time": 300.0, "best": best, "laps": 3, "status": status, "helped": helped, "reasons": []}


def race(rid, *rows, cls="bus"):
    return {"race_id": rid, "cls": cls, "track": "forest", "laps": 3, "list": list(rows)}


@pytest.fixture
def conn():
    c = sqlite3.connect(":memory:")
    c.row_factory = sqlite3.Row
    c.executescript(results.SCHEMA)
    race_db.init_schema(c)      # Coins liegen in den Tabellen des alten Rennens
    yield c
    c.close()


def check_results(conn, a, b):
    """Dieselben Prüfungen für sqlite und Postgres; a, b = zwei Tenants."""
    one = race("r1", row("1", best=100.0), row("2", "t2", 99.0, 2), row("ai-0", best=90.0, human=False), row("3", best=80.0, helped=True), row("4", best=70.0, status="invalid", place=None),
               row("dev-abc", best=60.0))
    assert results.save(conn, a, one, "2026-01-01T00:00:00+00:00") == 4
    assert results.save(conn, a, one) == 0                                        # dasselbe Rennen zählt einmal
    results.save(conn, a, race("r2", row("1", "t2", 98.5), row("2", "t2", 99.5)), "2026-01-02T00:00:00+00:00")
    results.save(conn, a, race("r3", row("1", "m3", 88.0), cls="classic"), "2026-01-03T00:00:00+00:00")
    results.save(conn, b, race("r1", row("9", best=50.0)), "2026-01-04T00:00:00+00:00")      # gleiche race_id, anderer Tenant
    d = results.board(conn, a, "forest", "bus", user="2")
    assert [(r["user_id"], r["car"], r["best_s"]) for r in d["drivers"]] == [("1", "t2", 98.5), ("2", "t2", 99.0)]      # ohne KI-Hilfe, ohne ungültige
    assert [(r["car"], r["user_id"], r["best_s"]) for r in d["cars"]] == [("t2", "1", 98.5), ("t1", "1", 100.0)]
    assert d["mine"]["best_s"] == 99.0
    assert [r["user_id"] for r in results.board(conn, a, "forest", "bus", "t1")["drivers"]] == ["1"]
    assert [r["user_id"] for r in results.board(conn, b, "forest")["drivers"]] == ["9"] and results.board(conn, b, "forest", user="1")["mine"] is None
    got = {r["user_id"]: dict(r) for r in conn.execute("SELECT * FROM race_gp_result WHERE tenant_id = ? AND race_id = ?", (a, "r1")).fetchall()}
    assert got["3"]["helped"] == 1 and got["3"]["best_s"] is None and got["3"]["time_s"] == 300.0 and got["4"]["time_s"] is None and got["1"]["field"] == 6


def test_results_and_board(conn):
    check_results(conn, 1, 2)


def check_solo(conn, a, b):
    """Einzelrennen: eigene Liste, eine Zeile je Fahrer, Strecke und Auto, ohne Einfluss auf Rekorde und Wertung aus Rennen."""
    results.save(conn, a, race("s1", dict(row("1", best=100.0), clean=101.0), dict(row("2", best=95.0), clean=None), dict(row("3", best=99.0, place=None, status="dnf"), clean=99.0)))
    assert [(r["user_id"], r["best_s"]) for r in results.board(conn, a, "forest", "bus")["drivers"]] == [("3", 99.0), ("1", 101.0)]      # nur saubere Runden, auch nach einem Ausfall
    assert results.tops(conn, a, "forest", "bus") == {"track": 99.0, "class": 99.0} and results.tops(conn, a, "forest", "gt") == {"track": 99.0, "class": None}
    d = results.tops_and_drivers(conn, a, "forest", "bus")
    assert d["track"] == 99.0 and min(t for _, t in d["drivers"].values()) == 99.0 and results.tops_and_drivers(conn, a, "forest", "gt")["drivers"] == {}
    before = results.ranks(conn, a, "all")
    assert results.solo(conn, a, "1", "N1", "forest", "bus", "t1", 80.0) == {"mine": True, "rec": "class"}
    assert results.solo(conn, a, "1", "N1", "forest", "bus", "t1", 82.0) == {"mine": False, "rec": None}
    assert results.solo(conn, a, "1", "N1", "forest", "bus", "t1", 79.0) == {"mine": True, "rec": "track"}
    assert results.solo(conn, a, "1", "N1", "forest", "gt", "gt3r", 85.0)["rec"] == "class"
    assert results.solo(conn, b, "9", "N9", "forest", "bus", "t1", 90.0)["rec"] == "class"      # anderer Tenant, eigene Liste
    assert [(r["car"], r["best_s"]) for r in results.board(conn, a, "forest", alone=True)["cars"]] == [("t1", 79.0), ("gt3r", 85.0)]
    assert results.board(conn, a, "forest", user="1")["mine"]["best_s"] == 101.0 and results.ranks(conn, a, "all") == before


def test_solo_laps_have_their_own_list(conn):
    check_solo(conn, 1, 2)


def test_lap_records_are_kept_per_track(conn):
    results.save(conn, 1, race("r1", row("1", best=100.0)), "2026-01-01T00:00:00+00:00")
    results.save(conn, 1, dict(race("r2", row("1", best=120.0), row("2", best=121.0)), track="coast"), "2026-01-02T00:00:00+00:00")
    assert [(r["user_id"], r["best_s"]) for r in results.board(conn, 1, "forest", "bus")["drivers"]] == [("1", 100.0)]
    d = results.board(conn, 1, "coast", "bus", user="1")
    assert [(r["user_id"], r["best_s"]) for r in d["drivers"]] == [("1", 120.0), ("2", 121.0)] and d["mine"]["best_s"] == 120.0


def test_record_tries_again_when_the_database_is_away(monkeypatch):
    monkeypatch.setattr(results, "WAIT", 0)
    tries = []

    def down():
        tries.append(1)
        raise OSError("weg")
    with pytest.raises(OSError):
        results.record(1, race("r"), down)
    assert len(tries) == results.TRIES


def test_chat_numbers_that_python_cannot_read_are_answered():
    assert chat.parse("open bus \u00b2")[2] and chat.parse("open bus " + "9" * 5000)[2]
    assert not chat.may("start", "\u00b2") and not chat.may("start", "9" * 5000) and chat.may("start", " 3 ")


def test_a_track_for_one_class_only_says_so_and_matches_the_game():
    assert chat.parse("open muscle 3 ridge") == ("open", {"cls": "muscle", "track": "ridge", "laps": 3}, None) and chat.parse("open schotter")[1] == {"track": "ridge"}
    assert chat.parse("open dustline 2") == ("open", {"track": "dustline", "laps": 2}, None)
    assert chat.parse("open pubg desert")[2] is None
    assert chat.parse("open bus dustline")[2] == "Dustline is for the PUBG class only."
    assert {t: tuple(d.only) for t, d in NEW.tracks.items() if d.only} == chat.ONLY


def test_rain_shares_the_road_but_not_the_lap_times():
    assert NEW.tracks["coast-rain"] is NEW.tracks["coast"] and chat.clash({"cls": "bus", "track": "dustline-rain"})
    assert all(c["lap"]["forest-rain"] > c["lap"]["forest"] for c in NEW.cars.values())


def test_tyre_choice_is_checked():
    from race_srv.room import TYRES
    src = open("race/js/tyres.js", encoding="utf-8").read()
    assert TYRES[0] == "" and all(t + ":" in src for t in TYRES[1:])


@pytest.mark.parametrize("text, want", [("open coast foggy", {"track": "coast-fog"}), ("open coast night", {"track": "coast-night"}), ("open ridge snow", {"track": "ridge-snow"}), ("open sunset", {"track": "forest-dusk"}), ("open ridge sunny", {"track": "ridge"}), ("open rainy", {"track": "forest-rain"}), ("open coast random", {"track": "coast", "weather": "random"}), ("open random", {"weather": "random"})])
def test_weather_words_pick_the_variant(text, want):
    assert chat.parse(text) == ("open", want, None)


def test_no_snow_at_the_sea_or_in_the_desert():
    for t in ("coast", "dustline"):
        cmd, _, say = chat.parse("open %s snow" % t)
        assert cmd is None and "No snow" in say
        assert NEW.under(t, "snow") == t and "snow" not in NEW.skies(t)
    assert NEW.skies("ridge-rain") == ["sun", "dusk", "night", "fog", "rain", "snow"]


def test_dusk_and_night_keep_the_dry_limits_snow_is_slower():
    for c in NEW.cars.values():
        assert c["lap"]["coast-dusk"] == c["lap"]["coast-night"] == c["lap"]["coast"] and c["lap"]["ridge-snow"] > c["lap"]["ridge"]


def test_fog_keeps_the_dry_limits():
    assert NEW.tracks["coast-fog"] is NEW.tracks["coast"] and all(c["lap"]["ridge-fog"] == c["lap"]["ridge"] for c in NEW.cars.values())

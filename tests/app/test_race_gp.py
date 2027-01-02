"""Race in der Webanwendung mit Postgres: Migration, Freischaltung, Räume, Chatbefehl, Garage und Bestenliste aus zwei Tenants."""
import os

import pytest

import api_app
import app as front
from core import features
from core.db_compat import SqliteCompatConn
from fx import drive_auth, race_db
from race_srv import auth, prefs, results
from tests.fx.test_race_gp import check_results, check_solo, race, row
from tests.fx.test_race_gp_shop import check_money, check_ranks
from webcore import sessions

SQL = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "core", "schema_race_gp.sql")


@pytest.fixture
def two(pg_conn_test_setup, monkeypatch, tmp_path):
    """Tenant A (Admin) und B (normaler Streamer) und ein Dienst, der sich Räume je Tenant merkt."""
    conn, a, tok_a, sid_a = pg_conn_test_setup
    with conn.cursor() as cur:
        cur.execute("INSERT INTO users (display_name, is_admin, is_approved, twitch_user_id) VALUES ('B', FALSE, TRUE, '777') RETURNING id")
        ub = cur.fetchone()["id"]
        cur.execute("INSERT INTO tenants (owner_user_id, slug, display_name) VALUES (%s, 'b', 'B') RETURNING id", (ub,))
        b = cur.fetchone()["id"]
        cur.execute("INSERT INTO widget_tokens (token, tenant_id, label) VALUES (%s, %s, 'x')", ("tok_" + "b" * 32, b))
        cur.execute(race_db.SCHEMA_PG)
        for _ in range(2):      # die Migration darf zweimal laufen
            with open(SQL, encoding="utf-8") as f:
                cur.execute(f.read())
    conn.commit()
    sid_b, rooms = sessions.create(conn, user_id=ub), {}

    def call(cmd, **k):
        if cmd == "room":
            r = next(((t, r) for t, r in rooms.items() if r["code"] == k["code"]), None)
            return {"ok": True, "tenant": r[0], "room": r[1]} if r else {"ok": False, "error": "room not found"}
        t = k["tenant"]
        if cmd == "open":
            rooms[t] = {"code": "AAAAAA" if t == a else "BBBBBB", "phase": "lobby", "settings": {"cls": k.get("cls", "classic"), "laps": k.get("laps", 3)}}
        if t not in rooms:
            return {"ok": False, "error": "no room open"}
        if cmd == "close":
            rooms.pop(t)
            return {"ok": True}
        return {"ok": True, "room": rooms[t]}
    monkeypatch.setattr(auth, "call", call)
    monkeypatch.setattr(prefs, "PATH", str(tmp_path / "race-chat.json"))

    def client(make=api_app.create_app, sid=None):
        app = make(testing=True)
        app.config["_PG_CONN_FACTORY"] = lambda: conn
        c = app.test_client()
        if sid:
            c.set_cookie("obskit_sid", sid, domain="localhost")
        return c
    return {"conn": conn, "a": a, "b": b, "sid_a": sid_a, "sid_b": sid_b, "tok_a": tok_a, "tok_b": "tok_" + "b" * 32, "client": client, "rooms": rooms}


def test_migration_and_results_on_postgres(two):
    conn = SqliteCompatConn(two["conn"])
    check_results(conn, two["a"], two["b"])
    # nach einem Doppelten ist die Verbindung weiter benutzbar, mit dem Tenant verschwinden seine Ergebnisse
    conn.execute("DELETE FROM tenants WHERE id = ?", (two["b"],))
    assert conn.execute("SELECT count(*) AS n FROM race_gp_result WHERE tenant_id = ?", (two["b"],)).fetchone()["n"] == 0


def test_solo_laps_on_postgres_and_over_http(two):
    conn = SqliteCompatConn(two["conn"])
    check_solo(conn, two["a"], two["b"])
    conn.execute("DELETE FROM race_gp_result")
    features.set_enabled(two["conn"], two["b"], ["race", "race-beta"])
    c, lap = two["client"](api_app.create_app, two["sid_b"]), {"track": "forest", "car": "gt3r", "time": 69.5}
    assert two["client"]().post("/race/records", json=lap).status_code == 401
    assert c.post("/race/records", json=dict(lap, cut=True)).json == {"ok": True, "cut": True} and c.get("/race/records?solo=1").json["drivers"] == []
    assert c.post("/race/records", json=lap).json == {"ok": True, "mine": True, "rec": "class"}
    for bad in ({"time": 20}, {"time": "69"}, {"time": True}, {"time": float("nan")}, {"track": "moon"}, {"car": ["gt3r"]}, {"car": "x"}):
        assert c.post("/race/records", json=dict(lap, **bad)).status_code == 400, bad
    assert c.post("/race/records", data=lap).status_code == 400      # nur JSON: ein fremdes Formular kann nichts eintragen
    r = c.get("/race/records?solo=1").json
    assert [(x["name"], x["car"], x["time"], x["mine"]) for x in r["drivers"]] == [("B", "gt3r", 69.5, True)] and c.get("/race/records").json["drivers"] == []
    assert two["client"](api_app.create_app, two["sid_a"]).get("/race/records?solo=1").json["drivers"] == []


def test_page_needs_login_and_both_features(two):
    for make in (api_app.create_app, front.create_app):
        assert two["client"](make).get("/race/").headers["Location"] == "/app/login"
        assert two["client"](make, two["sid_a"]).get("/race/").status_code == 200
        for feats, want in ((["race"], 403), (["race-beta"], 403), (["race", "race-beta"], 200), ([], 403)):
            features.set_enabled(two["conn"], two["b"], feats)
            c = two["client"](make, two["sid_b"])
            assert c.get("/race/").status_code == want and c.get("/race/net/room").status_code == want and c.get("/race/records").status_code == want


def test_dashboard_card_only_with_the_feature(two):
    features.set_enabled(two["conn"], two["b"], ["race"])
    c = two["client"](front.create_app, two["sid_b"])
    assert "/app/tools/race\"" not in c.get("/app/tools").get_data(as_text=True) and c.get("/app/tools/race").status_code == 403
    features._cache.clear()
    features.set_enabled(two["conn"], two["b"], ["race", "race-beta"])
    assert "/app/tools/race\"" in c.get("/app/tools").get_data(as_text=True)
    assert c.get("/app/tools/race").headers["Location"] == "/race/"


def test_rooms_stay_with_their_tenant(two):
    features.set_enabled(two["conn"], two["b"], ["race", "race-beta"])
    a, b = two["client"](sid=two["sid_a"]), two["client"](sid=two["sid_b"])
    r = a.post("/race/net/room", json={"cmd": "open", "cls": "bus", "laps": 5}).json
    assert r["ok"] and r["url"] == "http://localhost/race/lobby/testuser/" and r["enter"] == "/race/AAAAAA/" and two["rooms"][two["a"]]["settings"] == {"cls": "bus", "laps": 5}
    assert not b.get("/race/net/room").json["ok"]                                  # B sieht A's Raum nicht als eigenen
    assert not b.post("/race/net/room", json={"cmd": "close"}).json["ok"] and two["a"] in two["rooms"]
    a.get("/race/net/room?asTenant=%d" % two["b"])
    a.post("/race/net/room?asTenant=%d" % two["b"], json={"cmd": "open"})
    assert two["b"] not in two["rooms"]                                            # Fremdsicht öffnet nichts bei anderen
    # Host nur im eigenen Raum; im fremden ist B ohne Twitch-Anmeldung niemand
    assert auth.read_ticket(a.get("/race/AAAAAA/net/ticket").json["ticket"])["role"] == "host"
    assert b.get("/race/AAAAAA/net/ticket").status_code == 401
    assert '"host"' in a.get("/race/AAAAAA/").get_data(as_text=True) and '"host"' not in b.get("/race/AAAAAA/").get_data(as_text=True)
    assert a.post("/race/net/room", data="cmd=close").status_code == 400
    for bad in ({"cmd": "open", "cls": "plane"}, {"cmd": "open", "laps": 99}, {"cmd": "open", "laps": True}, {"cmd": "open", "track": "moon"}, {"cmd": "open", "track": ["coast"]}, {"cmd": "status"}):
        assert a.post("/race/net/room", json=bad).status_code == 400
    assert a.post("/race/net/room", json={"cmd": "close"}).json["ok"] and not two["rooms"]


def test_chat_command(two):
    c = two["client"]()
    path = "/s/%s/api/race/gp"
    assert c.get(path % two["tok_b"], query_string={"q": "open bus"}).status_code == 403      # ohne Freischaltung stumm
    features.set_enabled(two["conn"], two["b"], ["race", "race-beta"])
    r = c.get(path % two["tok_b"], query_string={"q": "open bus 2", "role": "4"}).json
    assert r["say"] == "Forest circuit, Bus race, 2 laps. Type !gp join to take part or drive yourself: http://localhost/race/lobby/b/"
    assert not c.get(path % two["tok_b"], query_string={"q": "close", "role": "1"}).json["ok"] and two["b"] in two["rooms"]
    assert c.get(path % two["tok_b"], query_string={"q": "link", "role": "1"}).json["ok"]
    assert c.get(path % two["tok_a"], query_string={"q": "link", "role": "1"}).json["say"] == "No race room is open. Open one with !gp open pubg 3 dustline – or wait here, you get in by yourself: http://localhost/race/lobby/testuser/"
    assert c.get(path % two["tok_a"], query_string={"role": "3"}).json["say"].startswith("No race room is open. Open one with !gp open pubg 3 dustline")
    # Streamer.bot meldet den Streamer nur als Mod: für seine Befehle zählt die Twitch-ID
    two["rooms"][two["b"]]["settings"]["held"] = True
    for cmd in ("start", "again"):
        assert "Only the streamer" in c.get(path % two["tok_b"], query_string={"q": cmd, "role": "3", "id": "5", "user": "Mod"}).json["say"]
        assert c.get(path % two["tok_b"], query_string={"q": cmd, "role": "3", "id": "777", "user": "B"}).json["ok"]
    assert c.get(path % "tok_nix", query_string={"q": "link"}).status_code == 404


def test_rules_for_viewers_stay_with_the_tenant(two):
    features.set_enabled(two["conn"], two["b"], ["race", "race-beta"])
    a, b, c = two["client"](sid=two["sid_a"]), two["client"](sid=two["sid_b"]), two["client"]()
    chat = lambda tok, q, role: c.get("/s/%s/api/race/gp" % two[tok], query_string={"q": q, "role": role, "id": "5", "user": "V"}).json      # noqa: E731
    assert a.get("/race/net/room").json["rules"] == {"open": True, "laps": 5, "items": False}
    assert not chat("tok_a", "viewers off", "1")["ok"] and a.get("/race/net/room").json["rules"]["open"]
    r = a.post("/race/net/room", json={"cmd": "rules", "open": False, "laps": 8}).json
    assert r["ok"] and r["rules"] == {"open": False, "laps": 8, "items": False} and b.get("/race/net/room").json["rules"] == {"open": True, "laps": 5, "items": False}
    for bad in ({"open": "no"}, {"laps": 0}, {"laps": 3.5}):
        assert a.post("/race/net/room", json={"cmd": "rules", **bad}).status_code == 400
    assert not chat("tok_a", "open bus", "1")["ok"] and two["a"] not in two["rooms"]
    assert not chat("tok_b", "open bus 8", "1")["ok"] and chat("tok_b", "open bus 5", "1")["ok"] and two["b"] in two["rooms"]
    assert chat("tok_a", "viewers on", "3")["say"] == "Viewers can open races with up to 8 laps." and chat("tok_a", "open bus 8", "1")["ok"]


def test_gifts_reach_the_room_of_their_tenant(two, monkeypatch):
    from race_srv.server import RaceServer
    srv = RaceServer(secret="x", items=lambda t: prefs.load(t)["items"])
    monkeypatch.setattr(auth, "call", lambda cmd, timeout=3.0, **p: srv.internal(cmd, {k: str(v) for k, v in p.items() if v is not None}))
    c, path, q = two["client"](), "/s/%s/api/race/gift", {"kind": "bits", "amount": "25", "text": "Cheer25 boost", "user": "Anna"}
    assert c.get(path % two["tok_b"], query_string=q).status_code == 403 and c.get(path % "tok_nix", query_string=q).status_code == 404
    features.set_enabled(two["conn"], two["b"], ["race", "race-beta"])
    prefs.save(two["b"], items=True)
    assert c.get(path % two["tok_a"], query_string=q).json == {"ok": False, "say": "", "refund": False}
    assert c.get(path % two["tok_b"], query_string=q).json["say"] == "Boost from Anna is saved for the next race."
    assert c.get(path % two["tok_b"], query_string={"kind": "points", "item": "boost", "text": "@Ben", "user": "Anna"}).json["refund"] is True
    assert len(srv.stash.get(two["b"], [])) == 1 and not srv.stash.get(two["a"], [])


def test_viewer_garage_and_records_follow_the_room(two):
    conn = SqliteCompatConn(two["conn"])
    conn.execute("INSERT INTO fx_race_garage (tenant_id, user_id, car_key, bought_at) VALUES (?, ?, ?, '2026-01-01')", (two["a"], "5", "2010-bmw-m3-e92"))
    conn.execute("INSERT INTO fx_race_garage (tenant_id, user_id, car_key, bought_at) VALUES (?, ?, ?, '2026-01-01')", (two["b"], "5", "ural-4320-soviet-army-truck"))
    results.save(conn, two["a"], race("r1", row("5", best=90.0)))
    results.save(conn, two["b"], race("r1", row("6", best=80.0)))
    for t in ("a", "b"):
        auth.call("open", tenant=two[t])
    c = two["client"]()
    c.set_cookie(drive_auth.VIEWER_COOKIE, drive_auth.make_viewer({"id": "5", "login": "five"}), path="/race")
    for code, cars in (("AAAAAA", ["e92"]), ("BBBBBB", ["ural"])):
        t = auth.read_ticket(c.get("/race/%s/net/ticket" % code).json["ticket"])
        assert t["garage"] == cars and t["role"] == "viewer"
    r = c.get("/race/AAAAAA/records?cls=bus").json
    assert [(x["name"], x["time"], x["mine"]) for x in r["drivers"]] == [("N5", 90.0, True)] and r["mine"]["car_name"].startswith("VW T1") and "user_id" not in str(r)
    r = c.get("/race/BBBBBB/records").json
    assert [x["name"] for x in r["drivers"]] == ["N6"] and r["mine"] is None
    assert c.get("/race/AAAAAA/records?cls=plane").status_code == 400 and c.get("/race/AAAAAA/records?track=moon").status_code == 400
    results.save(conn, two["a"], dict(race("r2", row("5", best=111.0)), track="coast"))
    assert c.get("/race/AAAAAA/records?track=coast").json["mine"]["time"] == 111.0 and c.get("/race/AAAAAA/records").json["mine"]["time"] == 90.0
    # der Streamer eines fremden Tenants ist über seine Twitch-ID im eigenen Raum Host
    c.set_cookie(drive_auth.VIEWER_COOKIE, drive_auth.make_viewer({"id": "777", "login": "b"}), path="/race")
    assert [auth.read_ticket(c.get("/race/%s/net/ticket" % x).json["ticket"])["role"] for x in ("AAAAAA", "BBBBBB")] == ["viewer", "host"]


def test_coins_and_ranking_on_postgres(two):
    conn = SqliteCompatConn(two["conn"])
    check_money(conn, two["a"], two["b"])
    conn.execute("DELETE FROM race_gp_result")
    conn.commit()
    check_ranks(conn, two["a"], two["b"])


def test_shop_and_chat_stay_with_the_tenant(two):
    conn = SqliteCompatConn(two["conn"])
    features.set_enabled(two["conn"], two["b"], ["race", "race-beta"])
    race_db.add_coins(conn, two["a"], "5", "Five", 450)
    for t in ("a", "b"):
        auth.call("open", tenant=two[t])
    c = two["client"]()
    assert c.get("/race/AAAAAA/shop").status_code == 401
    c.set_cookie(drive_auth.VIEWER_COOKIE, drive_auth.make_viewer({"id": "5", "login": "five"}), path="/race")
    assert c.get("/race/AAAAAA/net/ticket").json["shop"] == "/race/AAAAAA/shop"
    assert c.get("/race/AAAAAA/shop").json["coins"] == 450 and c.get("/race/BBBBBB/shop").json["coins"] == 0
    assert c.post("/race/AAAAAA/shop", data="car=m3").status_code == 400 and c.post("/race/AAAAAA/shop", json={"car": "ufo"}).status_code == 400
    r = c.post("/race/BBBBBB/shop", json={"car": "m3"}).json
    assert not r["ok"] and r["status"] == "poor"
    r = c.post("/race/AAAAAA/shop", json={"car": "m3"}).json
    assert r["ok"] and r["coins"] == 50 and [x["id"] for x in r["cars"] if x["owned"]] == ["m3"]
    assert auth.read_ticket(c.get("/race/AAAAAA/net/ticket").json["ticket"])["garage"] == ["m3"] and auth.read_ticket(c.get("/race/BBBBBB/net/ticket").json["ticket"])["garage"] == []

    def say(t, **q):
        return c.get("/s/%s/api/race/gp" % two["tok_" + t], query_string=dict({"id": "5", "user": "Five", "role": "1"}, **q)).json
    assert say("a", q="coins")["coins"] == 50 and say("b", q="coins")["coins"] == 0
    assert not say("a", q="give five 100")["ok"] and say("a", q="give five 1000", role="3")["coins"] == 1050
    assert say("a", q="buy e92")["ok"] and say("a", q="buy e92")["status"] == "owned" and "BMW" in say("a", q="cars")["say"]
    results.save(conn, two["a"], race("r1", row("5"), row("6", place=2)))
    assert "1. N5 2" in say("a", q="top")["say"] and "Nobody" in say("b", q="top")["say"] and "1 win" in say("a", q="stats")["say"]
    d = c.get("/race/AAAAAA/records?table=month").json
    assert [(x["rank"], x["name"], x["points"], x["mine"]) for x in d["list"]] == [(1, "N5", 2, True), (2, "N6", 0, False)] and d["mine"]["wins"] == 1 and "user_id" not in str(d)
    assert c.get("/race/BBBBBB/records?table=all").json["list"] == [] and c.get("/race/AAAAAA/records?table=x").status_code == 400


def test_lobby_page_has_a_fixed_address_and_shows_the_open_room(two):
    """Feste Adresse je Kanal: Stand vor dem Betreten, alte Raum-Links führen dorthin, fremde Räume tauchen nicht auf."""
    import json
    import re
    from fx import drive_auth
    features.set_enabled(two["conn"], two["b"], ["race", "race-beta"])
    c, cfg = two["client"](), lambda r: json.loads(re.search(r'id="cfg">(.*?)</script>', r.get_data(as_text=True)).group(1))
    r = c.get("/race/lobby/b/")
    assert r.status_code == 200 and "host" not in cfg(r) and cfg(r)["login"] == "/race/login?lobby=b" and "{" not in re.sub(r'id="cfg">.*?</script>', "", r.get_data(as_text=True))
    assert c.get("/race/lobby/nobody/").status_code == 404 and c.get("/race/lobby/nobody/state").status_code == 404
    assert c.get("/race/lobby/b/state").json == {"ok": True, "open": False}
    two["rooms"][two["a"]] = {"code": "AAAAAA", "phase": "lobby", "settings": {"cls": "bus", "laps": 3}}
    assert not c.get("/race/lobby/b/state").json["open"]
    two["rooms"][two["b"]] = room = {"code": "BBBBBB", "phase": "lobby", "settings": {"cls": "bus", "laps": 3, "track": "coast-fog", "random": True}, "players": 1, "drivers": [{"name": "Ann", "car": "t1"}]}
    r = c.get("/race/lobby/B/state").json
    assert r["open"] and r["url"] == "/race/BBBBBB/" and r["trackName"] == "Coast circuit, fog" and r["random"] and "drivers" not in r
    c.set_cookie(drive_auth.VIEWER_COOKIE, drive_auth.make_viewer({"id": "5", "login": "ann"}), path="/race")
    assert c.get("/race/lobby/b/state").json["drivers"][0]["name"] == "Ann" and cfg(c.get("/race/lobby/b/"))["user"] == "ann"
    assert c.get("/race/BBBBBB/").status_code == 200
    room["phase"] = "done"
    assert not c.get("/race/lobby/b/state").json["open"]
    two["rooms"].clear()
    r = c.get("/race/BBBBBB/")
    assert r.status_code == 302 and r.headers["Location"] == "/race/lobby/b/" and c.get("/race/CCCCCC/").status_code == 404
    say = c.get("/s/%s/api/race/gp" % two["tok_b"], query_string={"q": "link"}).json["say"]
    assert "No race room is open" in say and say.endswith("http://localhost/race/lobby/b/")


def test_lobby_sign_in_returns_to_the_lobby(two):
    c = two["client"]()
    with c.session_transaction() as s:
        s.clear()
    if c.application.config.get("TWITCH_CLIENT_ID"):
        assert c.get("/race/login?lobby=b").status_code == 302
    assert c.get("/race/login?lobby=../x").status_code in (404,) and c.get("/race/logout?lobby=//evil").status_code == 404
    assert c.get("/race/logout?lobby=b").headers["Location"] == "/race/lobby/b/"

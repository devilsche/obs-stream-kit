"""Race: Übertragung für OBS (Rolle „view“) und Mitfahren per Chat (!gp join / leave), Übernahme des Platzes, Wertung."""
import asyncio
import json
import os
import re
import shutil
import subprocess

import pytest
from websockets.exceptions import ConnectionClosed

from race_srv import auth, chat, results, room as rm, server
from tests.fx.test_race_gp import conn  # noqa: F401
from tests.fx.test_race_net_room import T0, ident, lap, make, rec
from tests.fx.test_race_net_server import enter, serve_test
from tests.fx.test_race_net_views import client  # noqa: F401


def seat(r, uid="77", now=T0, **kw):
    return r.seat(dict(ident(uid), **kw), now)


# ---- Plätze per Chat ----

def test_seat_twice_full_and_leave():
    r = make(1)
    what, m = seat(r)
    assert what == "joined" and m.playing and m.chat and not m.online and m.loan is False
    assert seat(r)[0] == "already" and sum(x.playing for x in r.members.values()) == 2
    for k in range(8):
        assert seat(r, "8%d" % k)[0] == "joined"
    assert seat(r, "99") == ("full", None) and "99" not in r.members
    assert r.unseat("77", T0) == "left" and "77" not in r.members and r.unseat("77", T0) == "none"
    assert seat(r, "99")[0] == "joined"


def test_seats_get_a_car_from_the_garage_and_different_paint():
    r = make(1, cls="classic")
    assert seat(r, "1", garage=["e190"])[1].car == "e190"
    m = [seat(r, str(k), garage=[])[1] for k in (2, 3, 4)]
    assert all(x.loan and x.car == r.data.free("classic")[0] for x in m) and len({x.color for x in m}) == min(3, len(r.data.cars[m[0].car]["colors"]))
    r.configure({"cls": "bus"}, T0)
    assert all(x.car in r.data.of_class("bus") and x.who == "hippie" for x in m)


def test_race_with_a_chat_seat_is_not_a_record(conn):  # noqa: F811
    r = make(1)
    seat(r, "77")
    assert r.start(T0)[0]                       # wer nur im Chat ist, muss nicht „Ready“ sein
    c = r.cars[1]
    assert c.human and c.bot and c.ai and c.name == "77" and c.owner == "u0"
    assert seat(r, "77")[0] == "already" and seat(r, "78")[0] == "running" and r.unseat("77", T0) == "running" and r.unseat("78", T0) == "none"
    r.loaded("u0", r.race_id)
    r.tick(T0 + 1)
    assert r.phase == "countdown"               # und hält den Start nicht auf
    r.tick(r.start_at)
    assert c.helped and c.owner == "u0"
    v = r.data.vtop(c.car) * 0.5
    lap(r, 1, "u0", r.data.tracks["forest"].length + 30, v, other=[(0, "u0")])
    assert c.finish
    row = next(x for x in r._results()["list"] if x["uid"] == "77")
    assert row["helped"] and row["chat"] and row["place"] == 1
    results.save(conn, 7, dict(r._results(), list=[row]))
    d = dict(conn.execute("SELECT * FROM race_gp_result").fetchone())
    assert d["helped"] == 1 and d["best_s"] is None and d["place"] == 1
    assert results.board(conn, 7, "forest")["drivers"] == []


def test_same_seat_when_the_person_opens_the_link():
    r = make(1)
    car = seat(r, "77", garage=["e190"])[1].car
    m = r.enter(ident("77", garage=["e190"]), T0)
    assert m.playing and m.car == car and sum(x.playing for x in r.members.values()) == 2
    r.exit("77", T0)
    assert r.members["77"].playing              # Fenster zu: der Platz bleibt, die KI fährt
    r.enter(ident("77", garage=["e190"]), T0)
    assert r.leave("77")
    r.exit("77", T0)
    assert "77" not in r.members


def test_takeover_before_the_start_counts_and_later_does_not():
    r = make(1)
    seat(r, "77"), seat(r, "78")
    r.start(T0)
    a, b = r.cars[1], r.cars[2]
    r.loaded("u0", r.race_id, T0)
    r.enter(ident("77"), T0)
    assert r.loaded("77", r.race_id, T0) and not a.bot and a.owner == "77" and not a.ai
    r.enter(ident("78"), T0)                    # hat den Link offen, lädt noch: darauf wartet niemand
    r.tick(T0 + 1)
    assert r.phase == "countdown" and b.owner == "u0"
    r.tick(r.start_at)
    assert not a.helped and b.helped
    assert not r.claim("78", r.start_at)
    r.loaded("78", r.race_id, r.start_at)
    assert r.claim("78", r.start_at) and b.owner == "78" and b.helped


def test_only_chat_seats_need_someone_who_runs_the_race():
    r = rm.Room("ABCDEF", 7, rm.trk.load(), T0)
    r.configure({"cls": "classic", "fill": 3, "laps": 1}, T0)
    seat(r, "77")
    assert r.start(T0, True) == (False, "nobody to run the race")
    r.enter(ident("h", "host"), T0)             # der Streamer hat den Raum offen, fährt aber nicht
    assert r.start(T0, True)[0] and {c.owner for c in r.cars.values()} == {"h"}
    r.tick(T0 + 1)
    assert r.phase == "load"
    r.loaded("h", r.race_id, T0 + 1)
    r.tick(T0 + 1)
    r.tick(r.start_at)
    assert r.phase == "race" and {c.owner for c in r.cars.values()} == {"h"}
    for k in range(60):                         # solange er rechnet, läuft es; schließt er das Spiel, endet es
        t = r.start_at + k * 0.5
        r.state("h", t, rec(0, -8 + k * 5, v=10.0), t)
        r.tick(t)
    assert r.phase == "race"
    assert r.quit("h", t) and r.cars[0].owner is None
    r.tick(t)
    r.tick(t + rm.EMPTY_END + 1)
    assert r.phase == "done" and not any(m.playing for m in r.members.values())


def test_chat_seats_end_with_the_race_but_survive_the_lobby():
    r = make(1)
    seat(r, "77")
    r.start(T0)
    r.back_to_lobby(T0)
    assert r.members["77"].playing              # abgebrochen: er steht noch in der Startaufstellung
    r.start(T0)
    r.loaded("u0", r.race_id)
    r.tick(T0 + 1)
    r.tick(r.start_at)
    for c in r.cars.values():
        c.finish = 100.0
    r.tick(r.start_at + 1)
    assert r.phase == "done" and "77" not in r.members


def test_idle_driver_keeps_his_car_but_the_lap_counts_as_helped():
    r = make(2)
    r.start(T0, True)
    for u in ("u0", "u1"):
        r.loaded(u, r.race_id)
    r.tick(T0 + 1)
    assert not r.idle("u0", True)               # vor dem Start
    r.tick(r.start_at)
    c = next(c for c in r.cars.values() if c.uid == "u0")
    assert r.idle("u0", True) and c.owner == "u0" and not c.ai and c.helped and c.lap_ai
    assert r.idle("u0", False) and not c.idle and c.lap_ai and c.helped      # die angefangene Runde bleibt mit Hilfe
    assert not r.idle("fremd", True) and not any(x.helped for x in r.cars.values() if x.uid == "u1")


def test_a_finished_race_takes_nobody_and_closes_the_room():
    r = make(2)
    r.start(T0, True)
    for u in ("u0", "u1"):
        r.loaded(u, r.race_id)
    r.tick(T0 + 1)
    r.tick(r.start_at)
    for c in r.cars.values():
        c.finish = 100.0
    end = r.start_at + 1
    r.tick(end)
    assert r.phase == "done" and not r.spent(end + rm.CLOSE_AFTER - 1) and r.spent(end + rm.CLOSE_AFTER)
    assert seat(r, "77", end + 1) == ("over", None) and r.join("u1", {}, end + 1) == (False, rm.OVER)
    assert r.start(end + 1, True) == (False, rm.OVER) and not r.configure({"laps": 9}, end + 1) and r.auto_at() is None
    r = make(1)                                 # Lobby, in der nichts passiert, schließt; jeder Beitritt verlängert
    assert not r.stale(T0 + rm.LOBBY_MAX - 1) and r.stale(T0 + rm.LOBBY_MAX)
    seat(r, "77", T0 + 200)
    assert not r.stale(T0 + rm.LOBBY_MAX + 100) and r.stale(T0 + 200 + rm.LOBBY_MAX)
    r.start(T0 + 210, True)
    assert not r.stale(T0 + 9999)
    r = make(1)                                 # abgebrochen: der Raum bleibt offen
    r.start(T0)
    r.back_to_lobby(T0)
    assert not r.spent(T0 + 9999)


# ---- Rolle „view“ ----

async def watch(port, room):
    from websockets.asyncio.client import connect
    from tests.fx.test_race_net_server import SECRET, Peer
    p = Peer(await connect("ws://127.0.0.1:%d/race-ws/%s" % (port, room.code)))
    await p.tell(t="hello", ticket=auth.make_ticket(room.tenant, room.code, {"id": "view"}, "view", [], SECRET))
    assert (await p.want("welcome"))["view"] is True
    return p


def test_view_hears_everything_and_changes_nothing():
    async def body(srv, room, port):
        a = await enter(port, room, "a", role="host")
        v, w = await watch(port, room), await watch(port, room)          # zwei Quellen zugleich
        await a.tell(t="join", car="m3")
        await v.want("lobby", lambda m: any(p["playing"] for p in m["list"]))
        for m in ({"t": "join"}, {"t": "set", "laps": 9}, {"t": "start", "force": True}, {"t": "lobby"}, {"t": "ready", "on": True}, {"t": "quit"}):
            await v.tell(**m)
        await v.ws.send(b"\x01\x01" + b"\0" * 54)
        await v.tell(t="ping", c=1.5)
        assert (await v.want("pong"))["c"] == 1.5
        assert list(room.members) == ["a"] and room.laps == 3 and room.phase == "lobby" and room.info()["watching"] == 0 and room.info()["players"] == 1
        await a.tell(t="start")
        race = await v.want("race")
        await a.want("race")
        await a.tell(t="loaded", race_id=race["race_id"])                 # die Übertragung lädt noch: egal
        assert (await v.want("race", lambda m: m["phase"] == "countdown"))["start_at"]
        await v.tell(t="loaded", race_id=race["race_id"])
        await v.tell(t="claim")
        await a.ws.send(__import__("tests.fx.test_race_net_server", fromlist=["x"]).wire.HEAD.pack(1, 1, srv.clock()) + rec(0, -8, v=0.0).raw)
        assert (await v.want("bin"))["raw"] and (await w.want("bin"))["raw"]
        assert room.cars[0].owner == "a"
        srv.hub.close(7)
        srv._shut(room, "bye")
        assert (await v.want("closed"))["msg"] == "bye"
        with pytest.raises(ConnectionClosed) as e:
            await v.want("nie")
        assert e.value.rcvd.code == 4000 and not srv.views
    serve_test(body)


def test_view_does_not_keep_a_room_and_is_limited(monkeypatch):
    monkeypatch.setattr(server, "MAX_VIEWS", 1)

    async def body(srv, room, port):
        await watch(port, room)
        with pytest.raises((AssertionError, ConnectionClosed, asyncio.TimeoutError, TypeError)):
            await watch(port, room)
        assert srv.hub.sweep(srv.clock() + rm.ROOM_TTL + 60) == [room]
    serve_test(body)


def test_internal_join_and_takeover_over_the_wire():
    async def body(srv, room, port):
        out = srv.internal("join", {"tenant": "7", "id": "77", "name": "Mia", "garage": ""})
        assert out["ok"] and out["loan"] and out["car"] and srv.internal("join", {"tenant": "7", "id": "77", "name": "Mia"})["what"] == "already"
        assert srv.internal("join", {"tenant": "7", "id": ""})["ok"] is False and srv.internal("join", {"tenant": "8", "id": "1"})["error"] == "no room open"
        a = await enter(port, room, "a", role="host")
        await a.tell(t="join", car="m3")
        await a.want("joined")
        assert srv.internal("start", {"tenant": "7"})["ok"]
        race = await a.want("race")
        assert [c["name"] for c in race["cars"]][:2] == ["Mia", "A"] and race["own"][0] == [0, "a", True]
        b = await enter(port, room, "77")
        await b.tell(t="loaded", race_id=race["race_id"])
        assert (await a.want("own"))["list"][0] == [0, "77", False]
        assert srv.internal("leave", {"tenant": "7", "id": "77"})["what"] == "running"
    serve_test(body)


# ---- Chattexte und Adressen ----

def url(code):
    return "https://e/race/%s/" % code


def test_chat_answers(monkeypatch):
    assert chat.parse("join")[0] == "join" and chat.parse("LEAVE now")[0] == "leave" and chat.may("join", "1") and chat.may("leave", "%role%")
    assert chat.user("%userId%", "x") is None and chat.user("", "x") is None and chat.user("\u00b2", "x") is None and chat.user(" 5 ", "@Mia\n")["name"] == "Mia"
    seen, room = [], {"code": "ABCDEF"}

    def answer(**k):
        monkeypatch.setattr(auth, "call", lambda cmd, **p: seen.append((cmd, p)) or k)
    me = {"id": "5", "name": "Mia"}
    answer(ok=True, what="joined", car="BMW M3", loan=True, room=room)
    r = chat.seat("join", 1, url, me, lambda uid: ["m3", "e190"])
    assert r["ok"] and r["say"].startswith("Mia is on the grid in a BMW M3. The AI drives for you.") and seen[-1][1]["garage"] == "m3,e190"
    chat.seat("join", 1, url, me, None, True)
    assert seen[-1][1]["garage"] == "*" and seen[-1][1]["role"] == "host"
    for what, word in (("already", "already on the grid"), ("running", "Join again after"), ("full", "grid is full")):
        answer(ok=False, what=what, room=room)
        r = chat.seat("join", 1, url, me)
        assert not r["ok"] and word in r["say"]
    answer(ok=False, error="no room open")
    assert chat.seat("join", 1, url, me)["say"].endswith("Open one with !gp open pubg 3 dustline")
    assert chat.seat("leave", 1, url, me)["say"] == "No race room is open."
    answer(ok=False, error="race service offline")
    assert chat.seat("leave", 1, url, me)["offline"] and not chat.seat("join", 1, url, None)["ok"]


def test_phase_endpoint_for_streamerbot(client, monkeypatch):  # noqa: F811
    from flask import g
    from app import views_race_net as v
    client.application.before_request(lambda: setattr(g, "tenant_id", 7))
    monkeypatch.setattr(v, "_allowed", lambda tid: False)
    assert client.get("/s/tok/api/race/phase").status_code == 403
    monkeypatch.setattr(v, "_allowed", lambda tid: True)
    for answer, want in (({"ok": False, "error": "no room open"}, {"ok": True, "phase": "none"}), ({"ok": False, "error": "race service offline"}, {"ok": False, "phase": ""}),
                         ({"ok": True, "room": {"code": "ABCDEF", "phase": "load"}}, {"ok": True, "phase": "countdown"}), ({"ok": True, "room": {"code": "ABCDEF", "phase": "race"}}, {"ok": True, "phase": "race"})):
        monkeypatch.setattr(auth, "call", lambda cmd, **k: answer)
        assert client.get("/s/tok/api/race/phase").json == want


def test_phase_keeps_the_game_small_until_the_results_are_gone():
    from app import views_race_net as v
    v._pace.clear()
    ask = lambda p, t: v._paced(7, p, t)  # noqa: E731
    assert ask("lobby", 0) == "lobby" and ask("lobby", 9) == "lobby" and ask("lobby", 11) == "load"      # erst sicher zurückholen, dann im Sekundentakt
    assert ask("load", 20) == "countdown" and ask("race", 30) == "race"
    assert ask("done", 100) == "race" and ask("done", 105) == "race" and ask("lobby", 107) == "done"      # Streamer ist schon wieder in der Lobby
    assert ask("none", 136) == "done" and ask("none", 138) == "none" and 7 not in v._pace
    ask("race", 200)
    assert ask("lobby", 201) == "lobby" and ask("lobby", 212) == "load"      # abgebrochen: gleich zurück
    ask("race", 300), ask("done", 310)
    assert ask("load", 320) == "countdown"      # nächstes Rennen gleich hinterher


def test_live_endpoint_gives_a_view_ticket(client, monkeypatch):  # noqa: F811
    from flask import g
    from app import views_race_net as v
    client.application.before_request(lambda: setattr(g, "tenant_id", 7))
    monkeypatch.setattr(v, "_allowed", lambda tid: False)
    assert client.get("/s/tok/api/race/live").status_code == 403
    monkeypatch.setattr(v, "_allowed", lambda tid: True)
    monkeypatch.setattr(auth, "call", lambda cmd, **k: {"ok": False, "error": "no room open"})
    assert client.get("/s/tok/api/race/live").json == {"ok": True, "open": False}
    monkeypatch.setattr(auth, "call", lambda cmd, **k: {"ok": True, "room": {"code": "ABCDEF"}})
    r = client.get("/s/tok/api/race/live").json
    t = auth.read_ticket(r["ticket"])
    assert r["ws"] == "/race-ws/ABCDEF" and t["role"] == "view" and t["tid"] == 7 and t["code"] == "ABCDEF"
    r = client.get("/race/a/stage.html")
    assert r.status_code == 200 and r.mimetype == "text/html" and client.get("/race/a/index.html").status_code == 404
    # !gp join: Garage aus der Datenbank, der Streamer fährt alles
    seen = {}
    monkeypatch.setattr(auth, "call", lambda cmd, **k: seen.update(k) or {"ok": True, "what": "joined", "car": "X", "room": {"code": "ABCDEF"}})
    assert client.get("/s/tok/api/race/gp?q=join&role=1&id=6&user=Bo").json["ok"] and seen["garage"] == "t1" and seen["name"] == "Bo"
    client.get("/s/tok/api/race/gp?q=join&role=1&id=42&user=Me")
    assert seen["garage"] == "*"
    assert not client.get("/s/tok/api/race/gp?q=join&role=1").json["ok"]


def test_source_is_in_the_catalogue_and_needs_the_beta():
    from core import features
    from overlay_app.overlay_catalog import EFFECT_META, list_dir_sources
    e = {x["key"]: x for x in list_dir_sources(".", "effects", switches_map=EFFECT_META)}["race-live"]
    assert e["domain"] == "race" and e["feature"] == "race-beta" and features.source_feature("race-live.html") == "race-beta"
    assert {s["key"] for s in e["switches"]} == {"mode", "side", "gfx", "cam", "view", "pip", "sound", "volume"}


@pytest.mark.skipif(not shutil.which("node"), reason="node fehlt")
def test_standings_from_states():
    js = """
import { build } from './race/js/track.js'; import { createModel } from './race/js/live-model.js';
const T = build(), M = createModel(T), at = (slot, s, v) => { const i = Math.floor(s / T.ds), P = T.point(i, 0); return { slot, x: P[0], y: P[1], z: P[2], vx: T.TX[((i % T.N) + T.N) % T.N] * v, vz: T.TZ[((i % T.N) + T.N) % T.N] * v }; };
const race = { race_id: 'a', start_at: 100, laps: 2, own: [[0, 'x', false], [1, 'x', true]], at: [], cars: [0, 1].map((slot) => ({ slot, uid: 'u' + slot, name: 'N' + slot, car: 'm3', color: 0, human: true })) };
M.begin(race); M.push(99, [at(0, -8, 0), at(1, -18, 0)]); const a = M.rows().map((r) => r.slot);
for (let k = 1; k <= 600; k++) M.push(100 + k / 10, [at(0, -8 + k * 4, 40), at(1, -18 + k * 4.4, 44)]);
const r = M.rows(); M.begin(race); const same = M.rows()[0].prog === r[0].prog;
const rec = [M.lap({ slot: 1, lap: 1, time: 90, ok: true }), M.lap({ slot: 0, lap: 1, time: 95, ok: true }), M.lap({ slot: 0, lap: 2, time: 80, ok: false, finish: 175 })];
for (let k = 601; k <= 1400; k++) M.push(100 + k / 10, [at(0, -8 + k * 4, 40)]);
const L = createModel(T); L.begin({ ...race, race_id: 'b', at: [[0, 5000, 1, null, 91], [1, 4900, 1, null, null]] }); L.push(300, [at(0, 5010, 40), at(1, 4910, 40)]);
console.log(JSON.stringify({ a, order: r.map((x) => x.slot), prog: r.map((x) => Math.round(x.prog)), gap: r[1].gap, bot: r[0].bot, same, rec: rec.map((x) => x && x.time), fast: M.fastest.time, done: M.rows()[0].slot, wrap: Math.round(M.rows()[0].prog), late: L.rows().map((x) => [x.slot, Math.round(x.prog / 10)]), lf: L.fastest.time }));"""
    p = subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True, timeout=60)
    assert p.returncode == 0, p.stderr
    d = json.loads(p.stdout)
    assert d["a"] == [0, 1] and d["order"] == [1, 0] and abs(d["prog"][0] - 2622) < 5 and abs(d["prog"][1] - 2392) < 5
    assert 5 < d["gap"] < 6.5 and d["bot"] and d["same"] and d["rec"] == [None, None, None] and d["fast"] == 90
    assert d["done"] == 0 and abs(d["wrap"] - 5592) < 6 and d["late"] == [[0, 501], [1, 491]] and d["lf"] == 91


def test_overlay_reports_its_frame_rate(client, monkeypatch, tmp_path):  # noqa: F811
    from flask import g
    from app import views_race_net as v
    client.application.before_request(lambda: setattr(g, "tenant_id", 7))
    monkeypatch.setattr(v, "_root", lambda: str(tmp_path))
    monkeypatch.setattr(v, "_allowed", lambda tid: False)
    assert client.post("/s/tok/api/race/perf", json={"kind": "overlay"}).status_code == 403
    monkeypatch.setattr(v, "_allowed", lambda tid: True)
    assert client.post("/s/tok/api/race/perf", json={"kind": "overlay", "avg": 41}).status_code == 204
    assert client.post("/s/tok/api/race/perf", data="x" * 3000).status_code == 204
    lines = [p.read_text() for p in tmp_path.rglob("race-perf*")]
    assert len(lines) == 1 and lines[0].count("\n") == 1 and '"avg":41' in lines[0]


def test_the_broadcast_page_loads_without_three():
    """effects/race-live.html hat keine importmap: Zieht live.js irgendwo three.js herein, bleibt die OBS-Quelle leer."""
    seen, todo = set(), ["race/js/live.js"]
    while todo:
        f = todo.pop()
        if f in seen:
            continue
        seen.add(f)
        with open(f, encoding="utf-8") as h:
            for m in re.findall(r"^(?:import|export)\b[^;]*?from '([^']+)'|^import '([^']+)'", h.read(), re.M):
                name = m[0] or m[1]
                assert name.startswith("."), "%s lädt %s" % (f, name)
                todo.append(os.path.normpath(os.path.join(os.path.dirname(f), name)))
    assert len(seen) > 5

"""Race: Rennen ohne offenes Spiel – die Übertragung (OBS-Quelle) rechnet die KI-Autos als letzte Reserve."""
from race_srv import room as rm, wire
from tests.fx.test_race_net_live import seat
from tests.fx.test_race_net_room import DATA, T0, ident, make, rec
from tests.fx.test_race_net_server import serve_test
import tests.fx.test_race_net_server as base
from websockets.asyncio.client import connect


def chat_only(*views):
    r = rm.Room("ABCDEF", 7, DATA, T0)
    r.configure({"cls": "classic", "fill": 3, "laps": 1}, T0)
    seat(r, "77")
    for v in views:
        r.help_in(v)
    return r


def owners(r):
    return {c.owner for c in r.cars.values()}


def drive(r, who, t0, t1, off=0.0):
    """Alle Autos von who melden sich alle 0,5 s, der Raum tickt mit."""
    t = t0
    while t < t1:
        for c in r.cars.values():
            if c.owner == who:
                r.state(who, t, rec(c.slot, -8 + off + (t - r.start_at) * 10, v=10.0), t)
        r.tick(t)
        t += 0.5
    return t


def test_race_starts_with_only_a_view():
    r = chat_only("view-a")
    assert r.start(T0, True)[0] and owners(r) == {None}
    r.tick(T0 + 25)
    assert r.phase == "load"                     # die Quelle lädt noch
    assert not r.help_loaded("view-x", r.race_id) and not r.help_loaded("view-a", "alt")
    assert r.help_loaded("view-a", r.race_id)
    r.tick(T0 + 26)
    assert r.phase == "countdown" and owners(r) == {"view-a"}
    r.tick(r.start_at)
    t = drive(r, "view-a", r.start_at, r.start_at + 40)
    assert r.phase == "race" and owners(r) == {"view-a"} and "view-a" not in r.members and r.info()["watching"] == 0
    r.help_out("view-a")                         # Quelle weg, niemand mehr da: das Rennen endet
    r.tick(t), r.tick(t + rm.EMPTY_END + 1)
    assert r.phase == "done"


def test_view_that_never_loads_gives_up():
    r = chat_only("view-a")
    r.start(T0, True)
    r.tick(T0 + rm.LOAD_MAX + 1)
    assert r.phase == "lobby"


def test_a_view_never_beats_or_delays_a_browser():
    r = make(1, fill=3)
    r.help_in("view-a")
    assert r.start(T0)[0] and owners(r) == {"u0"}
    r.help_loaded("view-a", r.race_id)
    r.tick(T0 + 1)
    assert r.phase == "load"                     # der Fahrer lädt noch, die Quelle startet nicht ohne ihn
    r.loaded("u0", r.race_id)
    r.tick(T0 + 2)
    assert r.phase == "countdown" and owners(r) == {"u0"}
    r.tick(r.start_at)
    ok, _ = r.state("view-a", r.start_at, rec(1, -8), r.start_at)
    assert not ok


def test_browser_leaves_view_takes_over_and_browser_comes_back():
    r = make(1, fill=3)
    r.help_in("view-a")
    r.start(T0), r.loaded("u0", r.race_id), r.help_loaded("view-a", r.race_id)
    r.tick(T0 + 1), r.tick(r.start_at)
    t = drive(r, "u0", r.start_at, r.start_at + 5)
    r.exit("u0", t)
    r.tick(t + rm.TAKEOVER_GAP + 1)
    assert owners(r) == {"view-a"} and r.cars[0].helped
    t = drive(r, "view-a", t + rm.TAKEOVER_GAP + 1, t + 30)
    assert r.phase == "race"
    r.enter(ident("u0", "host"), t)
    r.loaded("u0", r.race_id)
    assert r.claim("u0", t) and owners(r) == {"u0"}


def test_two_views_only_one_computes_and_a_frozen_one_is_replaced():
    r = chat_only("view-a", "view-b")
    r.start(T0, True)
    r.help_loaded("view-a", r.race_id), r.help_loaded("view-b", r.race_id)
    r.tick(T0 + 1), r.tick(r.start_at)
    first = owners(r)
    assert len(first) == 1
    a = first.pop()
    b = {"view-a": "view-b", "view-b": "view-a"}[a]
    t = drive(r, a, r.start_at, r.start_at + 4)
    r.tick(t + rm.TAKEOVER_GAP + 0.1)            # a angehalten
    assert owners(r) == {b}
    t = drive(r, b, t + rm.TAKEOVER_GAP + 0.1, t + 40)
    assert owners(r) == {b} and r.phase == "race"      # kein Hin und Her
    r.help_out(b)
    r.tick(t)
    assert owners(r) == {a}


def test_view_drives_over_the_socket_only_what_it_was_given():
    async def body(srv, room, port):
        room.configure({"cls": "classic", "fill": 2, "laps": 1}, srv.clock())
        seat(room, "77", srv.clock())
        ws = await connect("ws://127.0.0.1:%d/race-ws/%s" % (port, room.code))
        p = base.Peer(ws)
        await p.tell(t="hello", drive=True, ticket=__import__("race_srv.auth", fromlist=["x"]).make_ticket(7, room.code, {"id": "view"}, "view", [], base.SECRET))
        me = (await p.want("welcome"))["id"]
        assert me.startswith("view-") and list(room.members) == ["77"]
        assert room.start(srv.clock(), True)[0]
        srv.all(room.code, room.race_msg())
        race = await p.want("race")
        for m in ({"t": "claim"}, {"t": "set", "laps": 9}, {"t": "lobby"}):
            await p.tell(**m)
        await p.tell(t="loaded", race_id=race["race_id"])
        got = await p.want("race", lambda m: m["phase"] == "countdown")
        assert {o[1] for o in got["own"]} == {me} and room.laps == 1
        await ws.send(wire.HEAD.pack(1, 1, srv.clock()) + rec(0, -8, v=0.0).raw)
        await p.tell(t="ping", c=1.0)
        await p.want("pong")
        assert room.cars[0].last
        await ws.close()
        for _ in range(40):
            await __import__("asyncio").sleep(0.05)
            if not room.helpers:
                break
        assert not room.helpers and not any(srv.views.values())
    serve_test(body)

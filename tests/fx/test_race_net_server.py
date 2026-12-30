"""Race Mehrspieler: WebSocket-Dienst (race_srv/server.py) mit echten Verbindungen auf einem freien Port."""
import asyncio
import json
import socket
import urllib.error
import urllib.request

import pytest
from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosed, InvalidStatus

from race_srv import auth, room as rm, server, wire
from race_srv.server import RaceServer, run
from tests.fx.test_race_net_room import rec

SECRET = "test-secret"


def ticket(room, uid, role="viewer", garage=None):
    return auth.make_ticket(room.tenant, room.code, {"id": uid, "display": uid.upper()}, role, garage, SECRET)


class Peer:
    def __init__(self, ws):
        self.ws, self.seen = ws, []

    async def tell(self, **m):
        await self.ws.send(json.dumps(m))

    async def want(self, kind, test=lambda m: True, timeout=3.0):
        async def read():
            while True:
                raw = await self.ws.recv()
                m = {"t": "bin", "raw": raw} if isinstance(raw, bytes) else json.loads(raw)
                self.seen.append(m)
                if m["t"] == kind and test(m):
                    return m
        return await asyncio.wait_for(read(), timeout)


def serve_test(body):
    async def go():
        s = socket.socket()
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
        s.close()
        srv, up = RaceServer(secret=SECRET), asyncio.Event()
        room, _ = srv.hub.open(7, srv.clock())
        task = asyncio.create_task(run(srv, "127.0.0.1", port, up.set))
        await asyncio.wait_for(up.wait(), 5)
        try:
            await body(srv, room, port)
        finally:
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)
    asyncio.run(go())


async def enter(port, room, uid, **kw):
    ws = await connect("ws://127.0.0.1:%d/race-ws/%s" % (port, room.code))
    p = Peer(ws)
    await p.tell(t="hello", ticket=ticket(room, uid, **kw))
    w = await p.want("welcome")
    assert w["id"] == uid and "secret" not in json.dumps(w).lower()
    return p


def test_full_race_flow_relay_bump_and_takeover(monkeypatch):
    monkeypatch.setattr(rm, "COUNTDOWN", 0.3)
    monkeypatch.setattr(rm, "TAKEOVER_GAP", 0.6)

    async def body(srv, room, port):
        a, b = await enter(port, room, "a", role="host"), await enter(port, room, "b")
        await a.tell(t="set", cls="classic", fill=3, laps=2)
        await b.tell(t="set", cls="super")                 # kein Host: wirkungslos
        await b.tell(t="start")
        await a.tell(t="join", car="m3")
        await a.want("lobby", lambda m: any(p["id"] == "a" and p["playing"] for p in m["list"]) and m["settings"]["cls"] == "classic")
        await b.tell(t="join", car="e190")
        assert (await b.want("joined"))["ok"]
        await a.tell(t="start")
        assert "waiting for B" in (await a.want("denied"))["msg"]
        await b.tell(t="ready", on=True)
        await a.want("lobby", lambda m: any(p["id"] == "b" and p["ready"] for p in m["list"]))
        await a.tell(t="start")
        ra, rb = await a.want("race"), await b.want("race")
        assert ra["race_id"] == rb["race_id"] and [c["human"] for c in ra["cars"]] == [True, True, False] and ra["cls"] == "classic"
        for p in (a, b):
            await p.tell(t="loaded", race_id=ra["race_id"])
        assert (await a.want("race"))["start_at"] == (await b.want("race"))["start_at"]
        await a.want("go")
        await b.want("go")
        now = srv.clock()
        r0, r1, r2 = rec(0, 20, -1, 40).raw, rec(1, 21, 1, 38).raw, rec(2, 2).raw
        await a.ws.send(wire.HEAD.pack(1, 2, now) + r0 + r2)
        raw = (await b.want("bin"))["raw"]
        assert raw[0] == 2 and raw[1] == 2 and raw[10:56] == r0 and not any(m["t"] == "bin" for m in a.seen)
        await b.ws.send(wire.HEAD.pack(1, 1, now) + r1)
        await a.want("bin")
        await b.ws.send(wire.HEAD.pack(1, 1, now + 0.05) + r0)   # fremdes Auto → wird nicht verteilt
        x = rec(1, 21, 1, 38)
        await a.tell(t="bump", **{"from": 0, "to": 1, "v": 5, "nx": 1, "ny": 0, "nz": 0, "x": x.x, "y": 1, "z": x.z, "ts": now})
        m = await b.want("bump")
        assert m["v"] == 5 and m["from"] == 0
        await b.ws.close()
        for k in range(1, 12):
            t = srv.clock()
            await a.ws.send(wire.HEAD.pack(1, 2, t) + rec(0, 20 + k).raw + rec(2, 2 + k).raw)
            await asyncio.sleep(0.1)
        own = await a.want("own")
        assert [1, "a", True] in own["list"]
        b = await enter(port, room, "b")
        race = await b.want("race")
        assert race["phase"] == "race" and [1, "a", True] in race["own"]
        await b.tell(t="loaded", race_id=race["race_id"])
        await b.tell(t="claim")
        assert [1, "b", False] in (await b.want("own"))["list"]
        assert [m for m in a.seen if m["t"] == "bin"] and raw != r0
    serve_test(body)


def test_bad_tickets_rooms_floods_and_internal_api():
    async def body(srv, room, port):
        url = "ws://127.0.0.1:%d/race-ws/" % port
        with pytest.raises(InvalidStatus):
            await connect(url + "NOROOM")
        for hello in ("{}", "[]", '{"t":"hello","ticket":5}', json.dumps({"t": "hello", "ticket": auth.make_ticket(8, room.code, {"id": "x"}, secret=SECRET)}),
                      json.dumps({"t": "hello", "ticket": auth.make_ticket(7, room.code, {"id": "x"}, "host", secret="other")})):
            ws = await connect(url + room.code)
            await ws.send(hello)
            with pytest.raises(ConnectionClosed) as e:
                while True:
                    await asyncio.wait_for(ws.recv(), 3)
            assert e.value.rcvd.code == 4401
        assert room.members == {}
        a = await enter(port, room, "a", role="host")
        for junk in ("{", "[1]", '{"t":[]}', '{"t":"join","car":{}}', '{"t":"bump"}', '{"t":"dent","slot":[]}', '{"t":"ping","c":"x"}', '{"t":"loaded","race_id":{}}', '{"t":"set","laps":{}}', "[" * 3000, b"", b"\1", b"\1\1" + b"\0" * 54):
            await a.ws.send(junk)
        await a.tell(t="ping", c=1.5)
        assert (await a.want("pong"))["c"] == 1.5
        a2 = await enter(port, room, "a", role="host")          # zweites Fenster ersetzt das erste
        with pytest.raises(ConnectionClosed):
            while True:
                await asyncio.wait_for(a.ws.recv(), 3)
        assert room.members["a"].online
        big = await connect(url + room.code)
        await big.send("x" * 9000)
        with pytest.raises(ConnectionClosed):
            await asyncio.wait_for(big.recv(), 3)

        def get(path, key=None):
            q = urllib.request.Request("http://127.0.0.1:%d%s" % (port, path), headers={"X-Race-Key": key} if key else {})
            try:
                with urllib.request.urlopen(q, timeout=3) as r:
                    return r.status, json.loads(r.read())
            except urllib.error.HTTPError as e:
                return e.code, None
        key = auth.internal_key(SECRET)
        call = lambda *x: asyncio.to_thread(get, *x)
        assert (await call("/internal/status?tenant=7"))[0] == 403 and (await call("/internal/status?tenant=7", "x"))[0] == 403 and (await call("/"))[0] == 404
        assert (await call("/internal/status?tenant=7", key))[1]["room"]["code"] == room.code
        s, d = await call("/internal/open?tenant=7&cls=super&laps=5", key)
        assert d["room"]["settings"]["cls"] == "super" and d["room"]["settings"]["laps"] == 5 and d["room"]["code"] != room.code
        assert (await a2.want("closed"))["msg"]
    serve_test(body)


def test_full_room_still_admits_host_drivers_and_second_window(monkeypatch):
    monkeypatch.setattr(rm, "MAX_CLIENTS", 2)

    async def body(srv, room, port):
        a = await enter(port, room, "a")
        await enter(port, room, "b")
        ws = await connect("ws://127.0.0.1:%d/race-ws/%s" % (port, room.code))
        await ws.send(json.dumps({"t": "hello", "ticket": ticket(room, "c")}))
        assert json.loads(await asyncio.wait_for(ws.recv(), 3)) == {"t": "error", "msg": "room full"}
        a2 = await enter(port, room, "a")                       # zweites Fenster ersetzt das erste
        await enter(port, room, "h", role="host")
        await a2.tell(t="join")
        await a2.want("joined")
        assert room.start(srv.clock(), True)[0]
        await a2.ws.close()
        while room.members["a"].online:
            await asyncio.sleep(0.01)
        await enter(port, room, "a")                            # Fahrer kommt nach einem Abbruch zurück
        assert len(srv.conns[room.code]) == 3 and a.ws is not a2.ws
    serve_test(body)


def test_one_client_cannot_flood_the_room_with_lobby_updates():
    async def body(srv, room, port):
        a, b = await enter(port, room, "a"), await enter(port, room, "b")
        await asyncio.sleep(0.3)
        for k in range(30):
            await a.tell(t="join", color=k % 3)
            await asyncio.sleep(0.033)
        await asyncio.sleep(0.4)
        with pytest.raises(asyncio.TimeoutError):              # alles lesen, was angekommen ist
            await b.want("nie", timeout=0.3)
        got = [m for m in b.seen if m["t"] == "lobby"]
        assert 3 <= len(got) <= 9 and not srv.dirty            # ohne Bremse rund 20 je Sekunde
        assert next(p for p in got[-1]["list"] if p["id"] == "a")["color"] == room.members["a"].color
    serve_test(body)


def test_huge_numbers_do_not_break_the_connection():
    async def body(srv, room, port):
        a = await enter(port, room, "a", role="host")
        for m in ('{"t":"ping","c":1%s}', '{"t":"set","laps":1%s}', '{"t":"join","color":1%s}', '{"t":"ping","c":1,"rtt":1%s}'):
            await a.ws.send(m % ("0" * 400))
        await a.tell(t="ping", c=2.5)
        await a.want("pong", lambda m: m["c"] == 2.5)
    serve_test(body)


def test_too_slow_client_is_closed_once():
    async def go():
        srv = RaceServer(secret=SECRET)
        room, _ = srv.hub.open(7, srv.clock())
        room.state = lambda *a: (True, [])
        closed = []

        class Slow:
            async def close(self, *a):
                closed.append(a)
                await asyncio.sleep(0.2)
        me, slow = server.Client(Slow(), "a"), server.Client(Slow(), "b")
        slow.backlog = lambda: server.LAG_DROP + 1
        srv.conns[room.code] = {me, slow}
        for k in range(20):
            srv.on_state(room, me, wire.HEAD.pack(1, 1, srv.clock()) + rec(0, k).raw, srv.clock())
        await asyncio.sleep(0.05)
        assert closed == [(4410, "too slow")]
    asyncio.run(go())


def test_room_closes_by_itself_after_the_race(monkeypatch):
    monkeypatch.setattr(rm, "CLOSE_AFTER", 0.4)

    async def body(srv, room, port):
        a = await enter(port, room, "a", role="host")
        room.phase, room.phase_at = "done", srv.clock()
        await a.tell(t="lobby")                             # auch der Host holt den Raum nicht zurück
        m = await a.want("closed")
        assert "new room" in m["msg"] and room.phase == "done"
        with pytest.raises(ConnectionClosed):
            await a.want("never")
        assert srv.hub.of_tenant(7) is None and srv.internal("status", {"tenant": "7"})["error"] == "no room open"
        new = srv.internal("open", {"tenant": "7", "cls": "bus"})["room"]
        assert new["code"] != room.code and new["phase"] == "lobby"
        late = srv.internal("open", {"tenant": "7", "cls": "super", "keep": "1"})      # ein Zuschauer verdrängt ihn nicht
        assert late["error"] == "room open" and late["room"]["code"] == new["code"] and late["room"]["settings"]["cls"] == "bus"
    serve_test(body)


def test_lobby_without_enough_drivers_closes(monkeypatch):
    monkeypatch.setattr(rm, "LOBBY_MAX", 0.6)

    async def body(srv, room, port):
        a = await enter(port, room, "a", role="host")
        assert "nobody else joined" in (await a.want("closed"))["msg"] and srv.hub.of_tenant(7) is None
    serve_test(body)

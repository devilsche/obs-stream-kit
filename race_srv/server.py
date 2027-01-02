"""Race Mehrspieler: WebSocket-Dienst. Start über race_ws.py (127.0.0.1:9012), Beschreibung dort."""
import asyncio
import hmac
import json
import logging
import secrets
import time
import urllib.parse

from websockets.asyncio.server import broadcast, serve
from websockets.exceptions import ConnectionClosed

from race_srv import auth, gifts, room as rm, wire

log = logging.getLogger("race_ws")
PATH = "/race-ws/"
TICK = 0.05
MAX_SIZE = 4096
STATE_RATE, STATE_BURST = 90.0, 60.0     # Zustandspakete je Verbindung (30 Hz, bei Kontakt dichter; Bündel nach einem Hänger)
TEXT_RATE, TEXT_BURST = 25.0, 40.0
LAG_SKIP, LAG_DROP = 128 << 10, 4 << 20  # Rückstau: Zustände auslassen, darüber trennen
PING_EVERY = 1.0
MAX_VIEWS = 8                            # Übertragungen (OBS-Quellen) je Raum; sie zählen nicht zu MAX_CLIENTS
LOBBY_EVERY = 0.2                        # Lobby-Stand je Raum höchstens so oft an alle: ein Einzelner kann sonst 20 Rundsendungen je Sekunde auslösen


class Bucket:
    def __init__(self, rate, burst):
        self.rate, self.burst, self.n, self.at = rate, burst, burst, None

    def take(self, now):
        self.n = min(self.burst, self.n + (now - self.at) * self.rate) if self.at is not None else self.burst
        self.at = now
        if self.n < 1:
            return False
        self.n -= 1
        return True


class Client:
    def __init__(self, ws, uid):
        self.ws, self.uid = ws, uid
        self.states, self.texts = Bucket(STATE_RATE, STATE_BURST), Bucket(TEXT_RATE, TEXT_BURST)
        self.over, self.slow = 0, False

    def backlog(self):
        t = getattr(self.ws, "transport", None)
        return t.get_write_buffer_size() if t else 0


def dumps(o):
    return json.dumps(o, separators=(",", ":"))


class RaceServer:
    """secret = Schlüssel der Tickets; record(tenant, results) wird nach jedem Rennen in einem Thread gerufen, tops(tenant, track, cls) vor
    jedem (Bestzeiten, für die Rekord-Meldung). items(tenant) = sind Hilfen von Zuschauern eingeschaltet. Alles freiwillig."""

    def __init__(self, secret=None, record=None, clock=time.time, hub=None, tops=None, items=None):
        self.tops = tops
        self.items, self.stash = items or (lambda tenant: False), {}
        self.secret, self.record, self.clock, self.hub = secret, record, clock, hub or rm.Hub()
        self.key = auth.internal_key(secret)
        self.conns, self.views = {}, {}      # Code → Verbindungen; views = Rolle „view“, kein Mitglied des Raums
        self.ping_at = {}
        self.dirty, self.lobby_at = set(), {}

    # ---- Senden ----
    def _send(self, cls, data):
        wss = [c.ws for c in cls]
        if wss:
            broadcast(wss, data)

    def all(self, code, obj, skip=None):
        self._send([c for c in self._ears(code) if c is not skip], dumps(obj))

    def _ears(self, code):
        """Alle, die zuhören: Mitglieder und Übertragungen."""
        return [*self.conns.get(code, ()), *self.views.get(code, ())]

    def _user(self, code, uid, obj):
        self._send([c for c in self._ears(code) if c.uid == uid], dumps(obj))

    # ---- HTTP: nur intern ----
    def process_request(self, connection, request):
        u = urllib.parse.urlsplit(request.path)
        if u.path.startswith(PATH):
            return None if self.hub.get(u.path[len(PATH):].strip("/")) else connection.respond(404, "room not found\n")
        if u.path.startswith("/internal/"):
            if not hmac.compare_digest(request.headers.get("X-Race-Key") or "", self.key):
                return connection.respond(403, "forbidden\n")
            out = self.internal(u.path[len("/internal/"):], dict(urllib.parse.parse_qsl(u.query)))
            r = connection.respond(200, dumps(out))
            del r.headers["Content-Type"]
            r.headers["Content-Type"] = "application/json"
            return r
        return connection.respond(404, "not found\n")

    def internal(self, cmd, q):
        now = self.clock()
        if cmd == "room":
            r = self.hub.get(q.get("code"))
            return {"ok": True, "tenant": r.tenant, "room": r.info()} if r else {"ok": False, "error": "room not found"}
        try:
            tid = int(q.get("tenant", ""))
        except ValueError:
            return {"ok": False, "error": "bad tenant"}
        if cmd == "open":
            r = self.hub.of_tenant(tid)
            if r and q.get("keep") and r.phase != "done":      # Zuschauer verdrängen keinen offenen Raum
                return {"ok": False, "error": "room open", "room": r.info()}
            r, old = self.hub.open(tid, now)
            r.items, r.queue = bool(self.items(tid)), self.stash.setdefault(tid, [])
            self._configure(r, q, now)
            if old:
                self._shut(old, "the host opened a new room")
            return {"ok": True, "room": r.info()}
        r = self.hub.of_tenant(tid)
        if cmd == "gift":
            return self._gift(r, tid, q)
        if not r:
            return {"ok": False, "error": "no room open"}
        if cmd == "status":
            return {"ok": True, "room": r.info()}
        if cmd == "set":
            ok = self._configure(r, q, now)
            return {"ok": ok, "room": r.info()}
        if cmd == "start":
            ok, msg = self._start(r, True, now)
            return {"ok": ok, "msg": msg, "room": r.info()}
        if cmd == "again":
            ok, msg = self._start(r, True, now, True)
            return {"ok": ok, "msg": msg, "room": r.info()}
        if cmd == "garage":      # nach einem Kauf: gilt sofort, auch im offenen Spiel
            uid, cars = str(q.get("id") or ""), [x for x in q.get("garage", "").split(",") if x]
            if r.grant(uid, cars):
                self._user(r.code, uid, {"t": "garage", "list": cars})
                self.dirty.add(r.code)
            return {"ok": True, "room": r.info()}
        if cmd in ("join", "leave"):
            return self._chat(r, cmd, q, now)
        if cmd == "close":
            self.hub.close(tid)
            self._shut(r, "the host closed the room")
            return {"ok": True}
        return {"ok": False, "error": "unknown command"}

    def _chat(self, r, cmd, q, now):
        """Platz per Chat nehmen oder abgeben (!gp join, !gp leave). garage = Autos mit Komma, „*“ = alle."""
        uid = str(q.get("id") or "")
        if not uid or len(uid) > 40:
            return {"ok": False, "error": "bad user"}
        if cmd == "leave":
            what = r.unseat(uid, now)
            self.dirty.add(r.code)
            return {"ok": what == "left", "what": what, "room": r.info()}
        g = q.get("garage", "")
        sub = int(q["sub"]) if q.get("sub") in ("0", "1000", "2000", "3000") else None
        what, m = r.seat({"id": uid, "display": q.get("name") or uid, "role": "host" if q.get("role") == "host" else "viewer",
                          "garage": None if g == "*" else [x for x in g.split(",") if x]}, now, q.get("car"), sub)
        self.dirty.add(r.code)
        out = {"ok": what in ("joined", "changed"), "what": what, "room": r.info()}
        if m and m.playing:
            out.update(id=m.car, car=r.data.cars[m.car]["name"], loan=m.loan, online=m.online)
        return out

    def _gift(self, r, tid, q):
        """Hilfe eines Zuschauers (gifts.py). Ohne Raum warten Bits und Subs auf das nächste Rennen, Kanalpunkte gibt es zurück."""
        kind, w, by, to = q.get("kind"), q.get("w"), gifts.clean(q.get("by")) or "A viewer", gifts.clean(q.get("to")) or None
        n = max(1, min(gifts.BULK, int(q["n"]))) if q.get("n", "").isdecimal() and len(q["n"]) < 6 else 1
        if kind not in gifts.KINDS or w not in gifts.PRICES:
            return {"ok": False, "error": "bad gift"}
        if r:
            r.queue = self.stash.setdefault(tid, [])
            what, name = r.gift(kind, w, by, to, n)
        elif not self.items(tid):
            what, name = "off", to
        elif kind == "points":
            what, name = "closed", to
        else:
            l, name = self.stash.setdefault(tid, []), to
            what = "later" if len(l) + n <= gifts.KEEP else "queue"
            if what == "later":
                l += [{"w": w, "by": by, "to": to} for _ in range(n)]
        ok = what in ("ok", "last", "later")
        return {"ok": ok, "what": what, "refund": kind == "points" and not ok, "say": gifts.say(what, w, by, name, n)}

    def _configure(self, r, q, now):
        m = {k: q[k] for k in ("cls", "track", "weather") if k in q}
        for k in ("laps", "damage", "level", "fill"):
            try:
                m[k] = float(q[k])
            except (KeyError, ValueError):
                pass
        if q.get("held") in ("0", "1"):
            m["held"] = q["held"] == "1"
        if q.get("items") in ("0", "1"):
            m["items"] = q["items"] == "1"
        ok = r.configure(m, now)
        self.dirty.add(r.code)
        return ok

    def _start(self, r, force, now, again=False):
        ok, msg = r.again(now) if again else r.start(now, force)
        self.dirty.add(r.code)
        if ok:
            self.all(r.code, r.race_msg())
        return ok, msg

    def _shut(self, r, why):
        self.all(r.code, {"t": "closed", "msg": why})
        for c in [*self.conns.pop(r.code, ()), *self.views.pop(r.code, ())]:
            asyncio.get_running_loop().create_task(self._bye(c, 4000, "room closed"))
        self.ping_at.pop(r.code, None)
        self.lobby_at.pop(r.code, None)

    @staticmethod
    async def _bye(c, code, why):
        try:
            await c.ws.close(code, why)
        except Exception:
            pass

    # ---- Verbindungen ----
    async def handler(self, ws):
        code = urllib.parse.urlsplit(ws.request.path).path[len(PATH):].strip("/").upper()
        try:
            hello = json.loads(await asyncio.wait_for(ws.recv(), 10))
        except (asyncio.TimeoutError, ValueError, TypeError, RecursionError, ConnectionClosed):
            await ws.close(4400, "hello expected")
            return
        r = self.hub.get(code)
        who = auth.read_ticket(hello.get("ticket") if isinstance(hello, dict) else None, self.secret)
        if not r or not who or who["code"].upper() != r.code or who["tid"] != r.tenant:
            await ws.send(dumps({"t": "error", "msg": "sign-in expired, reload the page"}))
            await ws.close(4401, "bad ticket")
            return
        if who.get("role") == "view":
            await self.view(ws, r, hello.get("drive") is True)
            return
        peers = self.conns.setdefault(r.code, set())
        # Voll gilt nur für neue Zuschauer: Host, Fahrer des laufenden Rennens und ein zweites Fenster (ersetzt das erste) kommen immer herein
        uid = str(who["id"])
        if len(peers) >= rm.MAX_CLIENTS and who.get("role") != "host" and uid not in {c.uid for c in peers} | {c.uid for c in r.cars.values()}:
            await ws.send(dumps({"t": "error", "msg": "room full"}))
            await ws.close(4429, "full")
            return
        now = self.clock()
        me = r.enter(who, now)
        cl = Client(ws, me.id)
        # dieselbe Person in einem zweiten Fenster: das ältere gibt ab, sonst führen zwei Rechner dasselbe Auto
        for c in [c for c in peers if c.uid == me.id]:
            peers.discard(c)
            r.exit(me.id, now)
            self._send([c], dumps({"t": "error", "msg": "opened in another window"}))
            asyncio.get_running_loop().create_task(self._bye(c, 4409, "replaced"))
        peers.add(cl)
        try:
            await ws.send(dumps({"t": "welcome", "id": me.id, "host": me.host, "code": r.code, "now": now, "garage": me.garage}))
            await ws.send(dumps(r.lobby_msg()))
            if r.phase in ("load", "countdown", "race"):
                await ws.send(dumps(r.race_msg()))
            if r.results:
                await ws.send(dumps(dict(r.results, t="results")))
            self.dirty.add(r.code)
            async for raw in ws:
                if self.hub.get(r.code) is not r or cl not in peers:
                    break
                now = self.clock()
                if isinstance(raw, (bytes, bytearray)):
                    if cl.states.take(now):
                        self.on_state(r, cl, raw, now)
                    continue
                if not cl.texts.take(now):
                    cl.over += 1
                    if cl.over > 400:
                        await ws.close(4408, "too many messages")
                        break
                    continue
                try:
                    m = json.loads(raw)
                except (ValueError, RecursionError):
                    continue
                if isinstance(m, dict):
                    self.on_text(r, cl, m, now)
        except ConnectionClosed:
            pass
        finally:
            if cl in peers:
                peers.discard(cl)
                r.exit(me.id, self.clock())
                self.dirty.add(r.code)

    async def view(self, ws, r, drive=False):
        """Übertragung (OBS-Quelle): kein Mitglied, kein Platz, hält weder Raum noch Start auf. Ohne drive wird allein der Ping angenommen.
        drive = Reserve: kann KI-Autos rechnen, wenn kein Spiel offen ist (room.py helpers). Angenommen werden dann „loaded“ und Fahrzustände,
        Treffer und Schäden der Autos, die ihr der Raum zugeteilt hat."""
        peers = self.views.setdefault(r.code, set())
        if sum(bool(c.uid) == drive for c in peers) >= MAX_VIEWS:
            await ws.send(dumps({"t": "error", "msg": "too many views"}))
            await ws.close(4429, "full")
            return
        hid = "view-" + secrets.token_hex(5) if drive else None
        cl = Client(ws, hid)
        peers.add(cl)
        if hid:
            r.help_in(hid)
        try:
            await ws.send(dumps({"t": "welcome", "id": hid, "host": False, "view": True, "code": r.code, "now": self.clock(), "garage": []}))
            await ws.send(dumps(r.lobby_msg()))
            if r.phase in ("load", "countdown", "race"):
                await ws.send(dumps(r.race_msg()))
                for d in r.scars():
                    await ws.send(dumps(d))
            if r.results:                    # nach einem Aussetzer kurz vor dem Ende; die Quelle zeigt jedes Ergebnis nur einmal
                await ws.send(dumps(dict(r.results, t="results")))
            async for raw in ws:
                if cl not in peers:
                    break
                now = self.clock()
                if hid and isinstance(raw, (bytes, bytearray)):
                    if cl.states.take(now):
                        self.on_state(r, cl, raw, now)
                    continue
                if not cl.texts.take(now):
                    cl.over += 1
                    if cl.over > 400:
                        await ws.close(4408, "too many messages")
                        break
                    continue
                if isinstance(raw, (bytes, bytearray)):
                    continue
                try:
                    m = json.loads(raw)
                except (ValueError, RecursionError):
                    continue
                if not isinstance(m, dict):
                    continue
                if hid and m.get("t") == "loaded":
                    r.help_loaded(hid, m.get("race_id"))
                elif hid and m.get("t") in ("bump", "dent", "arm", "shield"):
                    self.on_text(r, cl, m, now)
                c = rm.num(m.get("c")) if m.get("t") == "ping" else None
                if c is not None:
                    self._send([cl], dumps({"t": "pong", "c": c, "s": now}))
        except ConnectionClosed:
            pass
        finally:
            peers.discard(cl)
            if hid:
                r.help_out(hid)

    def on_state(self, r, cl, raw, now):
        u = wire.unpack(raw)
        if not u:
            return
        ts, good, evs = r.stamp(u[0], now), [], []
        for s in u[1]:
            ok, ev = r.state(cl.uid, ts, s, now)
            evs += ev
            if ok:
                good.append(s.raw)
        if good:
            out = []
            for c in self._ears(r.code):
                n = c.backlog() if c is not cl else LAG_SKIP + 1
                if n <= LAG_SKIP:
                    out.append(c)
                elif c is not cl and n > LAG_DROP and not c.slow:
                    c.slow = True
                    asyncio.get_running_loop().create_task(self._bye(c, 4410, "too slow"))
            self._send(out, wire.pack(ts, good))
        for ev in evs:
            self.all(r.code, ev)

    def on_text(self, r, cl, m, now):
        t, uid = m.get("t"), cl.uid
        if t == "ping":
            r.ping(uid, m.get("rtt"))
            c = rm.num(m.get("c"))
            if c is not None:
                self._send([cl], dumps({"t": "pong", "c": c, "s": now}))
        elif t == "bump":
            hit = r.bump(uid, m, now)
            if hit:
                self._user(r.code, hit[0], hit[1])
        elif t == "dent":
            d = r.dent(uid, m)
            if d:
                self.all(r.code, d, skip=cl)
        elif t == "arm":
            a = r.arm(uid, m, now)
            if a:
                self.all(r.code, a, skip=cl)
        elif t == "use":
            for ev in r.use(uid, now, m.get("gift") is True):
                self.all(r.code, ev)
        elif t == "shield":
            for ev in r.shield(uid, m.get("slot"), now):
                self.all(r.code, ev)
        elif t == "join":
            ok, msg = r.join(uid, m, now)
            self._send([cl], dumps({"t": "joined", "ok": ok, "msg": msg}))
            self.dirty.add(r.code)
        elif t == "leave":
            r.leave(uid)
            self.dirty.add(r.code)
        elif t == "ready":
            r.ready(uid, m.get("on") is True)
            self.dirty.add(r.code)
        elif t == "set" and r.is_host(uid):
            if m.get("track") is not None and m["track"] not in list(r.data.tracks):
                self._send([cl], dumps({"t": "denied", "msg": "unknown track, this server knows " + ", ".join(r.data.tracks)}))
            r.configure(m, now)
            self.dirty.add(r.code)
        elif t == "start" and r.is_host(uid):
            ok, msg = self._start(r, m.get("force") is True, now)
            if not ok:
                self._send([cl], dumps({"t": "denied", "msg": msg}))
        elif t == "again" and r.is_host(uid):
            ok, msg = self._start(r, True, now, True)
            if not ok:
                self._send([cl], dumps({"t": "denied", "msg": msg}))
        elif t == "lobby" and r.is_host(uid) and r.phase != "lobby":
            r.back_to_lobby(now)
            self.dirty.add(r.code)
        elif t == "loaded":
            own = r.own_list()
            if r.loaded(uid, m.get("race_id"), now):
                if r.own_list() != own:      # Platz per Chat, jetzt sitzt jemand am Steuer
                    self.all(r.code, {"t": "own", "list": r.own_list()})
                for d in r.scars():
                    self._send([cl], dumps(d))
        elif t == "claim":
            if r.claim(uid, now):
                self.all(r.code, {"t": "own", "list": r.own_list()})
            else:
                self._send([cl], dumps({"t": "denied", "msg": "the race goes on without you"}))
        elif t == "idle":
            r.idle(uid, m.get("on") is True)
        elif t == "quit":
            if r.quit(uid, now):
                self.all(r.code, {"t": "own", "list": r.own_list()})

    # ---- Takt ----
    def step(self, now):
        for r in list(self.hub.rooms.values()):
            for ev in r.tick(now):
                self.all(r.code, ev)
                if ev["t"] == "go" and self.tops:
                    asyncio.get_running_loop().create_task(self._tops(r))
                if ev["t"] == "results" and self.record:
                    asyncio.get_running_loop().create_task(self._record(r.tenant, dict(ev)))
            if r.spent(now) or r.stale(now):
                self.hub.close(r.tenant)
                self._shut(r, "the race is over and the room is closed. A new race needs a new room" if r.phase == "done" else "nobody else joined, the room is closed")
                continue
            if now - self.ping_at.get(r.code, 0) >= PING_EVERY:
                self.ping_at[r.code] = now
                self.all(r.code, {"t": "pings", "list": {m.id: m.ping for m in r.members.values() if m.online and m.ping is not None}})
        for code in list(self.dirty):      # viele Änderungen, eine Nachricht
            r = self.hub.get(code)
            if r and 0 <= now - self.lobby_at.get(code, 0) < LOBBY_EVERY:
                continue
            self.dirty.discard(code)
            if r:
                self.lobby_at[code] = now
                self.all(code, r.lobby_msg())

    async def _tops(self, r):
        race = r.race_id
        try:
            top = await asyncio.get_running_loop().run_in_executor(None, self.tops, r.tenant, r.track, r.cls)
            if r.race_id == race:
                ev = r.know(dict(top))
                if ev:
                    self.all(r.code, ev)
        except Exception:
            log.exception("race: loading the records of %s failed", race)      # dann läuft das Rennen ohne Rekord-Meldung

    async def _record(self, tenant, res):
        try:
            await asyncio.get_running_loop().run_in_executor(None, self.record, tenant, res)
        except Exception:
            log.exception("race: saving %s failed", res.get("race_id"))

    async def loop(self):
        swept = self.clock()
        while True:
            await asyncio.sleep(TICK)
            now = self.clock()
            try:
                self.step(now)
                if now - swept > 30:
                    swept = now
                    for r in self.hub.sweep(now):
                        self._shut(r, "room expired")
            except Exception:
                log.exception("race tick failed")


async def run(srv, host, port, ready=None):
    async with serve(srv.handler, host, port, process_request=srv.process_request, max_size=MAX_SIZE, ping_interval=20, ping_timeout=20, compression=None):
        log.info("race service on %s:%d", host, port)
        if ready:
            ready()
        await srv.loop()

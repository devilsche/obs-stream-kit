#!/usr/bin/env python3
"""Race (Prototyp) – kleiner Server nur zum Ausprobieren im eigenen Netz.

    python3 scripts/race_dev.py [Port]        → https://<Rechner>:8099/

Derselbe Port nimmt http und https an. Aus dem Netz wird http auf https umgeleitet: Chrome gibt den berechneten
Motorklang (AudioWorklet) nur auf sicheren Seiten frei. Das Zertifikat ist selbst ausgestellt (data/race/dev-*.pem),
der Browser warnt deshalb einmal. localhost geht auch ohne https.
Gibt ausschließlich frei: race/ (Seite), effects/*.html, widgets/*.css, data/race/*.glb|webp|avif (Modelle, Streckenflüge), assets/textures|sounds und die Klang-Skripte.
Schreiben kann die Seite nur /perf (Bildraten-Protokoll, data/race/perf.jsonl, höchstens 1 MB).

Mehrspieler zum Ausprobieren: Testraum TESTME ohne Anmeldung, auch von anderen Rechnern im Netz (zweites Fenster = zweiter
Fahrer; wer zuerst kommt, ist Host). Der Dienst (race_srv/) läuft dafür in diesem Prozess auf 127.0.0.1 mit einem Schlüssel, den
es nur hier gibt. Coins, Garage und Wertung liegen in einer Datenbank im Arbeitsspeicher und sind beim nächsten Start leer; gesperrt werden Autos
nur mit RACE_DEV_SHOP=1 (dann fährt jeder außer dem Host, was er gekauft hat, und beginnt mit 1000 Coins). Übertragung für OBS: /effects/race-live.html (Raum öffnen: /api/race/gp?q=open+classic+1, Zuschauer per Chat:
…?q=join&id=1234&user=Name); /race-ws/ wird dorthin durchgereicht. Im echten Dienst (race_ws.py) gibt es weder Testraum noch /net/ticket.
"""
import asyncio, hashlib, http.server, json, os, re, secrets, select, socket, sqlite3, ssl, subprocess, sys, threading, time, urllib.parse
ROOT = os.path.realpath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, ROOT)
MAP = [("/widgets-static/", "widgets/", (".css",)), ("/effects/", "effects/", (".html",)), ("/models/", "data/race/", (".glb", ".webp", ".avif")), ("/assets/textures/", "assets/textures/", (".jpg", ".png", ".webp", ".hdr")),
       ("/assets/sounds/", "assets/sounds/", (".mp3", ".ogg", ".json", ".m4a", ".wav", ".webm", ".opus")), ("/js/car-", "js/car-", (".js",)), ("/js/rubber-duck", "js/rubber-duck", (".js",)), ("/", "race/", None)]
TYPES = {".js": "text/javascript", ".wasm": "application/wasm", ".glb": "model/gltf-binary", ".hdr": "application/octet-stream", ".webp": "image/webp", ".avif": "image/avif"}


class Net:
    """Testraum in einem eigenen Thread; fehlt websockets, bleibt nur der Mehrspieler aus."""
    CODE = "TESTME"

    def __init__(self):
        self.srv = self.loop = self.port = None
        try:
            subprocess.run(["node", os.path.join(ROOT, "scripts/build_race_net.mjs")], check=False, capture_output=True, timeout=60)
        except (OSError, subprocess.SubprocessError):
            pass
        try:
            from race_srv import server
        except ImportError as e:
            print("Mehrspieler aus:", e, flush=True)
            return
        self.secret = secrets.token_hex(32)
        from race_srv import auth
        auth.call = lambda cmd, timeout=3.0, **p: asyncio.run_coroutine_threadsafe(self._internal(cmd, p), self.loop).result(5)
        from fx import race_db
        from race_srv import results
        self.locked, self.lock = os.environ.get("RACE_DEV_SHOP") == "1", threading.RLock()
        self.db = sqlite3.connect(":memory:", check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.db.executescript(results.SCHEMA)
        race_db.init_schema(self.db)
        self.items = os.environ.get("RACE_DEV_ITEMS") == "1"      # Hilfen von Zuschauern: RACE_DEV_ITEMS=1, sonst in der Lobby einschalten
        self.srv = server.RaceServer(secret=self.secret, record=self._save, tops=self._tops, items=lambda t: self.items)
        with socket.socket() as p:
            p.bind(("127.0.0.1", 0)); port = p.getsockname()[1]
        self.loop = asyncio.new_event_loop()
        threading.Thread(target=lambda: self.loop.run_until_complete(server.run(self.srv, "127.0.0.1", port, lambda: setattr(self, "port", port))), daemon=True).start()

    # Testfahrer heißen dev-…; gespeichert wird wie im echten Dienst nur unter Zahlen
    @staticmethod
    def _num(uid):
        return uid if uid.isdigit() else str(int(hashlib.sha1(uid.encode()).hexdigest()[:12], 16))

    def _save(self, tenant, res):
        from race_srv import results
        with self.lock:
            results.save(self.db, tenant, dict(res, list=[dict(r, uid=self._num(r["uid"])) if r["human"] else r for r in res["list"]]))

    def _garage(self, uid):
        from race_srv import shop
        with self.lock:
            return shop.owned(self.db, 0, self._num(uid)) if self.locked else None

    def shop(self, q, base, body=None):
        from race_srv import auth, shop, track
        uid, data, st = q.get("id", ""), track.load(), None
        with self.lock:
            if body and body.get("car") in data.cars:
                st = shop.buy(self.db, data, 0, self._num(uid), body["car"])[0]
            out = shop.view(self.db, data, 0, self._num(uid))
        if st == "ok" and self.locked:
            auth.call("garage", tenant=0, id=uid, garage=",".join(c["id"] for c in out["cars"] if c["owned"]))
        return dict(out, ok=st in (None, "ok"), status=st)

    def _tops(self, tenant, track, cls):
        from race_srv import results
        with self.lock:
            return results.tops_and_drivers(self.db, tenant, track, cls)

    def solo(self, b):
        from race_srv import results, track
        with self.lock:
            cls = track.load().cars[b["car"]]["cls"]
            if b.get("cut"):
                return {"ok": True, "cut": bool(results.beats(results.tops(self.db, 0, b["track"], cls, True), b["time"]))}
            return dict(results.solo(self.db, 0, "1", "Test driver", b["track"], cls, b["car"], b["time"]), ok=True)

    def records(self, q, base):
        from race_srv import results, track
        with self.lock:
            if q.get("table"):
                l = [dict(r, name=r["display"]) for r in results.ranks(self.db, 0, q["table"], 20)]
                return {"ok": True, "table": q["table"], "list": l, "mine": None}
            b = results.board(self.db, 0, q.get("track") or "forest", q.get("cls"), q.get("car"), alone=q.get("solo") == "1")
        row = lambda r: {"name": r["display"], "car_name": track.load().cars[r["car"]]["name"], "time": r["best_s"], "at": r["at"]}
        return {"ok": True, "drivers": [row(r) for r in b["drivers"]], "cars": [row(r) for r in b["cars"]], "mine": None}

    async def _room(self, uid):
        r = self.srv.hub.of_tenant(0) or self._open()
        host = next((m for m in r.members.values() if m.host and (m.online or m.hold)), None)
        return r.info(), host is None or host.id == uid

    def _open(self):
        r = self.srv.hub.open(0, self.srv.clock(), self.CODE)[0]
        r.items, r.queue = self.items, self.srv.stash.setdefault(0, [])
        return r

    async def _internal(self, cmd, p):
        if cmd == "open" and not self.srv.hub.of_tenant(0):      # auch per Chat geöffnet heißt der Testraum immer gleich
            self._open()
            cmd = "set"
        return self.srv.internal(cmd, {k: str(v) for k, v in p.items() if v is not None})

    # Wie /s/<token>/api/race/live und /s/<token>/api/race/gp in app/views_race_net.py, nur ohne Anmeldung
    def live(self, q, base):
        from race_srv import auth
        now = auth.call("status", tenant=0)
        if not now.get("ok"):
            return {"ok": True, "open": False}
        c = now["room"]["code"]
        return {"ok": True, "open": True, "code": c, "url": base + "/?room=" + c, "ws": "/race-ws/" + c, "ticket": auth.make_ticket(0, c, {"id": "view"}, "view", [], self.secret)}

    def gp(self, q, base):
        from race_srv import auth, chat, track
        cmd, o, err = chat.parse(q.get("q"))
        if err:
            return {"ok": False, "say": err}
        url = lambda c: base + "/?room=" + c
        if cmd in ("join", "leave"):
            u = q.get("id", "")
            who = {"id": u, "name": q.get("user") or u} if u.startswith("dev-") else chat.user(u, q.get("user"))
            return chat.seat(cmd, 0, url, who, self._garage if self.locked else lambda uid: list(track.load().cars), False, o.get("q"), track.load())      # niemand ist hier Streamer: sonst zählte keiner als Zuschauer
        if cmd in chat.PURSE:
            who = chat.user(self._num(q["id"]) if q.get("id") else None, q.get("user"))
            now = auth.call("status", tenant=0)
            with self.lock:
                out = chat.purse(cmd, self.db, 0, track.load(), who, o.get("q"), None, now["room"]["settings"]["cls"] if now.get("ok") else None)
            if out.pop("garage", None) and self.locked:
                auth.call("garage", tenant=0, id=q["id"], garage=",".join(self._garage(q["id"])))
            return out
        return chat.run(cmd, 0, url, **o)

    def gift(self, q, base):      # /api/race/gift?kind=bits&amount=25&user=Anna&text=boost+@Rossi
        from race_srv import gifts
        return gifts.take(0, q)

    def ticket(self, q):
        from race_srv import auth
        uid = q.get("id", "")
        uid = "dev-" + (uid if re.fullmatch(r"[a-z0-9]{6,20}", uid) else secrets.token_hex(6))
        name = "".join(c for c in q.get("name", "") if c.isprintable()).strip()[:24] or "Driver " + uid[-3:]
        info, host = asyncio.run_coroutine_threadsafe(self._room(uid), self.loop).result(5)
        lock = self.locked and not host
        if lock:
            from fx import race_db
            with self.lock:
                if not self.db.execute("SELECT 1 FROM fx_race_wallet WHERE user_id = ?", (self._num(uid),)).fetchone():
                    race_db.add_coins(self.db, 0, self._num(uid), name, 1000)
        return {"ok": True, "test": True, "shop": "net/shop?id=" + uid if lock else None, "code": info["code"], "ws": "/race-ws/" + info["code"], "room": info, "user": {"id": uid, "name": name},
                "ticket": auth.make_ticket(0, info["code"], {"id": uid, "display": name}, "host" if host else "viewer", self._garage(uid) if lock else None, self.secret)}


class H(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def translate_path(self, path):
        path = path.split("?")[0].split("#")[0]
        path = path[7:] if path.startswith("/race/a/") else path      # Adressen wie in der Webanwendung
        for pre, folder, ext in MAP:
            if path.startswith(pre):
                rel = path[len(pre):] or "index.html"
                base = os.path.join(ROOT, folder)
                full = os.path.realpath(base + rel)
                top = os.path.realpath(os.path.dirname(base))
                if full.startswith(top + os.sep) and (ext is None or full.endswith(ext)) and os.path.isfile(full):
                    return full
                break
        return os.path.join(ROOT, "race", "nicht-da")

    # http aus dem Netz → https auf demselben Port
    def moved(self):
        host = (self.headers.get("Host") or "").strip()
        if isinstance(self.connection, ssl.SSLSocket) or not host or host.split(":")[0] in ("localhost", "127.0.0.1"):
            return False
        if any(c not in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-:[]" for c in host):
            return False
        self.send_response(307); self.send_header("Location", "https://" + host + self.path); self.send_header("Content-Length", "0"); self.end_headers()
        return True

    def do_GET(self):
        u = urllib.parse.urlsplit(self.path)
        if u.path.startswith("/race-ws/") and "websocket" in (self.headers.get("Upgrade") or "").lower():
            self.tunnel()
        elif self.moved():
            pass
        elif u.path == "/net/notes":
            from race_srv import notes
            self._notes(notes.load(ROOT))
        elif u.path == "/net/ads" or u.path.startswith("/net/ads/"):      # Reklametafeln; hier immer bundesweit, mit ?at=52.5,13.5 wie aus dieser Gegend
            from race_srv import billboards
            at = urllib.parse.parse_qs(u.query).get("at")
            p = billboards.picture(u.path[9:]) if u.path != "/net/ads" else ("application/json", json.dumps({"ok": True, "near": bool(at), "list": billboards.pick(8, tuple(map(float, at[0].split(","))) if at else None)}).encode())
            b = p[1] if p else b""
            self.send_response(200 if p else 404); self.send_header("Content-Type", p[0] if p else "text/plain"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
        elif u.path in ("/net/ticket", "/net/shop", "/net/records", "/api/race/live", "/api/race/gp", "/api/race/gift"):
            net, q, base = self.server.net, dict(urllib.parse.parse_qsl(u.query)), "http://" + (self.headers.get("Host") or "localhost")
            ok = net.port is not None
            b = json.dumps((net.ticket(q) if u.path == "/net/ticket" else getattr(net, u.path.rsplit("/", 1)[1])(q, base)) if ok else {"ok": False, "error": "multiplayer is off"}).encode()
            self.send_response(200 if ok else 404); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
        else:
            super().do_GET()

    # WebSocket an den Dienst im selben Prozess durchreichen
    def tunnel(self):
        self.close_connection = True
        if self.server.net.port is None:
            self.send_error(404); return
        a, b = self.connection, socket.create_connection(("127.0.0.1", self.server.net.port), 5)
        try:
            for s in (a, b):
                s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1); s.settimeout(30)
            b.sendall((self.requestline + "\r\n" + "".join("%s: %s\r\n" % h for h in self.headers.items()) + "\r\n").encode("latin-1"))
            while True:
                ready = [a] if isinstance(a, ssl.SSLSocket) and a.pending() else select.select([a, b], [], [], 90)[0]
                if not ready:
                    break
                for s in ready:
                    d = s.recv(65536)
                    if not d:
                        return
                    (b if s is a else a).sendall(d)
        except (OSError, ValueError):
            pass
        finally:
            b.close()

    def _notes(self, d):
        b = json.dumps({"ok": d is not None, "notes": d}).encode()
        self.send_response(400 if d is None else 200); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        u = urllib.parse.urlsplit(self.path)
        if u.path in ("/net/shop", "/net/records") and self.server.net.port is not None and 0 < n < 1024:
            try:
                d = json.loads(self.rfile.read(n))
                b = json.dumps(self.server.net.solo(d) if u.path == "/net/records" else self.server.net.shop(dict(urllib.parse.parse_qsl(u.query)), "", d)).encode()
                self.send_response(200); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
            except (ValueError, AttributeError, KeyError):
                self.send_response(400); self.send_header("Content-Length", "0"); self.end_headers()
            return
        if u.path in ("/net/places", "/net/ads") and 0 < n < 1024:      # Reklametafeln: Ortssuche und Termine von dort
            from race_srv import billboards, places
            try:
                d = json.loads(self.rfile.read(n))
                l = places.find(ROOT, d["q"], d.get("home") or "") if u.path == "/net/places" else billboards.around(8, tuple(round(float(x), 1) for x in d["at"]), places.zone(ROOT, *d["at"]))
                b = json.dumps({"ok": True, "list": l}).encode(); self.send_response(200); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
            except (ValueError, TypeError, KeyError):
                self.send_response(400); self.send_header("Content-Length", "0"); self.end_headers()
            return
        if u.path == "/net/notes" and 0 < n < 8192:
            from race_srv import notes
            try:
                b = json.loads(self.rfile.read(n))
                d = notes.save(ROOT, b.get("car"), b.get("text"))
            except (ValueError, AttributeError):
                d = None
            self._notes(d)
            return
        f = os.path.join(ROOT, "data/race/perf.jsonl")
        if self.path != "/perf" or not 0 < n < 8192 or (os.path.exists(f) and os.path.getsize(f) > 1 << 20):
            self.send_response(400); self.send_header("Content-Length", "0"); self.end_headers(); return
        try:
            d = json.loads(self.rfile.read(n))
            with open(f, "a", encoding="utf-8") as h:
                h.write(json.dumps({"t": int(time.time()), "d": d}, ensure_ascii=False) + "\n")
            self.send_response(204)
        except ValueError:
            self.send_response(400)
        self.send_header("Content-Length", "0"); self.end_headers()

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *a):
        pass


def cert():
    d = os.path.join(ROOT, "data/race"); c, k = os.path.join(d, "dev-cert.pem"), os.path.join(d, "dev-key.pem")
    if not (os.path.isfile(c) and os.path.isfile(k)):
        u = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            u.connect(("192.0.2.1", 9)); ip = u.getsockname()[0]      # sendet nichts, liefert nur die eigene Adresse
        except OSError:
            ip = "127.0.0.1"
        finally:
            u.close()
        old = os.umask(0o077)
        try:
            subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "800", "-subj", "/CN=race-dev", "-addext",
                            f"subjectAltName=DNS:localhost,IP:127.0.0.1,IP:{ip}", "-keyout", k, "-out", c], check=True, capture_output=True)
        finally:
            os.umask(old)
    x = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); x.load_cert_chain(c, k)
    return x


class S(http.server.ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 64

    # läuft im Thread der Verbindung: ein hängender Handschlag hält niemanden auf
    def finish_request(self, request, client_address):
        request.settimeout(60)
        if request.recv(1, socket.MSG_PEEK) == b"\x16":
            request = self.tls.wrap_socket(request, server_side=True)
            try:
                super().finish_request(request, client_address)
            finally:
                try:
                    request.close()
                except OSError:
                    pass
            return
        super().finish_request(request, client_address)

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], (OSError, ssl.SSLError)):
            super().handle_error(request, client_address)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8099
    srv = S(("0.0.0.0", port), H); srv.tls = cert(); srv.net = Net(); srv.serve_forever()

#!/usr/bin/env python3
"""Race (Prototyp) – kleiner Server nur zum Ausprobieren im eigenen Netz.

    python3 scripts/race_dev.py [Port]        → https://<Rechner>:8099/

Derselbe Port nimmt http und https an. Aus dem Netz wird http auf https umgeleitet: Chrome gibt den berechneten
Motorklang (AudioWorklet) nur auf sicheren Seiten frei. Das Zertifikat ist selbst ausgestellt (data/race/dev-*.pem),
der Browser warnt deshalb einmal. localhost geht auch ohne https.
Gibt ausschließlich frei: race/ (Seite), data/race/*.glb (Modelle), assets/textures|sounds und die Klang-Skripte.
Schreiben kann die Seite nur /perf (Bildraten-Protokoll, data/race/perf.jsonl, höchstens 1 MB).

Mehrspieler zum Ausprobieren: Testraum TESTME ohne Anmeldung, auch von anderen Rechnern im Netz (zweites Fenster = zweiter
Fahrer; wer zuerst kommt, ist Host). Der Dienst (race_srv/) läuft dafür in diesem Prozess auf 127.0.0.1 mit einem Schlüssel, den
es nur hier gibt; /race-ws/ wird dorthin durchgereicht. Im echten Dienst (race_ws.py) gibt es weder Testraum noch /net/ticket.
"""
import asyncio, http.server, json, os, re, secrets, select, socket, ssl, subprocess, sys, threading, time, urllib.parse
ROOT = os.path.realpath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, ROOT)
MAP = [("/models/", "data/race/", (".glb",)), ("/assets/textures/", "assets/textures/", (".jpg", ".png", ".webp", ".hdr")),
       ("/assets/sounds/", "assets/sounds/", (".mp3", ".ogg", ".json", ".m4a", ".wav", ".webm", ".opus")), ("/js/car-", "js/car-", (".js",)), ("/js/rubber-duck", "js/rubber-duck", (".js",)), ("/", "race/", None)]
TYPES = {".js": "text/javascript", ".wasm": "application/wasm", ".glb": "model/gltf-binary", ".hdr": "application/octet-stream", ".webp": "image/webp"}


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
        self.srv = server.RaceServer(secret=self.secret)
        with socket.socket() as p:
            p.bind(("127.0.0.1", 0)); port = p.getsockname()[1]
        self.loop = asyncio.new_event_loop()
        threading.Thread(target=lambda: self.loop.run_until_complete(server.run(self.srv, "127.0.0.1", port, lambda: setattr(self, "port", port))), daemon=True).start()

    async def _room(self, uid):
        r = self.srv.hub.get(self.CODE) or self.srv.hub.open(0, self.srv.clock(), self.CODE)[0]
        host = next((m for m in r.members.values() if m.host and m.online), None)
        return r.info(), host is None or host.id == uid

    def ticket(self, q):
        from race_srv import auth
        uid = q.get("id", "")
        uid = "dev-" + (uid if re.fullmatch(r"[a-z0-9]{6,20}", uid) else secrets.token_hex(6))
        name = "".join(c for c in q.get("name", "") if c.isprintable()).strip()[:24] or "Driver " + uid[-3:]
        info, host = asyncio.run_coroutine_threadsafe(self._room(uid), self.loop).result(5)
        return {"ok": True, "test": True, "code": self.CODE, "ws": "/race-ws/" + self.CODE, "room": info, "user": {"id": uid, "name": name},
                "ticket": auth.make_ticket(0, self.CODE, {"id": uid, "display": name}, "host" if host else "viewer", None, self.secret)}


class H(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def translate_path(self, path):
        path = path.split("?")[0].split("#")[0]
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
        elif u.path == "/net/ticket":
            ok = self.server.net.port is not None
            b = json.dumps(self.server.net.ticket(dict(urllib.parse.parse_qsl(u.query))) if ok else {"ok": False, "error": "multiplayer is off"}).encode()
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

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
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

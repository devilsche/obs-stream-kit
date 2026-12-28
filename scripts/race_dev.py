#!/usr/bin/env python3
"""Race (Prototyp) – kleiner Server nur zum Ausprobieren im eigenen Netz.

    python3 scripts/race_dev.py [Port]        → https://<Rechner>:8099/

Derselbe Port nimmt http und https an. Aus dem Netz wird http auf https umgeleitet: Chrome gibt den berechneten
Motorklang (AudioWorklet) nur auf sicheren Seiten frei. Das Zertifikat ist selbst ausgestellt (data/race/dev-*.pem),
der Browser warnt deshalb einmal. localhost geht auch ohne https.
Gibt ausschließlich frei: race/ (Seite), data/race/*.glb (Modelle), assets/textures|sounds und die Klang-Skripte.
Schreiben kann die Seite nur /perf (Bildraten-Protokoll, data/race/perf.jsonl, höchstens 1 MB).
"""
import http.server, json, os, socket, ssl, subprocess, sys, time
ROOT = os.path.realpath(os.path.join(os.path.dirname(__file__), ".."))
MAP = [("/models/", "data/race/", (".glb",)), ("/assets/textures/", "assets/textures/", (".jpg", ".png", ".webp", ".hdr")),
       ("/assets/sounds/", "assets/sounds/", (".mp3", ".ogg", ".json", ".m4a", ".wav", ".webm", ".opus")), ("/js/car-", "js/car-", (".js",)), ("/", "race/", None)]
TYPES = {".js": "text/javascript", ".wasm": "application/wasm", ".glb": "model/gltf-binary", ".hdr": "application/octet-stream", ".webp": "image/webp"}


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
        if not self.moved():
            super().do_GET()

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
    srv = S(("0.0.0.0", port), H); srv.tls = cert(); srv.serve_forever()

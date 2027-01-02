#!/usr/bin/env python3
"""Einstiegs-Prüfstand (bench/) – lokaler Server, nur für diesen Rechner.

    python3 scripts/bench_dev.py [Port]        → http://127.0.0.1:8094/

Figur und Autos kommen aus dem Spiel Pilot (Ordner neben diesem Repo, anders: PILOT_DIR=…), dort wird nur gelesen.
Was auf der Seite gespeichert wird, liegt in bench/plans/<auto>.json (Format: docs/bench.md).
"""
import http.server, json, os, re, sys
ROOT = os.path.realpath(os.path.join(os.path.dirname(__file__), ".."))
PILOT = os.path.realpath(os.environ.get("PILOT_DIR") or os.path.join(ROOT, "..", "pilot"))
CARS = ("uaz", "2cv", "clio", "hy", "daily")
TYPES = {".js": "text/javascript", ".css": "text/css", ".html": "text/html; charset=utf-8", ".glb": "model/gltf-binary", ".woff2": "font/woff2"}


def shape(car):
    """Abschnitt [shape] aus Pilots config/vehicles/<auto>.ini: Name → Zahlen"""
    out, on = {}, False
    with open(os.path.join(PILOT, "config/vehicles", car + ".ini"), encoding="utf-8") as f:
        for line in f:
            line = line.split(";")[0].strip()
            if line.startswith("["):
                on = line == "[shape]"
            elif on and "=" in line:
                k, v = line.split("=", 1)
                out[k.strip()] = [float(x) for x in v.split()]
    return out


class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, body, kind="application/json", status=200):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(body)

    def _plan(self, car):
        return os.path.join(ROOT, "bench/plans", car + ".json")

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/cars":
            return self._send(json.dumps({c: shape(c) for c in CARS}).encode())
        m = re.fullmatch(r"/plans/(\w+)", path)
        if m and m[1] in CARS:
            p = self._plan(m[1])
            return self._send(open(p, "rb").read() if os.path.exists(p) else b"{}")
        m = re.fullmatch(r"/models/(\w+)\.glb", path)
        if m and m[1] in CARS:
            file = os.path.join(PILOT, "assets/vehicles", m[1] + ".glb")
        elif path == "/models/pilot.glb":
            file = os.path.join(PILOT, "assets/characters/pilot.glb")
        else:
            base = "race/vendor" if path.startswith("/vendor/") else "bench"
            file = os.path.realpath(os.path.join(ROOT, base, path[8:] if base != "bench" else path.lstrip("/") or "index.html"))
            if path == "/assets/dm-sans.woff2":
                file = os.path.join(ROOT, "race/assets/dm-sans.woff2")
            elif not file.startswith(os.path.join(ROOT, base) + os.sep):
                file = ""
        kind = TYPES.get(os.path.splitext(file)[1])
        if not kind or not os.path.isfile(file):
            return self._send(b"{}", status=404)
        with open(file, "rb") as f:
            self._send(f.read(), kind)

    def do_POST(self):
        m, n = re.fullmatch(r"/plans/(\w+)", self.path), int(self.headers.get("Content-Length") or 0)
        # nur diese Seite selbst darf speichern
        if not m or m[1] not in CARS or not 0 < n < 2_000_000 or self.headers.get("Origin") != "http://" + self.headers.get("Host", ""):
            return self._send(b'{"ok": false}', status=400)
        try:
            data = json.loads(self.rfile.read(n))
            assert isinstance(data, dict) and data.get("car") == m[1]
        except (ValueError, AssertionError):
            return self._send(b'{"ok": false}', status=400)
        tmp = self._plan(m[1]) + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            f.write(re.sub(r"\[\s+([-\d.,\s]+?)\s+\]", lambda k: "[" + re.sub(r"\s+", " ", k[1]) + "]", json.dumps(data, indent=1, ensure_ascii=False)) + "\n")
        os.replace(tmp, self._plan(m[1]))
        self._send(b'{"ok": true}')


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8094
    print("http://127.0.0.1:%d/" % port, flush=True)
    http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()

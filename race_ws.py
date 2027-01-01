#!/usr/bin/env python3
"""Race Mehrspieler: WebSocket-Dienst (obs-race, nur 127.0.0.1:9012). Logik in race_srv/, Ergebnisse in race_gp_result.

systemd: docs/race-systemd.service.example · nginx: location /race-ws/ → 127.0.0.1:9012 (docs/race-nginx.conf.example)

  ws  /race-ws/<code>        erste Nachricht {"t": "hello", "ticket": …} (race_srv/auth.py)
  GET /internal/<cmd>?…      nur für Flask, Header X-Race-Key: open/set (tenant, cls, track, laps, damage, level, fill) ·
                             start · status · close (tenant) · room (code) · join (tenant, id, name, garage, car, sub) · leave (tenant, id): Plätze per Chat · garage (tenant, id, garage): nach einem Kauf · gift (tenant, kind, w, by, to, n): Hilfe eines Zuschauers (race_srv/gifts.py)

Tickets mit Rolle „view“ (OBS-Quelle effects/race-live.html) hören alles mit, was an alle geht, und dürfen nur ping schicken. Mit hello {drive: true} sind sie
die Reserve für KI-Autos: loaded, Fahrzustände, bump und dent gelten dann für Autos, die ihnen der Raum zugeteilt hat.

Client → Server (JSON): join {car, color, who, outfit, stick} · leave · ready {on} · loaded {race_id} · claim (Auto von der KI zurück) ·
  quit (KI fährt weiter) · use {gift?} · shield {slot} · bump {from, to, v, nx, ny, nz, x, y, z, ts} · dent {slot, d, dmg} · ping {c, rtt};
  nur der Host: set {…} · start {force} · lobby. Fahrzustände binär (race_srv/wire.py), 30 Hz, bei Kontakt sofort.
Server → Client: welcome {id, host, code, now, garage} · lobby {phase, settings, list} · joined {ok, msg} · denied {msg} · race {race_id, phase,
  start_at, laps, track, damage, cls, cars, own} · go {start_at} · own {list: [[slot, uid des Rechners, KI?], …]} · lap {slot, lap, time, ok, rec?: track|class, cut?,
  finish?} · results {list} · bump · dent · pong {c, s} · pings {list} · garage {list} · closed {msg} · error {msg}. Binär: geprüfte Zustände der anderen.
"""
import asyncio
import logging
import sys

from race_srv import prefs, results
from race_srv.server import RaceServer, run

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    logging.getLogger("websockets").setLevel(logging.WARNING)      # sonst eine Zeile je Anfrage aus Flask
    asyncio.run(run(RaceServer(record=results.record, tops=results.load_tops, items=lambda t: prefs.load(t)["items"]), "127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 9012))

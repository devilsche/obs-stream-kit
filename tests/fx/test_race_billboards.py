"""Race: Reklametafeln – Auswahl der Termine (race_srv/billboards.py), grober Ort (race_srv/geo.py) und die Adressen dazu. Ohne Netz."""
import ipaddress
import struct
from datetime import datetime, timedelta, timezone

import pytest

from race_srv import billboards as b, geo
from tests.fx.test_race_net_views import app_with, config, sign_in


def event(n, days=2, **k):
    at = datetime.now(timezone.utc) + timedelta(days=days)
    return {"id": "evt_%08x" % n, "name": "Show %d" % n, "date_time": at.isoformat().replace("+00:00", "Z"), "category": "concert", "location": "Halle, Weg 1, 10963 Berlin, Germany",
            "hero_url": b.HOST + "/events/%d/hero.webp" % n, **k}


@pytest.fixture(autouse=True)
def fresh(monkeypatch):
    for d in (b._pools, b._pics, b._known):
        d.clear()
    geo._open.clear()


def test_only_soon_with_picture_and_fitting_kind(monkeypatch):
    rows = [event(1), event(2, days=-1), event(3, days=20), event(4, category="party"), event(5, hero_url=None), event(6, hero_url="https://evil.example/x.webp"), event(7, id="../x"), event(8, name="Show 1"), "x"]
    monkeypatch.setattr(b, "_ask", lambda path, **q: rows)
    got = b.pick(8)
    assert [e["id"] for e in got] == ["evt_00000001"] and got[0]["town"] == "Berlin"


def test_near_events_first_then_filled_up(monkeypatch):
    seen = []

    def ask(path, **q):
        seen.append((path, q))
        return [event(1), event(2)] if path else [event(n) for n in range(1, 30)]
    monkeypatch.setattr(b, "_ask", ask)
    ids = [e["id"] for e in b.pick(8, (52.5, 13.5))]
    assert len(set(ids)) == 8 and set(ids[:2]) == {"evt_00000001", "evt_00000002"}
    assert all(q["lat"] == 52.5 and q["lng"] == 13.5 for p, q in seen if p)
    n = len(seen)
    b.pick(8, (52.5, 13.5))
    assert len(seen) == n      # Vorrat, keine neue Anfrage


def test_no_answer_gives_an_empty_list(monkeypatch):
    def down(*a, **k):
        raise b.requests.ConnectionError()
    monkeypatch.setattr(b, "_ask", down)
    assert b.pick(8) == [] and b.picture("evt_00000001") is None


@pytest.mark.parametrize("text,town", [("Tempodrom, 10963 Berlin", "Berlin"), ("Bar, Weg 31, Mitte, 10247 Berlin, Germany", "Berlin"), ("Haus, 06108 Halle (Saale)", "Halle (Saale)"), ("Irgendwo", "Irgendwo"), (None, "")])
def test_town(text, town):
    assert b.town(text) == town


def mmdb(path, ip, lat, lng):
    """Kleinste Datenbank: ein einziger IPv4-Eintrag im IPv6-Baum, 24 Bit je Verweis."""
    def s(t):
        return bytes([0x40 | len(t)]) + t.encode()

    def num(n):
        return b"\xc2" + struct.pack(">H", n)
    bits, tree = b"\0" * 12 + ipaddress.ip_address(ip).packed, b""
    for i in range(128):
        pair = [128, 128]
        pair[bits[i >> 3] >> (7 - (i & 7)) & 1] = i + 1 if i < 127 else 128 + 16
        tree += b"".join(x.to_bytes(3, "big") for x in pair)
    data = b"\xe1" + s("location") + b"\xe2" + s("latitude") + b"\x68" + struct.pack(">d", lat) + s("longitude") + b"\x68" + struct.pack(">d", lng)
    path.parent.mkdir(parents=True)
    path.write_bytes(tree + b"\0" * 16 + data + geo._MARK + b"\xe3" + s("node_count") + num(128) + s("record_size") + num(24) + s("ip_version") + num(6))


def test_place_is_rounded_and_only_for_public_addresses(tmp_path):
    assert geo.place(str(tmp_path), "8.8.8.8") is None      # ohne Datei kein Ort
    mmdb(tmp_path / "data" / "geo" / "city.mmdb", "8.8.8.8", 52.43, 13.21)
    assert geo.place(str(tmp_path), "8.8.8.8") == (52.5, 13.0) == geo.place(str(tmp_path), "::ffff:8.8.8.8")
    assert [geo.place(str(tmp_path), a) for a in ("8.8.4.4", "127.0.0.1", "192.168.1.2", "", None, "x")] == [None] * 6


def test_near_only_for_viewers_never_for_the_streamer(monkeypatch):
    from app import views_race_net as v
    client, asked = app_with(monkeypatch).test_client(), []
    monkeypatch.setattr(geo, "place", lambda root, ip: (50.0, 8.5))
    monkeypatch.setattr(b, "pick", lambda n, spot: asked.append(spot) or [])
    client.get("/race/a/net/ads?near=1")      # OBS-Übertragung: niemand angemeldet
    assert "ads" not in config(client.get("/race/abcdef/"))
    sign_in(client, "5")
    assert config(client.get("/race/abcdef/"))["ads"].endswith("/race/a/net/ads?near=1")
    assert client.get("/race/a/net/ads").get_json()["near"] is False
    r = client.get("/race/a/net/ads?near=1")
    assert r.headers["Cache-Control"] == "no-store" and r.get_json()["near"] is True      # Seite nennt dann DB-IP
    monkeypatch.setattr(v, "_streamer", lambda: {"tenant_id": 7})
    assert client.get("/race/a/net/ads?near=1").get_json()["near"] is False
    assert asked == [None, None, (50.0, 8.5), None] and "ads" not in config(client.get("/race/abcdef/"))
    assert client.get("/race/a/net/ads/evt_0000ffff").status_code == 404

"""Grober Ort zu einer IP aus einer lokalen Datenbank im MMDB-Format (DB-IP City Lite, CC BY 4.0), ohne Anfrage nach außen.
Datei: data/geo/city.mmdb (scripts/fetch_geo.sh). Fehlt sie, gibt es keinen Ort. IPs werden weder gespeichert noch protokolliert."""
import ipaddress
import mmap
import os
import struct
import threading

FILE = os.path.join("data", "geo", "city.mmdb")
_MARK = b"\xab\xcd\xefMaxMind.com"
_lock, _open = threading.Lock(), {}


class Reader:
    """Liest genau das, was hier gebraucht wird: Suchbaum und Datenteil einer MMDB-Datei."""

    def __init__(self, path):
        with open(path, "rb") as f:
            self.m = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
        at = self.m.rfind(_MARK)
        if at < 0:
            raise ValueError("not an MMDB file")
        self.base = at + len(_MARK)
        meta = self._value(self.base)[0]
        self.nodes, self.bits, self.v6 = meta["node_count"], meta["record_size"], meta["ip_version"] == 6
        if self.bits not in (24, 28, 32):
            raise ValueError("unknown record size")
        self.tree = self.nodes * self.bits // 4
        self.base = self.tree + 16

    def _child(self, node, right):
        m, p = self.m, node * self.bits // 4
        if self.bits == 28:
            return ((m[p + 3] & 0x0F) << 24 | int.from_bytes(m[p + 4:p + 7], "big")) if right else ((m[p + 3] >> 4) << 24 | int.from_bytes(m[p:p + 3], "big"))
        n = self.bits // 8
        return int.from_bytes(m[p + n * right:p + n * (right + 1)], "big")

    def _value(self, p):
        m, c = self.m, self.m[p]
        kind, p = c >> 5, p + 1
        if kind == 1:      # Verweis
            s, x = c >> 3 & 3, c & 7
            n = s + 1
            raw = int.from_bytes(m[p:p + n], "big")
            return self._value(self.base + (raw if s == 3 else (x << 8 * n | raw) + (0, 2048, 526336)[s]))[0], p + n
        if kind == 0:
            kind, p = 7 + m[p], p + 1
        n = c & 31
        if n > 28:
            k = n - 28
            n, p = int.from_bytes(m[p:p + k], "big") + (29, 285, 65821)[k - 1], p + k
        if kind == 7:
            d = {}
            for _ in range(n):
                k, p = self._value(p)
                d[k], p = self._value(p)
            return d, p
        if kind == 11:
            a = []
            for _ in range(n):
                v, p = self._value(p)
                a.append(v)
            return a, p
        if kind == 14:
            return bool(n), p
        raw = m[p:p + n]
        if kind == 2:
            return raw.decode("utf-8", "replace"), p + n
        if kind in (3, 15):
            return struct.unpack(">d" if kind == 3 else ">f", raw)[0], p + n
        return int.from_bytes(raw, "big", signed=kind == 8), p + n

    def get(self, ip):
        raw, node = ip.packed, 0
        if ip.version == 4 and self.v6:
            raw = b"\0" * 12 + raw
        elif ip.version == 6 and not self.v6:
            return None
        for i in range(len(raw) * 8):
            node = self._child(node, raw[i >> 3] >> (7 - (i & 7)) & 1)
            if node >= self.nodes:
                break
        return self._value(node - self.nodes + self.tree)[0] if node > self.nodes else None


def _reader(root):
    path = os.path.join(root, FILE)
    try:
        at = os.stat(path).st_mtime_ns
    except OSError:
        return None
    with _lock:
        if _open.get("key") != (path, at):
            try:
                _open.update(key=(path, at), r=Reader(path))
            except (OSError, ValueError, KeyError, IndexError):
                _open.update(key=(path, at), r=None)
        return _open["r"]


def place(root, addr):
    """→ (Breite, Länge), auf halbe Grad gerundet (rund 50 km), oder None."""
    try:
        ip = ipaddress.ip_address((addr or "").strip())
    except ValueError:
        return None
    ip = getattr(ip, "ipv4_mapped", None) or ip
    r = _reader(root) if ip.is_global else None
    try:
        loc = (r.get(ip) or {}).get("location") if r else None
        return (round(loc["latitude"] * 2) / 2, round(loc["longitude"] * 2) / 2) if loc else None
    except (KeyError, TypeError, IndexError, ValueError, struct.error):
        return None

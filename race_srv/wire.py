"""Race Mehrspieler: Binärformat der Fahrzustände (Gegenstück: race/js/net.js, REC).

Client → Server:  u8 1 · u8 Anzahl · f64 Zeit (Server-Uhr des Clients, zu der die Lage gilt) · Anzahl × 46 Byte
Server → Client:  u8 2 · u8 Anzahl · f64 Zeit · dieselben Datensätze (unverändert, aber geprüft)
Datensatz: slot, Merker (0–1 Zähler „zurückgesetzt“, 2 steht am Start, 3 Handbremse, 4 in der Luft, 5 Rückwärtsgang erlaubt,
6 Totalschaden), Lage x y z (m), Drehung (Quaternion · 32767), Geschwindigkeit (cm/s), Drehrate (mrad/s), Beschleunigung
längs/quer der Welt x, z (cm/s²), Radeinschlag, Lenkeingabe, Gas, Bremse, Drehzahl, Gang, Schaden, verlorene Räder.
"""
import math
import struct

HEAD = struct.Struct("<BBd")
REC = struct.Struct("<BB3f4h3h3h2hbbBBBbBB")
C2S, S2C = 1, 2
MAX_CARS = 10
SIZE_MAX = HEAD.size + MAX_CARS * REC.size


class State:
    __slots__ = ("slot", "flags", "x", "y", "z", "vx", "vy", "vz", "raw")

    def __init__(self, raw):
        v = REC.unpack(raw)
        self.slot, self.flags, self.x, self.y, self.z = v[:5]
        self.vx, self.vy, self.vz = v[9] / 100, v[10] / 100, v[11] / 100
        self.raw = raw

    @property
    def resets(self):
        return self.flags & 3

    @property
    def speed(self):
        return math.sqrt(self.vx * self.vx + self.vy * self.vy + self.vz * self.vz)


def unpack(buf):
    """→ (Zeit, [State]) oder None bei jeder Unstimmigkeit in Länge, Zahl oder Werten."""
    if not HEAD.size + REC.size <= len(buf) <= SIZE_MAX:
        return None
    kind, n, ts = HEAD.unpack_from(buf)
    if kind != C2S or not 1 <= n <= MAX_CARS or len(buf) != HEAD.size + n * REC.size or not math.isfinite(ts):
        return None
    out, seen = [], set()
    for k in range(n):
        s = State(bytes(buf[HEAD.size + k * REC.size:HEAD.size + (k + 1) * REC.size]))
        if not (math.isfinite(s.x) and math.isfinite(s.y) and math.isfinite(s.z)) or max(abs(s.x), abs(s.y), abs(s.z)) > 1e5:
            return None
        if s.slot >= MAX_CARS or s.slot in seen:
            return None
        seen.add(s.slot)
        out.append(s)
    return ts, out


def pack(ts, raws):
    return HEAD.pack(S2C, len(raws), ts) + b"".join(raws)

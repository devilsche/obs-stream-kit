"""Umgebung und Schläge für das Rennspiel race/ aus echten Freesound-Aufnahmen schneiden (lokal, braucht ffmpeg + numpy).

Publikum (Raunen als Schleife, Aufschrei, Beifall), Wald, Druckluftbremse, Blechschlag für die Leitplanke. Nur CC0 / CC BY,
Quellen in race/CREDITS.md. Ergebnis: assets/sounds/race/*.mp3 + bank.json. Die übrigen Fahrgeräusche kommen aus
assets/sounds/drive/ (scripts/build_drive_sounds.py), Motoren, Reifenstapel und Randsteine werden berechnet.

Aufruf:  python3 scripts/build_race_sounds.py [Zwischenspeicher]
"""
import json
import os
import subprocess
import sys

import numpy as np

from build_drive_sounds import onset
from build_engine_sounds import ROOT, SR, cut, decode, encode, fade, fft_band, make_loop, norm_rms

OUT = os.path.join(ROOT, "assets", "sounds", "race")
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "data", "fx-sounds-src")
SOURCES = {746444: "746/746444_15939706", 704960: "704/704960_532364", 455659: "455/455659_612689", 636528: "636/636528_2061858",
           823069: "823/823069_843915", 803052: "803/803052_6951162", 177781: "177/177781_2035780"}
# (Quelle, Beginn s, Länge s, Hochpass, Tiefpass Hz)
LOOPS = {"crowd": (746444, 36.0, 26.0, 230, 7000), "stand": (704960, 21.0, 11.5, 300, 7000), "clap": (455659, 0.3, 11.0, 300, 9000),
         "forest": (636528, 24.0, 30.0, 180, 11000)}
SHOTS = {"cheer": [(704960, 12.4, 6.2, 300), (455659, 0.0, 5.5, 300)],
         "air": [(823069, 2.32, 0.5, 700), (823069, 4.02, 1.0, 700), (803052, 0.45, 1.5, 900)],
         "rail": [(177781, 4.3, 1.5, 120), (177781, 18.6, 1.6, 120), (177781, 27.0, 1.4, 120), (177781, 35.9, 1.3, 120), (177781, 74.55, 1.4, 120)]}


def fetch(sid):
    dst = os.path.join(CACHE, os.path.basename(SOURCES[sid]) + ".mp3")
    if not os.path.exists(dst):
        os.makedirs(CACHE, exist_ok=True)
        subprocess.run(["curl", "-sfL", "-m", "100", "-A", "Mozilla/5.0", "-o", dst, "https://cdn.freesound.org/previews/" + SOURCES[sid] + "-hq.mp3"], check=True)
    return dst


def flatten(y, sec=0.4):
    """Pegelschwankungen glätten, sonst pumpt die Schleife hörbar im Takt."""
    n = int(sec * SR)
    c = np.cumsum(np.pad(y ** 2, (n // 2 + 1, n - n // 2), mode="reflect"))
    e = np.sqrt((c[n:] - c[:-n])[:len(y)] / n + 1e-9)
    return y * np.clip(np.median(e) / e, 0.4, 2.5)


def main():
    audio = {sid: decode(fetch(sid), SR) for sid in SOURCES}
    bank = {"shots": {}, "loops": {}}
    for name, (sid, t0, dur, lo, hi) in LOOPS.items():
        y = flatten(fft_band(cut(audio[sid], t0, dur), SR, lo, hi))
        y, ls, le = make_loop(y, dur)
        encode(norm_rms(y, -20, -1), os.path.join(OUT, name + ".mp3"))
        bank["loops"][name] = {"f": name + ".mp3", "ls": round(ls, 4), "le": round(le, 4)}
    for kind, items in SHOTS.items():
        for k, (sid, t0, dur, lo) in enumerate(items):
            x = audio[sid]
            y = cut(x, t0 if kind == "cheer" else onset(x, t0) / SR, dur)
            y = fft_band(y, SR, lo, 0)
            y = fade(y, 0.35 if kind == "cheer" else 0.001, min(1.2, dur * 0.4))
            y = norm_rms(y, -20 if kind == "cheer" else -16, -1, ref=None if kind == "cheer" else y[: int(0.25 * SR)])
            name = "%s%d.mp3" % (kind, k + 1)
            encode(y, os.path.join(OUT, name))
            bank["shots"].setdefault(kind, []).append(name)
    with open(os.path.join(OUT, "bank.json"), "w", encoding="utf-8") as f:
        json.dump(bank, f, indent=1)
    print(json.dumps(bank))


if __name__ == "__main__":
    main()

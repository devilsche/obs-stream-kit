"""Fahrgeräusche für Car Drive aus echten Freesound-Aufnahmen schneiden (lokal ausführen, braucht ffmpeg + numpy).

Aufpralle (leicht/mittel/schwer), Glas, Reifenquietschen, Schrammen, Kies, Fahrtwind, Abrollen. Die HQ-Vorschauen (nur
CC0 / CC BY) landen in data/fx-sounds-src/, die fertigen Stücke mit bank.json und CREDITS.md in assets/sounds/drive/.
Einmal-Klänge beginnen genau am Einsatz (sonst käme der Schlag zu spät), Schleifen sind nahtlos überblendet.
Helfer: scripts/build_engine_sounds.py. Laufzeit: js/car-drive-sounds.js. Hören und beurteilen tut der Nutzer.

Aufruf:  python3 scripts/build_drive_sounds.py
"""
import json
import os

import numpy as np

from build_engine_sounds import PAD, ROOT, SR, cut, decode, encode, fade, fetch, fft_band, make_loop, norm_rms

OUT = os.path.join(ROOT, "assets", "sounds", "drive")
CACHE = os.path.join(ROOT, "data", "fx-sounds-src")

# id: (Vorschau-Pfad, Titel, Autor, Lizenz)
SOURCES = {
    446135: ("446/446135_758593", "Car Land/Hit", "JustInvoke", "CC BY"),
    151624: ("151/151624_71257", "Clank Car Crash Collision", "qubodup", "CC0"),
    329516: ("329/329516_424694", "Hood Impact", "LPA134", "CC0"),
    398111: ("398/398111_1776708", "sideswipe.wav", "toadpuppy", "CC BY"),
    135459: ("135/135459_1206321", "QUICK_SMASH_DEBRIS_001.wav", "JoelAudio", "CC BY"),
    237375: ("237/237375_1502374", "Car Crash", "squareal", "CC0"),
    675850: ("675/675850_2524442", "S37-27 Various side swipes and metallic crashes", "craigsmith", "CC0"),
    807438: ("807/807438_3797507", "car crash short 1", "Logicogonist", "CC0"),
    426021: ("426/426021_6842851", "Car Accident with Squeal and Crash", "HoBoTrails", "CC0"),
    592388: ("592/592388_11537497", "Car Crash (with Glass)", "magnuswaker", "CC0"),
    99960: ("99/99960_1386366", "Large Crash.wav", "CGEffex", "CC BY"),
    346299: ("346/346299_3038712", "Car Crash_EXT.wav", "PauliusI", "CC0"),
    806423: ("806/806423_13017680", "Car windshield crack", "Sanderboah", "CC0"),
    587928: ("587/587928_8805852", "BROKEN CAR WINDOW.wav", "thecommondanger", "CC0"),
    71739: ("71/71739_995351", "Chrysler LHS tire squeal 04", "audible-edge", "CC0"),
    71740: ("71/71740_995351", "Nissan Maxima burnout", "audible-edge", "CC0"),
    385939: ("385/385939_7097737", "S023_Metal_Rail_Scrape_Mono.wav", "Pól", "CC0"),
    170963: ("170/170963_2578041", "Metal Tool Drag.aif", "timgormly", "CC BY"),
    637162: ("637/637162_612689", "auto car driving on gravel ext deep bassy.flac", "kyles", "CC0"),
    439242: ("439/439242_6456158", "Car Strong Wind Noise.mp3", "FunWithSound", "CC0"),
    591079: ("591/591079_6411813", "Car rolling on asphalt .wav", "orlandorizo", "CC0"),
}
# Einmal-Klänge: (Quelle, ungefährer Einsatz s, Länge s)
SHOTS = {
    "light": [(446135, 0.0, 0.42), (151624, 0.0, 0.5), (329516, 0.2, 1.1), (398111, 1.65, 0.6)],
    "mid": [(135459, 0.0, 1.0), (237375, 0.35, 1.2), (675850, 38.1, 0.7), (675850, 40.1, 1.2), (807438, 0.0, 0.58)],
    "heavy": [(426021, 1.3, 1.9), (592388, 0.0, 2.1), (99960, 0.35, 2.4), (346299, 3.55, 2.4)],
    "glass": [(806423, 0.0, 0.7), (587928, 0.0, 1.1)],
}
# Schleifen: (Quelle, Beginn s, Länge s, Hochpass Hz) – Hochpass nimmt Motor- und Mikrofonbrummen heraus
LOOPS = {
    "skid1": (71739, 5.0, 7.5, 500), "skid2": (71740, 3.5, 1.9, 450),
    "scrape1": (170963, 0.6, 3.9, 200), "scrape2": (385939, 0.4, 3.4, 120),
    "gravel": (637162, 11.0, 9.0, 70), "wind": (439242, 60.0, 9.0, 70), "road": (591079, 58.0, 9.0, 50),
}


def onset(x, t0):
    """Erster steiler Anstieg ab t0 (innerhalb 0,5 s): 25 % der Spitze des Fensters."""
    a = int(t0 * SR)
    w = np.abs(x[a:a + SR // 2])
    return a + max(0, int(np.argmax(w > 0.25 * w.max())) - int(0.002 * SR))


def flatten(y):
    """Pegelschwankungen einer Schleife glätten (0,4-s-Hüllkurve), sonst pumpt sie hörbar im Takt."""
    n = int(0.4 * SR)
    e = np.sqrt(np.convolve(np.pad(y ** 2, n, mode="reflect"), np.ones(n) / n, "same")[n:-n] + 1e-9)
    return y * np.clip(np.median(e) / e, 0.4, 2.5)


def main():
    audio = {sid: decode(fetch(CACHE, sid, s[0] + "-hq.mp3"), SR) for sid, s in SOURCES.items()}
    bank = {"shots": {}, "loops": {}}
    for kind, items in SHOTS.items():
        for k, (sid, t0, dur) in enumerate(items):
            x = audio[sid]
            y = fft_band(cut(x, onset(x, t0) / SR, dur), SR, 35, 0)
            y = norm_rms(fade(y, 0.001, min(0.35, dur * 0.4)), -14, -1, ref=y[: int(0.25 * SR)])
            name = "%s%d.mp3" % (kind, k + 1)
            encode(y, os.path.join(OUT, name))
            bank["shots"].setdefault(kind, []).append(name)
    for name, (sid, t0, dur, hp) in LOOPS.items():
        y = flatten(fft_band(cut(audio[sid], t0, dur), SR, hp, 0))
        y, ls, le = make_loop(y, dur)
        encode(norm_rms(y, -18, -1), os.path.join(OUT, name + ".mp3"))
        bank["loops"][name] = {"f": name + ".mp3", "ls": round(ls, 4), "le": round(le, 4)}
    with open(os.path.join(OUT, "bank.json"), "w", encoding="utf-8") as f:
        json.dump(bank, f, indent=1)
    lines = ["# Drive sound credits", "", "Crash, tyre, scrape, gravel, wind and road sounds for Car Drive are cut from these Freesound recordings",
             "(built by `scripts/build_drive_sounds.py`). CC0 = public domain, CC BY = attribution required.", "",
             "| Recording | Author | Licence |", "|---|---|---|"]
    for sid, (_, title, user, lic) in SOURCES.items():
        lines.append("| [%s](https://freesound.org/s/%d/) | %s | %s |" % (title, sid, user, lic))
    with open(os.path.join(OUT, "CREDITS.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print(json.dumps(bank))


if __name__ == "__main__":
    main()

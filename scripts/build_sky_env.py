#!/usr/bin/env python3
"""HDR-Himmel für Licht und Spiegelungen in Car Drive (js/car-drive-light.js).

  python3 scripts/build_sky_env.py [ordner-mit-hdr]

Quelle: Poly Haven (CC0), dieselben Himmel wie assets/textures/sky/<name>.jpg, 1k-HDR. Ergebnis je Himmel:
assets/textures/sky/<name>_env.png, 512 × 512: obere Hälfte Mantisse (RGB), untere Hälfte Exponent (grau) –
Farbe = RGB / 255 · 2^(E − 128). Helligkeit an das JPG angeglichen (dessen Werte sind in look.sky eingestellt), sehr
helle Stellen begrenzt: die Sonne selbst liefert das Richtungslicht.
"""
import os
import sys
import urllib.request

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKY = os.path.join(ROOT, "assets", "textures", "sky")
URL = "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/%s_1k.hdr"
NAMES = ["belfast_sunset", "kloofendal_43d_clear", "kloofendal_48d_partly_cloudy", "kloppenheim_06"]
W, H, MAX = 512, 256, 14.0


def read_hdr(b):
    """Radiance RGBE (neue Lauflängen-Kodierung) → float-Feld."""
    p = b.index(b"\n\n") + 2
    q = b.index(b"\n", p)
    f = b[p:q].split()
    h, w = int(f[1]), int(f[3])
    out, p = np.zeros((h, w, 4), np.uint8), q + 1
    for y in range(h):
        assert b[p] == 2 and b[p + 1] == 2, "nur neue RLE"
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = b[p]
                if n > 128:
                    out[y, x:x + n - 128, c] = b[p + 1]
                    x += n - 128
                    p += 2
                else:
                    out[y, x:x + n, c] = np.frombuffer(b, np.uint8, n, p + 1)
                    x += n
                    p += n + 1
    return out[..., :3].astype(np.float64) * np.exp2(out[..., 3:].astype(np.float64) - 136)


def lum(a):
    return a @ np.array([0.2126, 0.7152, 0.0722])


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else None
    for n in NAMES:
        if src:
            with open(os.path.join(src, n + ".hdr"), "rb") as f:
                raw = f.read()
        else:
            req = urllib.request.Request(URL % n, headers={"User-Agent": "Mozilla/5.0"})
            raw = urllib.request.urlopen(req, timeout=60).read()
        a = read_hdr(raw)
        k = a.shape[1] // W
        a = a.reshape(H, k, W, k, 3).mean(axis=(1, 3))
        j = np.asarray(Image.open(os.path.join(SKY, n + ".jpg")).convert("RGB").resize((W, H), Image.BOX)) / 255.0
        j = np.where(j <= 0.04045, j / 12.92, ((j + 0.055) / 1.055) ** 2.4)
        up = lum(j)[: H // 2]
        m = (up > 0.03) & (up < 0.5)
        a *= np.median(up[m] / np.maximum(lum(a)[: H // 2][m], 1e-6))
        corr = np.corrcoef(np.log(up[m]), np.log(lum(a)[: H // 2][m] + 1e-6))[0, 1]
        peak = lum(a).max()
        a *= np.minimum(1, MAX / np.maximum(a.max(axis=2, keepdims=True), 1e-6))
        e = np.ceil(np.log2(np.maximum(a.max(axis=2), 1e-6)))
        rgb = np.clip(np.round(a / np.exp2(e)[..., None] * 255), 0, 255)
        ex = np.repeat((e + 128)[..., None], 3, axis=2)
        f = os.path.join(SKY, n + "_env.png")
        Image.fromarray(np.concatenate([rgb, ex]).astype(np.uint8)).save(f, optimize=True)
        print(n, os.path.getsize(f) // 1024, "KB, Deckung mit JPG", round(corr, 3), "hellste Stelle", round(peak, 1))


if __name__ == "__main__":
    main()

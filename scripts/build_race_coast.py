#!/usr/bin/env python3
"""Race – Bilder der Strecke „Coast“: Himmel, Böden, Mauern, Dächer (Poly Haven, CC0) und Baumbilder.

    python3 scripts/build_race_coast.py <Quellen> race/assets/coast
Quellen: wasteland_clouds_puresky_4k.hdr, tx/<name>/{Diffuse,nor_gl}.jpg (1k), bk/<baum>_{rgb,nrm}.png aus scripts/race_coast_bake.html (window.bake).
Zweiter Satz „Dustline“ (Wüste):  RACE_SET=dustline python3 scripts/build_race_coast.py <Quellen> race/assets/dustline
Der Himmel wird so gedreht und gestreckt, dass die Sonne dort steht, wo tracks/coast-world.js sie erwartet (13° hoch).
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True); DUST = os.environ.get('RACE_SET') == 'dustline'; SUN, ELEV, HDR = ((-.77, -.638), 36., 'kloofendal_43d_clear_puresky') if DUST else ((.906, .423), 13., 'wasteland_clouds_puresky')
def read(p):
    f = open(p, 'rb')
    while f.readline().strip(): pass
    a = f.readline().split(); h, w = int(a[1]), int(a[3]); d = f.read(); o = np.zeros((h, w, 4), np.uint8); i = 0
    for y in range(h):
        i += 4
        for c in range(4):
            x = 0
            while x < w:
                n = d[i]; i += 1
                if n > 128: o[y, x:x + n - 128, c] = d[i]; i += 1; x += n - 128
                else: o[y, x:x + n, c] = np.frombuffer(d[i:i + n], np.uint8); i += n; x += n
    return o[..., :3].astype('f4') * np.ldexp(1., o[..., 3].astype(int) - 136)[..., None] * (o[..., 3:] > 0)
def write(p, a):
    m = a.max(2); e = np.where(m > 1e-9, np.floor(np.log2(np.maximum(m, 1e-9))) + 1, 0); o = np.zeros(a.shape[:2] + (4,), np.uint8); o[..., :3] = np.clip(a * np.ldexp(256., -e.astype(int))[..., None], 0, 255); o[..., 3] = np.where(m > 1e-9, e + 128, 0); h, w = m.shape
    with open(p, 'wb') as f:
        f.write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n' % (h, w))
        for y in range(h):
            f.write(bytes([2, 2, w >> 8, w & 255]))
            for c in range(4):
                r, x, out = o[y, :, c], 0, bytearray()
                while x < w:
                    n = 1
                    while x + n < w and n < 127 and r[x + n] == r[x]: n += 1
                    if n >= 4: out += bytes([128 + n, r[x]]); x += n; continue
                    s = x
                    while x < w and x - s < 128 and not (x + 3 < w and r[x] == r[x + 1] == r[x + 2] == r[x + 3]): x += 1
                    out += bytes([x - s]) + r[s:x].tobytes()
                f.write(bytes(out))
def srgb(c): return np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
def sky():
    a = read(SRC + f'/{HDR}_4k.hdr'); h, w = a.shape[:2]; l = a.sum(2); y, x = np.unravel_index(l.argmax(), l.shape); el = 90 - (y + .5) / h * 180
    a = np.roll(a, int(round((np.arctan2(SUN[1], SUN[0]) / 2 / np.pi + .5) * w)) - x, 1)
    e = 90 - (np.arange(h) + .5) / h * 180; k = el / ELEV; t = np.clip((e - ELEV) / 60, 0, 1); s = np.where(e > 0, e * (k + (1 - k) * t * t * (3 - 2 * t)), e * k); yy = np.clip((90 - s) / 180 * h - .5, 0, h - 1.001); j = yy.astype(int); f = (yy - j)[:, None, None]; a = a[j] * (1 - f) + a[j + 1] * f
    b = np.minimum(a, 60).reshape(h // 4, 4, w // 4, 4, 3).mean((1, 3)); write(OUT + '/sky.hdr', b)
    c = a[:1200] * .33; c = c / (1 + .42 * c); Image.fromarray((np.clip(srgb(c), 0, 1) * 255 + .5).astype('u1')).save(OUT + '/sky.jpg', quality=86, optimize=True)
def tex():
    for n, o, q in (('sandstone_cracks', 'rock', 84), ('red_sand', 'sand', 82), ('mud_cracked_dry_03', 'mud', 80), ('gravel_road', 'track', 82), ('weathered_plank_siding', 'plank', 82), ('worn_corrugated_iron', 'iron', 82)) if DUST else (('rock_face_03', 'rock', 84), ('rustic_stone_wall_02', 'wall', 82), ('clay_roof_tiles_02', 'roof', 82), ('withered_grass', 'dry', 82), ('dry_ground_rocks', 'dirt', 80)):
        Image.open(f'{SRC}/tx/{n}/Diffuse.jpg').convert('RGB').save(f'{OUT}/{o}.webp', quality=q, method=6)
        Image.open(f'{SRC}/tx/{n}/nor_gl.jpg').convert('RGB').resize((768, 768) if o in ('roof', 'dirt') else (1024, 1024), Image.LANCZOS).save(f'{OUT}/{o}_n.webp', quality=74, method=6)
def trees():
    for n in ('quiver', 'quiver2', 'scrub', 'broom') if DUST else ('palm', 'cypress', 'pine', 'olive', 'bush'):
        for k, q in (('rgb', 86), ('nrm', 80)):
            im = Image.open(f'{SRC}/bk/{n}_{k}.png').convert('RGBA'); a = np.asarray(im).astype('f4'); al = a[..., 3:] / 255; c = a[..., :3] * (al > .02)
            # Farbe in die durchsichtigen Stellen ziehen, sonst bekommen die Blätter dunkle Säume
            w = (al > .4).astype('f4'); out = c * w; acc = w.copy()
            for r in (2, 5, 12, 40):
                bl = [np.asarray(Image.fromarray((out[..., i]).clip(0, 255).astype('u1')).filter(ImageFilter.BoxBlur(r))).astype('f4') for i in range(3)]; bw = np.asarray(Image.fromarray((acc[..., 0] * 255).astype('u1')).filter(ImageFilter.BoxBlur(r))).astype('f4') / 255
                hole = (acc[..., 0] < .5) & (bw > .015); out[hole] = (np.stack(bl, -1)[hole] / bw[hole][:, None]).clip(0, 255); acc[hole] = 1
            base = np.array([128, 128, 255] if k == 'nrm' else out[w[..., 0] > .5].mean(0)); out[acc[..., 0] < .5] = base
            if k == 'rgb': Image.fromarray(np.concatenate([out, a[..., 3:]], -1).clip(0, 255).astype('u1')).save(f'{OUT}/{n}.webp', quality=q, method=6, exact=True)
            else: g = Image.fromarray(out.clip(0, 255).astype('u1')); g.resize((g.width // 2, g.height // 2), Image.LANCZOS).save(f'{OUT}/{n}_n.webp', quality=q, method=6)
for f in (sky, tex, trees): f()
print(sum(os.path.getsize(OUT + '/' + f) for f in os.listdir(OUT)) // 1024, 'KB', {f: os.path.getsize(OUT + '/' + f) // 1024 for f in sorted(os.listdir(OUT))})

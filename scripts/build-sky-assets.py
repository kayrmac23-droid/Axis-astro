#!/usr/bin/env python3
"""Builds public/sky/: the photographs and the star list the wheel draws.

    pip install numpy pillow OpenEXR
    python3 scripts/build-sky-assets.py <folder with the sources below> [stars|milky|moon|planets]

Run by hand, only when a source changes; the output is committed. Sources, all
free to use, credited on /method:

  bsc5.gz             Yale Bright Star Catalogue, 5th ed.  tdc-www.harvard.edu/catalogs/bsc5.dat.gz
  mwexr.exr           NASA SVS 4851, Deep Star Maps 2020   milkyway_2020_4k.exr
  lroc_color_2k.jpg   NASA SVS 4720, CGI Moon Kit
  PIA*.jpg            NASA/JPL, images-assets.nasa.gov/image/<id>/ (see BODIES)

The constants must match src/lib/sky/paint.ts: EC, IN, and 0 degrees of J2000
longitude at the left with longitude running anticlockwise.
"""
import gzip, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

EC, IN, EPS = 0.6, 0.86, np.radians(23.4393)
SRC, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'public' / 'sky'
OUT.mkdir(parents=True, exist_ok=True)

BODIES = {
    'mercury': 'PIA15162', 'venus': 'PIA23791', 'mars': 'PIA00407', 'jupiter': 'PIA02873',
    'saturn': 'PIA11141', 'uranus': 'PIA18182', 'neptune': 'PIA01492', 'pluto': 'PIA19952',
}
N = 384            # sprite size; the disc fills DISC of it (Saturn's leaves room for the rings)
DISC, SATURN_DISC = 0.92, 0.40


def star_list():
    rows = []
    for line in gzip.open(SRC / 'bsc5.gz', 'rt', encoding='latin-1'):
        if not line[75:77].strip():
            continue
        ra = np.radians((int(line[75:77]) + int(line[77:79]) / 60 + float(line[79:83]) / 3600) * 15)
        de = np.radians(int(line[84:86]) + int(line[86:88]) / 60 + int(line[88:90]) / 3600) * (-1 if line[83] == '-' else 1)
        mag = float(line[102:107])
        bv = float(line[109:114]) if line[109:114].strip() else 0.4
        lat = np.degrees(np.arcsin(np.sin(de) * np.cos(EPS) - np.cos(de) * np.sin(EPS) * np.sin(ra)))
        lon = np.degrees(np.arctan2(np.sin(ra) * np.cos(EPS) + np.tan(de) * np.sin(EPS), np.cos(ra))) % 360
        if EC * np.tan(np.radians(90 - lat) / 2) < IN and mag <= 6.6:
            rows.append((mag, lon, lat, bv))
    rows.sort()        # brightest first: a small wheel draws only the head of the list
    a = np.array([(L * 90, b * 90, m * 100, c * 100) for m, L, b, c in rows]).round().astype('<i2')
    (OUT / 'stars.bin').write_bytes(a.tobytes())
    print('stars', len(rows))


def milky_way(n=1200):
    import OpenEXR
    im = OpenEXR.File(str(SRC / 'mwexr.exr')).channels()
    im = im['RGB'].pixels if 'RGB' in im else np.stack([im[c].pixels for c in 'RGB'], -1)
    im = im.astype(np.float32)
    H, W = im.shape[:2]
    g = (np.arange(n) + 0.5) / n * 2 - 1
    X, Y = np.meshgrid(g * IN, g * IN)
    R = np.hypot(X, Y)
    lon, lat = np.arctan2(-Y, X) - np.pi, np.pi / 2 - 2 * np.arctan(R / EC)
    dec = np.arcsin(np.sin(lat) * np.cos(EPS) + np.cos(lat) * np.sin(EPS) * np.sin(lon))
    ra = np.arctan2(np.sin(lon) * np.cos(EPS) - np.tan(lat) * np.sin(EPS), np.cos(lon))
    x, y = (0.5 - ra / (2 * np.pi)) % 1 * W - 0.5, (0.5 - dec / np.pi) * H - 0.5
    x0, y0 = np.floor(x).astype(int), np.clip(np.floor(y).astype(int), 0, H - 2)
    fx, fy = (x - x0)[..., None], np.clip(y - y0, 0, 1)[..., None]
    p = lambda i, j: im[y0 + j, (x0 + i) % W]
    v = (p(0, 0) * (1 - fx) + p(1, 0) * fx) * (1 - fy) + (p(0, 1) * (1 - fx) + p(1, 1) * fx) * fy
    v = np.maximum(0, v - np.percentile(v[R < IN], 18, axis=0))
    v = v / np.percentile(v[R < IN], 99.7)
    v = np.arcsinh(v * 3.2) / np.arcsinh(3.2)
    v[R > IN] = 0
    Image.fromarray((np.clip(v, 0, 1) * 255).astype(np.uint8)).save(OUT / 'milky-way.webp', quality=78, method=6)


def find_disc(a):
    """Centre and radius of a bright disc on black, from the extent of its lit pixels."""
    lit = a.max(-1) > 26
    ys, xs = np.where(lit.any(1))[0], np.where(lit.any(0))[0]
    return (xs[0] + xs[-1]) / 2, (ys[0] + ys[-1]) / 2, max(xs[-1] - xs[0], ys[-1] - ys[0]) / 2


def disc(name, im, cx, cy, r, share):
    s = r / (share / 2)                                   # source pixels across the sprite
    box = (cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2)
    big = im.crop([round(v) for v in box]).resize((N * 2, N * 2), Image.LANCZOS).convert('RGB')
    a = np.asarray(big).astype(np.float32)
    g = np.arange(N * 2) + 0.5 - N
    d = np.hypot(*np.meshgrid(g, g)) / N                  # 1 at the edge of the sprite
    alpha = np.clip((share - d) * N, 0, 1)
    if name == 'saturn':                                  # off the globe, the rings carry their own light
        alpha = np.maximum(alpha, np.clip((a.max(-1) - 14) / 80, 0, 1))
    out = np.dstack([a, alpha * 255]).astype(np.uint8)
    Image.fromarray(out).resize((N, N), Image.LANCZOS).save(OUT / f'{name}.webp', quality=82, method=6)


def moon():
    """The near side, seen square on."""
    m = np.asarray(Image.open(SRC / 'lroc_color_2k.jpg').convert('RGB')).astype(np.float32)
    H, W = m.shape[:2]
    n = 900
    g = ((np.arange(n) + 0.5) / n * 2 - 1)
    X, Y = np.meshgrid(g, -g)
    z = np.sqrt(np.maximum(0, 1 - X ** 2 - Y ** 2))
    lat, lon = np.arcsin(np.clip(Y, -1, 1)), np.arctan2(X, z)
    a = m[np.clip(((0.5 - lat / np.pi) * H).astype(int), 0, H - 1), ((0.5 + lon / (2 * np.pi)) * W).astype(int) % W]
    a = np.clip((a / 255) ** 1.12 * 1.12, 0, 1) * 255
    disc('moon', Image.fromarray(a.astype(np.uint8)), n / 2, n / 2, n / 2, DISC)


def planets():
    for name, pia in BODIES.items():
        im = Image.open(SRC / f'{pia}.jpg').convert('RGB')
        if name == 'venus':                               # the release shows two views; the right one is enhanced
            im = im.crop((im.width * 55 // 100, 0, im.width, im.height))
        a = np.asarray(im).astype(np.float32)
        if name == 'saturn':
            w, h = im.size
            col = np.where(a[:, w // 2].max(-1) > 26)[0]
            cy, r = (col[0] + col[-1]) / 2, (col[-1] - col[0]) / 2
            row = np.where(a[int(cy + r * 0.6)].max(-1) > 40)[0]
            disc(name, im, (row[0] + row[-1]) / 2, cy, r * 1.05, SATURN_DISC)
            continue
        if name == 'neptune':                             # Voyager's release is over-saturated; Neptune is a paler blue
            y = a.mean(-1, keepdims=True)
            im = Image.fromarray(np.clip(y * 1.25 + (a - y) * 0.52, 0, 255).astype(np.uint8))
        cx, cy, r = find_disc(a)
        print(name, im.size, round(cx), round(cy), round(r))
        disc(name, im, cx, cy, r * (0.955 if name == 'neptune' else 0.985), DISC)


STEPS = {'stars': star_list, 'milky': milky_way, 'moon': moon, 'planets': planets}
for step in sys.argv[2:] or STEPS:
    STEPS[step]()
print(sum(f.stat().st_size for f in OUT.iterdir()) // 1024, 'KB')

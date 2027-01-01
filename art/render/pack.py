"""Shrinks the finished pictures into the game: python art/render/pack.py <work folder>"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import distance_transform_edt, map_coordinates

work, here = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), "../..")
MATERIAL = os.environ.get("MATERIAL", "ivory")
SET = "" if MATERIAL == "ivory" else f"{MATERIAL}/"  # each wood keeps a folder of its own
FACE = 58  # the top face gives up this much of its 60 units, so more of the sides shows


def ease(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def deepen(image):
    """Thicker, darker sides, with a fine dark line where the tile meets what it stands on."""
    a = np.asarray(image.convert("RGBa")).astype(np.float32) / 255
    h, w = a.shape[:2]
    u = w / 70
    y, x = (np.mgrid[0:h, 0:w].astype(np.float32) + .5) / u
    trim = 60 - FACE
    source = [np.interp(v, [0, full - 8 - trim, full - trim, full + 10], [0, full - 8, full, full + 10]) for v, full in ((y, 80), (x, 60))]
    a = np.stack([map_coordinates(a[..., c], [v * u - .5 for v in source], order=3, mode="nearest") for c in range(4)], -1).clip(0, 1)
    # How far past the face's rounded edge each point lies.
    r, fw, fh = 7.5, FACE, 80 - trim
    qx, qy = np.abs(x - fw / 2) - fw / 2 + r, np.abs(y - fh / 2) - fh / 2 + r
    past = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    side = ease(past, -1.6, .8) * (.30 + .16 * ease(past, 1, 11))
    solid = np.pad(a[..., 3] > .5, 9)
    base = np.exp(-(distance_transform_edt(solid)[9:-9, 9:-9] / u / .75) ** 2) * ease(past, 4, 8)
    shade = (1 - side[..., None] * np.array([.86, 1, 1.12])) * (1 - .62 * base[..., None])
    a[..., :3] = a[..., :3] * shade
    if MATERIAL == "walnut":  # dark wood hides its own edges, so the rounded rim of the face catches more of the lamp
        rim = np.exp(-((past + 1.0) / .75) ** 2)[..., None] * a[..., 3:]
        a[..., :3] += rim * np.array([.34, .25, .15])
    a[..., :3] = np.minimum(a[..., :3], a[..., 3:])
    return Image.fromarray((a * 255).round().astype(np.uint8), "RGBa").convert("RGBA")


total = 0
for job in json.load(open(f"{work}/jobs.json")):
    out = f"{here}/src/themes/pictures/{SET}{job['out'].replace('/', '-')}.webp"
    os.makedirs(os.path.dirname(out), exist_ok=True)
    source = f"{work}/{job['out']}.png"
    if not os.path.exists(source):
        print("missing", job["out"]); continue
    deepen(Image.open(source)).save(out, quality=84, alpha_quality=90, method=6)
    total += os.path.getsize(out)
print(f"{total / 1e6:.2f} MB of tiles")

if os.path.exists(f"{work}/felt.png"):
    # Soften the weave until it sits quietly behind the tiles and the words.
    felt = Image.open(f"{work}/felt.png").convert("RGB")
    wide = Image.new("RGB", [3 * n for n in felt.size])
    for i in range(9): wide.paste(felt, (i % 3 * felt.width, i // 3 * felt.height))
    wide = wide.filter(ImageFilter.GaussianBlur(.9)).crop((felt.width, felt.height, 2 * felt.width, 2 * felt.height))
    a = np.asarray(wide).astype(np.float32)
    light = a[..., 1] - a[..., 1].mean()
    color = np.array([18, 84, 62]) + light[..., None] * np.array([.38, .52, .42])
    Image.fromarray(np.clip(color, 0, 255).astype(np.uint8)).save(f"{here}/src/ui/felt.webp", quality=70, method=6)
    print(f"{os.path.getsize(f'{here}/src/ui/felt.webp') / 1e3:.0f} kB of felt")

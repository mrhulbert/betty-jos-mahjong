"""Shrinks the finished pictures into the game: python art/render/pack.py <work folder>"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

work, here = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), "../..")
total = 0
for job in json.load(open(f"{work}/jobs.json")):
    out = f"{here}/src/themes/pictures/{job['out'].replace('/', '-')}.webp"
    os.makedirs(os.path.dirname(out), exist_ok=True)
    source = f"{work}/{job['out']}.png"
    if not os.path.exists(source):
        print("missing", job["out"]); continue
    Image.open(source).save(out, quality=84, alpha_quality=90, method=6)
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

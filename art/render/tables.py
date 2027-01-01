"""The other table colors, dyed from the emerald felt the game already has: python art/render/tables.py

Each keeps the same wool, fiber for fiber. Only its color changes, so the square still repeats without a seam.
"""
import os

import numpy as np
from PIL import Image

UI = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/ui")
DYES = {  # the color, and how strongly the light on each fiber shows in red, green and blue
    "navy": ((27, 50, 88), (.38, .46, .58)),
    "burgundy": ((98, 27, 42), (.58, .36, .38)),
    "charcoal": ((56, 61, 66), (.48, .50, .52)),
}
wool = np.asarray(Image.open(f"{UI}/felt.webp").convert("RGB")).astype(np.float32)[..., 1]
light = (wool - wool.mean()) / .52
for name, (color, show) in DYES.items():
    dyed = np.array(color) + light[..., None] * np.array(show)
    Image.fromarray(np.clip(dyed, 0, 255).round().astype(np.uint8)).save(f"{UI}/felt-{name}.webp", quality=70, method=6)
    print(name, os.path.getsize(f"{UI}/felt-{name}.webp") // 1000, "kB")

"""Carves and photographs the trial birds.

python art/birds/photograph.py <work folder> [name ...]            the game's pictures
STUDIO=1 python art/birds/photograph.py <work folder> [name ...]   close-ups on felt
PLAIN=1 python art/birds/photograph.py <work folder> [name ...]    the two families without their words
NAMED=1 python art/birds/photograph.py <work folder> [name ...]    the other 34 with their own names carved underneath
"""
import os
import sys
import time

here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [here, os.path.join(here, "../render")]
os.environ.setdefault("MAP_DETAIL", "24" if os.environ.get("STUDIO") else "16")
import render  # noqa: E402
from look import BIRDS  # noqa: E402
from birds import FAMILY, LABELS, NAMES  # noqa: E402

work = sys.argv[1]
os.makedirs(f"{work}/birds", exist_ok=True)
for i, name in enumerate(BIRDS):
    if sys.argv[2:] and name not in sys.argv[2:]: continue
    t = time.time(); out, carve, words = name, BIRDS[name], LABELS(name, work)
    if os.environ.get("PLAIN"):
        if name not in FAMILY: continue
        out, words = f"{name}-plain", {}
        def carve(S, name=name): c = BIRDS[name](S); c.fit(); return c
    if os.environ.get("NAMED"):
        if name not in NAMES: continue
        out = f"{name}-named"; words = LABELS(name, work, out); room = 20 if " " in NAMES[name] else 12.5
        def carve(S, name=name, room=room): c = BIRDS[name](S); c.fit(top=3.5, bottom=room); return c
    render.shoot({"out": f"birds/{out}", "seed": 301 + i, "bird": carve, **words}, work)
    print(out, f"{time.time() - t:.0f}s", flush=True)

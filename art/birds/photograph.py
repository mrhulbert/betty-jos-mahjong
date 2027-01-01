"""Carves and photographs the trial birds.

python art/birds/photograph.py <work folder> [name ...]            the game's pictures
STUDIO=1 python art/birds/photograph.py <work folder> [name ...]   close-ups on felt
"""
import os
import sys
import time

here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [here, os.path.join(here, "../render")]
os.environ.setdefault("MAP_DETAIL", "24" if os.environ.get("STUDIO") else "16")
import render  # noqa: E402
from look import BIRDS  # noqa: E402
from birds import LABELS  # noqa: E402

work = sys.argv[1]
os.makedirs(f"{work}/birds", exist_ok=True)
for i, name in enumerate(BIRDS):
    if sys.argv[2:] and name not in sys.argv[2:]: continue
    t = time.time()
    render.shoot({"out": f"birds/{name}", "seed": 301 + i, "bird": lambda S, name=name: BIRDS[name](S), **LABELS(name, work)}, work)
    print(name, f"{time.time() - t:.0f}s", flush=True)

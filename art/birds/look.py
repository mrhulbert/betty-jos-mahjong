"""Quick flat previews: python art/birds/look.py <folder> [name ...]"""
import sys
import time

from birds import BIRDS as FIRST
from flock import PERCHED
from large import LARGE
from sculpt import preview

BIRDS = {**FIRST, **PERCHED, **LARGE}

if __name__ == "__main__":
    for name in sys.argv[2:] or BIRDS:
        t = time.time(); c = BIRDS[name](); preview(c, f"{sys.argv[1]}/{name}.png"); print(name, round(time.time() - t, 1), "s, top", round(float(c.h.max()), 2))

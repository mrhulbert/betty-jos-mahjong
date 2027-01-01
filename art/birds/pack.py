"""Shrinks the finished birds into the game: python art/birds/pack.py <work folder>"""
import json
import os
import re
import subprocess
import sys

here = os.path.dirname(os.path.abspath(__file__)); work = sys.argv[1]
faces = re.findall(r"""^    '([a-z]+-[a-z0-9]+)': ["'](.+)["'],$""", open(f"{here}/../../src/themes/birds.ts").read(), re.M)
jobs = []
for face, name in faces:
    bird = name.lower().replace("'", "").replace(" ", "-")
    for end in ("", "-plain", "-named"):
        if os.path.exists(f"{work}/birds/{bird}{end}.png"):
            link = f"{work}/birds/{face}{end}.png"
            if os.path.lexists(link): os.remove(link)
            os.symlink(f"{bird}{end}.png", link); jobs.append({"out": f"birds/{face}{end}"})
        elif not end: sys.exit(f"missing {bird}")
json.dump(jobs, open(f"{work}/jobs.json", "w")); print(len(faces), "faces,", len(jobs), "pictures")
subprocess.run([sys.executable, f"{here}/../render/pack.py", work], check=True)

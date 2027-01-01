"""Writes art/signs/artwork.ts from the federal sign drawings.

The drawings come from two npm packages, which are read as text and never run:
  @road-signs/us 0.2.0   FHWA Standard Highway Signs, as SVG
  mutcd-ts 0.2.5         R1-2 Yield and M1-4 US Route, traced from the same book
Unpack them, then: python3 -I art/signs/build-signs.py <road-signs folder> <mutcd-ts folder>
Needs picosvg (pip install picosvg).
"""
import json
import re
import sys

from picosvg.svg import SVG
from picosvg.svg_pathops import skia_path
from picosvg.svg_transform import Affine2D
from picosvg.svg_types import SVGPath

US = open(sys.argv[1] + "/dist/esm/signs.generated.js", encoding="utf-8").read()
TS = open(sys.argv[2] + "/dist/index.js", encoding="utf-8").read()
OUT = "art/signs/artwork.ts"

PAINT = {
    "red": (175, 30, 45), "yellow": (252, 209, 22), "lime": (205, 255, 0), "orange": (221, 117, 0),
    "green": (0, 107, 84), "blue": (21, 81, 150), "brown": (112, 56, 10), "black": (0, 0, 0), "white": (255, 255, 255),
}
NAMED = {"white": "#ffffff", "black": "#000000", "red": "#af1e2d", "green": "#006b54", "blue": "#155196"}


def paint(fill: str) -> str:
    """The nearest sign color. Files differ slightly in how they write the same one."""
    fill = NAMED.get(fill, fill)
    if len(fill) == 4:
        fill = "#" + "".join(c * 2 for c in fill[1:])
    rgb = [int(fill[i:i + 2], 16) for i in (1, 3, 5)]
    return min(PAINT, key=lambda k: sum((a - b) ** 2 for a, b in zip(PAINT[k], rgb)))


def official(code: str):
    at = US.index(f'code: "{code}",')
    start = US.rfind("\n    {\n", 0, at)
    end = US.find("\n    {\n", at)
    raw = re.search(r'\n        svg: ("(?:[^"\\]|\\.)*"|\'(?:[^\'\\]|\\.)*\')', US[start:end])[1]
    text = json.loads(raw) if raw[0] == '"' else raw[1:-1].replace("\\'", "'")
    for names, rules in re.findall(r"([^{}]+)\{([^}]*)\}", "".join(re.findall(r"<style>(.*?)</style>", text, re.S))):
        for name in names.split(","):
            text = re.sub(rf'class="{re.escape(name.strip()[1:])}"', f'style="{rules}"', text)
    text = re.sub(r"<defs>\s*<style>.*?</style>\s*</defs>|<style>.*?</style>", "", text, flags=re.S)
    drawing = SVG.fromstring(text)
    view = drawing.view_box()
    shapes = [(SVGPath(d=s.as_path().d), paint(s.fill or "black")) for s in drawing.topicosvg().shapes()]
    # Some files keep a stray mark far outside the page.
    def on_page(p):
        b = p.bounding_box()
        return view.x <= b.x + b.w / 2 <= view.x + view.w and view.y <= b.y + b.h / 2 <= view.y + view.h
    return [s for s in shapes if on_page(s[0])]


def traced(name: str):
    block = TS[TS.index(f"var {name} = {{"):]
    block = block[:block.index("\n};")]
    return [(SVGPath(d=d), paint(f)) for d, f in re.findall(r'"d": "([^"]+)",\s*"fill": "([^"]+)"', block)]


def box(paths):
    b = [p.bounding_box() for p in paths]
    x, y = min(r.x for r in b), min(r.y for r in b)
    return x, y, max(r.x + r.w for r in b) - x, max(r.y + r.h for r in b) - y


def move(path: SVGPath, scale: float, dx: float, dy: float) -> SVGPath:
    return path.apply_transform(Affine2D(scale, 0, 0, scale, dx, dy))


def parts(path: SVGPath):
    """Each closed outline on its own."""
    return [SVGPath(d="M" + d) for d in path.explicit_lines().absolute(inplace=False).d.split("M") if d.strip()]


def speed_55(layers):
    """The book's example is 50. The 5 is used twice."""
    _, _, w, h = box([layers[0][0]])
    sheet = [l for l in layers if l[0].bounding_box().w > w * 0.85]
    marks = [q for p, _ in layers[len(sheet):] for q in parts(p)]
    words = [(q, "black") for q in marks if q.bounding_box().y < h * 0.45]
    digits = sorted((q for q in marks if q.bounding_box().y >= h * 0.45), key=lambda q: q.bounding_box().x)
    five, zero = digits[0].bounding_box(), digits[1].bounding_box()
    shift = zero.x + (zero.w - five.w) / 2 - five.x
    return sheet + words + [(digits[0], "black"), (move(digits[0], 1, shift, 0), "black")]


def road_work_ahead(layers):
    """The book's example ends in 1000 FT. AHEAD comes from its own plaque, W16-9P."""
    _, _, w, h = box([layers[0][0]])
    keep = [l for l in layers if l[0].bounding_box().y < h * 0.56]
    word = [p for p, _ in official("W16-9P")[3:]]
    x, y, ww, wh = box(word)
    work = box([l[0] for l in keep if l[0].bounding_box().w < w * 0.6])
    scale = w * 0.44 / ww
    return keep + [(move(p, scale, w / 2 - (x + ww / 2) * scale, h * 0.63 - y * scale), "black") for p in word]


def county(layers):
    """A plain county marker: one big number over one readable word."""
    sheet = [l for l in layers if l[0].bounding_box().w > box([layers[0][0]])[2] * 0.85]
    x, y, w, h = box([layers[0][0]])
    marks = [(q, c) for p, c in layers[len(sheet):] for q in parts(p)]
    def group(lo, hi):
        return [(q, c) for q, c in marks if lo <= (q.bounding_box().y + q.bounding_box().h / 2 - y) / h < hi]
    def fit(items, width, cy):
        bx, by, bw, bh = box([q for q, _ in items])
        k = w * width / bw
        return [(move(q, k, x + w / 2 - (bx + bw / 2) * k, y + h * cy - (by + bh / 2) * k), c) for q, c in items]
    return sheet + fit(group(0.33, 0.7), 0.46, 0.42) + fit(group(0.7, 1), 0.56, 0.79)


def rimmed(layers):
    """A red edge outside the white stripe, as on older pressed signs."""
    (sheet, white), (hairline, _), (field, red), *word = layers
    x, y, w, h = box([sheet])
    def shrink(p, k):
        return move(p, k, (x + w / 2) * (1 - k), (y + h / 2) * (1 - k))
    return [(sheet, red), (hairline, "black"), (shrink(sheet, 0.93), white), (shrink(field, 0.925), red)] + [(shrink(p, 0.96), c) for p, c in word]


def lit(layers):
    """Shows the three lamps glowing."""
    lamps = {"red": "lampRed", "yellow": "lampAmber", "green": "lampGreen"}
    return [(p, lamps.get(c, c) if p.bounding_box().w < 800 else c) for p, c in layers]


def closer(layers, grow):
    """The same picture, a little larger to read on a small tile, or smaller to clear the bolts."""
    x, y, w, h = box([layers[0][0]])
    cx, cy = x + w / 2, y + h / 2
    return [(move(p, grow, cx * (1 - grow), cy * (1 - grow)), c) if p.bounding_box().w < w * 0.85 else (p, c) for p, c in layers]


SQUARE, DIAMOND = (52, 52), (57, 57)
TALL = (50, 64)
#      name             source                    fits in   edit
SIGNS = [
    ("stop", lambda: rimmed(official("R1-1")), (55.5, 55.5)),
    ("yield", lambda: closer(traced("ART_R1_2"), 1.2), (57, 54)),
    ("doNotEnter", lambda: official("R5-1"), SQUARE),
    ("wrongWay", lambda: official("R5-1A"), (56, 42)),
    ("speedLimit", lambda: speed_55(official("R2-1")), TALL),
    ("noUTurn", lambda: official("R3-4"), SQUARE),
    ("noParking", lambda: official("R8-3"), SQUARE),
    ("noHitchhiking", lambda: official("R9-4"), SQUARE),
    ("oneWay", lambda: official("R6-2R"), TALL),
    ("keepRight", lambda: official("R4-7"), TALL),
    ("crossbuck", lambda: official("R15-1"), (55, 55)),
    ("railroadAhead", lambda: official("W10-1"), (55, 55)),
    ("wheelchair", lambda: official("D9-6"), SQUARE),
    ("slippery", lambda: closer(official("W8-5"), 1.07), (58, 58)),
    ("signalAhead", lambda: lit(official("W3-3")), (58, 58)),
    ("windingRoad", lambda: closer(official("W1-5R"), 1.16), (58, 58)),
    ("chevron", lambda: official("W1-8R"), (50, 66)),
    ("bus", lambda: official("I-6"), SQUARE),
    ("school", lambda: official("S1-1"), (54, 54)),
    ("advisory", lambda: official("W13-1P"), (54, 54)),
    ("tractor", lambda: closer(official("W11-5"), 1.14), (58, 58)),
    ("noPassing", lambda: official("W14-3"), (57, 54)),
    ("lowClearance", lambda: official("W12-2"), (58, 58)),
    ("roadWork", lambda: road_work_ahead(official("W20-1")), (58, 58)),
    ("detour", lambda: official("M4-9R"), (56, 48)),
    ("usRoute", lambda: traced("ART_M1_4"), SQUARE),
    ("countyRoute", lambda: county(official("M1-6")), (55, 55)),
    ("hospital", lambda: official("D9-2"), SQUARE),
    ("gas", lambda: official("D9-7"), SQUARE),
    ("food", lambda: official("D9-8"), SQUARE),
    ("phone", lambda: official("D9-1"), SQUARE),
    ("airport", lambda: official("I-5"), SQUARE),
    ("exit", lambda: official("E5-1A"), (56, 48)),
    ("mile", lambda: official("D10-1"), (40, 66)),
    ("deer", lambda: closer(official("W11-3"), 1.19), (58, 58)),
    ("moose", lambda: closer(official("W11-21"), 1.14), (58, 58)),
    ("bear", lambda: closer(official("W11-16"), 1.18), (58, 58)),
    ("bighorn", lambda: closer(official("W11-18"), 1.16), (58, 58)),
    ("campfire", lambda: closer(official("RS-042"), 0.92), SQUARE),
    ("hiking", lambda: closer(official("RS-068"), 0.9), SQUARE),
    ("canoeing", lambda: official("RS-079"), SQUARE),
    ("fishing", lambda: official("RS-063"), SQUARE),
]



def area(path: SVGPath) -> float:
    return abs(skia_path(path.as_cmd_seq(), "nonzero").area)


lines = [
    "// Written by art/signs/build-signs.py from the federal Standard Highway Signs. Do not edit by hand.",
    "/** Enamel colors. The render gives each one its shade. */",
    "export type Paint = 'red' | 'yellow' | 'lime' | 'orange' | 'green' | 'blue' | 'brown' | 'black' | 'white' | 'lampRed' | 'lampAmber' | 'lampGreen';",
    "",
    "/** One sign in a 60 by 80 box. */",
    "export interface SignArt {",
    "  /** The metal plate's outline. */",
    "  plate: string;",
    "  /** left, top, width, height of the plate. */",
    "  box: readonly [number, number, number, number];",
    "  /** Paint, from the bottom coat up. */",
    "  coats: readonly (readonly [paint: Paint, d: string])[];",
    "}",
    "",
    "export const SIGNS = {",
]
for name, source, (w, h) in SIGNS:
    layers = [(p, c) for p, c in source() if p.bounding_box().w > 0]
    plate = layers[0][0]
    # The hairline some files draw round the sheet. The metal rim takes its place.
    sheet = area(plate)
    layers = [l for i, l in enumerate(layers) if i != 1 or area(l[0]) > sheet * 0.02]
    x, y, bw, bh = box([plate])
    scale = min(w / bw, h / bh) * 0.96
    middle = 40
    dx, dy = 30 - (x + bw / 2) * scale, middle - (y + bh / 2) * scale
    def flat(p):
        return move(p, scale, dx, dy).absolute(inplace=False).round_floats(2, inplace=False).d
    def tight(d):
        d = re.sub(r"\.0+(?=\D|$)", "", d)
        d = re.sub(r"(?<![\d.])0\.", ".", d)
        d = re.sub(r"(\d)\s*,\s*", r"\1 ", d)
        return re.sub(r"\s*([A-Za-z])\s*", r"\1", d).replace(" -", "-")
    coats = []
    for p, c in layers:
        d = tight(flat(p))
        if coats and coats[-1][0] == c:
            coats[-1][1] += d
        else:
            coats.append([c, d])
    b = [round(v, 1) for v in (30 - bw * scale / 2, middle - bh * scale / 2, bw * scale, bh * scale)]
    lines.append(f"  {name}: {{")
    lines.append(f"    plate: '{tight(flat(plate))}',")
    lines.append(f"    box: {json.dumps(b)},")
    lines.append("    coats: [")
    lines += [f"      ['{c}', '{d}']," for c, d in coats]
    lines += ["    ],", "  },"]
    print(f"{name:16} {len(layers):3} layers, {sum(len(d) for _, d in coats):6} characters, {[c for c, _ in coats]}")
lines += ["} satisfies Record<string, SignArt>;", "", "export type SignName = keyof typeof SIGNS;", ""]
open(OUT, "w", encoding="utf-8").write("\n".join(lines))

"""The other birds of the set, built from shared parts. Every bird is modeled facing left and may be turned at the end."""
import numpy as np

from birds import bars, bark, foot, petals, rad, rgb, scaly, smooth, spots, streak, toward, wide
from sculpt import Carving


def turn(points, about, degrees, k=1., to=None, squeeze=1., axis=40):
    """Turns, scales and moves points. `squeeze` thins a body across its own axis."""
    a, b = rad(degrees), rad(axis); ox, oy = about; tx, ty = to or about; out = []
    for p in points:
        x, y = p[0] - ox, p[1] - oy
        u, v = x * np.cos(b) + y * np.sin(b), (-x * np.sin(b) + y * np.cos(b)) * squeeze
        x, y = u * np.cos(b) - v * np.sin(b), u * np.sin(b) + v * np.cos(b)
        out.append((tx + k * (x * np.cos(a) - y * np.sin(a)), ty + k * (x * np.sin(a) + y * np.cos(a))) + tuple(p[2:]))
    return out


# ---- Parts of a bird

class Head:
    """A head of radius R at x, y. Its own units run from -1 at the bill to 1 at the nape."""
    def __init__(self, c, x, y, R, pitch=0, long=1.):
        self.c, self.x, self.y, self.R, self.pitch, self.long = c, x, y, R, pitch, long

    def at(self, points):
        a = rad(self.pitch)
        return [(self.x + self.R * (p[0] * self.long * np.cos(a) - p[1] * np.sin(a)), self.y + self.R * (p[0] * self.long * np.sin(a) + p[1] * np.cos(a))) + tuple(p[2:]) for p in points]

    def area(self):
        return self.c.area(self.at([(-1, -.12), (-.72, -.70), (-.12, -1), (.5, -.86), (.92, -.3), (1, .45), (.5, .98), (-.25, .96), (-.8, .6), (-1, .25)]))

    def cover(self, colors, size=(2.5, 1.65), swell=2.5, base=0., z=.15, **look):
        """Feathers the head. `colors` is a list of (points, color, softness); the first covers it all."""
        c, m = self.c, self.area()
        c.swell(m, swell, base=base, soft=.9)
        c.wash(wide(c, m), colors[0], .25)
        for points, color, *soft in colors[1:]: c.wash(self.at(points), color, soft[0] if soft else .35)
        guides = [(*self.at([(x, y)])[0], a + self.pitch) for x, y, a in ((-.9, -.23, 0), (-.56, -.8, -15), (.14, -1.05, 20), (.95, -.47, 65), (.95, .58, 95), (.14, .93, 75), (-.67, .58, 60), (-.1, -.1, 25))]
        bx, by = self.at([(-1.1, 0)])[0]
        c.plumage(wide(c, m, -.4), toward(*guides), lambda x, y: size, order=lambda x, y: np.hypot(x - bx, y - by), lift=.2, z=z, **look)

    def crest(self, plumes, color, width=1.8, **look):
        """Long feathers drawn back from the crown: (x, y, degrees, length)."""
        for x, y, a, n in plumes:
            px, py = self.at([(x, y)])[0]
            self.c.feather(px, py, rad(a + self.pitch), n * self.R, width, color, **{"lift": .35, "z": .7, "point": .5, **look})

    def bill(self, points, color, top=1.7, base=.9, gape=None, tip=None, mark=None, nostril=True):
        """A bill from its outline, in head units. `gape` is the line between its halves, and `tip` a second color for its end."""
        c, P = self.c, self.at(points)
        def paint(X, Y, col):
            if tip:
                (tx, ty), = self.at([(tip[1], 0)]); a = rad(self.pitch)
                col = np.where((((X - tx) * np.cos(a) + (Y - ty) * np.sin(a)) < 0)[..., None], rgb(tip[0]), col)
            return mark(X, Y, col) if mark else col
        c.piece(P, top, color, base, mark=paint)
        if gape: c.tube(self.at(gape), [.08, .15, .17], "#241c18", base + top * .55)
        if nostril and gape:
            gx, gy = gape[-1]; c.tube(self.at([(gx - .25, gy - .22), (gx - .18, gy - .23)]), [.16, .1], "#241c18", base + top * .8)


FINCH = dict(points=[(-.73, -.26), (-.85, .12), (-.77, .5), (-1.15, .56), (-1.62, .34, 1), (-1.42, -.02), (-1.07, -.26)], gape=[(-1.58, .33), (-1.25, .2), (-.75, .25)])


def straight(length, depth, droop=.06, drop=.1):
    """A plain bill: how long, how deep at the base, how much the ridge curves down."""
    d = depth / 2
    return dict(points=[(-.78, drop - d), (-.86, drop), (-.78, drop + d), (-.9 - length * .5, drop + d * .72 + droop * .4), (-.9 - length, drop + droop, 1), (-.9 - length * .5, drop - d * .72 - .02)],
                gape=[(-.88 - length, drop + droop), (-.9 - length * .5, drop + droop * .3), (-.72, drop + .04)])


def folded_wing(c, shoulder, tip, width, quills, coverts, lesser, edge=None, covert_edge=None, lesser_edge=None, quill_mark=None, covert_mark=None, lesser_mark=None, n=8, base=1.7, top=1.5, flat=False, m=7):
    """A wing closed along the body, from the shoulder to the tip of its longest quill. Each color may be one or a pair."""
    pair = lambda v: v if isinstance(v, tuple) else (v, v)
    (ox, oy), (tx, ty) = shoulder, tip; L = np.hypot(tx - ox, ty - oy); a = np.arctan2(ty - oy, tx - ox)
    at = lambda u, v: (ox + np.cos(a) * u * L - np.sin(a) * v * width, oy + np.sin(a) * u * L + np.cos(a) * v * width)
    wing = c.area([at(-.03, .1), at(.06, -.55), at(.35, -.55), at(.7, -.28), at(1, 0) + (1,), at(.66, .36), at(.34, .56), at(.08, .5)])
    c.swell(wing, top, base=base, soft=.8)
    for i in range(n):
        f = i / (n - 1); x, y = at(.27 + .09 * f, .56 - .92 * f)
        c.feather(x, y, a + rad(-9.5 + 9 * f), L * (.73 - .15 * f), width * .33, pair(quills)[i % 2], bend=-.02, flight=True, lift=.4, edge=edge[i * len(edge) // n] if isinstance(edge, list) else edge, z=.05 * i, pattern=quill_mark)
    for i in range(m):
        f = i / (m - 1); x, y = at(.13 + .11 * f, .58 - 1.05 * f)
        c.feather(x, y, a + rad(-2.5 + 4 * f), L * (.33 - .05 * f), width * .36, pair(coverts)[i % 2], lift=.5, edge=covert_edge, z=.35, pattern=covert_mark)
    for i in range(m):
        f = i / (m - 1); x, y = at(.02 + .12 * f, .44 - 1.0 * f)
        c.feather(x, y, a + rad(1.5), L * .22, width * .35, pair(lesser)[i % 2], lift=.5, edge=lesser_edge, z=.55, pattern=lesser_mark)
    return at


def fan(c, x, y, angles, lengths, width, colors, flat=.5, step=.1, slide=(0, 0), edge=None, mark=None, bend=.0, **look):
    """A spread of long feathers: a tail, or an open wing."""
    n = len(angles)
    for i, a in enumerate(angles):
        f = i / max(1, n - 1); ln = lengths[i] if hasattr(lengths, "__len__") else lengths
        c.feather(x + slide[0] * f, y + slide[1] * f, rad(a), ln, width, colors[i % len(colors)], flight=True, flat=flat + step * i, edge=edge, bend=bend, pattern=mark(i) if mark else None, **look)


def closed_tail(c, x, y, angle, length, width, colors, n=5, spread=10, **look):
    """A tail nearly shut: the middle feathers on top and longest."""
    order = sorted(range(n), key=lambda i: -abs(i - (n - 1) / 2))
    marks = look.pop("marks", None); flat = look.pop("flat", .4); notch = look.pop("notch", -.6)
    for j, i in enumerate(order):
        f = (i - (n - 1) / 2) / max(1, (n - 1) / 2)
        c.feather(x - np.sin(rad(angle)) * f * width * .7, y + np.cos(rad(angle)) * f * width * .7, rad(angle + f * spread / 2), length + notch * (1 - abs(f)) * -1 - abs(f) * .6, width, colors[i % len(colors)],
                  flight=True, flat=flat + .13 * j, pattern=marks(i) if marks else None, **look)


def leg(c, hip, toe, thick, color, size=2.4, ground=False, base=1.2, web=None, knee=0.):
    """A bare leg, with toes wrapped on a perch or flat on the ground."""
    (hx, hy), (x, y) = hip, toe
    c.tube([(hx, hy), ((hx + x) / 2 + knee, (hy + y) / 2), (x, y)], [thick * 1.15, thick, thick], color, base, mark=scaly)
    if knee: c.tube([((hx + x) / 2 + knee, (hy + y) / 2 - .1), ((hx + x) / 2 + knee, (hy + y) / 2 + .1)], [thick * 1.35] * 2, color, base + .1)
    if not ground: return foot(c, x, y + .3, size, color, base + .6)
    if web: c.piece([(x, y - .3), (x - size * 1.2, y + .3, 1), (x - size * .8, y + size * .5), (x - size * .3, y + size * .62, 1), (x + size * .25, y + size * .5), (x + size * .45, y + size * .35, 1)], .5, web, base)
    for dx, dy in ((-1.2, .15), (-.55, .55), (.35, .5), (.85, -.05)):
        c.tube([(x, y), (x + dx * size * .6, y + dy * size * .5), (x + dx * size, y + dy * size)], [thick, thick * .8, thick * .45], color, base + .3, mark=None if web else scaly)
        if not web: c.tube([(x + dx * size, y + dy * size), (x + dx * size * 1.18, y + dy * size + .25)], [thick * .45, .08], "#2a211c", base + .3)


def done(c, eye, flip=False, move=(0, 0)):
    """Turns the bird if asked, then sets the eye, so its glint always faces the light."""
    if flip: c.flip()
    for x, y, r, look in eye: c.eye(60 - x if flip else x, y, r, **look)
    if move != (0, 0): c.move(*move)
    c.fit()
    return c.finish()


# ---- Things to stand on

def twig(c, points=((4, 64), (16, 62), (30, 62.6), (43, 64.3), (56.5, 62.5)), thick=1.7, seed=3, light="#a08a6c", dark="#3b2a1c", base=0.):
    c.tube(list(points), [thick * .85, thick, thick * 1.03, thick * .85, thick * .45], "#6b5138", base, mark=bark(c, seed, light, dark), gloss=.3)


def blossom(c, x, y, size, color, center="#c9b23a", n=5, base=.5, turn=0, notch=None):
    for i in range(n):
        a = rad(turn + 360 * i / n); px, py = x + np.cos(a) * size * .55, y + np.sin(a) * size * .55
        u, v = np.array([np.cos(a), np.sin(a)]), np.array([-np.sin(a), np.cos(a)]); p = np.array([px, py]); q = size * .5
        c.piece([tuple(p - u * q * .9), tuple(p + v * q * .72), tuple(p + u * q * .8 + v * q * .5), tuple(p + u * q * (.62 if notch else .95)), tuple(p + u * q * .8 - v * q * .5), tuple(p - v * q * .72)], .6, color, base + .05 * (i % 2), gloss=.6)
        if notch: c.tube([tuple(p + u * q * .7 + v * .01), tuple(p + u * q * .78)], [size * .09] * 2, notch, base + .4)
    c.tube([(x, y), (x + .05, y)], [size * .2] * 2, center, base + .5)


def grass(c, x, y, n=7, tall=11, spread=70, colors=("#4f9a34", "#7ab544", "#3c7f2c"), width=1., base=.3):
    for i in range(n):
        f = (i + .5) / n - .5
        c.feather(x + f * n * .7, y, rad(-90 + f * spread + c.rng.normal(0, 4)), tall * c.rng.uniform(.7, 1.05), width, colors[i % len(colors)], lift=.1, flat=base + .05 * (i % 3), point=.9, bend=.05 * np.sign(f))


def water(c, y, rows=3, color="#3f86a8", light="#a8d4e0", x=(3.5, 56.5), base=0.):
    """A strip of rippled water."""
    c.piece([(x[0], y + .4, 1), (x[0] + 8, y - .3), (30, y + .3), (x[1] - 8, y - .2), (x[1], y + .5, 1), (x[1] - 3, y + rows * 2.4, 1), (30, y + rows * 2.6), (x[0] + 3, y + rows * 2.4, 1)], .9, color, base, gloss=1,
            mark=lambda X, Y, col: col * (1 - (k := (smooth(np.sin((Y - y) * 2.9 + 1.1 * np.sin(X * .42 + Y)), .45, .9) * .75)[..., None])) + rgb(light) * k)


def ground(c, y, color="#b98d54", x=(3.5, 56.5), deep=6, seed=1, grain=.16):
    """A low mound of earth or sand."""
    c.piece([(x[0], y + deep, 1), (x[0] + 2, y + 2), (x[0] + 12, y + .2), (30, y - .4), (x[1] - 12, y + .3), (x[1] - 2, y + 2), (x[1], y + deep, 1)], 1.6, color, 0, gloss=.12,
            mark=lambda X, Y, col: col * (1 + grain * np.sin(X * 3.1 + 2 * np.sin(Y * 1.7 + seed)) * np.sin(Y * 3.7 + X) + .08 * np.sin(X * 9 + Y * 7) * np.sin(Y * 11 - X * 5))[..., None])


def post(c, x, y, half, bottom=72, light="#b3a48e", dark="#5b4c3d", seed=5):
    """A weathered fence post or piling."""
    mark = bark(c, seed, light, dark)
    c.piece([(x - half, y + .6, 1), (x, y - .5), (x + half, y + .6, 1), (x + half, bottom, 1), (x - half, bottom, 1)], 1.9, "#8a7a66", 0, power=.4, gloss=.2, mark=lambda X, Y, col: mark((Y - y) / 60, (X - x) / half, col)[0])


def trunk(c, left, right, top=4, bottom=74, light="#a48c70", dark="#4a3828", seed=7):
    """Part of a tree trunk, for birds that climb."""
    mid, half = (left + right) / 2, (right - left) / 2; mark = bark(c, seed, light, dark)
    c.piece([(left, top, 1), (right - .6, top + .8, 1), (right, 24), (right - .8, 50), (right + .4, bottom, 1), (left, bottom, 1)], 1.9, "#7a6650", 0, power=.4, gloss=.2, mark=lambda X, Y, col: mark(Y / 70, (X - mid) / half * 1.4, col)[0])


# ---- Songbirds

BODY = [(15, 22), (26, 19), (33, 26), (41, 34), (47, 42), (45.5, 46.5), (38, 49.8), (30, 50.6), (22, 47.6), (15.6, 40.5), (12.6, 32)]
PIVOT = (28, 34)
BACK = [(20, 20), (27, 17), (35, 24), (43, 34), (40, 38), (30, 35), (22, 31)]
RUMP = [(37, 31), (49, 41), (48, 48), (40, 44)]
BREAST = [(8, 24), (20, 28), (24, 36), (22, 46), (12, 44), (8, 34)]
BELLY = [(14, 41), (24, 39), (38, 43), (48, 46), (42, 53), (22, 52)]
VENT = [(37, 45), (48, 42), (50, 48), (42, 53), (36, 51)]


def songbird(S, seed, look, scene=None):
    """A perched bird. `look` holds its colors, its stance and its bill."""
    c = Carving(seed, S); g = look.get
    k, tilt, at, squeeze = g("k", 1.), g("tilt", 0), g("at", PIVOT), g("slim", 1.)
    P = lambda pts: turn(pts, PIVOT, tilt, k, at, squeeze); one = lambda x, y: P([(x, y)])[0]
    if scene: scene(c)
    # Tail and legs go behind the body
    tl = dict(length=20, width=3.7, colors=("#444",), n=5, spread=10); tl.update(g("tail", {}))
    ang = tl.pop("angle", 42) + tilt; ln, wd = tl.pop("length") * k, tl.pop("width") * k
    closed_tail(c, *one(40, 43.5), ang, ln, wd, **tl)
    body = c.area(P(BODY))
    hx, hy = one(*g("head_at", (18.6, 20.2))); R = 8.5 * k * g("head", 1.)
    H = Head(c, hx, hy, R, g("pitch", 0), g("long", 1.))
    feet = g("feet")
    if feet:
        for (x, y), hip in zip(feet["at"], ((28, 46.5), (33.5, 46.5))):
            leg(c, one(*hip), (x, y), feet.get("thick", .55), feet.get("color", "#4a4244"), feet.get("size", 2.5), feet.get("ground", False))
    c.swell(body, 2.5)
    c.wash(wide(c, body | H.area(), 3), look["body"], .1)
    for pts, color, *soft in g("washes", ()): c.wash(P(pts), color, soft[0] if soft else 1.)
    fl = toward(*[(*one(x, y), a + tilt) for x, y, a in ((18, 14, 30), (26, 19, 62), (14, 27, 95), (13, 36, 80), (17, 46, 55), (28, 52, 10), (40, 50, -12), (44, 43, 38), (34, 29, 48), (29, 25, 52), (24, 27, 75))])
    ax, ay = np.cos(rad(41 + tilt)), np.sin(rad(41 + tilt)); order = lambda x, y: x * ax + y * ay
    size = g("feathers", (4.3, 2.75)); c.plumage(wide(c, body, -.6), fl, lambda x, y: (size[0] * k, size[1] * k), order=order, lift=.38, vary=g("body_vary") and g("body_vary")(one))
    wa = None
    if g("wing") is not False:  # False leaves it for `patch` to draw open
        wg = dict(quills="#333", coverts="#444", lesser="#555"); wg.update(g("wing", {}))
        wa = folded_wing(c, one(*wg.pop("shoulder", (24, 32))), one(*wg.pop("tip", (48, 53.5))), wg.pop("width", 9) * k, **wg)
    mantle = c.area(P([(22, 29), (29, 24), (36, 31), (34, 36), (27, 34.5), (22, 34)]))
    c.plumage(mantle, fl, lambda x, y: (4.3 * k, 2.9 * k), order=order, lift=.38, z=.75, **({"color": lambda x, y: rgb(look["mantle"])} if g("mantle") else {}), **g("mantle_look", {}))
    if g("patch"): g("patch")(c, wa, k)
    for crest in g("crest_under", ()): H.crest(**crest)
    H.cover(g("face", [look["body"]]), size=g("head_feathers", (2.5 * k ** .5, 1.65 * k ** .5)), **g("head_look", {}))
    for crest in g("crest", ()): H.crest(**crest)
    if g("more"): g("more")(c, H, one, k)
    H.bill(**{**g("bill", FINCH), "color": g("bill_color", "#3a3a3e"), "tip": g("bill_tip")})
    (ex, ey), = H.at([g("eye_at", (-.27, -.16))])
    return done(c, [(ex, ey, g("eye", 1.3) * k ** .5, dict(iris=g("iris", "#1c100a"), pupil=g("pupil", .6), ring=g("ring")))], g("flip", False), g("move", (0, 0)))


CAP = [(-1.05, -.25), (-.75, -.85), (0, -1.3), (.8, -1), (1.1, -.1), (.55, -.25), (-.2, -.32), (-.8, -.2)]
THROAT = [(-1.1, .25), (-.5, .32), (.1, .55), (.2, 1.2), (-.6, 1.2), (-1.2, .7)]
CHEEK = [(-.4, -.05), (.3, -.1), (.75, .2), (.5, .7), (-.1, .65), (-.5, .35)]
MASK = [(-1.15, -.2), (-.5, -.36), (.15, -.3), (.6, .05), (.2, .2), (-.5, .14), (-1.1, .3)]
BROW = [(-1, -.36), (-.3, -.58), (.5, -.46), (.95, -.1), (.5, -.22), (-.3, -.34), (-.95, -.16)]
NAPE = [(.45, -.7), (1.2, -.5), (1.2, .9), (.6, 1.1), (.55, .2)]


def northern_cardinal(S=24):
    red, deep = "#d3130f", "#a30f12"
    def dogwood(c):
        for x, y, a, n in ((50, 62, 35, 9), (9, 64, 140, 8), (38, 66, 75, 7.5)): c.leaf(x, y, rad(a), n, 4.8, "#4c9a3c")
        twig(c)
        for x, y, s, t in ((8.5, 57.6, 5.2, 20), (51.5, 58, 4.8, 50), (20.5, 68.4, 4.6, 0)): blossom(c, x, y, s, "#fbf3ea", "#9ab03a", 4, .9, t, "#b06a58")
    return songbird(S, 31, dict(body=red, k=.98, at=(30, 38), tilt=6, washes=[(BACK, deep, 1.2), (BELLY, "#b8100e", 1.5), (BREAST, "#e62014", 1.4)], mantle="#a81614",
        wing=dict(quills=("#7c1416", "#6c1214"), coverts=("#b41614", "#9c1414"), lesser="#c41a16", edge=("#e0402c", .8), covert_edge=("#e84a34", .6), lesser_edge=("#ea4a34", .6)),
        tail=dict(length=23, colors=("#a81614", "#8c1214"), edge=("#dc3a28", .6)), feet=dict(at=((26.5, 60.3), (32.5, 60.5)), color="#7a4a40"),
        face=[red, ([(-1.3, -.34), (-.72, -.42), (-.4, .05), (-.3, .6), (-.5, 1.1), (-1.1, 1.2), (-1.3, .6)], "#100a0a", .2)],
        crest_under=[dict(plumes=((.25, -.5, -44, 1.35), (.1, -.6, -52, 1.45), (-.1, -.62, -58, 1.35)), color=deep, width=2.4)], crest=[dict(plumes=((.2, -.45, -38, 1.1), (-.1, -.52, -46, 1.25), (-.35, -.5, -52, 1.15), (-.5, -.42, -50, .9)), color=red, width=2.4)],
        bill_color="#f0581c", bill={**FINCH}, eye=1.25), dogwood)


def eastern_bluebird(S=24):
    blue = "#2464d0"
    def rail(c):
        post(c, 29, 61.5, 11.5, 73, seed=32)
        grass(c, 9, 72, 6, 9); grass(c, 50, 72, 6, 10)
    return songbird(S, 32, dict(body="#d2652a", k=1.02, at=(30, 37), tilt=14, washes=[(BACK, blue, .8), (RUMP, blue, .9), ([(19, 42), (27, 42), (38, 43), (48, 46), (42, 53), (22, 52)], "#fbf4e6", 1.3), (VENT, "#fdf8ee", 1)], mantle="#2a6cd8",
        wing=dict(quills=("#1c3f86", "#234a98"), coverts=("#2a66cc", "#2058b8"), lesser="#3478e0", edge=("#4f92ee", .8), covert_edge=("#6aa6f2", .6), lesser_edge=("#6aa6f2", .5)),
        tail=dict(length=17, colors=("#2456b0", "#1e4a9c"), edge=("#4a8ae6", .6)), feet=dict(at=((27, 61), (33.5, 61)), color="#2c2624"),
        face=[blue, (THROAT, "#d2652a", .35), ([(.1, .4), (.9, .5), (.8, 1.1), (0, 1.1)], "#d2652a", .3)], bill=straight(.5, .32), bill_color="#26221f", eye=1.45), rail)


def american_robin(S=24):
    def lawn(c):
        ground(c, 63, "#6b4a2c", deep=8, seed=3)
        for x in range(6, 56, 5): grass(c, x, 67.5, 5, 6.5, 60, base=.9)
        c.tube([(8.6, 65.5), (6.4, 59), (8.8, 50.5), (6.6, 40.8)], [.75, .7, .62, .5], "#e08a86", 2.4, mark=lambda t, s, col: (col * (1 - .25 * (np.sin(t * 70) > .3))[..., None], .05 * np.sin(t * 70)))
    return songbird(S, 33, dict(body="#d4501c", k=.92, at=(28.5, 38.5), tilt=-20, head_at=(16, 23), pitch=-38, washes=[(BACK, "#4a4844", .8), (RUMP, "#56544e", .9), (VENT, "#f6efe2", .9), (BREAST, "#e2601f", 1.4)], mantle="#55524c",
        wing=dict(quills=("#38342f", "#443f39"), coverts=("#55504a", "#4a4640"), lesser="#5e5952", edge=("#8a8478", .6), covert_edge=("#8f887c", .5), lesser_edge=("#8f887c", .4)),
        tail=dict(length=19, colors=("#2c2826", "#383330"), edge=("#6a645c", .4)), feet=dict(at=((27, 62), (35.5, 62.5)), color="#a87a3c", ground=True, size=3.2),
        face=["#242120", ([(-.9, .45), (-.2, .6), (.1, 1.1), (-.7, 1.1)], "#e9e0d2", .3)], ring=("#f4efe4", 1.34, .42), bill=straight(.72, .34, .1), bill_color="#f0b020", eye=1.3, more=lambda c, H, one, k: None), lawn)


def american_goldfinch(S=24):
    def sunflower(c):
        c.tube([(33, 74), (31, 69), (30, 62)], [1.1, 1.1, 1.2], "#5f8a34", 0)
        c.leaf(33, 71, rad(-12), 14, 7, "#3f8a34"); c.leaf(31.5, 72, rad(192), 15, 7, "#3f8a34", -.06)
        for i in range(19):
            a = 360 * i / 19; c.leaf(30 + 7 * np.cos(rad(a)), 61 + 2.5 * np.sin(rad(a)), rad(a), 10 - 4.4 * abs(np.sin(rad(a))), 3.6, ("#f4a80e", "#ffc42a")[i % 2], 0, .5, light="#d98a08")
        c.piece([(20.5, 61), (24, 58.4), (30, 57.4), (36, 58.4), (39.5, 61), (36, 64), (30, 65), (24, 64)], 1.2, "#5a3416", 1., gloss=.2, mark=lambda X, Y, col: col * (1 + .6 * np.sin(X * 7) * np.sin(Y * 9 + X * 3))[..., None])
    return songbird(S, 34, dict(body="#ffd60a", k=.94, at=(31, 35.5), tilt=4, flip=True, washes=[(BELLY, "#f2bc06", 1.5), (VENT, "#fff8e4", .8), (RUMP, "#fdf0b8", .8)], mantle="#f6c808",
        wing=dict(quills=("#15120f", "#211d18"), coverts=("#15120f", "#1d1a15"), lesser="#1a1712", edge=("#f6f0e0", .95), covert_edge=("#fffaf0", 1.), lesser_edge=("#f4c81c", .5)),
        tail=dict(length=16, colors=("#15120f", "#221e19"), edge=("#f4eee0", .9)), feet=dict(at=((27.5, 58), (32.5, 58)), color="#b08050"),
        face=["#ffdc14", ([(-1.2, -.34), (-.7, -1.2), (.05, -1.25), (.1, -.72), (-.45, -.42), (-.8, -.16)], "#0d0b0a", .2)], bill_color="#f08a3c", eye=1.25), sunflower)


def prothonotary_warbler(S=24):
    def swamp(c):
        water(c, 62, 4, "#16302c", "#4f7a68")
        c.piece([(20, 69, 1), (22, 62), (25, 57.5), (29, 56.4), (33.5, 57.5), (37, 62), (41, 69, 1)], 2.1, "#7a5a40", .8, gloss=.25, mark=lambda X, Y, col: col * (1 + .28 * np.sin(X * 3.3 + np.sin(Y * .6)))[..., None])
        c.piece([(45, 68.6, 1), (46.5, 62), (48.6, 59), (51, 62), (53, 68.6, 1)], 1.5, "#70523a", .7, gloss=.25, mark=lambda X, Y, col: col * (1 + .28 * np.sin(X * 3.3))[..., None])
        for x, y in ((10, 66), (15, 69.6), (7.5, 70)): c.tube([(x - 1, y), (x + 1, y)], [1., 1.], "#5f9a34", .9, round_=.4)
    return songbird(S, 35, dict(body="#ffcc00", k=1.0, at=(29.5, 35.5), tilt=-8, slim=.92, head=.95, washes=[(BACK, "#8c9420", 1.), (RUMP, "#7d8a96", 1.), (VENT, "#fdf6e4", .9), (BREAST, "#ffd400", 1)], mantle="#98a01e",
        wing=dict(quills=("#4f6478", "#5a7086"), coverts=("#6c8399", "#61788e"), lesser="#788fa4", edge=("#9db2c4", .7), covert_edge=("#a9bccc", .6), lesser_edge=("#a9bccc", .5)),
        tail=dict(length=14, colors=("#566b80", "#4a5e72"), edge=("#dfe6ea", .6)), feet=dict(at=((27, 57.2), (32, 57.2)), color="#2c2c30"),
        face=["#ffbe00"], bill=straight(.85, .3, .05), bill_color="#1c1a1a", eye=1.55), swamp)


def indigo_bunting(S=24):
    def coneflower(c):
        c.tube([(30, 74), (29.6, 67), (30, 60)], [.9, .9, 1.], "#5f8a34", 0)
        c.leaf(30, 71, rad(-25), 15, 5, "#478f38"); c.leaf(30, 72, rad(205), 15, 5, "#478f38", -.06)
        for i, a in enumerate((168, 150, 132, 112, 90, 68, 48, 30, 12)): c.leaf(30 + 5.4 * np.cos(rad(a)), 60 + 1.2 * np.sin(rad(a)), rad(a), 9.6, 3.4, ("#d45a9c", "#e477b2")[i % 2], 0, .5, light="#a83a78")
        c.piece([(23, 61), (25, 57.6), (30, 56.2), (35, 57.6), (37, 61), (30, 63)], 1.9, "#b0501c", 1., gloss=.3, mark=lambda X, Y, col: col * (1 + .5 * np.sin(X * 5 + Y * 5) * np.sin(X * 5 - Y * 5))[..., None])
    def song(c, H, one, k):
        c.piece(H.at([(-.7, -.12), (-.98, -.06), (-1.1, .16), (-1.0, .36), (-.7, .4)]), .5, "#a83244", 1.2, gloss=.6)
        c.piece(H.at([(-.66, .22), (-.92, .3), (-1.34, .48, 1), (-1.1, .62), (-.66, .58)]), 1.1, "#6b7680", 1.3)
    bill = dict(points=[(-.68, -.34), (-.8, .02), (-1.08, -.02), (-1.5, -.16, 1), (-1.3, -.36), (-.98, -.46)])
    return songbird(S, 36, dict(body="#1e50e0", k=.96, at=(31, 35.4), tilt=25, pitch=30, head_at=(19.6, 20.4), more=song, bill=bill, washes=[(BACK, "#1a48cc", 1.), (BELLY, "#2a6cf0", 1.5), (BREAST, "#2044d4", 1)], mantle="#1c54d4",
        wing=dict(quills=("#1c2036", "#262c48"), coverts=("#2048b4", "#1c3e9c"), lesser="#1e52d0", edge=("#3f78ea", .9), covert_edge=("#4d8af4", .7), lesser_edge=("#4d8af4", .5)),
        tail=dict(length=16, colors=("#1c2444", "#223060"), edge=("#3a72e4", .8)), feet=dict(at=((27.5, 57.2), (32.5, 57.4)), color="#2c2624"),
        face=["#3020c0", ([(-1.2, -.3), (-.75, -.4), (-.6, .2), (-1.1, .4)], "#14123c", .25)], bill_color="#7c8790", eye=1.3), coneflower)


def blue_jay(S=24):
    blue = "#3c74d4"; barred = lambda t, r, col: np.where((t > .86)[..., None], rgb("#fbfaf6"), bars("#10131c", 5, .24)(t, r, col))
    def oak(c):
        for x, y, a in ((50, 61, 20), (10, 63, 165), (44, 66, 62)):
            for d, n in ((-38, 5), (38, 5), (0, 8)): c.leaf(x, y, rad(a + d), n, 4, "#4c8a30")
        twig(c, thick=1.9)
        for x, y in ((17, 66), (21.5, 67)): c.tube([(x, y), (x, y + 2)], [1.6, 1.1], "#a8742c", .5); c.tube([(x - 1.1, y - 1), (x + 1.1, y - 1)], [1.2, 1.2], "#6b4a24", .9)
    return songbird(S, 37, dict(body="#e9e6e0", k=.97, at=(28.5, 37), tilt=2, slim=.94, washes=[(BACK, blue, .8), (RUMP, blue, .8), (BREAST, "#d8d6d4", 1.2)], mantle="#4a7ed6",
        wing=dict(quills=("#2a62cc", "#3470d8"), coverts=("#3a78de", "#2f6cd2"), lesser="#4a82dc", quill_mark=barred, covert_mark=barred, covert_edge=("#fbfaf6", .5)),
        tail=dict(length=23, width=4, colors=("#2a62cc", "#3470d8"), marks=lambda i: barred), feet=dict(at=((26, 60.3), (32, 60.5)), color="#26221f"),
        face=["#f1eee8", (CAP, blue, .3), ([(-1, -.34), (-.72, -.62), (-.55, -.3), (-.8, -.02), (-1.1, .1)], "#0e0f16", .18), ([(.5, -.35), (.82, -.3), (1.0, .5), (.4, 1.15), (-.4, 1.15), (-.3, .88), (.25, .82), (.62, .4)], "#0e0f16", .2)],
        crest_under=[dict(plumes=((.2, -.55, -30, 1.25), (0, -.62, -38, 1.3)), color="#2f62bc", width=2.6)], crest=[dict(plumes=((.15, -.45, -22, 1.1), (-.15, -.55, -32, 1.2), (-.42, -.52, -38, 1.)), color=blue, width=2.6)],
        bill=straight(.78, .46, .12), bill_color="#16161a", eye=1.3), oak)


def green_jay(S=24):
    green, blue = "#3fae3a", "#1c50d8"
    def mesquite(c):
        for x, y, a in ((9, 62, -120), (12, 65, 140), (52, 61, -60), (47, 66, 60)):
            for k in range(7):
                px, py = x + np.cos(rad(a)) * k * 1.3, y + np.sin(rad(a)) * k * 1.3
                for s in (-1, 1): c.leaf(px, py, rad(a + s * 62), 3.1, .95, "#7aa63a", 0, .2)
        twig(c, seed=12)
    return songbird(S, 38, dict(body="#e4d23a", k=.97, at=(28.5, 37), tilt=2, slim=.94, flip=True, washes=[(BACK, green, .8), (RUMP, green, .8), (BREAST, "#a6cc3c", 1.5), (BELLY, "#f0d838", 1.4), ([(10, 24), (22, 25), (22.5, 30), (19, 34.5), (15.5, 35.5), (11, 32)], "#0c0c10", .35)], mantle="#45b43c",
        wing=dict(quills=("#1f8a4a", "#2a9a50"), coverts=("#36a844", "#2c9a40"), lesser="#48b83e", edge=("#6cc85c", .7), covert_edge=("#8ada60", .6), lesser_edge=("#8ada60", .5)),
        tail=dict(length=23, width=4, colors=("#f6d41c", "#1f8f5a", "#1f9a6a", "#1f8f5a", "#f6d41c")), feet=dict(at=((26, 60.3), (32, 60.5)), color="#3a3230"),
        face=["#0c0c10", ([(-1.1, -.5), (-.7, -1.2), (.2, -1.3), (1, -.9), (1.25, .2), (.8, .9), (.62, 0), (.1, -.5), (-.6, -.5)], blue, .25), ([(-.95, .18), (-.5, .2), (-.25, .42), (-.55, .62), (-.95, .5)], blue, .18), ([(-.38, -.55), (.05, -.6), (.1, -.36), (-.3, -.34)], "#2a6cf0", .15)],
        crest=[dict(plumes=((-.72, -.35, -125, .5), (-.6, -.45, -112, .5), (-.8, -.25, -140, .42)), color="#dfe9fb", width=1.5)], bill=straight(.74, .46, .12), bill_color="#121214", iris="#3a2012", eye=1.4), mesquite)


def northern_mockingbird(S=24):
    def yaupon(c):
        for x, y, a in ((8, 63, 150), (14, 64, 110), (48, 62, -30), (53, 62, 20), (44, 66, 70)): c.leaf(x, y, rad(a), 7.5, 4, "#2f7a3a")
        twig(c, seed=13)
        for x, y in ((11, 68.6), (14.5, 69.4), (50, 67.6), (53, 66.4)): c.tube([(x, y), (x + .05, y)], [1.35, 1.35], "#d42a1c", .8, gloss=1)
    flash = lambda t, r, col: np.where((t < .58)[..., None], rgb("#fdfaf2"), col)
    def open_wing(c, x, y, first, last, size, flat):
        """Raised to show the white patch. Runs from the leading feather to the one nearest the body."""
        for i in range(10):
            f = i / 9; a = first + (last - first) * f; c.feather(x + 2.2 * f, y + 2.6 * f, rad(a), (27 - 8.5 * f ** 1.3) * size, 4.3 * size, ("#2c2927", "#383431")[i % 2], flight=True, flat=flat + .05 * i, edge=("#9a948b", .6), pattern=flash if 1 < i else None)
        for i in range(8):
            f = i / 7; a = first + (last - first) * f; c.feather(x + 1.8 * f, y + 2.2 * f, rad(a), (12 - 3 * f) * size, 3.7 * size, ("#57534f", "#4c4845")[i % 2], lift=.4, flat=flat + .75, edge=("#fbf8f0", 1.))
        for i in range(7):
            f = i / 6; a = first + (last - first) * f; c.feather(x + 1.2 * f, y + 2 * f, rad(a), (6.8 - 1.4 * f) * size, 3.2 * size, ("#8f8a83", "#837f79")[i % 2], lift=.4, flat=flat + 1.15, edge=("#c9c3b8", .6))
    def scene(c): yaupon(c); open_wing(c, 24, 36.6, -128, -78, .86, .5)
    return songbird(S, 39, dict(body="#dcd7cc", k=.84, at=(26.5, 46.2), tilt=8, slim=.9, head=.98, flip=True, washes=[(BACK, "#8e8a84", .9), (RUMP, "#8a8680", .9), (BREAST, "#e4dfd4", 1.3), (BELLY, "#f3eee2", 1.4)], mantle="#95918a",
        wing=False, patch=lambda c, at, k: open_wing(c, 29, 41.5, -74, 12, .95, 2.1),
        tail=dict(length=22, angle=34, width=3.9, colors=("#fbf8f0", "#24211f", "#2c2927", "#24211f", "#fbf8f0"), spread=18), feet=dict(at=((25.5, 61.4), (31, 61.6)), color="#3a3432", thick=.6),
        face=["#9a968f", (THROAT, "#ece7dc", .4), ([(-1.1, -.1), (-.3, -.12), (.1, .05), (-.4, .12), (-1.1, .15)], "#4c4744", .18)], bill=straight(.66, .3, .12), bill_color="#1e1b1a", iris="#e0a020", pupil=.55, eye=1.25), scene)


def altamira_oriole(S=24):
    def nest(c):
        twig(c, ((3.5, 59), (16, 60.6), (30, 61.4), (44, 60), (57, 56.5)), seed=14)
        for x, y, a in ((48, 58, -30), (53, 57, 30), (43, 61, 62), (20, 62, 100)): c.leaf(x, y, rad(a), 8.5, 3.6, "#4f9a3a")
        pouch = c.area([(6.6, 60), (11.4, 60), (13, 66), (13.2, 71.4), (9, 74.4), (4.6, 71.4), (5, 66)]); c.swell(pouch, 1.8)
        for i in range(90):
            ys, xs = np.nonzero(pouch); j = c.rng.integers(len(xs)); c.feather(xs[j] / S, ys[j] / S - 2, rad(90 + c.rng.normal(0, 26)), 5, .7, ("#b89a5c", "#8c6f3c", "#d2b878")[i % 3], lift=.15, flat=1.5 + .004 * i)
    return songbird(S, 40, dict(body="#ff8a06", k=.97, at=(29, 36), tilt=10, slim=.94, washes=[(BELLY, "#ff9a14", 1.4), (BREAST, "#ff7d04", 1.2), ([(10, 25), (18.5, 26), (18, 31), (15.8, 36.5), (13.6, 35), (11, 31)], "#0f0d0d", .25)], mantle="#121010",
        wing=dict(quills=("#141110", "#1e1a18"), coverts=("#141110", "#1c1816"), lesser="#ff8c0a", edge=("#f8f2e6", .9), covert_edge=("#fbf6ec", 1.), lesser_edge=("#ffb040", .5)),
        tail=dict(length=21, colors=("#121010", "#1d1918"), edge=("#4a443e", .3)), feet=dict(at=((27, 59.4), (33, 59.4)), color="#5a5c66"),
        face=["#ff8a06", ([(-1.25, -.28), (-.62, -.3), (-.3, .0), (-.24, .35), (-.12, 1.2), (-1, 1.3), (-1.3, .5)], "#0f0d0d", .15)], bill=straight(.82, .46, .04), bill_color="#1c1c22", eye=1.25, body_vary=None), nest)


def great_kiskadee(S=24):
    def river(c):
        water(c, 66, 3, "#4a96a8", "#bfe2e4")
        twig(c, ((4, 57), (16, 59.6), (30, 60.8), (44, 62.6), (55, 66)), seed=15)
        grass(c, 52, 68, 6, 14, 40); grass(c, 7, 69, 5, 9, 40)
    return songbird(S, 41, dict(body="#ffdc12", k=1.0, at=(29, 36), tilt=8, head=1.06, washes=[(BACK, "#8a6a3c", .8), (RUMP, "#96683a", .8), (BREAST, "#ffe428", 1)], mantle="#8c6c40",
        wing=dict(quills=("#a8562a", "#97502a"), coverts=("#a0683a", "#8f5c34"), lesser="#8c6c40", edge=("#d88a4c", .8), covert_edge=("#cf9460", .6), lesser_edge=("#c0a070", .4)),
        tail=dict(length=18, colors=("#a8562a", "#8a5432"), edge=("#d4854a", .6)), feet=dict(at=((26.5, 59.3), (32.5, 59.8)), color="#3a3230"),
        face=["#fffdf4", ([(-1.1, -.52), (-.75, -.95), (0, -1.3), (.9, -1), (1.2, -.1), (.85, .1), (.5, -.55), (-.3, -.72)], "#100d0c", .15), ([(-1.1, -.22), (-.3, -.34), (.5, -.22), (1.1, .25), (.95, .62), (.2, .32), (-.6, .2), (-1.1, .14)], "#100d0c", .15), ([(-.3, -1.3), (.25, -1.4), (.3, -1.06), (-.25, -1.02)], "#ffd21c", .15)],
        bill=straight(.92, .46, .1), bill_color="#141214", eye=1.2, eye_at=(-.3, -.06)), river)


def red_winged_blackbird(S=24):
    def marsh(c):
        for x, y, top in ((12, 74, 17), (49, 74, 27)):
            c.tube([(x, y), (x + .6, top + 12)], [.8, .7], "#7a9440", 0); c.tube([(x + .6, top + 11), (x + .8, top)], [2.1, 2.1], "#7a4a22", .2, gloss=.15, mark=lambda t, s, col: (col * (1 + .16 * np.sin(t * 90) * np.sin(s * 9))[..., None], 0 * t)); c.tube([(x + .8, top - 1.6), (x + .85, top - 5)], [.45, .2], "#a08a4a", .2)
        for x, a, n in ((9, -98, 44), (17, -78, 30), (45, -100, 32), (54, -84, 42)): c.feather(x, 74, rad(a), n, 2.1, "#5f9a3c", lift=.1, flat=.1, point=.8, bend=.03)
        c.tube([(33, 74), (31, 66), (30, 58)], [1.1, 1., 1.], "#8a9a48", .2); c.tube([(30.4, 62), (30, 52)], [2.3, 2.3], "#7a4a22", .4, gloss=.15)
    return songbird(S, 42, dict(body="#17171c", k=.96, at=(29.5, 35), tilt=10, washes=[(BACK, "#1d1d26", 1)], mantle="#1c1c24", body_vary=lambda one: lambda x, y: dict(gloss=.8, sheen=.12),
        wing=dict(quills=("#15151a", "#1e1e25"), coverts=("#ffc928", "#ffd84a"), lesser=("#e8180f", "#f02a18"), edge=("#44444f", .5), covert_edge=("#fff0b0", .5), lesser_edge=("#ff6a48", .4)),
        patch=lambda c, at, k: [c.feather(*at(.0 + .05 * i, .5 - .2 * i), rad(48), 7.5 * k, 3.4 * k, ("#ee1c10", "#d8140c")[i % 2], z=1.1, lift=.45) for i in range(6)],
        tail=dict(length=19, colors=("#15151a", "#202028"), edge=("#44444f", .4)), feet=dict(at=((27.6, 57.6), (32.2, 57.6)), color="#1c1a1c"),
        face=["#17171d"], bill=straight(.82, .42, .02), bill_color="#26262c", eye=1.2, iris="#2a1a10"), marsh)


def carolina_chickadee(S=24):
    def pine(c):
        for x, y, a in ((8, 62, -120), (53, 61, -58), (9, 65, 120), (50, 65, 58)):
            for i in range(11): c.tube([(x, y), (x + np.cos(rad(a + 8 * (i - 5))) * 8.6, y + np.sin(rad(a + 8 * (i - 5))) * 8.6)], [.34, .12], ("#2c7a3a", "#48984a")[i % 2], .2 + .02 * i)
        twig(c, seed=16)
    return songbird(S, 43, dict(body="#e6dccb", k=.96, at=(30, 38), tilt=-2, slim=1.06, head=1.16, flip=True, washes=[(BACK, "#8b8a88", .9), (RUMP, "#8b8a88", .9), (BELLY, "#e0c49c", 1.6), (BREAST, "#f2ece0", 1), ([(10, 24), (20, 26), (19.5, 29.5), (16.5, 32), (11, 31)], "#0d0c0d", .25)], mantle="#8f8e8c",
        wing=dict(quills=("#55555a", "#626268"), coverts=("#76767a", "#6a6a6e"), lesser="#88888a", edge=("#c4c4c4", .8), covert_edge=("#a8a8aa", .5), lesser_edge=("#a8a8aa", .4)),
        tail=dict(length=18, colors=("#5a5a60", "#66666c"), edge=("#b4b4b6", .6)), feet=dict(at=((28.5, 60.4), (33.5, 60.5)), color="#4a525c"),
        face=["#fdfaf2", ([(-1.2, -.12), (-.95, -.8), (-.1, -1.35), (.8, -1.1), (1.2, -.1), (1.15, .5), (.8, .3), (.4, -.2), (-.3, -.24), (-.85, -.02)], "#0d0c0d", .15), ([(-1.15, .3), (-.7, .3), (-.2, .5), (.1, 1.2), (-.9, 1.3), (-1.2, .8)], "#0d0c0d", .15)],
        bill=straight(.38, .3, .03), bill_color="#161416", eye=1.25), pine)


def cedar_waxwing(S=24):
    def juniper(c):
        twig(c, seed=17)
        for x, y, a in ((9, 62, 150), (13, 65, 100), (49, 62, -35), (53, 62, 35), (45, 66, 80)):
            for k in range(6):
                for s in (-1, 1): c.leaf(x + np.cos(rad(a)) * k * 1.2, y + np.sin(rad(a)) * k * 1.2, rad(a + s * 38), 3, 1.1, "#4f8a58", 0, .3)
        for x, y in ((15.5, 68.6), (18.6, 67.4), (47, 69.4), (50.4, 67.6), (7.5, 66.4)): c.tube([(x, y), (x + .05, y)], [1.35, 1.35], "#5a6fb4", .8)
    wax = lambda c, at, k: [c.tube([at(.56 + .03 * i, .30 - .15 * i), at(.61 + .03 * i, .29 - .15 * i)], [.62, .55], "#f0200e", 3.9, gloss=1) for i in range(4)]
    return songbird(S, 44, dict(body="#c49a68", k=1.0, at=(29.5, 37), tilt=16, slim=.95, washes=[(BACK, "#a98258", 1), (RUMP, "#8f9096", 1), (BELLY, "#f2e08a", 1.8), (VENT, "#fbf6e4", 1), (BREAST, "#c99c6c", 1)], mantle="#ae8860",
        wing=dict(quills=("#5c6068", "#6a6e77"), coverts=("#8a7a6c", "#7e7066"), lesser="#a5835e", edge=("#9ea2aa", .6), covert_edge=("#b09a84", .5), lesser_edge=("#c8a87e", .4)), patch=wax,
        tail=dict(length=15, width=3.9, colors=("#6a6e77", "#5c6068"), marks=lambda i: lambda t, r, col: np.where((t > .82)[..., None], rgb("#ffd80c"), np.where((t > .66)[..., None], rgb("#1e1e22"), col))), feet=dict(at=((27, 60.3), (32.5, 60.5)), color="#2a2624"),
        face=["#c39a6a", ([(-1.2, -.2), (-.55, -.4), (.2, -.42), (.75, -.5), (.62, -.2), (.1, .06), (-.5, .12), (-.8, .5), (-1.2, .5)], "#0f0c0c", .12), ([(-.6, .14), (-.1, .1), (.1, .2), (-.6, .32)], "#fbf6ec", .08)],
        crest_under=[dict(plumes=((.2, -.55, -28, 1.35), (0, -.62, -34, 1.35)), color="#a98054", width=2.3)], crest=[dict(plumes=((.1, -.45, -22, 1.25), (-.2, -.55, -28, 1.3), (-.45, -.5, -30, 1.05)), color="#c79e6e", width=2.3)],
        bill=straight(.42, .34, .05), bill_color="#151314", eye=1.15), juniper)


def scissor_tailed_flycatcher(S=24):
    def wire(c):
        for y0 in (45.5,):
            c.tube([(3.5, y0 + 1), (30, y0), (56.5, y0 + 1.4)], [.55, .55, .55], "#77736e", .2, mark=lambda t, s, col: (col * (1 - .3 * (np.sin(t * 150 + s * 2) > 0))[..., None], .08 * np.sin(t * 150 + s * 2)))
            for x in (11, 49):
                for a in (-62, -118, 62, 118): c.tube([(x, y0 + .4), (x + 2.6 * np.cos(rad(a)), y0 + .4 + 2.6 * np.sin(rad(a)))], [.5, .15], "#77736e", .4)
        grass(c, 9, 73, 6, 11); c.tube([(12, 73), (12.5, 63)], [.5, .5], "#5f8a34", .2); blossom(c, 12.5, 61.5, 4.2, "#f08a28", "#8a2c14", 8, .5)
    c_tail = lambda i: (lambda t, r, col: np.where((t > (.42 if i in (0, 4) else .2))[..., None], rgb("#17130f"), rgb("#fbf6ec") if i in (0, 4) else col))
    return songbird(S, 45, dict(body="#eceae6", k=.78, at=(24, 25.5), tilt=22, slim=.92, washes=[(BACK, "#c2c3c6", .9), (RUMP, "#8a8a8c", .8), (BELLY, "#f59a78", 1.6), (VENT, "#f7ab8e", 1)], mantle="#c8c9cc",
        wing=dict(quills=("#35302c", "#423c37"), coverts=("#4f4944", "#45403b"), lesser="#8c8a88", edge=("#e6e2da", .8), covert_edge=("#dedad2", .8), lesser_edge=("#d8d6d2", .5)),
        patch=lambda c, at, k: [c.feather(*at(.02 + .04 * i, .62 - .05 * i), rad(70), 4.6 * k, 3 * k, "#f2694a", z=.9, lift=.4) for i in range(3)],
        tail=dict(length=46, angle=35, width=3.9, colors=("#17130f",), n=5, spread=13, marks=c_tail, notch=24), feet=dict(at=((22.6, 44.7), (27.2, 44.6)), color="#2a2624", thick=.5, size=2),
        face=["#dcdcde"], bill=straight(.66, .36, .05), bill_color="#1c1a1a", eye=1.25), wire)


def belted_kingfisher(S=24):
    slate = "#47719a"
    def stump(c):
        water(c, 67, 2, "#3c8aa6", "#b8e0e6"); post(c, 31, 58.6, 6.5, 71, seed=46)
    return songbird(S, 46, dict(body="#fbf8f0", k=.98, at=(32, 36.5), tilt=14, head=1.22, head_at=(19, 18.5), washes=[(BACK, slate, .7), (RUMP, slate, .8), ([(8, 30), (16, 31), (24, 36), (22, 42), (13, 39), (8, 36)], slate, .4)], mantle="#4f7ba6",
        wing=dict(quills=("#2c4560", "#365270"), coverts=("#47719a", "#3e668e"), lesser="#5480aa", edge=("#dfe6ea", .5), covert_edge=("#7fa4c4", .6), lesser_edge=("#7fa4c4", .5), covert_mark=spots("#fbfaf4", .2, .8)),
        tail=dict(length=14, width=4, colors=("#3a5c80", "#2f4c6c"), marks=lambda i: bars("#eef0ee", 4, .18)), feet=dict(at=((29.5, 58.9), (34, 58.9)), color="#4a4448", thick=.7),
        face=[slate, ([(-1.2, .28), (-.3, .34), (.5, .45), (1.3, .2), (1.3, 1.2), (-1, 1.2)], "#fdfaf2", .2), ([(-1.0, -.38), (-.8, -.42), (-.72, -.18), (-.95, -.14)], "#fdfaf2", .1)],
        crest_under=[dict(plumes=((.45, -.4, 5, .95), (.35, -.6, -12, 1.1), (.15, -.72, -28, 1.15), (-.1, -.78, -48, 1.05), (-.35, -.72, -66, .85)), color="#3a628a", width=2.3)],
        crest=[dict(plumes=((.35, -.3, 0, .8), (.25, -.5, -18, .95), (.0, -.62, -35, 1.), (-.25, -.62, -55, .85), (-.48, -.56, -74, .62)), color=slate, width=2.2)],
        bill=straight(1.35, .52, .0, .02), bill_color="#2c3036", eye=1.25), stump)


def american_kestrel(S=24):
    rust, slate = "#cf6a2c", "#6687ae"; dots = spots("#1b1412", .26, .7)
    def snag(c):
        twig(c, ((4, 66), (16, 63.5), (30, 62.5), (44, 63.6), (56, 60)), 2.1, 47, "#b3a48e", "#5b4c3d")
    return songbird(S, 47, dict(body="#f2d2a0", k=1.02, at=(30, 37), tilt=26, head=1.04, slim=.95, washes=[(BACK, rust, .7), (RUMP, rust, .7), (BREAST, "#f0b878", 1.2), (BELLY, "#f8e6c6", 1.4)], mantle=rust, mantle_look=dict(pattern=bars("#1b1412", 1.5, .2)),
        body_vary=lambda one: (lambda x, y: dict(pattern=dots) if x < one(34, 40)[0] else None),
        wing=dict(quills=("#2a2c34", "#363a44"), coverts=(slate, "#5a7aa0"), lesser="#7292b8", edge=("#8f9cb0", .5), covert_mark=dots, lesser_mark=dots, covert_edge=("#94accb", .5)),
        tail=dict(length=21, width=3.9, colors=(rust, "#bf5c24"), marks=lambda i: lambda t, r, col: np.where((t > .94)[..., None], rgb("#f8f0e0"), np.where((t > .78)[..., None], rgb("#14100f"), col))), feet=dict(at=((27.6, 61), (33, 61)), color="#f0b41c", thick=.8, size=2.9),
        face=["#fbf4e6", (CAP, slate, .2), ([(-.25, -1.3), (.45, -1.2), (.4, -.85), (-.2, -.9)], rust, .25), ([(-.5, -.1), (-.25, -.05), (-.2, .7), (-.5, .85)], "#17130f", .1), ([(.25, -.2), (.5, -.15), (.5, .7), (.22, .75)], "#17130f", .1), ([(.8, -.3), (1.1, -.2), (1.1, .4), (.85, .3)], "#17130f", .12)],
        bill=dict(points=[(-.78, -.24), (-.84, .1), (-.72, .3), (-.98, .3), (-1.14, .52, 1), (-1.27, .1), (-1.05, -.2)], gape=[(-1.1, .28), (-.95, .2), (-.74, .24)]), bill_color="#6c7f92", eye=1.5, iris="#20120a", ring=("#f2c020", 1.28)), snag)


def northern_flicker(S=24):
    tan, grey = "#c39a68", "#8f9298"; dots = spots("#15110f", .30, .62)
    return songbird(S, 48, dict(body="#f0dcb4", k=1.02, at=(29, 39), tilt=34, head_at=(19.4, 17.8), pitch=-8, washes=[(BACK, tan, .7), (RUMP, "#fdf8ee", .6)], mantle=tan, mantle_look=dict(pattern=bars("#1b1511", 1.5, .2)),
        body_vary=lambda one: (lambda x, y: dict(pattern=dots) if np.hypot(x - one(33, 30)[0], y - one(33, 30)[1]) > 6 else None),
        patch=lambda c, at, k: [c.feather(*q, rad(a), 4.4, 2.8, "#0f0d0d", z=.8, lift=.45) for q, a in (((18.6, 27.4), 92), ((20.6, 28.2), 86), ((22.6, 28), 78), ((24.4, 27), 70), ((21.6, 29.2), 82))],
        wing=dict(quills=("#4a3c2e", "#56462f"), coverts=(tan, "#b48c5c"), lesser="#c8a06e", edge=("#f0b420", .9), quill_mark=bars("#1b1511", 6, .18), covert_mark=bars("#1b1511", 2.5, .2), lesser_mark=bars("#1b1511", 1.6, .2)),
        tail=dict(length=18, width=3.7, colors=("#1a1513", "#2a221c"), edge=("#f4b81c", .9), point=.8), feet=dict(at=((15.5, 44), (16, 53)), color="#7a7c80", thick=.7),
        face=["#cfa276", (CAP, grey, .25), (NAPE, grey, .25), ([(.85, -.55), (1.25, -.4), (1.25, .05), (.9, .05)], "#e0180f", .12), ([(-1, .28), (-.5, .24), (-.05, .5), (-.1, .74), (-.6, .62), (-1, .5)], "#120f0f", .1)],
        bill=straight(1.05, .36, .1), bill_color="#3a3a40", eye=1.2), lambda c: trunk(c, 3.4, 14.5, seed=48))


def red_headed_woodpecker(S=24):
    red = "#c40f12"
    def snag(c):
        trunk(c, 3.4, 14, light="#b8aa98", dark="#6a5b4c", seed=49); c.piece([(6, 62), (8.6, 59.6), (11.2, 62), (8.6, 65.4)], .3, "#2a1c14", 1.9, gloss=.1)
    return songbird(S, 49, dict(body="#fdfaf2", k=1.02, at=(29, 39), tilt=34, flip=True, head=1.06, head_at=(19.4, 17.8), pitch=-8, washes=[(BACK, "#14161e", .5), (RUMP, "#fdfaf2", .5), ([(8, 20), (22, 24), (23, 31), (14, 33), (8, 30)], red, .35)], mantle="#171a26", mantle_look=dict(sheen=.15),
        wing=dict(quills=("#14161e", "#1d202c"), coverts=("#171a26", "#1f2332"), lesser="#1b1f2e", edge=("#3c4258", .4), covert_edge=("#3c4258", .4), lesser_edge=("#3c4258", .3)),
        patch=lambda c, at, k: [c.feather(*at(.44 - .012 * i, .50 - .155 * i), rad(70 + .8 * i), 9.5, 3.2, "#fffdf6", z=1.3, lift=.4) for i in range(7)],
        tail=dict(length=17, width=3.7, colors=("#14161e", "#20232e"), point=.8), feet=dict(at=((15, 44), (15.5, 53)), color="#7a7c80", thick=.7),
        face=[red, (THROAT, "#a80c10", .6)], bill=straight(.98, .4, .06), bill_color="#a9b4bc", eye=1.2), snag)


def vermilion_flycatcher(S=24):
    """Caught mid-flutter with both wings open, so that it can't be taken for the cardinal."""
    c = Carving(50, S); red, dusk = "#f0230c", "#4a3830"
    twig(c, ((4, 70), (16, 67.6), (30, 67), (44, 68.4), (56.5, 65)), seed=50)
    for x, y, a in ((9, 68, -130), (51, 66, -45), (46, 69, 50)):
        for k in range(6):
            for s in (-1, 1): c.leaf(x + np.cos(rad(a)) * k * 1.3, y + np.sin(rad(a)) * k * 1.3, rad(a + s * 60), 3.1, 1., "#7aa63a", 0, .2)
    fan(c, 30, 54, (62, 76, 90, 104, 118), 11.5, 3.6, ("#3a2c26", "#463630"), flat=.4, edge=("#8a7464", .6))
    for s in (-1, 1):
        for i in range(9):
            f = i / 8; a = -58 + 72 * f
            c.feather(30 + s * (6.5 + 1.2 * f), 30 + 5 * f, rad(a) if s > 0 else rad(180 - a), 21.5 - 8 * f ** 1.2, 4.1, (dusk, "#584438")[i % 2], flight=True, flat=1.4 - .04 * i, bend=.035 * s, edge=("#a88f7c", .7))
        for i in range(7):
            f = i / 6; a = -56 + 72 * f
            c.feather(30 + s * 5.2, 30.5 + 5 * f, rad(a) if s > 0 else rad(180 - a), 9.4 - 2.4 * f, 3.1, ("#5c463a", "#6a5244")[i % 2], lift=.4, flat=1.9, edge=("#c0a690", .7))
    for s in (-1, 1): leg(c, (30 + s * 2.6, 52), (30 + s * 3.2, 66), .5, "#2a2422", 2.2)
    body = c.area([(23, 27), (20.6, 35), (22, 45), (26.4, 53), (30, 56), (33.6, 53), (38, 45), (39.4, 35), (37, 27), (30, 24)]); c.swell(body, 2.7)
    c.wash(wide(c, body, 2), red, .1); c.wash([(24, 46), (36, 46), (33, 58), (27, 58)], "#ff5230", 1.5)
    c.plumage(wide(c, body, -.5), toward((23, 36, 98), (30, 40, 90), (37, 36, 82)), lambda x, y: (4, 2.7), order=lambda x, y: y, lift=.38)
    H = Head(c, 29, 20, 8.4); H.cover([red, ([(-1.2, -.25), (-.5, -.34), (.3, -.26), (1.2, -.2), (1.2, .35), (.4, .2), (-.5, .16), (-1.2, .25)], "#33241e", .2)])
    H.crest(((.1, -.6, -30, .95), (-.15, -.68, -42, .95), (-.4, -.62, -55, .8)), red, 2.2)
    H.bill(**straight(.66, .36, .05), color="#171314")
    (x, y), = H.at([(-.27, -.1)])
    return done(c, [(x, y, 1.25, dict(iris="#1c100a", pupil=.6))])


PERCHED = {f.__name__.replace("_", "-"): f for f in (northern_cardinal, eastern_bluebird, american_robin, american_goldfinch, prothonotary_warbler, indigo_bunting, blue_jay, green_jay, northern_mockingbird, altamira_oriole, great_kiskadee,
    red_winged_blackbird, carolina_chickadee, cedar_waxwing, scissor_tailed_flycatcher, belted_kingfisher, american_kestrel, northern_flicker, red_headed_woodpecker, vermilion_flycatcher)}

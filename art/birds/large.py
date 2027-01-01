"""The larger birds: hunters, runners, waders and swimmers. Each has its own outline."""
import numpy as np

from birds import bars, petals, rad, rgb, scaly, smooth, spots, streak, toward, wide
from flock import CAP, THROAT, Head, closed_tail, done, fan, folded_wing, grass, ground, leg, post, straight, twig, water
from sculpt import Carving


# ---- Larger birds, each from its own outline

def standing(S, seed, look, scene=None):
    """A bird given by its outline: `body` may hold the whole neck. Used for waders, ducks and ground birds."""
    c = Carving(seed, S); g = look.get
    if scene: scene(c)
    for t in g("tails", ()): closed_tail(c, **{**dict(n=5, spread=10), **t})
    for l in g("legs", ()): leg(c, **l)
    if g("under"): g("under")(c)
    body = c.area(look["body"]); c.swell(body, g("rise", 2.5))
    c.wash(wide(c, body, 4), look["color"], .1)
    for pts, color, *soft in g("washes", ()): c.wash(pts, color, soft[0] if soft else 1.)
    a = rad(g("axis", 30)); order = g("order", lambda x, y: x * np.cos(a) + y * np.sin(a))
    size = g("feathers", (4.4, 2.8)); fl = toward(*look["flow"])
    c.plumage(wide(c, body, -.5), fl, size if callable(size) else lambda x, y: size, order=order, lift=.36, vary=g("vary"))
    at = None
    if g("wing"):
        wg = dict(look["wing"]); at = folded_wing(c, wg.pop("shoulder"), wg.pop("tip"), wg.pop("width"), **wg)
    if g("mantle"):
        m = look["mantle"]; c.plumage(c.area(m["area"]), fl, lambda x, y: m.get("size", (4.4, 3)), order=order, lift=.38, z=m.get("z", .8), color=lambda x, y: rgb(m["color"]), **m.get("look", {}))
    if g("over"): g("over")(c, at)
    eyes = []
    if g("head"):
        h = dict(look["head"]); H = Head(c, *h.pop("at"), h.pop("R"), h.pop("pitch", 0), h.pop("long", 1.)); eye = h.pop("eye"); bill = h.pop("bill"); crests = h.pop("crest", ()); more = h.pop("more", None); late = h.pop("late", None)
        for plumes in h.pop("crest_under", ()): H.crest(**plumes)
        H.cover(h.pop("face"), size=h.pop("size", (2.3, 1.5)), **h)
        for plumes in crests: H.crest(**plumes)
        if more: more(c, H)
        H.bill(**bill)
        if late: late(c, H)
        (x, y), = H.at([eye.get("at", (-.27, -.16))])
        eyes = [(x, y, eye["r"], {k: v for k, v in eye.items() if k not in ("r", "at")})]
    return done(c, eyes, g("flip", False), g("move", (0, 0)))


def bald_eagle(S=24):
    def snag(c):
        twig(c, ((3.5, 69), (16, 67), (30, 66), (44, 66.4), (57, 69)), 2.6, 51, "#b9a78c", "#473a2e")
        for x, y, a in ((50, 66, -70), (8, 67, -110)):
            for i in range(11): c.tube([(x, y), (x + np.cos(rad(a + 8 * (i - 5))) * 8, y + np.sin(rad(a + 8 * (i - 5))) * 8)], [.34, .12], ("#2c7a3a", "#48984a")[i % 2], .2 + .02 * i)
    brown = "#4a2f1e"
    hook = dict(points=[(-.62, -.5), (-.98, -.48), (-1.42, -.28), (-1.66, .16), (-1.62, .66, 1), (-1.42, .34), (-1.1, .36), (-.7, .46), (-.72, 0)], gape=[(-1.42, .3), (-1.1, .24), (-.62, .36)], color="#ffc21a", top=2.1)
    def brow(c, H):
        for i in range(4): x, y = H.at([(-.62 + .2 * i, -.42 + .02 * i)])[0]; c.feather(x, y, rad(-4), 3.2, 1.4, "#f2eadb", z=1.0, lift=.25)
    return standing(S, 51, dict(body=[(19, 20), (30, 17), (38, 24), (44, 36), (45, 48), (40, 57), (31, 59.5), (22, 56), (16.5, 47), (15.6, 34)], color=brown,
        flow=((20, 30, 95), (20, 48, 84), (36, 30, 72), (40, 50, 78), (30, 56, 90)), axis=80, feathers=(5, 3.3), vary=lambda x, y: dict(edge=("#8a6444", .6)),
        tails=[dict(x=38, y=54, angle=72, length=18, width=4.4, colors=("#fbf7ec", "#efe8d8"))],
        legs=[dict(hip=(25, 56), toe=(24, 64.8), thick=1.15, color="#f4b41a", size=3.5), dict(hip=(32.5, 56), toe=(32.5, 64.4), thick=1.15, color="#f4b41a", size=3.5)],
        wing=dict(shoulder=(29, 27), tip=(44, 66), width=14, quills=("#2c1c12", "#382418"), coverts=("#4a2f1e", "#40291a"), lesser="#56382a", edge=("#6e4e34", .5), covert_edge=("#8a6444", .6), lesser_edge=("#94704e", .6), top=1.4),
        mantle=dict(area=[(22, 26), (34, 22), (41, 31), (40, 38), (30, 34), (22, 33)], color="#55382a", look=dict(edge=("#94704e", .6))),
        over=lambda c, at: [c.feather(x + dx, 50 + abs(dx) * .3, rad(92 - dx * 3), 8, 3.4, "#40291a", lift=.4, z=.6, edge=("#7a583c", .5)) for x in (25, 32.5) for dx in (-2, 2, 0)],
        head=dict(at=(23.5, 16.5), R=10, face=["#fffdf6", ([(-1.2, -.2), (-.7, -.3), (-.5, .2), (-1.1, .3)], "#f3e6c4", .3)], size=(3.4, 2.0), bill=hook, eye=dict(r=1.5, iris="#ffe27a", pupil=.45, ring=("#a8782a", 1.15)), more=brow, crest=[dict(plumes=((.62, .0, 50, .62), (.72, .3, 62, .6), (.45, -.3, 40, .6), (.7, .6, 72, .55)), color="#fffaf0", width=2.2)])), snag)


def swallow_tailed_kite(S=24):
    """Seen from below as it wheels: white body, black flight feathers and the long forked tail."""
    c = Carving(52, S); white, black = "#fffdf6", "#14161c"
    for i, (x, y, w) in enumerate(((13, 66, 9), (44, 5, 8))):  # thin clouds
        c.piece([(x - w, y + 1.4), (x - w * .5, y - 1.2), (x, y - 2.6), (x + w * .5, y - 1), (x + w, y + 1.4), (x, y + 2.2)], .8, "#b8d4e4", 0, gloss=.3)
    bx, by = 28.4, 31; ang = 58; u = np.array([np.cos(rad(ang)), np.sin(rad(ang))]); v = np.array([-u[1], u[0]])
    at = lambda a, b: tuple(np.array([bx, by]) + u * a + v * b)
    for s in (-1, 1):  # the fork
        for i, (n, a) in enumerate(((16, 4), (22, 8), (27, 12), (31.5, 16))): c.feather(*at(9, s * (.5 + .5 * i)), rad(ang + s * a), n, 3.3, (black, "#20232c")[i % 2], flight=True, flat=.5 + .12 * i, bend=-.03 * s, edge=("#4a5060", .5), point=.8)
    for s in (-1, 1):  # open wings, swept back at the wrist
        for i in range(11):
            f = i / 10; root = at(-5 + 2.5 * np.sin(f * 2.2) - 3 * (1 - f), s * (15 - 12.5 * f)); a = ang + s * (62 - 58 * f ** .7)
            c.feather(*root, rad(a), 20 - 8.4 * f ** .6, 3.9, (black, "#20232c")[i % 2], flight=True, flat=.6 + .07 * i, bend=-.05 * s, edge=("#4a5060", .5), point=.5)
        for row, (d, n) in enumerate(((1.6, 7.2), (-1.2, 6.6), (-3.8, 6))):
            for i in range(9):
                f = i / 8; c.feather(*at(-8.4 + d + 2.6 * np.sin(f * 2.4) + 2.6 * f, s * (16.5 - 14.5 * f)), rad(ang + s * (34 - 30 * f)), n, 3.5, white if i > 2 else "#1b1e26", lift=.4, flat=1.9 + .18 * row)
    body = c.area([at(-13, 0), at(-10, 3.4), at(-4, 4.9), at(4, 4.4), at(11, 2.4), at(14, 0), at(11, -2.4), at(4, -4.4), at(-4, -4.9), at(-10, -3.4)]); c.form *= 0; c.swell(body, 2.4, base=1.3); c.wash(wide(c, body, 3), white, .1)
    c.plumage(wide(c, body, -.4), lambda x, y: rad(ang), lambda x, y: (3.8, 2.5), order=lambda x, y: x * u[0] + y * u[1], lift=.34, tone=.04)
    hx, hy = at(-15, 0); H = Head(c, hx, hy, 5, ang); H.cover([white], size=(2.2, 1.5), base=1., tone=.04)
    H.bill([(-.7, -.34), (-1.1, -.3), (-1.55, .1), (-1.5, .36, 1), (-1.2, .2), (-.7, .34)], "#23262c", base=1.7, nostril=False)
    x, y = H.at([(-.35, -.42)])[0]
    return done(c, [(x, y, .95, dict(iris="#3a120c", pupil=.6))])


def greater_roadrunner(S=24):
    def desert(c):
        ground(c, 65, "#c99a62", seed=53)
        for x, y, w, h in ((49.5, 58, 4.6, 6.4), (54, 50, 3.2, 4.6), (46, 49.6, 3, 4.4)):
            pad = [(x, y - h), (x + w, y - h * .3), (x + w * .7, y + h * .8), (x, y + h), (x - w * .7, y + h * .8), (x - w, y - h * .3)]; c.piece(pad, 1.5, "#5f9a4c", .3, gloss=.3)
            for dx, dy in ((-.4, -.3), (.3, -.5), (.1, .1), (-.35, .4), (.45, .35)): c.tube([(x + dx * w, y + dy * h), (x + dx * w + .05, y + dy * h)], [.28, .28], "#f4ecca", 1.5)
        for x, y in ((49.5, 51.2), (53.6, 45.2)): c.tube([(x, y), (x, y - 1.2)], [1.2, 1.3], "#c8286a", .8)
        c.tube([(7, 66), (8, 66)], [1.5, 1.2], "#a67c4c", 1.4, gloss=.2)
    lines = streak("#2a1c12", .30)
    return standing(S, 53, dict(body=[(15.5, 24), (21, 22), (25, 30), (33, 34), (43, 36), (47, 40), (42, 46), (32, 50), (22, 48), (16, 41), (15, 32)], color="#d8c6a4", axis=10,
        flow=((18, 27, 92), (18, 40, 62), (28, 38, 20), (42, 41, 2), (30, 47, 5)), washes=[([(14, 45), (28, 44), (44, 42), (40, 52), (22, 52)], "#ece0c8", 1.5), ([(20, 22), (28, 30), (46, 34), (46, 40), (26, 38), (18, 30)], "#8a6a48", 1.2)],
        vary=lambda x, y: dict(pattern=lines) if y < 43 else None, feathers=(4.4, 2.7),
        tails=[dict(x=41, y=39.5, angle=-61, length=24.5, width=4.2, colors=("#2c3a3c", "#34302a", "#2c3a3c"), edge=("#efe6d0", .9), spread=13, marks=lambda i: (lambda t, r, col: np.where((t > .88)[..., None], rgb("#fbf6ea"), col)) if i != 2 else None)],
        legs=[dict(hip=(27, 47), toe=(22.5, 65.6), thick=.95, color="#8a93a0", size=3.4, ground=True, knee=1.6), dict(hip=(33, 47), toe=(37, 65.6), thick=.95, color="#7c8592", size=3.4, ground=True, knee=1.)],
        wing=dict(shoulder=(21.5, 36), tip=(49, 42.6), width=9, quills=("#33291e", "#40342a"), coverts=("#6e5238", "#5e4630"), lesser="#7c5e40", edge=("#f0e6d0", .9), covert_edge=("#f0e6d0", .9), lesser_edge=("#f0e6d0", .7), top=1.2),
        head=dict(at=(17, 18.4), R=7.6, pitch=-4, face=["#8a6a48", (THROAT, "#efe4cc", .5)], crest_under=[dict(plumes=((.3, -.5, -34, 1.15), (.1, -.62, -46, 1.25), (-.15, -.66, -58, 1.2)), color="#2c2018", width=2.3, edge=("#c9ac80", .6))], crest=[dict(plumes=((.3, -.3, -20, .95), (0, -.5, -34, 1.05), (-.3, -.56, -48, .95)), color="#3a2a1e", width=2.2, edge=("#d8bc90", .6))],
            more=lambda c, H: (c.piece(H.at([(-.05, -.2), (.35, -.24), (.66, -.12), (.66, .06), (.3, .08), (-.02, .04)]), .5, "#2c74d8", .6, ride=True), c.piece(H.at([(.62, -.1), (1.0, 0), (1.02, .18), (.64, .08)]), .5, "#f0581c", .6, ride=True)),
            bill={**straight(1.25, .42, .14), "color": "#5a5e66"}, eye=dict(r=1.25, iris="#f2b82a", pupil=.5, at=(-.3, -.16)))), desert)


def gambels_quail(S=24):
    def sand(c):
        ground(c, 64, "#c99a62", seed=54)
        for x in (8, 51.5): grass(c, x, 66.5, 6, 11, 80, ("#9aa648", "#b9b45a", "#7f9040"))
        for x, y in ((18, 68), (44, 68.6), (39, 67)): c.tube([(x, y), (x + .6, y)], [1, .8], "#a67c4c", 1.3, gloss=.2)
    flank = lambda t, r, col: streak("#fdf6e4", .26)(t, r, col)
    def topknot(c, H):
        x, y = H.at([(-.25, -.9)])[0]
        for i, dx in enumerate((.6, 0, -.5)): c.tube([(x + dx * .5, y + .6), (x - .6 + dx, y - 4.4), (x - 3.4 + dx, y - 8.2), (x - 6 + dx * .6, y - 7)], [.34, .5, 1.15, 1.3], "#15100e", .9 + .15 * i, gloss=.5)
    return standing(S, 54, dict(body=[(19, 24), (28, 22), (38, 28), (46, 37), (50, 46), (46, 53), (37, 58), (27, 58), (18.6, 53), (14.6, 44), (15, 33)], color="#8f9296", axis=35,
        flow=((20, 30, 95), (18, 44, 72), (34, 32, 42), (44, 42, 46), (30, 54, 22), (42, 52, 5)), washes=[([(13, 41), (24, 40), (34, 48), (34, 60), (20, 60), (13, 50)], "#f0e2c0", 1.3), ([(19, 50), (28, 49), (31, 59), (21, 59)], "#17120f", .9)],
        tails=[dict(x=44, y=47, angle=22, length=13, width=3.6, colors=("#8f9296", "#7f8286"))],
        legs=[dict(hip=(26, 56), toe=(25, 65), thick=.75, color="#8c8f86", size=3, ground=True), dict(hip=(33, 56), toe=(33.5, 65), thick=.75, color="#8c8f86", size=3, ground=True)],
        wing=dict(shoulder=(25, 33), tip=(49, 50), width=10, quills=("#7c7468", "#6e675c"), coverts=("#8c8d8e", "#7f8082"), lesser="#999b9e", edge=("#d8ccb0", .7), covert_edge=("#c4c4c0", .5), lesser_edge=("#c4c4c0", .4)),
        over=lambda c, at: [c.feather(25 + 2.6 * i, 46.5 + .9 * i - .16 * i * i, rad(64 - 5 * i), 9, 3.6, "#82301a", lift=.45, z=1.2, pattern=flank) for i in range(7)],
        head=dict(at=(21, 19.6), R=8.2, face=["#8f9296", ([(-1, -.5), (-.5, -1.1), (.4, -1.3), (1.1, -.6), (1, 0), (.5, -.5), (-.4, -.64)], "#7e3616", .18), ([(-1.3, -.34), (-.5, -.5), (.1, -.3), (.35, .2), (.3, .9), (-.3, 1.3), (-1.1, 1), (-1.3, .4)], "#15100e", .1), ([(-.9, -.62), (-.2, -.74), (.5, -.5), (.95, .05), (.75, .1), (.35, -.34), (-.2, -.52), (-.9, -.46)], "#fffaf0", .06), ([(-.1, -.06), (.25, .0), (.55, .3), (.5, 1.0), (.1, 1.4), (-.1, 1.2), (.26, .8), (.26, .3)], "#fffaf0", .06)],
            bill=dict(points=[(-.74, -.2), (-.84, .1), (-.74, .4), (-1.02, .36), (-1.22, .42, 1), (-1.16, .04), (-.96, -.16)], gape=[(-1.18, .34), (-1, .2), (-.76, .2)], color="#26221f"), eye=dict(r=1.25, iris="#2a160c", at=(-.24, -.12)), late=topknot)), sand)


def wild_turkey(S=24):
    """A tom in full display, seen from the front."""
    c = Carving(55, S); bronze, dark = "#7a4a1e", "#1d130e"
    ground(c, 66.5, "#7d8a3a", deep=5.6, seed=55)
    for x in (7, 53): grass(c, x, 69, 6, 7, 70)
    def banded(t, r, col):
        col = bars("#2a170c", 6, .22)(t, r, col)
        return np.where((t > .93)[..., None], rgb("#f0d6a4"), np.where((t > .79)[..., None], rgb("#150e0a"), col))
    for i in sorted(range(19), key=lambda i: -abs(i - 9)):
        a = -90 + (i - 9) * 11.4; c.feather(30 + 5 * np.cos(rad(a)), 42 + 5 * np.sin(rad(a)), rad(a), 28.6 - .062 * (i - 9) ** 2, 6.4, ("#a8662c", "#96581f")[i % 2], flight=True, flat=.4 + .06 * (9 - abs(i - 9)), pattern=banded)
    for row, (n, w, col, edge) in enumerate(((20, 5, "#5c3416", "#d08a3c"), (14.5, 4.6, "#3a2212", "#c07a30"))):
        for i in sorted(range(15), key=lambda i: -abs(i - 7)):
            a = -90 + (i - 7) * 13.6; c.feather(30 + 3 * np.cos(rad(a)), 42 + 3 * np.sin(rad(a)), rad(a), n, w, col, lift=.4, flat=1.1 + .5 * row, edge=(edge, .9), sheen=.2)
    for s in (-1, 1): leg(c, (30 + s * 4.5, 60), (30 + s * 5.2, 67.4), 1.05, "#c4685c", 3.4, True)
    for s in (-1, 1):  # wings let down until they brush the ground
        for i in range(7):
            f = i / 6; c.feather(30 + s * (13.4 - 1.6 * i * .5), 42 + 1.2 * i, rad(90 - s * (16 - 5 * i)), 25 - 2.3 * i, 3.6, "#e9dcc2", flight=True, flat=1.5 + .12 * i, pattern=bars("#33241a", 7, .5))
    body = c.area([(30, 30), (39, 33), (45, 41), (45, 51), (39.5, 59), (30, 62), (20.5, 59), (15, 51), (15, 41), (21, 33)]); c.form *= 0; c.swell(body, 3.1, base=1.4)
    c.wash(wide(c, body, 3), "#3c2415", .1); c.wash([(18, 36), (42, 36), (44, 48), (30, 54), (16, 48)], "#8a4c1c", 2.5)
    c.plumage(wide(c, body, -.5), lambda x, y: rad(90) + (30 - x) * .028, lambda x, y: (5, 4.0), order=lambda x, y: y, lift=.45, edge=("#120c0a", .95), sheen=.35, tone=.2)
    for dx in (-.7, .7, 0): c.feather(30 + dx, 42, rad(90 - dx * 3), 15, 1.3, "#14100e", lift=.3, z=.7, point=.6)
    neck = [(26.6, 24), (33.4, 24), (34.6, 31), (34, 38), (30, 41), (26, 38), (25.4, 31)]
    bumps = lambda X, Y, col: col * (1 + .22 * np.sin(X * 4.2 + np.sin(Y * 3)) * np.sin(Y * 4.6))[..., None]
    c.piece(neck, 2.0, "#cf1f1a", 4.0, gloss=.7, mark=bumps)
    for x, y, q in ((27.8, 37.4, 1.7), (32.2, 37.4, 1.7), (30, 39.4, 1.8), (28.4, 33.6, 1.3), (31.7, 33.8, 1.3), (30, 35.6, 1.4)): c.tube([(x, y), (x + .05, y)], [q, q], "#e02a20", 4.9, gloss=.8)
    c.piece([(24.6, 20), (26, 15.4), (30, 13.6), (34, 15.4), (35.4, 20), (34, 25), (30, 27), (26, 25)], 2.1, "#7fb4dc", 4.4, gloss=.6, mark=lambda X, Y, col: bumps(X, Y, col * (1 - (k := smooth(Y, 18, 14.6)[..., None])) + rgb("#eef2f4") * k))
    c.tube([(30.6, 18.6), (32.4, 21), (32.8, 25.6), (32.4, 29)], [1.0, 1.0, .9, .55], "#e02a20", 6.0, gloss=.8)
    c.piece([(28.6, 20.4), (30, 19.2), (31.4, 20.4), (31, 23), (30, 25, 1), (29, 23)], 1.2, "#e8c88a", 6.2)
    return done(c, [(27.2, 18.8, 1.15, dict(iris="#3a1e10", ring=("#4a7aa8", 1.3), base=6.)), (32.8, 18.8, 1.15, dict(iris="#3a1e10", ring=("#4a7aa8", 1.3), base=6.))])


def roseate_spoonbill(S=24):
    def shallows(c): water(c, 64.5, 3, "#4f9fae", "#cfeaea"); grass(c, 53, 67, 6, 20, 30)
    def spoon(c, H):
        c.tube(H.at([(-.7, .1), (-1.6, .9), (-2.4, 2.2)]), [1.35, 1.0, 1.5], "#b9bba4", 1.4, mark=lambda t, s, col: (col * (1 - .2 * (np.sin(t * 46) > .5))[..., None], .05 * np.sin(t * 46)))
        x, y = H.at([(-2.62, 2.66)])[0]; y += 1; c.piece([(x - 3, y - .4), (x - 1.3, y - 3.4), (x + 1.5, y - 4), (x + 2.7, y - 1), (x + 2, y + 2.4), (x - .6, y + 4.2), (x - 2.9, y + 2.6)], .9, "#c6c8b0", 1.3)
    pink, hot = "#f78cae", "#e01a50"
    return standing(S, 61, dict(body=[(17, 15), (22.5, 13), (27, 18), (27, 26), (31, 28), (40, 31), (48, 38), (50, 45), (43, 50), (32, 51), (23, 47), (18.4, 39), (19.4, 30), (20.6, 23)], color=pink, axis=35,
        flow=((21, 18, 80), (23, 28, 95), (22, 40, 62), (34, 32, 28), (45, 42, 30), (32, 48, 12)), washes=[([(14, 10), (29, 12), (29, 27), (34, 29), (24, 34), (17, 32)], "#fff6f2", 1.6)],
        tails=[dict(x=45, y=44, angle=34, length=11.5, width=3.8, colors=("#f59a3c", "#e88a2e"))],
        legs=[dict(hip=(29, 48), toe=(28, 66), thick=.9, color="#c43a4c", size=.01, knee=1), dict(hip=(35.5, 48), toe=(36.5, 66), thick=.9, color="#b03444", size=.01, knee=1)],
        wing=dict(shoulder=(26, 33), tip=(53, 50), width=13, quills=("#f47a9e", "#f990b0"), coverts=("#f57ea2", "#fa94b4"), lesser=(hot, "#ea2c60"), edge=("#ffc4d4", .7), covert_edge=("#ffc4d4", .6), lesser_edge=("#ff6a8c", .5)),
        over=lambda c, at: [c.feather(21.4 + 1.1 * i, 33 + 1.2 * i, rad(100 - 9 * i), 6.5, 2.4, hot, lift=.4, z=.6) for i in range(4)],
        head=dict(at=(18.6, 13.4), R=6, face=["#c9d0b4", (  [(.5, -.9), (1.2, -.5), (1.2, 1.1), (.55, 1.1)], "#15120f", .3)], tone=.05, late=spoon, bill=dict(points=[(-.5, -.4), (-1.0, -.1), (-1.1, .5), (-.6, .7)], color="#b9bba4"), eye=dict(r=1.15, iris="#e0201c", pupil=.5, at=(-.25, -.2)))), shallows)


def great_blue_heron(S=24):
    def marsh(c): water(c, 66.5, 2, "#3f8aa0", "#b8dfe4"); grass(c, 50, 69, 7, 28, 16); grass(c, 8, 69, 6, 17, 40)
    blue, pale = "#6c86a4", "#8ba2bc"
    neck = lambda c, at: (c.tube([(28, 36), (21.6, 32.4), (19.6, 26.4), (23.6, 20), (22.8, 13.4)], [4.6, 3.4, 2.7, 2.6, 3.0], "#b4a8a6", 1.6), _neck(c, [(28, 36), (21.6, 32.4), (19.6, 26.4), (23.6, 20), (22.8, 13.4)], [4.4, 3.5, 2.8, 2.7, 3.0], "#c6b098", 1.9, stripe="#22242c", front="#fbf6ea"))
    return standing(S, 62, dict(body=[(24, 30), (32, 29), (41, 34), (48, 42), (50, 48), (42, 51), (32, 51), (25, 46), (22, 38)], color=blue, axis=38, flow=((26, 36, 70), (26, 46, 40), (38, 36, 38), (46, 46, 30), (34, 50, 15)),
        tails=[dict(x=45, y=46, angle=40, length=9.5, width=3.6, colors=("#546c88", "#62799a"))],
        legs=[dict(hip=(32, 49), toe=(30, 67.8), thick=.8, color="#6a6044", size=.01, knee=1.2), dict(hip=(38, 49), toe=(39, 67.8), thick=.8, color="#5c5440", size=.01, knee=1.2)],
        wing=dict(shoulder=(28, 33), tip=(51.5, 52), width=12, quills=("#2c3648", "#38445a"), coverts=(blue, "#5f7896"), lesser=pale, edge=("#8fa4be", .6), covert_edge=("#b4c4d6", .6), lesser_edge=("#c4d2e0", .5)),
        over=lambda c, at: (neck(c, at), [c.feather(22 + .9 * i, 34.5 + .5 * i, rad(104 - 9 * i), 12 - abs(i - 3), 1.2, "#eef0f0", lift=.3, z=1.2, point=.8) for i in range(7)], [c.feather(25 + 1.4 * i, 33 + .3 * i, rad(70 - 7 * i), 6.5, 2.6, "#1f232e", lift=.4, z=.9) for i in range(4)]),
        head=dict(at=(21.6, 11.6), R=5.6, long=1.12, face=["#fdfaf4", ([(-.6, -.62), (.1, -.72), (.9, -.5), (1.3, .1), (.9, .3), (.3, -.24), (-.5, -.34)], "#15171f", .12)], size=(2, 1.3), base=1.2, late=lambda c, H: [c.feather(*H.at([(.6, -.34 + .2 * i)])[0], rad(24 + 9 * i), 13 - 2 * i, 1.15, "#15171f", lift=.25, flat=3.4, point=.8, bend=.08) for i in range(3)],
            bill={**straight(2.1, .58, .02, .12), "color": "#eeb22c", "top": 1.5, "base": 1.8}, eye=dict(r=1.05, iris="#ffd838", pupil=.5, at=(-.32, -.1)))), marsh)


def _neck(c, points, radii, color, base, stripe=None, front=None, size=(2.7, 1.7), tone=.06):
    """Feathers wrapped along a curved neck, from the body up to the head."""
    from sculpt import curve
    P = curve(points, n=30); R = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(radii)), radii); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    gap = 1.25; d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    for s in np.arange(0, d[-1], gap):
        i = np.searchsorted(d, s); i = min(i, len(P) - 1); a = np.arctan2(-T[i, 1], -T[i, 0]); nx, ny = -T[i, 1], T[i, 0]; m = max(3, int(R[i] * 2 / 1.0))
        for j in sorted(range(m), key=lambda j: -abs(j - (m - 1) / 2)):
            v = (j / (m - 1) * 2 - 1); col = rgb(stripe) if stripe and v < -.55 and int(s / gap) % 2 else rgb(front if front and v < -.3 else color) * c.rng.uniform(1 - tone, 1 + tone)
            c.feather(P[i, 0] + nx * v * R[i] * .86, P[i, 1] + ny * v * R[i] * .86, a + v * .12, *size, col, lift=.25, flat=base + R[i] * .7 * np.sqrt(max(0, 1 - v * v * .9)) + .006 * s)


def wood_duck(S=24):
    def pond(c): water(c, 54.5, 6, "#2f7f8c", "#9fd4d4"); grass(c, 52, 57, 5, 16, 24)
    white = "#fffdf4"
    def face(c, H):
        for pts, rr in ((((-.72, -.42), (0, -.72), (.8, -.36), (1.55, .5)), (.3, .5, .5, .3)), (((.28, .02), (.9, .34), (1.5, 1.1)), (.35, .5, .3)), (((-.5, .78), (-.1, .36), (.12, .12)), (.9, .75, .3)), (((-.2, .95), (.5, .9), (.78, .55)), (.8, .6, .25))): c.tube(H.at(pts), rr, white, 3.0, gloss=.5)
    return standing(S, 63, dict(body=[(17, 30), (25, 31), (34, 36), (46, 37), (54, 38), (53, 46), (46, 54), (32, 57.5), (20, 56.5), (13.4, 50), (13, 40)], color="#4e352a", axis=12, rise=2.8, flow=((18, 36, 92), (16, 48, 50), (30, 42, 14), (48, 42, 2), (34, 54, 4)),
        washes=[([(11, 34), (22, 33), (26, 44), (22, 56), (12, 52)], "#64191c", .9), ([(26, 43), (46, 42), (47, 52), (32, 57), (24, 54)], "#e9bf72", .9), ([(44, 36), (56, 37), (54, 47), (47, 50)], "#2c2030", .9)],
        vary=lambda x, y: dict(pattern=spots("#fff6e6", .24, .7)) if x < 22 and y > 36 else (dict(pattern=bars("#8a6230", 3.4, .2)) if x < 45 and y > 43 else None),
        tails=[dict(x=47, y=40, angle=-16, length=10.5, width=3.8, colors=("#1c2a30", "#24363c"))],
        wing=dict(shoulder=(25, 38), tip=(55, 41), width=9, quills=("#23406c", "#2c4f84"), coverts=("#1f6a6a", "#26528c"), lesser="#3a5a50", edge=("#e8eef2", .6), covert_edge=("#58b0a4", .6), lesser_edge=("#6ac0a0", .5), top=1.3),
        over=lambda c, at: [c.feather(x - .1 * i, 38.5 + 2.5 * i, rad(80), 5.6, 2.4, col, lift=.4, z=z) for x, col, z in ((27.4, "#14100f", 1.), (25.2, white, 1.1)) for i in range(5)],
        head=dict(at=(18.4, 22), R=9, face=["#1c7a48", ([(-.2, -.2), (.8, -.1), (1.2, .6), (.5, .8), (-.1, .5)], "#4a2468", .4), ([(-1.1, .46), (-.2, .44), (.2, .7), (.3, 1.2), (-.8, 1.2)], white, .15), (CAP, "#1a8a50", .3)], sheen=.25,
            crest_under=[dict(plumes=((.2, -.5, 24, 1.5), (.35, -.25, 34, 1.5), (.45, .0, 44, 1.45), (.45, .25, 54, 1.3)), color="#17683e", width=3, sheen=.3)], crest=[dict(plumes=((.0, -.6, 16, 1.5), (.2, -.42, 26, 1.5), (.36, -.1, 38, 1.35), (.4, .15, 50, 1.2)), color="#2a2c6a", width=2.7, sheen=.3)], late=face,
            bill=dict(points=[(-.66, -.24), (-.82, .1), (-.66, .44), (-1.1, .46), (-1.62, .36), (-1.68, .14), (-1.3, .02), (-1.0, -.16)], gape=[(-1.6, .28), (-1.2, .26), (-.72, .3)], color="#e0301c", tip=("#17130f", -1.45), top=1.5), eye=dict(r=1.5, iris="#e81e14", pupil=.5, ring=("#e84a20", 1.25), at=(-.25, -.1)))), pond)


def black_bellied_whistling_duck(S=24):
    def bank(c): ground(c, 66, "#a8824e", deep=5, seed=64); grass(c, 9, 69, 6, 12); grass(c, 52, 69, 6, 14)
    chestnut = "#a84a1e"
    return standing(S, 64, dict(body=[(20, 18), (26, 18), (28.6, 26), (34, 30), (43, 36), (49, 44), (47, 49), (39, 53), (29, 53), (21, 48), (17.4, 39), (19.4, 29)], color=chestnut, axis=38, flow=((23, 22, 90), (21, 36, 84), (22, 46, 55), (36, 33, 38), (45, 44, 36), (34, 51, 12)),
        washes=[([(22, 43), (34, 45), (48, 46), (46, 54), (28, 56), (20, 50)], "#14100f", 1.), ([(18, 14), (28, 14), (28, 25), (19, 26)], "#a9a6a2", .7)],
        tails=[dict(x=44, y=46, angle=38, length=11, width=3.6, colors=("#14100f", "#1f1a18"))], flip=True,
        legs=[dict(hip=(28, 50), toe=(26, 66.4), thick=1.0, color="#f08a9a", size=3.6, ground=True, web="#e87a8c"), dict(hip=(35, 50), toe=(36.5, 66.4), thick=1.0, color="#f08a9a", size=3.6, ground=True, web="#e87a8c")],
        wing=dict(shoulder=(24.6, 33), tip=(51, 51), width=11, quills=("#171311", "#231d1a"), coverts=("#fdf8ec", "#f1e9da"), lesser=("#b5854c", "#a5733e"), edge=("#4a403a", .4), covert_edge=("#cfc4b0", .5), lesser_edge=("#dab27c", .5)),
        mantle=dict(area=[(25, 27), (31, 27), (41, 34), (40, 38), (31, 35), (25, 33)], color="#9a4018"),
        head=dict(at=(21.6, 14.6), R=7.6, pitch=-4, face=["#b4b2ae", ([(-.9, -.6), (-.2, -1.2), (.7, -1.1), (1.2, -.3), (1.2, 1), (.8, 1), (.7, 0), (.1, -.6)], "#8a3f1e", .25)], bill=dict(points=[(-.66, -.3), (-.84, .1), (-.66, .5), (-1.2, .54), (-1.86, .56), (-1.94, .3), (-1.45, .06), (-1.02, -.2)], gape=[(-1.84, .44), (-1.3, .36), (-.72, .36)], color="#f4502c", top=1.5), eye=dict(r=1.3, iris="#2a160c", ring=("#fffdf6", 1.3), at=(-.22, -.14)))), bank)


def black_skimmer(S=24):
    def beach(c):
        water(c, 64.6, 2, "#4aa0bc", "#e4f4f4"); ground(c, 60, "#e0bf86", deep=6.6, seed=65, grain=.10)
        for x, y, a in ((48, 64.4, -100), (10, 64.6, -80)):
            for k in range(5): c.feather(x, y, rad(a + 24 * (k - 2)), 3.8, 1.9, ("#f4d6c0", "#e8b89c")[k % 2], lift=.3, flat=1.7)
    def jaws(c, H):
        c.piece(H.at([(-.7, .2), (-1.4, .36), (-2.1, .86), (-3.1, 1.6, 1), (-2.1, 1.2), (-1.45, .86), (-.72, .6)]), 1.2, "#14110f", 1.2)
        c.piece(H.at([(-.68, .14), (-1.3, .32), (-1.85, .6), (-1.8, .88), (-1.3, .74), (-.66, .58)]), 1.3, "#f0301a", 1.3)
        c.piece(H.at([(-.66, -.34), (-1.3, -.06), (-1.8, .24), (-2.4, .74, 1), (-1.8, .6), (-1.2, .38), (-.6, .3)]), 1.5, "#14110f", 1.6)
        c.piece(H.at([(-.64, -.38), (-1.15, -.16), (-1.7, .13), (-1.68, .5), (-1.2, .36), (-.58, .32)]), 1.6, "#f5401f", 1.7)
    return standing(S, 65, dict(body=[(18, 30), (26, 27), (36, 32), (45, 39), (49, 44), (44, 50), (34, 53), (24, 52), (17.4, 46), (15.6, 38)], color="#fffdf6", axis=30, flow=((20, 34, 90), (19, 46, 58), (34, 34, 36), (44, 43, 30), (32, 51, 10)), washes=[([(20, 24), (30, 25), (47, 38), (48, 44), (36, 40), (24, 34)], "#15130f", .8)],
        tails=[dict(x=43, y=45, angle=24, length=11, width=3.4, colors=("#fdfaf2", "#2a2624", "#fdfaf2"))],
        legs=[dict(hip=(27, 51), toe=(26, 61), thick=.8, color="#ee3a20", size=2.6, ground=True, web="#e0301a"), dict(hip=(33.5, 51), toe=(34, 61), thick=.8, color="#ee3a20", size=2.6, ground=True, web="#e0301a")],
        wing=dict(shoulder=(24, 33.6), tip=(57, 48.4), width=10.5, quills=("#14120f", "#201c19"), coverts=("#1a1715", "#25211e"), lesser="#1f1b19", edge=("#5a544e", .5), covert_edge=("#e8e2d6", .6), lesser_edge=("#4a443f", .5)),
        mantle=dict(area=[(23, 28), (30, 27), (39, 34), (38, 38), (29, 36), (23, 33)], color="#1a1715"),
        head=dict(at=(24.6, 23.4), R=8, face=["#fffdf6", ([(-.5, -.5), (-.34, -1.3), (.2, -1.4), (.9, -1.1), (1.3, 0), (1.2, 1.1), (.75, .9), (.5, .15), (-.02, .04), (-.46, 0)], "#15130f", .1)], late=jaws, bill=dict(points=[(-.6, -.3), (-.9, -.1), (-.9, .4), (-.6, .5)], color="#f5401f"), eye=dict(r=1.15, iris="#2c170c", at=(-.2, -.2)))), beach)


def purple_gallinule(S=24):
    def lily(c):
        water(c, 61, 4, "#2a7288", "#8fc8d0")
        for x, y, w in ((18, 65.4, 13), (40, 66.4, 14)): c.piece([(x - w, y), (x - w * .6, y - 2.1), (x, y - 2.7), (x + w * .6, y - 2.1), (x + w, y), (x + w * .6, y + 2), (x + 1.5, y + 2.6), (x, y + .8, 1), (x - 2.5, y + 2.6), (x - w * .6, y + 2)], .7, "#5aa03c", 1.0, gloss=.7, mark=lambda X, Y, col, x=x, y=y: col * (1 + .2 * np.sin(np.arctan2((Y - y) * 4, X - x) * 11))[..., None])
        for a in (-160, -130, -100, -80, -50, -20): c.leaf(53, 60, rad(a), 6.4, 2.7, ("#fbe9f0", "#f4b8d0")[abs(a) % 20 == 0], 0, 1.3, light="#f8d8e4")
        c.tube([(53, 59), (53, 58.6)], [1.2, 1.2], "#f6c02c", 2.2)
    return standing(S, 66, dict(body=[(19, 19), (26, 18), (29, 25), (35, 30), (43, 35), (47, 42), (44, 48), (36, 51.5), (27, 50), (20, 44), (17, 35), (18.4, 26)], color="#4a30c4", axis=36, flow=((22, 24, 90), (20, 36, 80), (22, 45, 52), (36, 33, 38), (43, 43, 34), (34, 50, 10)), washes=[([(15, 32), (24, 30), (30, 44), (28, 52), (18, 46)], "#2c52d8", 1.5), ([(30, 26), (48, 37), (46, 44), (34, 38)], "#2f8a5a", 1)], vary=lambda x, y: dict(sheen=.18),
        tails=[dict(x=42, y=42, angle=-12, length=10, width=3.6, colors=("#fffdf6", "#2c5a3c", "#2c5a3c", "#fffdf6", "#fffdf6"))],
        legs=[dict(hip=(27, 48), toe=(21, 64), thick=.95, color="#f4c81e", size=4.6, ground=True, knee=1), dict(hip=(33, 48), toe=(38, 65), thick=.95, color="#f4c81e", size=4.6, ground=True, knee=-1)],
        wing=dict(shoulder=(24, 32), tip=(49, 47), width=11.5, quills=("#2a6a44", "#347a50"), coverts=("#2f8a6a", "#2a7a80"), lesser=("#2c78b0", "#2a6cb8"), edge=("#7ac088", .6), covert_edge=("#6ac8a8", .5), lesser_edge=("#6ab4e0", .5)),
        mantle=dict(area=[(25, 26), (31, 26), (41, 33), (40, 37), (31, 35), (25, 32)], color="#3a9a5a"),
        head=dict(at=(21.4, 16), R=7.8, face=["#4a24b8"], sheen=.15, more=lambda c, H: c.piece(H.at([(-.95, -.3), (-.8, -.72), (-.35, -1.02), (.05, -.96), (-.1, -.6), (-.5, -.24)]), .8, "#a8dcf6", 2.5), bill=dict(points=[(-.6, -.36), (-.8, .06), (-.62, .5), (-1.1, .5), (-1.78, .44, 1), (-1.5, .04), (-1.05, -.26)], gape=[(-1.72, .4), (-1.3, .28), (-.72, .3)], color="#e8201c", tip=("#ffd21c", -1.36)), eye=dict(r=1.25, iris="#d8281c", pupil=.5, at=(-.18, -.14)))), lily)


def brown_pelican(S=24):
    def dock(c): water(c, 66, 3, "#3f93ae", "#c4e6ec"); post(c, 33, 57, 9, 71.6, seed=67)
    def pouch(c, H):
        x, y = H.x, H.y
        c.piece([(x - 4.4, y + .6), (x - 7.6, y + 7), (x - 8.6, y + 16), (x - 8.2, y + 24), (x - 6.4, y + 27.4, 1), (x - 3.6, y + 22), (x - .6, y + 13), (x + 1.4, y + 5.6)], 1.9, "#6b5a3e", 1.3, gloss=.5, mark=lambda X, Y, col: col * (1 + .16 * np.sin((X + (Y - y) * .32) * 4.4))[..., None])
        c.tube([(x - 4.2, y + .4), (x - 7.8, y + 9), (x - 9.2, y + 19), (x - 7.4, y + 28.2)], [1.9, 1.35, 1.1, 1.0], "#c8c0ae", 2.5, mark=lambda t, s, col: (rgb("#c8c0ae") * (1 - (k := smooth(t, .25, .85)[..., None])) + rgb("#e88a4c") * k, 0 * t)); c.tube([(x - 7.4, y + 28), (x - 6.6, y + 29.6)], [.9, .35], "#d8642c", 2.6)
    return standing(S, 67, dict(body=[(28, 27), (37, 27), (46, 33), (52, 42), (53, 49), (46, 54.6), (34, 56), (26, 53), (22, 45), (23, 35)], color="#6f6862", axis=42, flow=((26, 34, 88), (25, 46, 66), (40, 31, 42), (49, 44, 52), (38, 54, 12)), washes=[([(21, 38), (28, 36), (34, 54), (26, 56), (21, 48)], "#3c2c22", 1.4)],
        tails=[dict(x=48, y=50, angle=36, length=9, width=3.8, colors=("#6f6862", "#5c5650"))],
        legs=[dict(hip=(31, 54), toe=(30, 58.6), thick=1.2, color="#4c4a4a", size=3.4, ground=True, web="#403e3e"), dict(hip=(37.5, 54), toe=(38, 58.6), thick=1.2, color="#4c4a4a", size=3.4, ground=True, web="#403e3e")],
        wing=dict(shoulder=(29, 33), tip=(56, 53), width=14, quills=("#2f2a28", "#3a3431"), coverts=("#857d76", "#766f68"), lesser="#968e86", edge=("#857d76", .6), covert_edge=("#cfc8bc", .8), lesser_edge=("#dcd5c8", .8)),
        over=lambda c, at: _neck(c, [(30, 37), (35.6, 31), (35.4, 23), (30, 17.6), (24.4, 13.6)], [5, 4.3, 3.5, 3.4, 3.9], "#7a3a1c", 2.1, front="#fbf4e4", size=(3, 2)),
        head=dict(at=(22.6, 13), R=6.8, face=["#fffaf0", ([(-1.1, -.5), (-.5, -1.1), (.4, -1.2), (.5, -.7), (-.4, -.4), (-1, -.1)], "#f4cf50", .4)], size=(2.4, 1.5), base=1.6, tone=.05, late=pouch, bill=dict(points=[(-.5, -.1), (-.9, .1), (-.9, .5), (-.5, .6)], color="#8a8078"), eye=dict(r=1.15, iris="#f4ecd0", pupil=.5, ring=("#d88aa0", 1.3), at=(-.28, -.1)))), dock)


LARGE = {"bald-eagle": bald_eagle, "swallow-tailed-kite": swallow_tailed_kite, "greater-roadrunner": greater_roadrunner, "gambels-quail": gambels_quail, "wild-turkey": wild_turkey, "roseate-spoonbill": roseate_spoonbill,
         "great-blue-heron": great_blue_heron, "wood-duck": wood_duck, "black-bellied-whistling-duck": black_bellied_whistling_duck, "black-skimmer": black_skimmer, "purple-gallinule": purple_gallinule, "brown-pelican": brown_pelican}

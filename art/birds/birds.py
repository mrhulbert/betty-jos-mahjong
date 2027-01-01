"""The birds themselves. Poses were set against public domain photographs and prints listed in README.md; nothing is copied from them."""
import json
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt as edt

from sculpt import Carving, bark, curve, rgb, smooth, toward

rad = np.radians


def wide(c, mask, by=1.5):
    """The area grown, or shrunk, by so many units."""
    return edt(~mask) < by * c.S if by > 0 else edt(mask) > -by * c.S


def foot(c, x, y, size, color, base=1.6, toes=((-.9, .25), (-.35, .45), (.3, .4)), claw="#2a211c"):
    """Toes wrapped over a perch."""
    for dx, dy in toes:
        c.tube([(x, y - .2 * size), (x + dx * size * .7, y + .05 * size), (x + dx * size, y + dy * size * 1.6)], [.34 * size, .30 * size, .16 * size], color, base,
               mark=lambda t, s, col: (col * (1 - .28 * (np.sin(t * 40) > .45))[..., None], 0 * t))
        c.tube([(x + dx * size, y + dy * size * 1.5), (x + dx * size * 1.02, y + dy * size * 1.6 + .55 * size)], [.17 * size, .05 * size], claw, base + .1)


def painted_bunting(S=24):
    c = Carving(11, S)
    blue, red, lime, green, maroon = "#2340c4", "#d81f14", "#a6c012", "#2f8a2c", "#7a1a18"
    # Perch: a yaupon twig, in holly leaves and a few berries
    c.leaf(49, 63.5, rad(38), 9, 4.8, "#2f7a34"); c.leaf(15, 62, rad(158), 11, 5.4, "#2f7a34", -.05); c.leaf(41.5, 65, rad(62), 8.5, 4.6, "#3c8a3a")
    c.tube([(4, 64), (16, 62), (30, 62.6), (43, 64.3), (56.5, 62.5)], [1.5, 1.75, 1.8, 1.5, .8], "#6b5138", 0, mark=bark(c, 3), gloss=.3)
    # Body
    tail_root = (43, 43)
    body = c.area([(15, 22), (26, 19), (33, 26), (41, 34), (47, 42), (45.5, 46.5), (38, 49.8), (30, 50.6), (22, 47.6), (15.6, 40.5), (12.6, 32)])
    head = c.area([(10.2, 18.8), (12.8, 14), (17.8, 11.4), (23, 12.7), (26.6, 17.5), (27.4, 24), (23, 28.6), (16.6, 28.2), (12, 25.2), (10.2, 22.2)])
    wing = c.area([(21, 31), (28, 28.5), (36, 34), (43, 42.5), (50, 51, 1), (41, 49.5), (31, 47), (23.5, 40.5)])
    c.swell(body, 2.5); c.swell(head, 2.6, soft=.9)
    # Tail
    for i, a in enumerate((47, 44.5, 42, 39.5, 37)):
        c.feather(38.5 + i * .8, 45.5 - i * 1.1, rad(a), 20 - abs(i - 2) * .6, 3.7, (maroon, "#8c2420", "#6e1a1c", "#8c2420", "#5c171a")[i], bend=.015, flight=True, flat=.5 + i * .12, edge=("#c24a34", .6))
    # Body plumage
    c.wash(wide(c, body | head, 3), red, .1)
    c.wash([(24, 16), (33, 22), (40, 32), (37, 38), (28, 35), (19, 30), (20, 22)], lime, .7)
    c.wash([(12, 40), (20, 50), (30, 54), (44, 50), (40, 56), (20, 56)], "#a8140f", 2); c.wash([(11, 29), (17, 32), (18, 40), (13, 41)], "#ee3418", 1.5)
    c.wash([(38, 32), (48, 41), (47, 48), (40, 44)], "#c81e18", .9)
    c.wash(wide(c, head), blue, .25)
    c.wash([(20, 11), (28, 14), (29, 26), (24, 29)], "#1c30a4", 1.2); c.wash([(13, 20), (19, 21), (20, 26), (15, 26)], "#3458dc", 1)
    c.wash([(10, 18), (14, 17), (14.5, 20), (12, 24), (10, 24)], "#1b2f98", .6)
    c.wash([(8, 24.3), (13, 25.5), (17.5, 30), (16, 34), (8, 32)], red, .45)
    flow = toward((18, 14, 30), (26, 19, 62), (14, 27, 95), (13, 36, 80), (17, 46, 55), (28, 52, 10), (40, 50, -12), (44, 43, 38), (34, 29, 48), (29, 25, 52), (24, 27, 75))
    c.plumage(wide(c, body, -.6), flow, lambda x, y: (3.4 + .03 * y, 2.1 + .02 * y), order=lambda x, y: x * .75 + y * .66, lift=.38)
    # Wing: long quills, then two rows of coverts, then the shoulder
    c.swell(wing, 1.5, base=1.7, soft=.8)
    for i in range(8):
        f = i / 7
        c.feather(27 + 8 * f, 42 - 4.5 * f, rad(33 + 9 * f), 23.5 - 5.5 * f, 3.1, ("#4a2a24", "#54302a")[i % 2], bend=-.02, flight=True, lift=.4, edge=("#7fae2e" if i > 2 else "#c0442c", .9), z=.05 * i)
    for i in range(7):
        f = i / 6
        c.feather(23.5 + 9.5 * f, 39 - 5 * f, rad(40 + 4 * f), 10.5 - 1.5 * f, 3.3, ("#2c8a34", "#379a38")[i % 2], lift=.5, edge=("#9ccc3a", .8), z=.35)
    for i in range(7):
        f = i / 6
        c.feather(22 + 9.5 * f, 35.5 - 4.5 * f, rad(44), 7, 3.2, ("#3d9c34", "#2f8a3c")[i % 2], lift=.5, edge=("#b4d83c", .8), z=.55)
    mantle = c.area([(22, 29), (29, 24), (36, 31), (34, 36), (27, 34.5), (22, 34)])
    c.plumage(mantle, flow, lambda x, y: (4.4, 3.0), order=lambda x, y: x * .75 + y * .66, lift=.38, z=.75, color=lambda x, y: rgb(lime))
    # Head: small close feathers
    c.plumage(wide(c, head, -.5), toward((11, 18, 0), (14, 13, -15), (20, 11, 20), (27, 16, 65), (27, 25, 95), (20, 28, 75), (13, 25, 60), (18, 19, 25)), lambda x, y: (2.5, 1.65), order=lambda x, y: np.hypot(x - 9, y - 20), lift=.2, z=.15)
    # Face
    c.piece([(12.5, 17.8), (11.5, 21), (12.2, 24.3), (8.6, 24.9), (4.6, 23.2, 1), (6.6, 19.8), (9.6, 17.6)], 1.9, "#8d99a6", .9,
            mark=lambda X, Y, col: col * (1.25 - .45 * smooth(Y, 20.5, 22.2) + .35 * smooth(Y, 22.3, 23))[..., None])
    c.tube([(4.9, 22.9), (7.8, 21.9), (12.3, 22.3)], [.10, .17, .2], "#20262e", 2.0)
    c.tube([(9.4, 19.6), (10.2, 19.4)], [.22, .12], "#20262e", 2.7)
    c.eye(16.6, 18.7, 1.35, "#2a120a", .6, ring=("#e0301a", 1.36))
    # Legs
    for x0, x1 in ((27.5, 25.5), (33.5, 33)):
        c.tube([(x0, 49.5), (x0 - .2, 55), (x1, 60.6)], [.9, .5, .5], "#6a6470", .9, mark=lambda t, s, col: (col * (1 - .25 * (np.sin(t * 60) > .5))[..., None], 0 * t))
        foot(c, x1, 61, 2.6, "#6a6470")
    for x in (27.3, 33.3):
        for dx, dy in ((-1.3, 1), (1.3, 1), (0, 1.6), (-.7, 0), (.8, 0)):
            c.feather(x + dx, 46.4 + dy, rad(92 - 8 * dx), 4.6, 2.6, "#cc1c14", lift=.36, z=.3)
    for x, y in ((8.5, 66.9), (11.8, 67.9), (48, 68.4)):
        c.tube([(x, y - 3.5), (x, y)], [.28, .25], "#5a6a2c", 0)
        c.tube([(x, y), (x + .05, y + .05)], [1.5, 1.5], "#d01a16", .1, gloss=1)
    c.move(0, 1.5)
    return c.finish()


def bars(dark, count, thick=.5, soft=.12, ends=(0, 1)):
    """Crossbars on a feather."""
    dark = rgb(dark)
    def mark(t, r, col):
        k = smooth(np.sin(2 * np.pi * (t - .08 * r) * count), 1 - 2 * thick - soft, 1 - 2 * thick + soft) * (t >= ends[0]) * (t <= ends[1])
        return col * (1 - k[..., None]) + dark * k[..., None]
    return mark


def scaly(t, s, col):
    """The horny rings on a bare leg."""
    return col * (1 - .28 * (np.sin(t * 46) > .5))[..., None], .05 * np.sin(t * 46)


def crested_caracara(S=24):
    c = Carving(12, S)
    def k(points, grow=1.):  # from the sheet it was posed on; the head is a little large, to carry at small sizes
        out = []
        for p in points:
            x, y = p[:2]
            if grow != 1: x, y = 590 + (x - 590) * grow, 205 + (y - 205) * grow
            out.append((x * .066 + 5.6, (y - 50) * .0655 + 9.2) + tuple(p[2:]))
        return out
    one = lambda x, y, g=1.: k([(x, y)], g)[0][:2]
    G = 1.2
    black, brown, cream = "#15110f", "#33251c", "#f2e6cc"
    # A weathered snag
    c.tube([(3.5, 72.2), (16, 69.6), (32, 68.6), (46, 68.2), (57, 70.2)], [1.9, 2.5, 2.7, 2.6, 1.6], "#7a6a58", 0, mark=bark(c, 8, "#b9a78c", "#473a2e"), gloss=.25)
    c.tube([(47, 67.5), (51.5, 64.2), (53.5, 61)], [1.5, 1., .5], "#7a6a58", 0, mark=bark(c, 9, "#b9a78c", "#473a2e"), gloss=.25)
    body = c.area(k([(498, 200), (490, 290), (410, 385), (310, 480), (215, 600), (190, 690), (270, 715), (380, 735), (460, 735), (560, 690), (620, 620), (655, 530), (694, 440), (692, 340), (672, 240), (655, 180)]))
    wing = c.area(k([(470, 350), (560, 360), (625, 420), (600, 530), (480, 620), (330, 670), (170, 735), (110, 740), (200, 615), (300, 490), (390, 395)]))
    head = c.area(k([(482, 168), (505, 128), (555, 80), (610, 52), (655, 52), (672, 75), (668, 130), (668, 180), (650, 215), (560, 225), (500, 205)], G))
    c.swell(body, 2.5); c.swell(head, 2.3, soft=1.)
    # Tail: white, finely barred, with a broad black end
    for i in range(6):
        x, y = one(215 + 9 * i, 655 + 14 * i)
        c.feather(x, y, rad(150 - 2.2 * i), 15.6 - .5 * i, 3.6, "#efe4cf", flight=True, flat=.35 + .09 * i,
                  pattern=lambda t, r, col: np.where((t > .66)[..., None], rgb(black), bars("#4a3c30", 9, .28)(t, r, col)))
    # Thighs and legs
    for dx, tone in ((-52, "#c98a14"), (0, "#eda51c")):
        a, b = one(535 + dx, 690), one(538 + dx * .9, 880 if dx == 0 else 862)
        c.tube([a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), b], [1.3, .95, 1.0], tone, .9 if dx else 1.2, mark=scaly)
        foot(c, b[0] + .1, b[1] + .9, 3.4, tone, 1.7, toes=((-.95, .1), (.25, .5), (.8, .35), (1.15, .1)))
    c.wash(wide(c, body | wing, 3), brown, .1)
    c.wash(k([(360, 735), (480, 620), (660, 500), (700, 500), (620, 760), (400, 780)]), black, .8)
    down = toward(*[(*one(x, y), a) for x, y, a in ((500, 230, 105), (600, 230, 88), (670, 260, 78), (690, 380, 88), (660, 520, 115), (600, 640, 118), (540, 720, 95), (420, 720, 140), (420, 390, 138), (300, 500, 140), (220, 620, 138), (520, 330, 112))])
    along = lambda x, y: -x * .5 + y * .87
    c.plumage(wide(c, body, -.6), down, lambda x, y: (4.6, 2.9), order=along, lift=.36)
    thigh = c.area(k([(470, 650), (600, 600), (600, 690), (560, 760), (500, 765), (470, 720)]))
    c.plumage(thigh, toward((*one(540, 700), 97)), lambda x, y: (5, 2.5), order=along, lift=.4, z=.5, color=lambda x, y: rgb(black))
    # Wing, folded: quills, two rows of coverts, then the scaled shoulder
    c.swell(wing, 1.5, base=1.7, soft=.9)
    quill = lambda x0, y0, x1, y1, w, col, **q: (lambda a, b: c.feather(*a, np.arctan2(b[1] - a[1], b[0] - a[0]), np.hypot(b[0] - a[0], b[1] - a[1]), w, col, **q))(one(x0, y0), one(x1, y1))
    for i in range(7):
        f = i / 6
        quill(400 - 20 * f, 690 - 120 * f, 130 - 10 * f + 45 * (1 - f), 752 - 50 * f, 3.0, ("#1a1513", "#241c18")[i % 2], flight=True, lift=.4, z=.04 * i, edge=("#6b5846", .5))
    for i in range(8):
        f = i / 7
        quill(545 - 170 * f, 590 - 90 * f, 320 - 125 * f, 690 - 55 * f, 3.5, ("#2a1f19", "#35281f")[i % 2], lift=.45, z=.25 + .03 * i, edge=("#a58a68", .75))
    cov = c.area(k([(455, 365), (560, 365), (632, 420), (618, 520), (540, 590), (430, 610), (330, 590), (285, 560), (330, 480), (390, 405)]))
    c.plumage(cov, toward((*one(450, 480), 142), (*one(600, 450), 128)), lambda x, y: (5.2, 3.6), order=along, lift=.42, z=.5, color=lambda x, y: rgb("#3a2b21"), edge=("#a88d6a", .8), tone=.18)
    # Barred mantle and breast, fading to a clean cream throat
    band = c.area(k([(486, 225), (580, 215), (672, 220), (694, 330), (693, 410), (610, 395), (560, 362), (455, 372), (405, 400), (440, 340)]))
    top = one(0, 250)[1]; low = one(0, 400)[1]
    def neck(x, y, a, size, z):
        f = np.clip((y - top) / (low - top), 0, 1)
        c.feather(x, y, a, *size, rgb(cream) * (1 - .25 * f), lift=.34, z=z, pattern=bars("#1d1612", 2.2, .22 + .30 * f, .2))
    P, A = c.spread(band, lambda x, y: 1.55, down)
    for i in np.argsort([-along(*p) for p in P]):
        neck(P[i][0] - np.cos(A[i]) * 2, P[i][1] - np.sin(A[i]) * 2, A[i] + c.rng.normal(0, .07), (3.9, 2.5), .55)
    c.wash(wide(c, head, 2), cream, .1)
    c.wash(k([(560, 165), (680, 150), (680, 230), (560, 230)], G), "#fbf3e0", 1)
    c.plumage(wide(c, head, -.4), toward(*[(*one(x, y, G), a) for x, y, a in ((600, 150, 110), (540, 180, 125), (650, 180, 85), (660, 140, 70))]), lambda x, y: (3.6, 2.0), order=along, lift=.3, z=.5, tone=.05)
    # Black cap, drawn back into a shaggy crest
    c.wash(k([(480, 150), (560, 60), (620, 40), (665, 42), (655, 66), (600, 100), (540, 150), (490, 190)], G), black, .2)
    cap = c.area(k([(600, 54), (655, 50), (642, 66), (606, 90), (580, 122), (545, 140), (512, 160), (492, 180), (488, 165), (510, 125), (556, 80)], G))
    c.plumage(wide(c, cap, .5), toward((*one(640, 55, G), 165), (*one(560, 100, G), 140), (*one(500, 160, G), 128)), lambda x, y: (4.0, 1.7), order=along, lift=.3, z=.95, color=lambda x, y: rgb(black), tone=.25)
    for x, y, a, n in ((520, 130, 133, 5.4), (510, 148, 128, 5.2), (528, 148, 140, 4.6), (505, 138, 122, 5)):
        c.feather(*one(x, y, G), rad(a), n, 1.5, black, lift=.3, z=1.)
    # Bare face, then the heavy hooked bill
    face = "#e2501c"
    c.piece(k([(636, 62), (672, 58), (684, 72), (680, 92), (668, 112), (640, 134), (612, 122), (604, 104), (614, 82)], G), .9, face, 2.15, ride=False, gloss=.5,
            mark=lambda X, Y, col: col * (1 + .22 * np.sin(X * 5 + np.sin(Y * 4)) * np.sin(Y * 6))[..., None])
    c.piece(k([(674, 92), (722, 100), (714, 108), (680, 112), (646, 128), (652, 112)], G), 1.2, "#9fb0bb", 1.7)
    c.piece(k([(676, 58), (700, 60), (718, 74), (726, 96), (723, 112, 1), (712, 101), (690, 98), (668, 104), (672, 80)], G), 1.9, "#bccbd3", 1.9,
            mark=lambda X, Y, col: col * (1.12 - .4 * smooth(X, one(700, 0, G)[0], one(728, 0, G)[0]))[..., None])
    c.tube(k([(648, 122), (676, 105), (700, 101), (718, 106)], G), [.14, .2, .18, .08], "#3a2018", 3.0)
    c.eye(*one(622, 97, G), 1.15, "#6a3410", .58, ring=("#f0a024", 1.3), base=2.9)
    return c.finish()


def petals(c, x, y, angles, reach, size, base, color, squash=.92):
    """Round lobes about the mouth of a flower."""
    for a in angles:
        px, py = x + np.cos(rad(a)) * reach, y + np.sin(rad(a)) * reach * .9
        c.piece([(px + np.cos(q) * size, py + np.sin(q) * size * squash) for q in np.linspace(0, 2 * np.pi, 9)[:-1]], 1.0, color, base, gloss=.7)


def trumpet_creeper(c):
    c.tube([(4, 65), (8, 61), (9, 56), (6.6, 50)], [.8, .75, .65, .6], "#5d7a2e", 0, gloss=.5)
    c.leaf(8.6, 59, rad(8), 12.5, 5.4, "#2f8438", .06); c.leaf(8.9, 57, rad(-40), 11, 5, "#3a9440", -.05); c.leaf(6.5, 62.6, rad(12), 10.5, 4.4, "#2f8438", .05)
    petals(c, 8.6, 35, (-150, -40, -95), 3.5, 2.9, .5, "#f26a1c")
    c.tube([(6.6, 51), (5.6, 46), (6.4, 40.5), (8.4, 36)], [1.0, 1.6, 2.2, 3.2], "#ee5c14", .3, gloss=.85,
           mark=lambda t, s, col: (col * (1.1 - .25 * np.abs(np.sin(s * 5)))[..., None], -.08 * np.abs(np.sin(s * 5))))
    c.tube([(6.6, 51.8), (6.2, 49)], [1.2, 1.35], "#a84a18", .5)
    petals(c, 8.6, 35, (150, 30, 90), 3.2, 2.7, 1.3, "#ff8426")
    c.piece([(6.4, 34.8), (8.7, 33.2), (11, 34.8), (8.7, 36.6)], .25, "#6e1206", 1.9, gloss=.4)


def turks_cap(c):
    """Turk's cap: furled red petals that never open, with the stamens reaching out."""
    c.tube([(4, 65), (8.5, 60), (9, 52), (7.4, 43)], [.9, .8, .7, .6], "#5d7a2e", 0, gloss=.5)
    for x, y, a, n, w in ((8.5, 58.5, 12, 12.5, 8.5), (8.8, 52, -28, 9, 6.5), (8, 62, 30, 9, 5)):
        c.leaf(x, y, rad(a), n, w, "#2f8438", .03)
    c.tube([(8.9, 36), (8.2, 30.5), (10.4, 27.4)], [.5, .42, .36], "#ff6a58", .8)
    for dx, dy in ((0, 0), (1.1, .5), (-.5, -.9), (.9, -1)): c.tube([(10.4 + dx, 27.2 + dy), (10.45 + dx, 27.2 + dy)], [.62, .62], "#ffc23a", 1.)
    for i, (x, a, n, w, col) in enumerate(((5.0, -104, 9.4, 4.4, "#a80c14"), (10.0, -72, 9.4, 4.4, "#a80c14"), (6.2, -98, 10.4, 4.6, "#cc141a"), (9.0, -78, 10.4, 4.6, "#cc141a"), (7.5, -84, 11, 4.9, "#ee2420"))):
        c.feather(x, 44, rad(a), n, w, col, lift=.5, flat=.5 + .25 * i, flight=True, barb=.015, gloss=.85)
    for a in (-140, -115, -90, -65, -40): c.leaf(7.4, 46, rad(a), 5.2, 2, "#5f9a34", 0, 1.3)


def yellow_bells(c):
    """Yellow bells, the desert esperanza."""
    c.tube([(4, 65), (8, 61), (9, 56), (6.6, 50)], [.8, .75, .65, .6], "#6d7a2e", 0, gloss=.5)
    for x, y, a, n in ((8.6, 58.6, 2, 13), (8.9, 56.4, -32, 11.5), (7, 62, 22, 11.5)): c.leaf(x, y, rad(a), n, 3.5, "#3f9440", .07)
    petals(c, 8.8, 35, (-155, -35, -95), 3.9, 3.1, .5, "#f0a800")
    c.tube([(6.6, 51), (5.4, 46.5), (6.2, 41), (8.6, 36)], [1.0, 2.1, 2.9, 3.6], "#f2b000", .3, gloss=.85,
           mark=lambda t, s, col: (col * (1.1 - .22 * np.abs(np.sin(s * 5)))[..., None], -.08 * np.abs(np.sin(s * 5))))
    c.tube([(6.6, 51.8), (6.2, 49.4)], [1.15, 1.3], "#6f8a2c", .5)
    petals(c, 8.8, 35, (150, 30, 90), 3.6, 3.0, 1.3, "#ffd21c")
    c.piece([(6.4, 34.8), (8.9, 32.8), (11.4, 34.8), (8.9, 37)], .25, "#a8480c", 1.9, gloss=.4)


def penstemon(c):
    """Rocky Mountain penstemon: violet-blue bells up one side of a tall stem."""
    c.tube([(4.4, 66), (5.2, 50), (4.6, 34), (5.4, 19)], [.9, .8, .65, .4], "#5f7f3a", 0, gloss=.5)
    for x, y, a, n in ((5, 62, -14, 13), (5, 64, 12, 11), (5.2, 58, -38, 11)): c.leaf(x, y, rad(a), n, 2.8, "#3d8a44", .05)
    for x, y in ((5.6, 18.5), (4, 21.5), (6.8, 22.5)): c.tube([(x, y), (x + .6, y - .8)], [1.0, .7], "#6a4ad0", .4)
    for x, y, n, k in ((4.8, 28.5, 5.6, .8), (4.7, 50, 6.6, .95), (4.7, 42.5, 6.6, 1.), (4.6, 34.6, 5.2, 1.)):
        c.tube([(x, y - .8), (x + n * .45, y - .7), (x + n, y + .3)], [.75 * k, 1.5 * k, 2.1 * k], "#5a3cc8", .5, gloss=.8)
        petals(c, x + n, y + .2, (-70, 70, 150), 1.7 * k, 1.5 * k, .9, "#7d62ea")
        c.piece([(x + n - 1 * k, y + .2), (x + n, y - .9 * k), (x + n + 1 * k, y + .2), (x + n, y + 1.3 * k)], .2, "#2a1460", 1.7)


def hummingbird(S, seed, flower, look):
    """One hovering hummingbird. `look` gives its colors, and how it holds its wings and tail."""
    c = Carving(seed, S)
    dusk = "#4c4450"
    flower(c)
    # Far wing
    for i in range(9):
        f = i / 8
        c.feather(33 - 2 * f, 26 + .5 * f, rad(look["far"] - 30 * f), 21.5 - 1.5 * abs(f - .7) * 4, 3.0, ("#5a5260", "#675e6a")[i % 2], bend=-.03, flight=True, flat=.15 + .05 * i, edge=("#b9adb0", .6), gloss=.5)
    body = c.area([(23.6, 30), (22.4, 36), (23.6, 43), (27.6, 50), (33, 55.2), (37.5, 55.2), (39.8, 49), (39.8, 41), (38.2, 33), (34.5, 26), (28, 24)])
    head = c.area([(21.8, 26.4), (23, 21.8), (26.8, 19.4), (31.2, 20.4), (34, 24.4), (33.6, 29.5), (30, 33), (25.4, 33), (22.4, 30)])
    c.swell(body, 2.6); c.swell(head, 2.4, soft=.9)
    # Tail, fanned
    for i, (a, n) in enumerate(look["tail"]):
        c.feather(35 + .3 * i, 51.5, rad(a), n, look.get("tail_width", 3.0), look["tail_colors"][i % 2], flight=True, flat=.5 + .06 * i, edge=look["tail_edge"])
    c.wash(wide(c, body | head, 3), look["back"], .1)
    c.wash([(32, 24), (41, 34), (42, 46), (38, 46), (35, 34)], look["nape"], 1.5)
    c.wash([(20, 34), (29, 36), (31, 42), (33, 50), (36, 58), (28, 55), (21, 45)], look["belly"], 1.6)
    c.wash([(21, 34), (34, 33), (35, 38.5), (30, 43), (21, 42)], look["breast"], .8)
    c.wash(look.get("flank_area", [(31, 44), (34.5, 42), (37.5, 54), (35, 55)]), look["flank"], 1.4)
    flow = toward((22, 26, -60), (26, 20.5, -10), (32, 24, 58), (37, 34, 72), (39, 44, 84), (37, 53, 76), (23.5, 38, 82), (27, 47, 64), (32, 53, 54), (30, 38, 76))
    down = lambda x, y: .3 * x + y
    c.plumage(wide(c, body, -.5), flow, lambda x, y: (3.4, 2.1), order=down, lift=.32, sheen=.12, tone=.16)
    c.plumage(wide(c, head, -.4), flow, lambda x, y: (2.2, 1.45), order=lambda x, y: np.hypot(x - 21.5, y - 26), lift=.2, z=.15, color=lambda x, y: rgb(look["crown"]), sheen=.25, tone=.16)
    # Dark mask, then the gorget: small, round, blazing scales
    mask = c.area([(22, 25.6), (25, 25), (28.6, 25.2), (32.4, 27.2), (32, 29), (27, 28.4), (22.2, 28.4)])
    c.plumage(mask, toward((26, 27, 8)), lambda x, y: (2.1, 1.2), order=lambda x, y: x, lift=.2, z=.4, color=lambda x, y: rgb(look["mask"]))
    gorget = c.area([(22, 28.2), (26, 27.8), (31, 28.6), (35.2, 30), (34.6, 34.4), (31, 38), (26, 38.2), (22.6, 34)])
    c.plumage(gorget, toward((22, 30, 72), (27, 33, 66), (34, 32, 30)), lambda x, y: (2.7, 2.2), order=lambda x, y: np.hypot(x - 21, y - 27), lift=.38, z=.6, color=look["gorget"], sheen=.35, barb=.01, gloss=.9, tone=.2)
    # Near wing
    for i in range(10):
        f = i / 9
        c.feather(37 + 1.6 * f, 32 + 4 * f, rad(look["near"] + 74 * f ** .9), 26.5 - 11.5 * f ** 1.1, 4.3 - .4 * f, (dusk, "#5a505c")[i % 2], bend=.035, flight=True, flat=2.5 - .04 * i, edge=("#b5a6ac", .7), gloss=.6)
    for i in range(8):
        f = i / 7
        c.feather(34.6 + 1.6 * f, 31.4 + 4.6 * f, rad(look["near"] + 2 + 76 * f), 10.4 - 2.6 * f, 2.9, look["coverts"][i % 2], lift=.4, flat=2.75, edge=("#7fd08a", .5), sheen=.2)
    shoulder = c.area([(33, 30.5), (36, 28.4), (39.4, 30.4), (40.4, 34), (38.4, 37.4), (35, 36)])
    c.form = np.maximum(c.form, 2.6 * smooth(edt(wide(c, shoulder, 2)) / S, 0, 2.5)).astype(np.float32)
    c.plumage(wide(c, shoulder, .8), toward((34, 30, -38), (38, 34, 5), (36, 38, 50)), lambda x, y: (3.3, 1.9), order=lambda x, y: x, lift=.3, z=.3, color=lambda x, y: rgb(look["shoulder"]), sheen=.25, tone=.16)
    # Bill, eye, feet
    c.tube([(22.8, 27), (15.5, 30.6), (8.9, 34.6)], [.72, .46, .26], look["bill"], 1.9, gloss=.9,
           mark=lambda t, s, col: (np.where((t > .68)[..., None], rgb("#15130f"), col), 0 * t))
    for x in (29.5, 32.5):
        c.tube([(x, 52), (x - 1.2, 54.6)], [.45, .35], "#2a2320", 1.)
        for dx in (-.9, .9, 0): c.feather(x + dx, 49.6, rad(72), 3.6, 2.1, look["belly"], lift=.3, z=.3)
        for d in (-1.1, 0, 1.1):
            c.tube([(x - 1.2, 54.4), (x - 1.7 + d * .7, 55.8), (x - 1.3 + d, 56.8)], [.3, .28, .1], "#2a2320", 1.)
    side = 1
    if look.get("flip"): c.flip(); side = -1
    ex = 30 + side * (26.4 - 30)
    c.eye(ex, 24.7, 1.25, "#1c0f08", .6, ring=look.get("ring"), base=3.0)
    if not look.get("ring"): c.feather(ex + side * 1.3, 25.2, rad(90 - side * 75), 1.3, .8, "#f7f3e6", z=.9)
    return c.finish()


def blaze(deep, hot, strength=.55):
    """A gorget that flares where it catches the light."""
    return lambda x, y: rgb(deep) * (1.1 - .5 * smooth(x, 27, 35)) + rgb(hot) * strength * np.exp(-((x - 26) ** 2 + (y - 33) ** 2) / 14)


FORKED = ((88, 12), (81, 12.3), (74, 11.8), (45, 14), (53, 13.2), (60, 12.4), (67, 11.6))
GREENS = dict(back="#1f9a3c", nape="#5cae2a", crown="#1a8c38", shoulder="#2c9a36", coverts=("#17803a", "#239a48"), flank="#8c9f62", mask="#10120f", bill="#15130f",
              tail=FORKED, tail_colors=("#2a2230", "#352a3c"), tail_edge=("#7d6c8c", .5), near=-56, far=-70)


def ruby_throated_hummingbird(S=24):
    return hummingbird(S, 13, trumpet_creeper, dict(GREENS, belly="#cfc9b4", breast="#fbf8ee", gorget=blaze("#b00418", "#ff3a0c")))


def buff_bellied_hummingbird(S=24):
    return hummingbird(S, 15, turks_cap, dict(GREENS, flip=True, back="#2a8f34", nape="#6a9a28", crown="#2a8a30", mask="#1c7a34", belly="#d98e48", breast="#1fa860", flank="#d08440", flank_area=[(26, 42), (35, 41), (39.5, 45), (39.5, 56), (30, 56)],
        gorget=blaze("#06a04c", "#6cf078", .5), bill="#e0281c", tail=((92, 12), (84, 12.6), (76, 12.6), (42, 13.6), (50, 13.6), (59, 13), (68, 12.6)), tail_colors=("#a8421a", "#c05424"), tail_edge=("#3c2a1c", .7), near=-68, far=-82))


def black_chinned_hummingbird(S=24):
    def chin(x, y):  # velvet black, with a band of violet along its lower edge
        band = smooth(y + .12 * (x - 28), 32.4, 33.6)
        return rgb("#0b0a0d") * (1 - band) + (rgb("#6a1ee0") + rgb("#a24cff") * .5 * np.exp(-((x - 27) / 4) ** 2)) * band
    return hummingbird(S, 16, yellow_bells, dict(GREENS, back="#3a8440", nape="#6c8f3c", crown="#23382a", shoulder="#3f8a3c", coverts=("#2c6e38", "#3c8444"), belly="#bdb8a6", breast="#fdfbf4", flank="#7d8a62",
        gorget=chin, near=-45, far=-64))


def broad_tailed_hummingbird(S=24):
    fan = ((104, 12.6), (92, 13.4), (80, 13.8), (30, 13.6), (42, 14), (55, 14), (68, 14))
    return hummingbird(S, 17, penstemon, dict(GREENS, flip=True, back="#12965a", nape="#3aa860", crown="#14905a", shoulder="#1a9a62", coverts=("#107a50", "#1c9460"), mask="#1c8a56", belly="#e2ddcc", breast="#fffdf6", flank="#6aa67c",
        gorget=blaze("#c4066a", "#ff4aa8", .6), ring=("#f4efe2", 1.28), tail=fan, tail_width=3.8, tail_colors=("#2c2434", "#3a2e44"), tail_edge=("#c0582c", .6), near=-62, far=-76))


def talons(c, xs, y, feather, gap=2.1, claw="#17120f", size=1., base=1.9):
    """Feathered toes gripping a perch."""
    for x in xs:
        for dx in (-gap, gap, 0):
            c.tube([(x + dx, y), (x + dx * 1.15, y + 2.6), (x + dx * 1.2, y + 4.4)], [1.25 * size, 1.2 * size, .8 * size], feather, base, gloss=.4,
                   mark=lambda t, s, col: (col * (1 - .3 * (np.sin(t * 30 + s * 2) > .3))[..., None], .06 * np.sin(t * 60)))
            c.tube([(x + dx * 1.2, y + 4), (x + dx * 1.25, y + 5.7), (x + dx * 1.15, y + 6.7)], [.6 * size, .42 * size, .08], claw, base + .2, gloss=1)


def folded_wings(c, out, top, length, colors, mark, edge, covert, covert_mark, covert_edge, width=4.0):
    """Both wings folded down the sides of an owl seen from the front."""
    for sx in (-1, 1):
        for i in range(5):
            c.feather(30 + sx * (out - 1.3 * i), top + 8 + i * 1.2, rad(90 + sx * (3 + 1.5 * i)), length - i * 1.3, width, colors[i % 2], flight=True, z=.15, flat=1.0 + .12 * i, pattern=mark, edge=edge)
    for sx in (-1, 1):
        cov = c.area([(30 + sx * x, top + y) for x, y in ((out - 4, 0), (out + .2, 5), (out + 1.4, 14), (out - 1.2, 19), (out - 4, 12))])
        c.plumage(cov, toward((30, 40, 90)), lambda x, y: (4.8, 3.2), order=lambda x, y: y, lift=.42, z=.6, color=lambda x, y: rgb(covert), pattern=covert_mark, edge=covert_edge, tone=.2)


def spots(color, size=.42, at=.6):
    """One pale drop near the tip of a feather."""
    def mark(t, r, col):
        k = smooth(np.hypot((t - at) * 2.2, r), size + .1, size - .1)[..., None]
        return col * (1 - k) + rgb(color) * k
    return mark


def streak(color, width=.34):
    """A dark stripe down the middle."""
    def mark(t, r, col):
        k = (smooth(r, width + .12, width - .08) * smooth(t, .15, .35))[..., None]
        return col * (1 - k) + rgb(color) * k
    return mark


def disc(c, ex, ey, sx, radius, colors, size, z=.55, rings=0, ring_color=None, squash=1.):
    """Fine feathers fanning out from an eye."""
    near = np.hypot((c.X - ex - sx * .6) / squash, c.Y - ey - .8) < radius
    far = lambda x, y: np.hypot(x - ex, y - ey)
    def color(x, y):
        f = np.clip(far(x, y) / radius, 0, 1); col = rgb(colors[0]) * (1 - f) + rgb(colors[1]) * f
        if rings:
            k = .55 * (np.sin(far(x, y) * 2 * np.pi * rings / radius) > .1); col = col * (1 - k) + rgb(ring_color) * k
        return col
    c.plumage(near & ((c.X - 30) * sx > .5), lambda x, y: np.arctan2(y - ey, x - ex), size, order=far, lift=.25, z=z, color=color, tone=.1)


def barn_owl(S=24):
    c = Carving(18, S)
    gold, cream = "#d08f38", "#fdf6e4"
    for i, x in enumerate((-3.4, 3.4, 0)):
        c.feather(30 + x, 51, rad(90 - x), 15.5, 4.4, "#dba65c", flight=True, flat=.3 + .08 * i, pattern=bars("#7a5224", 4, .22))
    # A hewn barn beam, with its end grain, a peg and a wisp of straw
    grain = bark(c, 18, "#a2805a", "#54381f")
    c.piece([(3.4, 58.6, 1), (56.8, 57.6, 1), (56.8, 64.6, 1), (3.4, 65.2, 1)], 1.1, "#86623e", .9, power=.22, gloss=.25,
            mark=lambda X, Y, col: grain(X / 60, (Y - 61.5) / 3.6, col)[0] * (1.1 - .05 * (Y - 58))[..., None])
    for x, y in ((8.5, 61.8), (51, 61)): c.tube([(x, y), (x + .05, y)], [1.15, 1.15], "#4a3018", 1.9, round_=.5)
    for a, n in ((-12, 9), (6, 8), (-28, 7)): c.feather(44, 58.4, rad(a), n, .7, "#e6c35c", lift=.1, flat=2.2)
    body = c.area([(18, 26), (14.6, 35), (14.6, 45), (18, 52.5), (24, 57), (36, 57), (42, 52.5), (45.4, 45), (45.4, 35), (42, 26), (30, 23)])
    head = c.area([(15, 20), (16.4, 11.8), (22, 7), (30, 6), (38, 7), (43.6, 11.8), (45, 20), (42, 28), (36, 33.6), (30, 35.4), (24, 33.6), (18, 28)])
    c.swell(body, 2.4)
    folded_wings(c, 15.6, 27, 23, ("#c98a3c", "#b87a34"), bars("#6c4a2c", 4, .22), ("#ecc888", .5), gold, spots("#5c4636", .3, .7), ("#f0cf90", .5))
    c.wash(wide(c, body, 3), cream, .1)
    for sx in (-1, 1): c.wash([(30 + sx * 13, 28), (30 + sx * 16, 40), (30 + sx * 12, 54), (30 + sx * 8.5, 42)], "#eec07a", 1.8)
    breast = c.area([(19.5, 29), (30, 30), (40.5, 29), (41.4, 40), (40.4, 49), (36.5, 55.5), (30, 57), (23.5, 55.5), (19.6, 49), (18.6, 40)])
    fleck = spots("#4a3424", .2, .72)
    marked = lambda t, r, col: fleck(t, r, col) if c.rng.random() < .42 else col
    c.plumage(breast, toward((20, 45, 84), (30, 45, 90), (40, 45, 96)), lambda x, y: (4.4, 3.0), order=lambda x, y: y, lift=.36, z=.35, pattern=marked, tone=.05)
    c.swell(head, 2.5, base=.9, soft=.8)
    c.wash(wide(c, head, 3), "#c07c30", .1)
    c.plumage(wide(c, head, -.5), lambda x, y: np.arctan2(y - 21, x - 30), lambda x, y: (3.1, 2.1), order=lambda x, y: np.hypot(x - 30, y - 21), lift=.28, pattern=spots("#5a4434", .24, .66), tone=.16)
    # The heart
    def heart(k):
        half = [(0, 10.6), (3.6, 8), (8, 8.2), (11.6, 12), (12.2, 18), (10, 24.4), (5.4, 29.6)]
        pts = [(30, 30 - (30 - 11.6) * k, 1)] + [(30 + x * k, 20 + (y - 20) * k) for x, y in half[1:]] + [(30, 20 + 12.6 * k)] + [(30 - x * k, 20 + (y - 20) * k) for x, y in half[:0:-1]]
        return c.area(pts)
    rim, face = heart(1.0), heart(.89)
    out = lambda x, y: np.arctan2(y - 20, x - (30 + 5.4 * np.sign(x - 30)))
    c.plumage(rim & ~heart(.84), out, lambda x, y: (2.5, 1.5), order=lambda x, y: np.hypot(x - 30, y - 20), lift=.4, z=.6, color=lambda x, y: rgb("#7c4418"), tone=.2)
    for sx, ex in ((-1, 24.2), (1, 35.8)):
        far = lambda x, y, ex=ex: np.hypot(x - ex, y - 19.6)
        c.plumage(face & ((c.X - 30) * sx > 0), lambda x, y, ex=ex: np.arctan2(y - 19.6, x - ex), lambda x, y: (3.3, 1.3), order=far, lift=.22, z=.62,
                  color=lambda x, y, sx=sx: rgb("#fffaf0") * (1 - .22 * smooth(far(x, y), 3.4, 2.4)) * np.where(far(x, y) < 3.6 and (30 - x) * -sx < 5, [.92, .72, .55], 1), tone=.04)
    for i, y in enumerate((17, 19, 21, 23)):  # the ridge of plumes down to the bill
        for sx in (-1, 1): c.feather(30 + sx * .5, y, rad(90 - sx * 12), 5.2, 1.8, "#fff8ea", lift=.3, z=1.1 + .1 * i)
    c.piece([(28.9, 25), (30, 24), (31.1, 25), (31.2, 27.4), (30, 30.6, 1), (28.8, 27.4)], 1.1, "#e2c4a4", 4.6)
    for ex in (24.2, 35.8): c.eye(ex, 19.6, 2.15, "#1a0e08", .7, ring=("#7a4a28", 1.16), base=3.7, glint=(-.3, -.36))
    for x in (24.6, 35.4):
        for dx in (-1.6, 1.6, 0): c.feather(x + dx, 50.6, rad(90 - dx * 3), 6.6, 2.6, "#fbf0d8", lift=.4, z=.8)
    talons(c, (24.6, 35.4), 56, "#d9b98c", 1.9, size=.85, base=2.2)
    return c.finish()


def barred_owl(S=24):
    c = Carving(19, S)
    brown, pale = "#6a5442", "#efe6d4"
    for i, x in enumerate((-3.6, 3.6, 0)):
        c.feather(30 + x, 52, rad(90 - x), 14.6, 4.6, "#8a7058", flight=True, flat=.3 + .08 * i, pattern=bars("#e6dac4", 4, .2))
    # A live oak limb under moss, with a little fern
    c.tube([(3.5, 62.8), (15, 61.4), (30, 61.6), (45, 60.4), (57, 58.4)], [2.0, 2.4, 2.4, 2.3, 1.5], "#5d4936", .5, mark=bark(c, 19, "#86705a", "#33261a"), gloss=.25)
    for i in range(210):
        x = c.rng.uniform(4, 56); top = np.interp(x, [3.5, 15, 30, 45, 57], [61, 59.2, 59.4, 58.3, 57]); y = top + abs(c.rng.normal(0, 1.1))
        if 21 < x < 39 and c.rng.random() < .4: continue
        c.feather(x, y, rad(90 + c.rng.normal(0, 38)), c.rng.uniform(1.4, 2.8), .85, ("#5f9a2c", "#7cb43a", "#477f26")[i % 3], lift=.2, flat=2.0 + .002 * i, pitch=.5)
    for a in (-112, -88, -62):
        for k in range(7):
            x, y = 51 + np.cos(rad(a)) * k * 1.5, 58 + np.sin(rad(a)) * k * 1.5
            for sd in (-1, 1): c.leaf(x, y, rad(a + sd * 58), 2.9 - .3 * k, 1.1, "#3f9438", 0, .5)
    body = c.area([(16, 27), (12, 36), (11.6, 46), (15.5, 54.5), (22.5, 59), (37.5, 59), (44.5, 54.5), (48.4, 46), (48, 36), (44, 27), (30, 24)])
    head = c.area([(13.4, 20), (15, 12), (21, 6.8), (30, 5.4), (39, 6.8), (45, 12), (46.6, 20), (44, 28), (37, 33.6), (30, 34.6), (23, 33.6), (16, 28)])
    c.swell(body, 2.5)
    folded_wings(c, 18, 28, 22.5, (brown, "#78604c"), bars("#e4d6be", 4.4, .22), ("#b8a486", .4), brown, bars("#f0e6d2", 1.6, .26, .2), ("#3c2c20", .4))
    breast = c.area([(17, 40), (30, 41), (43, 40), (44.2, 45), (43, 52), (39, 57.5), (30, 59.5), (21, 57.5), (17, 52), (15.8, 45)])
    c.wash(wide(c, body, 3), pale, .1)
    c.plumage(breast, toward((20, 50, 86), (30, 50, 90), (40, 50, 94)), lambda x, y: (6.0, 3.5), order=lambda x, y: y, lift=.38, z=.35, pattern=streak("#5a3a24", .36), tone=.06)
    ruff = c.area([(15.6, 30), (22, 33), (30, 34), (38, 33), (44.4, 30), (45, 37), (40, 42), (30, 44), (20, 42), (15, 37)])
    c.plumage(ruff, toward((16, 35, 112), (30, 38, 90), (44, 35, 68)), lambda x, y: (4.4, 3.4), order=lambda x, y: y, lift=.38, z=.9, pattern=bars("#5a4230", 2.1, .40, .18), tone=.06)
    c.swell(head, 2.7, base=.9, soft=.8)
    c.wash(wide(c, head, 3), "#7a6350", .1)
    c.plumage(wide(c, head, -.5), lambda x, y: np.arctan2(y - 21, x - 30), lambda x, y: (3.5, 2.4), order=lambda x, y: np.hypot(x - 30, y - 21), lift=.28, pattern=bars("#efe4d0", 1.5, .30, .2), tone=.16)
    for sx, ex in ((-1, 22.9), (1, 37.1)):
        disc(c, ex, 18.8, sx, 9.2, ("#3c2a1e", "#3c2a1e"), lambda x, y: (2.6, 1.6), z=.5)
        disc(c, ex, 18.8, sx, 8.3, ("#e4d8c4", "#cbbca4"), lambda x, y: (2.5, 1.25), z=.6, rings=3.5, ring_color="#6a5442")
    for i in range(6):
        for sx in (-1, 1): c.feather(30 + sx * .7, 12 + 2 * i, rad(90 - sx * (30 - 3 * i)), 4.4, 1.6, "#f4ecda", lift=.28, z=1.15 + .05 * i)
    c.piece([(28.4, 21.6), (30, 20.3), (31.6, 21.6), (31.8, 24.8), (30, 29.2, 1), (28.2, 24.8)], 1.7, "#eeb22a", 4.3)
    for ex in (22.9, 37.1): c.eye(ex, 18.8, 2.75, "#3a1c0c", .6, ring=("#17100c", 1.14), base=3.9, glint=(-.3, -.36))
    for x in (23.8, 36.2):
        for dx in (-2.2, 0, 2.2, -1.1, 1.1): c.feather(x + dx, 53.6, rad(90 - dx * 3), 5.6, 3, "#e6d8be", lift=.4, z=.8, pattern=bars("#7a6048", 1.4, .2))
    talons(c, (23.8, 36.2), 57.8, "#cdb896", 2.0, size=.95, base=2.3)
    return c.finish()


def burrowing_owl(S=24):
    c = Carving(20, S)
    earth, pale = "#7d5a38", "#f4ead4"
    # The burrow: a mound of sandy soil about a dark doorway
    sand = lambda X, Y, col: col * (1 + .16 * np.sin(X * 3.1 + 2 * np.sin(Y * 1.7)) * np.sin(Y * 3.7 + X) + .10 * np.sin(X * 9 + Y * 7) * np.sin(Y * 11 - X * 5))[..., None]
    c.piece([(3.2, 66.6, 1), (6, 61), (13, 56.6), (23, 55.4), (34, 57.2), (45, 59), (53, 62), (57, 66.6, 1)], 2.1, "#c99a5c", 0, gloss=.12, mark=sand)
    c.piece([(5.6, 66.4, 1), (6.6, 61.6), (10.4, 59.2), (15, 60.4), (17.4, 66.4, 1)], .3, "#1c110a", .8, gloss=.05)
    for x, y, q in ((20, 64.2, .9), (43.5, 64.6, 1.1), (47, 63.4, .7), (24, 65, .6), (52, 65, .8)): c.tube([(x, y), (x + .4, y)], [q, q], "#a67c4c", 1.5, gloss=.2)
    for x, y in ((53, 62.6), (4.6, 63.4)):
        for a, n in ((-118, 9), (-102, 12), (-88, 13.5), (-75, 11), (-60, 8.5)): c.feather(x, y, rad(a), n, .95, ("#8fa83e", "#b0b450")[n > 10], lift=.1, flat=1.3, point=.9, bend=.05)
    body = c.area([(19, 25), (16.4, 32), (17, 40), (21, 46), (27, 49.4), (33, 49.4), (39, 46), (43, 40), (43.6, 32), (41, 25), (30, 22)])
    head = c.area([(16.6, 17), (17.4, 10.4), (22.6, 6), (30, 5), (37.4, 6), (42.6, 10.4), (43.4, 17), (41, 23.4), (36, 27), (30, 28), (24, 27), (19, 23.4)])
    for i, x in enumerate((-2.4, 2.4, 0)): c.feather(30 + x, 43, rad(90 - x), 10, 3.6, earth, flight=True, flat=.3 + .08 * i, pattern=bars("#ecdcbc", 3, .25))
    # Long bare legs, the mark of the bird
    for sx in (-1, 1):
        x = 30 + sx * 4.6
        c.tube([(x, 46), (x + sx * .5, 52), (x + sx * .7, 58.6)], [1.7, 1.15, 1.0], "#dcc79c", 1.6, mark=lambda t, s, col: (col * (1 - .22 * (np.sin(t * 50) > .4))[..., None], .05 * np.sin(t * 50)))
        for dx, dy in ((-2.5, 1.5), (0, 2.5), (2.5, 1.5)):
            c.tube([(x + sx * .7, 58.3), (x + sx * .7 + dx * .7, 58.8 + dy * .6), (x + sx * .7 + dx, 58.8 + dy)], [1.0, .8, .6], "#cdb488", 2.2, mark=scaly)
            c.tube([(x + sx * .7 + dx, 58.5 + dy), (x + sx * .7 + dx * 1.15, 59.9 + dy)], [.5, .08], "#1c1510", 2.4)
    c.swell(body, 2.4)
    folded_wings(c, 12.6, 24.5, 17, (earth, "#8c6640"), bars("#f0e0be", 3.4, .22), ("#d8bc8c", .4), earth, spots("#fbf0d8", .42), ("#5a3e26", .4), width=3.6)
    c.wash(wide(c, body, 3), pale, .1)
    belly = c.area([(21.4, 34), (30, 35), (38.6, 34), (39, 40), (36, 45.6), (30, 48.4), (24, 45.6), (21, 40)])
    c.plumage(belly, toward((30, 40, 90)), lambda x, y: (4.0, 2.9), order=lambda x, y: y, lift=.36, z=.35, pattern=bars("#8a5e38", 1.9, .30, .18), tone=.05)
    chest = c.area([(19.4, 27), (30, 29), (40.6, 27), (40.6, 33), (36, 36.8), (30, 38), (24, 36.8), (19.4, 33)])
    c.plumage(chest, toward((30, 33, 90)), lambda x, y: (3.7, 2.7), order=lambda x, y: y, lift=.38, z=.6, color=lambda x, y: rgb(earth), pattern=spots("#fdf4e0", .46), tone=.14)
    c.swell(head, 2.5, base=.9, soft=.8)
    c.wash(wide(c, head, 3), earth, .1)
    c.plumage(wide(c, head, -.5), lambda x, y: np.arctan2(y - 18, x - 30), lambda x, y: (2.9, 2.0), order=lambda x, y: np.hypot(x - 30, y - 18), lift=.28, pattern=spots("#f8ecd2", .34, .62), tone=.14)
    for sx, ex in ((-1, 24.2), (1, 35.8)): disc(c, ex, 16.4, sx, 6.2, ("#b08a5c", "#8e683e"), lambda x, y: (2.5, 1.2), z=.5)
    chin = c.area([(20, 24), (25, 22.6), (30, 23.4), (35, 22.6), (40, 24), (36, 28.2), (30, 29.6), (24, 28.2)])
    c.plumage(chin, toward((21, 25, 120), (30, 26, 90), (39, 25, 60)), lambda x, y: (3.2, 1.9), order=lambda x, y: y, lift=.34, z=1.5, color=lambda x, y: rgb("#fffaee"), tone=.04)
    for sx in (-1, 1):  # the broad white brows
        for i in range(8):
            f = i / 7
            c.feather(30 + sx * (.6 + 8.8 * f), 15.6 - 4.4 * f ** .55 + 1.6 * f ** 3, rad(-50 + 46 * f) if sx > 0 else rad(-130 - 46 * f), 4.0 - .6 * f, 1.9, "#fdf6e6", lift=.3, z=1.2)
        c.feather(30 + sx * 1.1, 17.6, rad(90 - sx * 22), 5, 1.7, "#f6ecd6", lift=.28, z=1.1)
    c.piece([(28.8, 17.6), (30, 16.6), (31.2, 17.6), (31.4, 20), (30, 23.4, 1), (28.6, 20)], 1.4, "#d6c070", 4.0)
    for ex in (24.2, 35.8): c.eye(ex, 16.4, 2.6, "#ffd21a", .50, ring=("#2a1a0e", 1.18), base=3.6, glint=(-.28, -.34))
    return c.finish()


def great_horned_owl(S=24):
    c = Carving(14, S)
    dark, tawny, cream = "#2b1c12", "#c4752c", "#ecdcba"
    eyes = ((22.6, 20.6), (37.4, 20.6))
    # Tail hangs behind the branch
    for i, x in enumerate((-4.5, 4.5, -2.6, 2.6, 0)):
        c.feather(30 + x, 54, rad(90 - x * .9), 13.4 - abs(x) * .25, 4.2, "#d2a468", flight=True, flat=.3 + .08 * i, pattern=bars("#4a2c16", 4.5, .36))
    c.tube([(3.5, 62.3), (15, 60.6), (30, 60.9), (45, 59.6), (57, 57)], [1.7, 2.1, 2.2, 2.0, 1.1], "#6b5138", .6, mark=bark(c, 14), gloss=.3)
    for x, y, a in ((6, 61, -105), (53.5, 58, -72), (10, 62, 128), (50, 60, 62)):  # long needles of a pine, and its cone
        for i in range(13): c.tube([(x, y), (x + np.cos(rad(a + 7 * (i - 6))) * (8.5 - .12 * (i - 6) ** 2), y + np.sin(rad(a + 7 * (i - 6))) * (8.5 - .12 * (i - 6) ** 2))], [.30, .12], ("#2c7a3a", "#48984a")[i % 2], .3 + .02 * i)
    cone = c.area([(9.6, 62.5), (12.4, 64), (12.6, 68), (10, 71.4), (7.4, 68), (7.4, 64)])
    c.plumage(cone, toward((10, 66, 90)), lambda x, y: (2.4, 2.2), order=lambda x, y: y, lift=.5, flat=1.0, color=lambda x, y: rgb("#8a5a30"), barb=0, edge=("#d09a5c", .7))
    body = c.area([(15.5, 27), (11.5, 36), (11, 46), (15, 55), (22, 59.5), (38, 59.5), (45, 55), (49, 46), (48.5, 36), (44.5, 27), (30, 24)])
    head = c.area([(13.6, 22), (14.6, 14.5), (19.5, 10.6), (30, 10.4), (40.5, 10.6), (45.4, 14.5), (46.4, 22), (43.6, 29.5), (36, 34), (24, 34), (16.4, 29.5)])
    c.swell(body, 2.5)
    # Wings folded at the sides
    for sx in (-1, 1):
        for i in range(5):
            c.feather(30 + sx * (18.2 - 1.3 * i), 36 + i * 1.2, rad(90 + sx * (3 + 1.5 * i)), 22.5 - i * 1.3, 4.0, ("#4a3020", "#5b3b25")[i % 2], flight=True, z=.15, flat=1.0 + .12 * i, pattern=bars("#1f130b", 5, .42), edge=("#b98a52", .5))
    for sx in (-1, 1):
        cov = c.area([(30 + sx * x, y) for x, y in ((14.2, 28), (18.4, 33), (19.6, 42), (17, 47), (14.2, 40))])
        c.plumage(cov, toward((30, 40, 90)), lambda x, y: (4.8, 3.2), order=lambda x, y: y, lift=.42, z=.6, color=lambda x, y: rgb("#5b3b25"), pattern=bars("#21140b", 2, .4), edge=("#c99a5c", .6), tone=.2)
    # Breast: cream and tawny, each feather crossed with dark bars
    breast = c.area([(16.5, 30), (30, 29), (43.5, 30), (44.6, 40), (43.8, 50), (40, 57.5), (30, 60), (20, 57.5), (16.2, 50), (15.4, 40)])
    c.wash(wide(c, body, 3), "#d9a868", .1)
    c.wash([(26.5, 32), (33.5, 32), (35, 46), (32, 58), (28, 58), (25, 46)], "#f6ead0", 2)
    c.plumage(breast, toward((18, 45, 82), (30, 45, 90), (42, 45, 98)), lambda x, y: (4.6, 3.5), order=lambda x, y: y, lift=.36, z=.35, pattern=bars("#3a2212", 2.5, .30, .2), tone=.1, jitter=.1)
    # Head
    c.swell(head, 2.6, base=.9, soft=.8)
    for sx in (-1, 1):  # the horns
        for i, (x, y, a, n, col) in enumerate(((11.5, 15, 62, 10.8, dark), (9.2, 13.6, 66, 10, "#4a2f1c"), (13, 16, 54, 9.6, "#4a2f1c"), (10.6, 15.6, 62, 9.4, "#a8642a"), (11.6, 16.2, 59, 7, "#c98a48"))):
            c.feather(30 + sx * x, y, rad(-a if sx > 0 else a - 180), n, 2.8, col, lift=.4, flat=1.5 + .12 * i, edge=(dark, .7), point=.6)
    c.wash(wide(c, head, 3), "#6a4427", .1)
    around = lambda x, y: np.arctan2(y - 24, x - 30)
    c.plumage(wide(c, head, -.5), around, lambda x, y: (3.5, 2.3), order=lambda x, y: np.hypot(x - 30, y - 24), lift=.28, pattern=bars("#1c1009", 1.6, .42, .2), tone=.25)
    # Facial discs, rimmed in black
    for sx, (ex, ey) in zip((-1, 1), eyes):
        ring = lambda R, squash=1.: np.hypot((c.X - ex - sx * .6) / squash, c.Y - ey - .8) < R
        inner = (c.X - 30) * sx > .6
        out = lambda x, y, ex=ex, ey=ey: np.arctan2(y - ey, x - ex)
        far = lambda x, y, ex=ex, ey=ey: np.hypot(x - ex, y - ey)
        c.plumage(ring(8.3) & ~ring(6.3) & inner & (c.Y > 15), out, lambda x, y: (2.8, 1.8), order=far, lift=.35, z=.5, color=lambda x, y: rgb("#1a100a"))
        c.plumage(ring(6.9) & inner, out, lambda x, y: (3.3, 1.35), order=far, lift=.25, z=.55,
                  color=lambda x, y: rgb("#d5863a") * (1 - .4 * smooth(far(x, y), 4.6, 3)) * (1.0 if (x - 30) * sx > 5 else 1.15), tone=.12)
    # White bib and brows
    bib = c.area([(19.5, 31.5), (25, 32.3), (30, 33.2), (35, 32.3), (40.5, 31.5), (37.5, 36), (30, 39), (22.5, 36)])
    c.plumage(bib, toward((20, 32, 115), (30, 34, 90), (40, 32, 65)), lambda x, y: (4, 2.3), order=lambda x, y: y, lift=.38, z=2.0, color=lambda x, y: rgb("#fdf8ea"), tone=.04)
    for sx in (-1, 1):
        for i in range(9):
            f = i / 8
            up = 48 - 31 * f
            c.feather(30 + sx * (1.0 + 8.8 * f), 20.4 - 4.7 * f ** .68, rad(-up if sx > 0 else up - 180), 4.6 - .8 * f, 1.7, ("#f8efda", "#e6d3ac")[i % 2], lift=.3, z=1.25, point=.5)
    for i, (x, a) in enumerate(((-2.2, 118), (2.2, 62), (-1.3, 105), (1.3, 75))):  # whiskers beside the bill
        c.feather(30 + x * .7, 22.4, rad(a), 7, 2.1, "#eee0c2", lift=.25, z=1.15)
    c.piece([(28.3, 21.8), (30, 20.6), (31.7, 21.8), (32, 25), (30, 29.6, 1), (28, 25)], 1.7, "#2b2a2c", 3.9, mark=lambda X, Y, col: col * (1 + 1.1 * np.exp(-((X - 29.6) / .5) ** 2))[..., None])
    for ex, ey in eyes:
        c.eye(ex, ey, 3.05, "#f7ae08", .50, ring=("#120a06", 1.2), base=3.6, glint=(-.28, -.34))
    for sx in (-1, 1):  # a soft lid just touching the top of each eye
        for i in range(5):
            f = i / 4
            c.feather(30 + sx * (4.0 + 5.4 * f), 18.9 - 1.5 * np.sin(np.pi * (.15 + .5 * f)), rad(-20 + 20 * f) if sx > 0 else rad(-160 - 20 * f), 3.1, 1.25, "#3a2415", lift=.2, flat=5.4, point=.4)
    # Feathered feet
    talons(c, (23.6, 36.4), 57.6, "#d8b57e")
    for x in (23.6, 36.4):
        for dx in (-2.4, 0, 2.4, -1.2, 1.2):
            c.feather(x + dx, 53.6, rad(90 - dx * 3), 5.4, 3, "#dcb880", lift=.4, z=.8, pattern=bars("#3a2212", 1.5, .25))
    return c.finish()


BIRDS = {"painted-bunting": painted_bunting, "crested-caracara": crested_caracara, "ruby-throated-hummingbird": ruby_throated_hummingbird, "great-horned-owl": great_horned_owl,
         "buff-bellied-hummingbird": buff_bellied_hummingbird, "black-chinned-hummingbird": black_chinned_hummingbird, "broad-tailed-hummingbird": broad_tailed_hummingbird,
         "barn-owl": barn_owl, "barred-owl": barred_owl, "burrowing-owl": burrowing_owl}


FAMILY = {name: ("OWL", "#5a2f12", 8.8) if name.endswith("owl") else ("HUMMER", "#0f6b2c", 8.8) for name in BIRDS if name.endswith(("owl", "hummingbird"))}


NAMES = {"northern-cardinal": "CARDINAL", "eastern-bluebird": "BLUEBIRD", "american-robin": "ROBIN", "american-goldfinch": "GOLDFINCH", "painted-bunting": "PAINTED BUNTING", "indigo-bunting": "INDIGO BUNTING",
         "carolina-chickadee": "CHICKADEE", "northern-mockingbird": "MOCKINGBIRD", "blue-jay": "BLUE_JAY", "green-jay": "GREEN_JAY", "altamira-oriole": "ORIOLE", "great-kiskadee": "KISKADEE", "scissor-tailed-flycatcher": "SCISSOR- TAIL",
         "vermilion-flycatcher": "VERMILION FLYCATCHER", "prothonotary-warbler": "WARBLER", "cedar-waxwing": "WAXWING", "red-winged-blackbird": "BLACKBIRD", "belted-kingfisher": "KINGFISHER", "northern-flicker": "FLICKER",
         "red-headed-woodpecker": "WOODPECKER", "american-kestrel": "KESTREL", "bald-eagle": "BALD_EAGLE", "swallow-tailed-kite": "KITE", "crested-caracara": "CARACARA", "greater-roadrunner": "ROADRUNNER", "gambels-quail": "QUAIL",
         "wild-turkey": "TURKEY", "roseate-spoonbill": "SPOONBILL", "great-blue-heron": "HERON", "wood-duck": "WOOD_DUCK", "black-bellied-whistling-duck": "WHISTLING DUCK", "black-skimmer": "SKIMMER", "purple-gallinule": "GALLINULE", "brown-pelican": "PELICAN"}


def LABELS(name, work, out=None):
    """The word under a bird, cut and inked like FLOWER and SEASON: what its family is called, or for `out` the bird's own short name."""
    if name not in (NAMES if out else FAMILY): return {}
    word, color, size = (NAMES[name], "#5a2f12", 8.4) if out else FAMILY[name]; k = 30
    lines = [w.replace("_", " ") for w in word.split(" ")]
    load = lambda size: ImageFont.truetype(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/fonts/atkinson-hyperlegible-latin-700-normal.woff2"), round(size * k))
    measure = lambda font, line, gap: sum(font.getlength(ch) for ch in line) + gap * (len(line) - 1)
    if len(lines) > 1: size = 7.4
    size *= min(1, *(54 * k / measure(load(size), line, .5 * k) for line in lines), 1)
    font, gap = load(size), .5 * k
    cover = Image.new("L", (60 * k, 80 * k)); pen = ImageDraw.Draw(cover)
    for row, line in enumerate(reversed(lines)):
        x = 30 * k - measure(font, line, gap) / 2
        for ch in line:
            pen.text((x, (75.4 - 7.4 * row) * k), ch, fill=255, font=font, anchor="ls"); x += font.getlength(ch) + gap
    out = out or name
    for kind, ink in (("ink", color), ("shape", "#00015b")):
        im = Image.new("RGBA", cover.size, ink); im.putalpha(cover if kind == "ink" else cover.point(lambda v: 255 * (v > 127))); im.save(f"{work}/birds/{out}.{kind}.png")
    json.dump(["fill"], open(f"{work}/birds/{out}.kinds.json", "w"))
    return {"ink": word}

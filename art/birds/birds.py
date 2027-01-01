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
    body = c.area([(15, 22), (26, 19), (33, 26), (41, 34), (47, 42), (46, 47), (38, 52), (29, 54), (20, 51), (13, 43), (11, 33)])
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
        c.tube([(x0, 52.5), (x0 - .2, 56.5), (x1, 60.6)], [.9, .5, .5], "#6a6470", .9, mark=lambda t, s, col: (col * (1 - .25 * (np.sin(t * 60) > .5))[..., None], 0 * t))
        foot(c, x1, 61, 2.6, "#6a6470")
    for x in (27.3, 33.3):
        for dx, dy in ((-1.3, 1), (1.3, 1), (0, 1.6), (-.7, 0), (.8, 0)):
            c.feather(x + dx, 49.5 + dy, rad(92 - 8 * dx), 4.6, 2.6, "#cc1c14", lift=.36, z=.3)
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


def ruby_throated_hummingbird(S=24):
    c = Carving(13, S)
    emerald, dusk = "#1f9a3c", "#4c4450"
    # Trumpet creeper
    c.tube([(4, 65), (8, 61), (9, 56), (6.6, 50)], [.8, .75, .65, .6], "#5d7a2e", 0, gloss=.5)
    c.leaf(8.6, 59, rad(8), 12.5, 5.4, "#2f8438", .06); c.leaf(8.9, 57, rad(-40), 11, 5, "#3a9440", -.05); c.leaf(6.5, 62.6, rad(12), 10.5, 4.4, "#2f8438", .05)
    def petal(a, reach, size, base, color):
        x, y = 8.6 + np.cos(rad(a)) * reach, 35 + np.sin(rad(a)) * reach * .9
        ring = np.linspace(0, 2 * np.pi, 9)[:-1]
        c.piece([(x + np.cos(q) * size, y + np.sin(q) * size * .92) for q in ring], 1.0, color, base, gloss=.7)
    for a in (-150, -40, -95): petal(a, 3.5, 2.9, .5, "#f26a1c")
    c.tube([(6.6, 51), (5.6, 46), (6.4, 40.5), (8.4, 36)], [1.0, 1.6, 2.2, 3.2], "#ee5c14", .3, gloss=.85,
           mark=lambda t, s, col: (col * (1.1 - .25 * np.abs(np.sin(s * 5)))[..., None], -.08 * np.abs(np.sin(s * 5))))
    c.tube([(6.6, 51.8), (6.2, 49)], [1.2, 1.35], "#a84a18", .5)
    for a in (150, 30, 90): petal(a, 3.2, 2.7, 1.3, "#ff8426")
    c.piece([(6.4, 34.8), (8.7, 33.2), (11, 34.8), (8.7, 36.6)], .25, "#6e1206", 1.9, gloss=.4)
    # Far wing
    for i in range(9):
        f = i / 8
        c.feather(33 - 2 * f, 26 + .5 * f, rad(-70 - 30 * f), 21.5 - 1.5 * abs(f - .7) * 4, 3.0, ("#5a5260", "#675e6a")[i % 2], bend=-.03, flight=True, flat=.15 + .05 * i, edge=("#b9adb0", .6), gloss=.5)
    body = c.area([(23.6, 30), (22.4, 36), (23.6, 43), (27.6, 50), (33, 55.2), (37.5, 55.2), (39.8, 49), (39.8, 41), (38.2, 33), (34.5, 26), (28, 24)])
    head = c.area([(21.8, 26.4), (23, 21.8), (26.8, 19.4), (31.2, 20.4), (34, 24.4), (33.6, 29.5), (30, 33), (25.4, 33), (22.4, 30)])
    c.swell(body, 2.6); c.swell(head, 2.4, soft=.9)
    # Tail, forked and fanned
    for i, (a, n) in enumerate(((88, 12), (81, 12.3), (74, 11.8), (45, 14), (53, 13.2), (60, 12.4), (67, 11.6))):
        c.feather(35 + .3 * i, 51.5, rad(a), n, 3.0, ("#2a2230", "#352a3c")[i % 2], flight=True, flat=.5 + .06 * i, edge=("#7d6c8c", .5))
    c.wash(wide(c, body | head, 3), emerald, .1)
    c.wash([(32, 24), (41, 34), (42, 46), (38, 46), (35, 34)], "#5cae2a", 1.5)
    c.wash([(20, 34), (29, 36), (31, 42), (33, 50), (36, 58), (28, 55), (21, 45)], "#cfc9b4", 1.6)
    c.wash([(21, 34), (34, 33), (35, 38.5), (30, 43), (21, 42)], "#fbf8ee", .8)
    c.wash([(31, 44), (34.5, 42), (37.5, 54), (35, 55)], "#8c9f62", 1.4)
    flow = toward((22, 26, -60), (26, 20.5, -10), (32, 24, 58), (37, 34, 72), (39, 44, 84), (37, 53, 76), (23.5, 38, 82), (27, 47, 64), (32, 53, 54), (30, 38, 76))
    down = lambda x, y: .3 * x + y
    c.plumage(wide(c, body, -.5), flow, lambda x, y: (3.4, 2.1), order=down, lift=.32, sheen=.12, tone=.16)
    c.plumage(wide(c, head, -.4), flow, lambda x, y: (2.2, 1.45), order=lambda x, y: np.hypot(x - 21.5, y - 26), lift=.2, z=.15, color=lambda x, y: rgb("#1a8c38"), sheen=.25, tone=.16)
    # Dark mask, then the gorget: small, round, blazing scales
    mask = c.area([(22, 25.6), (25, 25), (28.6, 25.2), (32.4, 27.2), (32, 29), (27, 28.4), (22.2, 28.4)])
    c.plumage(mask, toward((26, 27, 8)), lambda x, y: (2.1, 1.2), order=lambda x, y: x, lift=.2, z=.4, color=lambda x, y: rgb("#10120f"))
    gorget = c.area([(22, 28.2), (26, 27.8), (31, 28.6), (35.2, 30), (34.6, 34.4), (31, 38), (26, 38.2), (22.6, 34)])
    def fire(x, y):
        glow = np.exp(-((x - 26) ** 2 + (y - 33) ** 2) / 14)
        return rgb("#b00418") * (1.1 - .5 * smooth(x, 27, 35)) + rgb("#ff3a0c") * .55 * glow
    c.plumage(gorget, toward((22, 30, 72), (27, 33, 66), (34, 32, 30)), lambda x, y: (2.7, 2.2), order=lambda x, y: np.hypot(x - 21, y - 27), lift=.38, z=.6, color=fire, sheen=.35, barb=.01, gloss=.9, tone=.2)
    # Near wing
    for i in range(10):
        f = i / 9
        c.feather(37 + 1.6 * f, 32 + 4 * f, rad(-56 + 74 * f ** .9), 26.5 - 11.5 * f ** 1.1, 4.3 - .4 * f, (dusk, "#5a505c")[i % 2], bend=.035, flight=True, flat=2.5 - .04 * i, edge=("#b5a6ac", .7), gloss=.6)
    for i in range(8):
        f = i / 7
        c.feather(34.6 + 1.6 * f, 31.4 + 4.6 * f, rad(-54 + 76 * f), 10.4 - 2.6 * f, 2.9, ("#17803a", "#239a48")[i % 2], lift=.4, flat=2.75, edge=("#7fd08a", .5), sheen=.2)
    shoulder = c.area([(33, 30.5), (36, 28.4), (39.4, 30.4), (40.4, 34), (38.4, 37.4), (35, 36)])
    c.form = np.maximum(c.form, 2.6 * smooth(edt(wide(c, shoulder, 2)) / S, 0, 2.5)).astype(np.float32)
    c.plumage(wide(c, shoulder, .8), toward((34, 30, -38), (38, 34, 5), (36, 38, 50)), lambda x, y: (3.3, 1.9), order=lambda x, y: x, lift=.3, z=.3, color=lambda x, y: rgb("#2c9a36"), sheen=.25, tone=.16)
    # Bill, eye, feet
    c.tube([(22.8, 27), (15.5, 30.6), (8.9, 34.6)], [.72, .46, .26], "#15130f", 1.9, gloss=.9)
    c.eye(26.4, 24.7, 1.25, "#1c0f08", .6, base=3.0)
    c.feather(27.7, 25.2, rad(15), 1.3, .8, "#f7f3e6", z=.9)
    for x in (29.5, 32.5):
        c.tube([(x, 52), (x - 1.2, 54.6)], [.45, .35], "#2a2320", 1.)
        for dx in (-.9, .9, 0): c.feather(x + dx, 49.6, rad(72), 3.6, 2.1, "#d6d0bc", lift=.3, z=.3)
        for d in (-1.1, 0, 1.1):
            c.tube([(x - 1.2, 54.4), (x - 1.7 + d * .7, 55.8), (x - 1.3 + d, 56.8)], [.3, .28, .1], "#2a2320", 1.)
    return c.finish()


def great_horned_owl(S=24):
    c = Carving(14, S)
    dark, tawny, cream = "#2b1c12", "#c4752c", "#ecdcba"
    eyes = ((22.6, 20.6), (37.4, 20.6))
    # Tail hangs behind the branch
    for i, x in enumerate((-4.5, 4.5, -2.6, 2.6, 0)):
        c.feather(30 + x, 54, rad(90 - x * .9), 13.4 - abs(x) * .25, 4.2, "#d2a468", flight=True, flat=.3 + .08 * i, pattern=bars("#4a2c16", 4.5, .36))
    c.tube([(3.5, 62.3), (15, 60.6), (30, 60.9), (45, 59.6), (57, 57)], [1.7, 2.1, 2.2, 2.0, 1.1], "#6b5138", .6, mark=bark(c, 14), gloss=.3)
    c.tube([(10, 61), (6.5, 57), (5, 53.5)], [1.2, .8, .4], "#6b5138", .5, mark=bark(c, 15), gloss=.3)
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
            up = 46 - 22 * f
            c.feather(30 + sx * (1.0 + 8.8 * f), 20.6 - 4.4 * f ** .8, rad(-up if sx > 0 else up - 180), 4.6 - .8 * f, 1.7, ("#f8efda", "#e6d3ac")[i % 2], lift=.3, z=1.25, point=.5)
    for i, (x, a) in enumerate(((-2.2, 118), (2.2, 62), (-1.3, 105), (1.3, 75))):  # whiskers beside the bill
        c.feather(30 + x * .7, 22.4, rad(a), 7, 2.1, "#eee0c2", lift=.25, z=1.15)
    c.piece([(28.3, 21.8), (30, 20.6), (31.7, 21.8), (32, 25), (30, 29.6, 1), (28, 25)], 1.7, "#2b2a2c", 3.9, mark=lambda X, Y, col: col * (1 + 1.1 * np.exp(-((X - 29.6) / .5) ** 2))[..., None])
    for ex, ey in eyes:
        c.eye(ex, ey, 3.05, "#f7ae08", .50, ring=("#120a06", 1.2), base=3.6, glint=(-.28, -.34))
    for sx in (-1, 1):  # the scowl: a dark lid laid over the top of each eye
        for i in range(5):
            f = i / 4
            c.feather(30 + sx * (3.4 + 5.2 * f), 19.6 - 2.1 * f, rad(-20 if sx > 0 else -160), 3.6, 1.5, "#3a2415", lift=.2, flat=5.6, point=.4)
    # Feathered feet
    for x in (23.6, 36.4):
        for dx in (-2.1, 2.1, 0):
            c.tube([(x + dx, 57.6), (x + dx * 1.15, 60.2), (x + dx * 1.2, 62)], [1.25, 1.2, .8], "#d8b57e", 1.9, gloss=.4, mark=lambda t, s, col: (col * (1 - .3 * (np.sin(t * 30 + s * 2) > .3))[..., None], .06 * np.sin(t * 60)))
            c.tube([(x + dx * 1.2, 61.6), (x + dx * 1.25, 63.3), (x + dx * 1.15, 64.3)], [.6, .42, .08], "#17120f", 2.1, gloss=1)
        for dx in (-2.4, 0, 2.4, -1.2, 1.2):
            c.feather(x + dx, 53.6, rad(90 - dx * 3), 5.4, 3, "#dcb880", lift=.4, z=.8, pattern=bars("#3a2212", 1.5, .25))
    return c.finish()


BIRDS = {"painted-bunting": painted_bunting, "crested-caracara": crested_caracara, "ruby-throated-hummingbird": ruby_throated_hummingbird, "great-horned-owl": great_horned_owl}


FAMILY = {"ruby-throated-hummingbird": ("HUMMINGBIRD", "#0f6b2c", 5.9), "great-horned-owl": ("OWL", "#5a2f12", 8.8)}


def LABELS(name, work):
    """The word under a bird that matches the other three of its family, cut and inked like FLOWER and SEASON."""
    if name not in FAMILY: return {}
    word, color, size = FAMILY[name]; k = 30
    font = ImageFont.truetype(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/fonts/atkinson-hyperlegible-latin-700-normal.woff2"), round(size * k))
    gap = .5 * k; wide_ = sum(font.getlength(ch) for ch in word) + gap * (len(word) - 1)
    cover = Image.new("L", (60 * k, 80 * k)); pen = ImageDraw.Draw(cover); x = 30 * k - wide_ / 2
    for ch in word:
        pen.text((x, 75.4 * k), ch, fill=255, font=font, anchor="ls"); x += font.getlength(ch) + gap
    for kind, ink in (("ink", color), ("shape", "#00015b")):
        im = Image.new("RGBA", cover.size, ink); im.putalpha(cover if kind == "ink" else cover.point(lambda v: 255 * (v > 127))); im.save(f"{work}/birds/{name}.{kind}.png")
    json.dump(["fill"], open(f"{work}/birds/{name}.kinds.json", "w"))
    return {"ink": word}


if __name__ == "__main__":
    import sys, time
    from sculpt import preview
    for name in sys.argv[2:] or BIRDS:
        t = time.time(); c = BIRDS[name](); preview(c, f"{sys.argv[1]}/{name}.png"); print(name, round(time.time() - t, 1), "s, top", round(float(c.h.max()), 2))

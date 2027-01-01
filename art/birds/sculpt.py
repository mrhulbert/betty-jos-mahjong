"""Carves one bird in low relief: smooth forms first, then every feather laid over them from tail to head.

All sizes are in tile units. The face of a tile is 60 by 80, and angles run clockwise from pointing right.
"""
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import affine_transform, distance_transform_edt as edt, gaussian_filter as blur, zoom
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree

W, H = 60, 80


def lin(c):
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def rgb(h):
    """A hex color, as light."""
    return lin(np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.) if isinstance(h, str) else np.asarray(h, float)


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def curve(points, closed=False, n=24):
    """A smooth line through the points. A point with a third value is a sharp corner."""
    P = [q for p in points for q in ([p[:2]] * 2 if len(p) > 2 else [p])]
    P = np.array(P, float)
    P = np.concatenate([P[-1:], P, P[:2]]) if closed else np.concatenate([P[:1], P, P[-1:]])
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    out = []
    for a, b, c, d in zip(P, P[1:], P[2:], P[3:]):
        if np.allclose(b, c): continue
        m, k = (c - a) * .5, (d - b) * .5
        out.append((2 * t**3 - 3 * t**2 + 1) * b + (t**3 - 2 * t**2 + t) * m + (3 * t**2 - 2 * t**3) * c + (t**3 - t**2) * k)
    if not closed: out.append(P[-1:])
    return np.concatenate(out)


class Carving:
    def __init__(self, seed, S=24):
        self.S, self.rng = S, np.random.default_rng(seed)
        self.shape = (H * S, W * S)
        self.Y, self.X = (np.mgrid[0:H * S, 0:W * S].astype(np.float32) + .5) / S
        self.form = np.zeros(self.shape, np.float32)   # the smooth body under the feathers
        self.h = np.zeros(self.shape, np.float32)      # the finished surface
        self.on = np.zeros(self.shape, np.float32)
        self.color = np.zeros(self.shape + (3,), np.float32)
        self.sheen = np.zeros(self.shape, np.float32)  # metallic glint, for gorgets and crowns
        self.gloss = np.zeros(self.shape, np.float32)
        self.paint = np.zeros(self.shape + (3,), np.float32)   # which color the plumage is, place by place

    # Shapes

    def area(self, points):
        im = Image.new("L", (W * self.S, H * self.S))
        ImageDraw.Draw(im).polygon([tuple(p) for p in curve(points, True) * self.S], fill=1)
        return np.asarray(im).astype(bool)

    def puff(self, mask, top, power=.5):
        """A rounded swelling over an area, like a cushion: thin at the rim and full in the middle."""
        k = self.S // 4
        m = mask[k // 2::k, k // 2::k]
        ids = -np.ones(m.shape, int); ids[m] = np.arange(m.sum()); n = int(m.sum())
        r, c, v = [np.arange(n)], [np.arange(n)], [np.full(n, 4.)]
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            near = np.roll(ids, (-dy, -dx), (0, 1))[m]; ok = near >= 0
            r.append(np.arange(n)[ok]); c.append(near[ok]); v.append(np.full(ok.sum(), -1.))
        u = np.zeros(m.shape); u[m] = spsolve(coo_matrix((np.concatenate(v), (np.concatenate(r), np.concatenate(c)))).tocsc(), np.ones(n))
        u = zoom(u / u.max(), k, order=1)[:self.shape[0], :self.shape[1]]
        near = np.clip(edt(mask) / self.S / .5, 0, 1)
        return blur((np.clip(u, 0, 1) ** power * near ** .5 * top).astype(np.float32), .12 * self.S) * mask

    def swell(self, points, top, base=0., power=.5, soft=.6):
        """Adds a swelling to the body, melting into what is there."""
        m = self.area(points) if not isinstance(points, np.ndarray) else points
        z = np.where(m, base + self.puff(m, top, power), 0)
        a, b = self.form, z
        k = np.clip(.5 + .5 * (b - a) / soft, 0, 1)
        self.form = np.where(m, a * (1 - k) + b * k + soft * k * (1 - k) * (a > 0), a).astype(np.float32)
        return m

    def wash(self, points, color, soft=.8):
        """Colors an area of plumage, with a soft edge."""
        m = self.area(points) if not isinstance(points, np.ndarray) else points
        a = blur(m.astype(np.float32), soft * self.S)[..., None]
        self.paint = (self.paint * (1 - a) + rgb(color) * a).astype(np.float32)

    def at(self, field, x, y):
        i, j = np.clip(int(y * self.S), 0, self.shape[0] - 1), np.clip(int(x * self.S), 0, self.shape[1] - 1)
        return field[i, j]

    def window(self, x0, y0, x1, y1):
        S = self.S
        return slice(max(0, int(y0 * S)), max(0, min(self.shape[0], int(y1 * S) + 1))), slice(max(0, int(x0 * S)), max(0, min(self.shape[1], int(x1 * S) + 1)))

    def lay(self, w, a, h, color, gloss, sheen=0.):
        """Puts a new piece over whatever is already there."""
        k = a[..., None]
        self.h[w] = self.h[w] * (1 - a) + h * a
        self.color[w] = self.color[w] * (1 - k) + color * k
        self.gloss[w] = self.gloss[w] * (1 - a) + gloss * a
        self.sheen[w] = self.sheen[w] * (1 - a) + sheen * a
        self.on[w] = np.maximum(self.on[w], a)

    # Plumage

    def feather(self, x, y, angle, length, width, color, bend=0., lift=.34, flight=False, pattern=None, edge=None, z=0.,
                barb=.045, pitch=.34, gloss=.55, sheen=0., point=.0, flat=None):
        """One feather from its root at x, y. `pattern(t, r, color)` may mark it, with t from root to tip and r from shaft to rim."""
        ux, uy = np.cos(angle), np.sin(angle)
        reach = length + width
        cx, cy = x + ux * length / 2, y + uy * length / 2
        half = reach / 2 + abs(bend) * length + .3
        w = self.window(cx - half, cy - half, cx + half, cy + half)
        X, Y = self.X[w] - x, self.Y[w] - y
        if not X.size: return
        along, across = X * ux + Y * uy, -X * uy + Y * ux
        t = along / length; tc = np.clip(t, 0, 1)
        v = across - 4 * bend * length * tc * (1 - tc)
        tip = np.clip((tc - (.74 if flight else .48)) / (.26 if flight else .52), 0, 1)
        prof = np.sqrt(np.clip(1 - tip ** (2 - point), 0, 1)) * (np.minimum(1, .55 + 1.6 * tc) if flight else np.minimum(1, .6 + 1.1 * tc)) * width / 2
        d = np.where((t >= 0) & (t <= 1), prof - np.abs(v), -1)
        a = np.clip(d * self.S * .8 + .5, 0, 1) * (prof > .02)
        if not a.any(): return
        r = np.clip(np.abs(v) / np.maximum(prof, .05), 0, 1)
        groove = np.sin(2 * np.pi * (along - .85 * np.abs(v)) / pitch)
        base = self.form[w] if flat is None else flat
        h = base + z + lift * (.15 + .85 * tc ** 1.3) + .10 * width ** .7 * (1 - r ** 2.4) + barb * groove * np.clip(r * 4, 0, 1)
        h += .07 * np.exp(-(v / .09) ** 2) * (1 - .6 * tc)
        col = np.broadcast_to(rgb(color), X.shape + (3,)).astype(float)
        if pattern: col = pattern(tc, r, col)
        if edge is not None:
            e = smooth(np.minimum(d, 9), .34, .08)[..., None] * smooth(tc, .35, .6)[..., None] * edge[1]
            col = col * (1 - e) + rgb(edge[0]) * e
        shade = (.55 + .45 * smooth(tc, .05, .6)) * (1 + .07 * groove * np.clip(r * 4, 0, 1)) * (1 - .30 * smooth(d, .14, 0))
        self.lay(w, a, h, col * shade[..., None], gloss, sheen)

    def spread(self, mask, spacing, flow, tries=9000):
        """Evenly scattered roots over an area, tail end first."""
        ys, xs = np.nonzero(mask)
        pick = self.rng.integers(0, len(xs), tries)
        P = np.stack([xs[pick], ys[pick]], -1) / self.S + self.rng.uniform(0, 1 / self.S, (tries, 2))
        ang = np.array([flow(*p) for p in P]); gap = np.array([spacing(*p) for p in P]); cell = gap.max()
        kept, grid = [], {}
        for i, (p, g) in enumerate(zip(P, gap)):
            key = (int(p[0] // cell), int(p[1] // cell))
            near = [j for dx in (-1, 0, 1) for dy in (-1, 0, 1) for j in grid.get((key[0] + dx, key[1] + dy), ())]
            if all((P[j][0] - p[0]) ** 2 + (P[j][1] - p[1]) ** 2 > (min(g, gap[j])) ** 2 for j in near):
                kept.append(i); grid.setdefault(key, []).append(i)
        return P[kept], ang[kept]

    def plumage(self, mask, flow, size, order=None, jitter=.07, tone=.10, density=.50, color=None, vary=None, **look):
        """Covers an area with body feathers. `size(x, y)` gives their length and width."""
        P, A = self.spread(mask, lambda x, y: size(x, y)[1] * density * 1.15, flow)
        key = order or (lambda x, y: x * np.cos(A.mean()) + y * np.sin(A.mean()))
        for i in np.argsort([-key(*p) for p in P]):
            (x, y), a = P[i], A[i] + self.rng.normal(0, jitter)
            length, width = np.array(size(x, y)) * self.rng.uniform(.92, 1.08)
            c = (self.at(self.paint, x, y) if color is None else color(x, y)) * self.rng.uniform(1 - tone, 1 + tone)
            self.feather(x - np.cos(a) * length * .55, y - np.sin(a) * length * .55, a, length, width, c, **{**look, **((vary(x, y) or {}) if vary else {})})

    # Everything that is not a feather

    def tube(self, points, radii, color, base=0., round_=1., gloss=.6, mark=None, rough=0.):
        """A rounded length: a leg, toe, twig or stalk. `mark(t, side, color)` may pattern it."""
        P = curve(points, n=40); R = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(radii)), radii)
        m = max(radii) + .5
        w = self.window(P[:, 0].min() - m, P[:, 1].min() - m, P[:, 0].max() + m, P[:, 1].max() + m)
        X, Y = self.X[w], self.Y[w]
        d, i = cKDTree(P).query(np.stack([X, Y], -1)); t = i / (len(P) - 1); rad = R[i]
        T = np.gradient(P, axis=0)[i]; side = np.sign(T[..., 0] * (Y - P[i, 1]) - T[..., 1] * (X - P[i, 0])) * d / np.maximum(rad, .01)
        if rough: rad = rad * (1 + rough * np.sin(t * 61 + side * 2) * np.sin(t * 23 + 1))
        a = np.clip((rad - d) * self.S * .8 + .5, 0, 1)
        col = np.broadcast_to(rgb(color), X.shape + (3,)).astype(float)
        h = base + np.sqrt(np.clip(1 - (d / np.maximum(rad, .01)) ** 2, 0, 1)) * rad * round_
        if mark: col, dh = mark(t, side, col); h = h + dh
        self.lay(w, a, h, col * (1 - .35 * smooth(np.abs(side), .6, 1))[..., None], gloss)

    def piece(self, points, top, color, base=0., power=.5, gloss=.85, mark=None, sheen=0., ride=False):
        """A smooth solid piece: a beak, a petal, a patch of bare skin. `ride` sets it on the body's own curve."""
        m = self.area(points) if not isinstance(points, np.ndarray) else points
        h = base + self.puff(m, top, power) + (self.form if ride else 0)
        col = np.broadcast_to(rgb(color), self.shape + (3,)).astype(float)
        if mark: col = mark(self.X, self.Y, col)
        d = edt(m) / self.S
        col = col * (1 - .35 * smooth(d, .30, 0))[..., None]
        a = np.clip(blur(m.astype(np.float32), .6) * 2 - .5, 0, 1)
        self.lay((slice(None), slice(None)), a, h, col, gloss, sheen)
        return m

    def leaf(self, x, y, angle, length, width, color, bend=.06, base=0., light="#a9c05a"):
        """A leaf with a pressed midrib and side veins."""
        ux, uy = np.cos(angle), np.sin(angle); half = length * .6 + 1
        w = self.window(x + ux * length / 2 - half, y + uy * length / 2 - half, x + ux * length / 2 + half, y + uy * length / 2 + half)
        X, Y = self.X[w] - x, self.Y[w] - y
        along, across = X * ux + Y * uy, -X * uy + Y * ux
        t = np.clip(along / length, 0, 1); v = across - 4 * bend * length * t * (1 - t)
        prof = width / 2 * np.clip(np.sin(np.pi * t ** .8), 0, 1) ** .8
        d = np.where((along >= 0) & (along <= length), prof - np.abs(v), -1)
        a = np.clip(d * self.S * .8 + .5, 0, 1); r = np.clip(np.abs(v) / np.maximum(prof, .05), 0, 1)
        vein = np.exp(-((((along - 1.0 * np.abs(v)) / (length / 7)) % 1 - .5) / .09) ** 2) * (r > .05) * (1 - r)
        rib = np.exp(-(v / .13) ** 2)
        h = base + .75 * np.sqrt(np.clip(1 - (1 - np.clip(d / (width * .4), 0, 1)) ** 2, 0, 1)) - .22 * rib - .10 * vein + np.where(v > 0, .12, -.05) * (1 - rib)
        k = np.clip(.75 * rib + .35 * vein, 0, 1)[..., None]
        col = rgb(color) * (np.where(v > 0, 1.12, .82) * (.8 + .3 * t))[..., None] * (1 - k) + rgb(light) * k
        self.lay(w, a, h, col * (1 - .35 * smooth(d, .2, 0))[..., None], .7)

    def eye(self, x, y, r, iris="#1a0f0a", pupil=.55, ring=None, base=None, glint=(-.32, -.36)):
        """A glass bead set in a rim, with one painted glint so that it still looks alive on a phone."""
        b = self.at(self.h, x, y) if base is None else base
        w = self.window(x - r * 2, y - r * 2, x + r * 2, y + r * 2)
        d = np.hypot(self.X[w] - x, self.Y[w] - y)
        if ring:
            a = np.clip((r * ring[1] - d) * self.S + .5, 0, 1)
            if len(ring) > 2: a = a * (np.abs(self.Y[w] - y) > r * ring[2])  # broken before and behind the eye
            self.lay(w, a, b + .05 + .30 * np.sqrt(np.clip(1 - ((d - r * (1 + ring[1]) / 2) / (r * (ring[1] - 1) * .8)) ** 2, 0, 1)), np.broadcast_to(rgb(ring[0]), d.shape + (3,)), .5)
        a = np.clip((r - d) * self.S + .5, 0, 1)
        col = rgb(iris) * (1.25 - .75 * smooth(d / r, .5, 1))[..., None]
        p = smooth(d / r, pupil + .06, pupil - .06)[..., None]; col = col * (1 - p) + rgb("#050403") * p
        rim = smooth(d / r, .84, .97)[..., None]; col = col * (1 - rim) + rgb("#0a0706") * rim
        g = np.hypot(self.X[w] - x - glint[0] * r, self.Y[w] - y - glint[1] * r)
        g = smooth(g, r * .25, r * .15)[..., None]; col = col * (1 - g) + g * .95
        self.lay(w, a, b - .05 + .75 * r * np.sqrt(np.clip(1 - (d / r) ** 2 * .9, 0, 1)), col, 1.)

    def move(self, dx, dy):
        """Slides the whole carving to sit better on the tile."""
        for k in ("form", "h", "on", "color", "sheen", "gloss"):
            setattr(self, k, np.roll(getattr(self, k), (round(dy * self.S), round(dx * self.S)), (0, 1)))

    def flip(self):
        """Turns the carving to face the other way."""
        for k in ("form", "h", "on", "color", "sheen", "gloss", "paint"):
            setattr(self, k, getattr(self, k)[:, ::-1].copy())

    def fit(self, side=3, top=5, most=1.12, bottom=None):
        """Centers the carving and sizes it to fill the tile, clear of the rounded edges."""
        ys, xs = np.where(self.on > .5); S = self.S; H, W = self.on.shape
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        bottom = top if bottom is None else bottom  # room kept for words
        k = min((W - 2 * side * S) / (x1 - x0), (H - (top + bottom) * S) / (y1 - y0), most)
        at = ((y0 + y1 - (H + (top - bottom) * S) / k) / 2, (x0 + x1 - W / k) / 2)
        for name in ("h", "on", "color", "sheen", "gloss"):
            a = getattr(self, name); one = lambda b: affine_transform(b, (1 / k, 1 / k), at, order=1, mode="constant")
            setattr(self, name, one(a) if a.ndim == 2 else np.dstack([one(a[..., i]) for i in range(3)]))
        self.on = (self.on > .5).astype(np.float32); self.color = np.clip(self.color, 0, 1)

    def finish(self):
        """An old dark wash settles in every groove, as on a hand-painted carving."""
        S = self.S
        fill = lambda s: blur(self.h * self.on, s * S) / np.maximum(blur(self.on, s * S), .05)
        deep = np.clip((fill(.22) - self.h) * 3.2, 0, 1) * .5 + np.clip((fill(.8) - self.h) * 1.1, 0, 1) * .5
        high = np.clip((self.h - fill(.35)) * 2.2, 0, 1)
        # Broad light and shade painted into the plumage, so the body still looks round when the tile is small.
        broad = np.where(self.on > .5, self.h, 0); broad = blur(broad, 1.3 * S)
        gy, gx = np.gradient(broad * S); lit = (gx * -.5 + gy * -.75) * -1
        self.color = self.color * np.clip(1 - .42 * np.clip(-lit, -.45, 1.1), .5, 1.2)[..., None]
        self.color = np.clip(self.color * (1 - .72 * deep[..., None] * np.array([.92, 1, 1.05])) * (1 + .22 * high[..., None]), 0, 1).astype(np.float32)
        return self


def toward(*guides):
    """A flow through guide strokes (x, y, degrees), each ruling its own neighborhood."""
    G = np.array(guides, float); A = np.radians(G[:, 2])
    def flow(x, y):
        k = 1 / ((G[:, 0] - x) ** 2 + (G[:, 1] - y) ** 2 + .5) ** 1.5
        return np.arctan2((k * np.sin(A)).sum(), (k * np.cos(A)).sum())
    return flow


def bark(c, seed, light="#a08a6c", dark="#3b2a1c"):
    """Furrows and lichen for a twig."""
    rng = np.random.default_rng(seed); ph = rng.uniform(0, 6, 8)
    def mark(t, side, col):
        n = sum(np.sin(side * (5 + 3.1 * i) + 1.6 * np.sin(t * (7 + 4 * i) + ph[i]) + ph[i]) * (.6 + .4 * np.sin(t * (19 + 13 * i) + ph[i + 4])) for i in range(4)) / 2.2
        k = np.clip(.5 + .5 * n, 0, 1)[..., None]
        return rgb(dark) * (1 - k) + rgb(light) * k, .16 * n
    return mark


def preview(c, path, px=12):
    """A quick look without Blender: plain light from the upper left."""
    h = np.where(c.on > .5, c.h, 0) ; h = blur(h, .6)
    gy, gx = np.gradient(h * c.S); n = np.stack([-gx, -gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    L = np.array([-.5, -.6, .9]); L /= np.linalg.norm(L); hv = L + [0, 0, 1]; hv /= np.linalg.norm(hv)
    dif, sp = np.clip(n @ L, 0, 1), np.clip(n @ hv, 0, 1) ** 60
    col = np.where(c.on[..., None] > .5, c.color, rgb("#eed3a4"))
    o = np.clip(col * (.35 + .95 * dif)[..., None] * 1.25 + (sp * .25 * c.gloss)[..., None], 0, 1) ** (1 / 2.2)
    Image.fromarray((o * 255).astype(np.uint8)).resize((W * px, H * px), Image.LANCZOS).save(path)

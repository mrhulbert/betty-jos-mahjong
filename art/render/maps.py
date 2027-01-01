"""Height, color and surface maps for one tile, cut from its flat drawing."""
import json
import os

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as blur, map_coordinates

S, PAD = int(os.environ.get("MAP_DETAIL", 16)), 18  # pixels per tile unit, and how far the ivory wraps past the face
W, H = (60 + 2 * PAD) * S, (80 + 2 * PAD) * S
# What the tiles are cut from. Ivory is the game's first material. The rest are woods: pale to dark figure,
# how strong the grain is, how far dark paint is lifted to stay clear of the wood, and the color of the fine
# line left around a cut.
MATERIAL = os.environ.get("MATERIAL", "ivory")
WOODS = {
    "oak": dict(tones=("#d9a566", "#bd8447", "#8a5526"), grain=1.0, lift=.0, rim="#6b3d18", pocket="#5a3212", words=None),
    "walnut": dict(tones=("#9a6a44", "#70462a", "#472a15"), grain=1.0, lift=.21, rim="#e6c793", pocket="#d9b47c", words="#f3dfb4"),
}
ENAMEL = {"red": (169, 15, 22), "yellow": (226, 166, 0), "black": (12, 11, 10), "white": (243, 239, 228)}


def lin(c):
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(np.float32)


def hexc(h):
    return lin(np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.)


def lifted(c, by):
    """Dark paint made lighter without changing its hue. Pale paint stays as it is."""
    l = (c @ np.array([.21, .72, .07], np.float32))[..., None]
    green = np.clip((c[..., 1:2] - np.maximum(c[..., :1], c[..., 2:])) / np.maximum(c[..., 1:2], 1e-3), 0, 1)
    by = by * (1 + .7 * green)  # green sinks into brown wood soonest
    want = by + l * (1 - by)
    strong = c * np.minimum(want / np.maximum(l, 1e-3), 6)
    return np.clip(strong + np.maximum(strong.max(-1, keepdims=True) - 1, 0) * .2, 0, 1).astype(np.float32)


def sdf(m):
    """Distance to the edge in tile units, positive inside."""
    if not m.any():
        return np.full(m.shape, -99, np.float32)
    return ((edt(m) - edt(~m)) / S).astype(np.float32)


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, m):
    return a * (1 - m[..., None]) + b * m[..., None]


def load(path, res=Image.LANCZOS):
    """Color and cover. Clear pixels have no color, so edges keep the paint's own."""
    a = Image.open(path).convert("RGBA")
    if res == Image.LANCZOS:
        a = a.convert("RGBa")
    a = np.asarray(a.resize((60 * S, 80 * S), res if res == Image.NEAREST else Image.BOX), np.float32) / 255
    if res == Image.LANCZOS:
        a = np.concatenate([np.clip(a[..., :3] / np.maximum(a[..., 3:], 1e-3), 0, 1), a[..., 3:]], -1)
    o = np.zeros((H, W, 4), np.float32)
    o[PAD * S:-PAD * S, PAD * S:-PAD * S] = a
    return o


def build(job, work):
    base = f"{work}/{job['out']}"
    rng = np.random.default_rng(job["seed"])

    def noise(sx, sy, octaves=4, gain=.5):
        """Smooth noise with features sx by sy units, about -1 to 1."""
        o, amp, total = np.zeros((H, W), np.float32), 1, 0
        for _ in range(octaves):
            nx, ny = W / S / sx, H / S / sy
            g = Image.fromarray(rng.standard_normal((int(ny) + 4, int(nx) + 4)).astype(np.float32))
            o += amp * np.asarray(g.resize((W, H), Image.BICUBIC, box=(1, 1, 1 + nx, 1 + ny)))
            total += amp ** 2
            amp, sx, sy = amp * gain, sx / 2, sy / 2
        return o * 1.1 / np.sqrt(total)

    Y, X = np.mgrid[0:H, 0:W].astype(np.float32) / S - PAD

    # Old ivory: broad warm drift, long wandering growth lines of uneven strength, a few hairline checks.
    warp = noise(26, 60, 3) * 3.2 + noise(9, 30, 2) * .8

    def lines(period):
        return map_coordinates(rng.standard_normal(4096).astype(np.float32), [((X + warp) / period) % 4095], order=3, mode="wrap")
    grain = lines(2.2) * .5 + lines(.8) * .3 + lines(.3) * .2
    strength = smooth(noise(16, 24, 3), -.6, 1.3)
    light, mid, dark = hexc("#f7e5c2"), hexc("#efcf9c"), hexc("#d3a66c")
    t = np.clip(.40 + .12 * noise(30, 45, 3) + .13 * grain * (.25 + strength) + .05 * lines(.16), 0, 1)[..., None]
    color = np.where(t < .5, light + (mid - light) * (t * 2), mid + (dark - mid) * (t * 2 - 1)).astype(np.float32)
    cr = np.abs((X + warp * 1.4 + noise(5, 9, 3) * .5 + job["seed"] * 3.1) % 19 - 9.5)
    crack = smooth(-cr, -.10, 0) * smooth(noise(8, 7, 3), .75, 1.35)
    color = mix(color, hexc("#8a5524"), crack * .5)
    h = .05 * noise(14, 18, 2) - .05 * crack + .006 * grain * strength
    rough = .25 + .05 * noise(6, 10, 3)
    wood = WOODS.get(MATERIAL)
    rim_color = hexc(wood["rim"] if wood else "#a97c42")
    if wood:  # long figure that wanders around a slow wave, with short dark pores lying along it
        light, mid, dark = (hexc(c) for c in wood["tones"])
        figure = lines(5.5) * .5 + lines(2.0) * .34 + lines(.7) * .16
        t = np.clip(.46 + .13 * noise(22, 60, 3) + .25 * wood["grain"] * figure + .05 * lines(.2), 0, 1)[..., None]
        color = np.where(t < .5, light + (mid - light) * (t * 2), mid + (dark - mid) * (t * 2 - 1)).astype(np.float32)
        pore = smooth(noise(.22, 5, 2), 1.15, 2.1) * smooth(figure, -.6, .8)
        color = mix(color, dark * .55, pore * .55)
        h = .05 * noise(14, 18, 2) - .035 * pore + .012 * figure
        rough = .34 + .05 * noise(6, 10, 3) + .12 * pore
    metal, glaze = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
    wob = noise(1.2, 1.2, 4)

    if job.get("ink"):
        if os.path.exists(f"{base}.wash.png"):  # a stain in the ivory, never carved
            wash = load(f"{base}.wash.png")
            tint = lin(wash[..., :3])
            if wood: tint = lifted(tint, wood["lift"])
            color = mix(color, color * .25 + tint * .75, blur(wash[..., 3], S * .4))
        art, ids = load(f"{base}.ink.png"), load(f"{base}.shape.png", Image.NEAREST)
        a = art[..., 3]
        rgb = art[..., :3]
        inside = a > .5
        if job.get("ridges"):  # cream lines inside a dot or stalk are ivory left standing
            inside &= ~((rgb.min(-1) > .62) & (rgb[..., 0] > .85))
        d = sdf(inside)
        kinds = json.load(open(f"{base}.kinds.json"))
        gid = ((ids[..., 0] * 255).round() * 256 + (ids[..., 1] * 255).round()).astype(int) * inside
        line = np.isin(gid, [n + 1 for n, kind in enumerate(kinds) if kind == "line"])
        painted = lin(rgb)
        solid = a > .9
        near = edt(~(inside & solid), return_distances=False, return_indices=True)
        painted = painted[near[0], near[1]]
        if wood: painted = lifted(painted, wood["lift"])
        if wood and wood["words"]:  # corner marks and family words are small, so they are cream whatever the picture
            words = gid > len(kinds) - (str(job["ink"]).count("<text") if "<svg" in str(job["ink"]) else len(kinds))
            painted = np.where(words[near[0], near[1]][..., None], hexc(wood["words"]), painted).astype(np.float32)
        # Every petal, feather and patch is its own soft pillow lying in the cut.
        patch = np.where(line, 0, gid)
        fill = edt(line | ~inside, return_distances=False, return_indices=True) if (inside & ~line).any() else None
        if fill is not None:
            patch = np.where(line, patch[fill[0], fill[1]], patch)
        edge = np.zeros((H, W), bool)
        edge[:, 1:] |= patch[:, 1:] != patch[:, :-1]
        edge[1:] |= patch[1:] != patch[:-1]
        e = edt(~edge) / S
        many = 1 if len(np.unique(patch[inside])) > 6 and not job.get("ridges") else 0
        pillow = -1.45 + 1.0 * np.sqrt(np.clip(1 - (1 - np.clip(e / 3.2, 0, 1)) ** 2, 0, 1)) - .45 * np.exp(-(e / .16) ** 2)
        # A plain character is a knife-cut channel: a steep wall, a rounded bottom, chatter from the tool.
        channel = -.85 - 1.15 * np.sqrt(np.clip(1 - (1 - np.clip(d / 2.9, 0, 1)) ** 2, 0, 1)) + .018 * noise(1.1, 2.4, 3)
        floor = pillow if many else channel
        cut = np.exp(-(e / .10) ** 2) * many
        if line.any() and many:
            floor = floor - .28 * smooth(blur(sdf(line), .05 * S), -.18, .12)
        painted = mix(painted ** 1.12 * (1 + .10 * noise(4, 5, 3))[..., None], painted * .25, cut * .8)
        wall = smooth(d, -.28, .34)
        worn = smooth(noise(1.6, 2.4, 4), 1.5, 2.3) * smooth(-d, -1.0, -.1) * .5
        rim = np.exp(-((d + .02) / .16) ** 2)
        if wood and wood["words"] and job.get("ridges"):  # those cream lines are inlaid, since this wood is too dark to stand in for them
            color = mix(color, hexc(wood["words"]), blur(((a > .5) & ~inside).astype(np.float32), .05 * S))
        bare = mix(color, rim_color, rim * (.6 if wood else .35))
        on = smooth(d, -.02, .10)
        h = h * (1 - wall) + wall * floor - .10 * smooth(d, -.9, -.1) * (1 - wall)
        color = mix(bare, mix(painted, bare, worn * .6), on)
        glaze = on * (1 - worn)
        rough = rough * (1 - on) + on * (.24 + .06 * noise(3, 3, 3) + .2 * worn)

    if job.get("plate"):
        plate = load(f"{base}.plate.png")[..., 3] > .5
        art = load(f"{base}.paint.png")
        rgb = art[..., :3]
        d = sdf(plate)
        # The sheet's own color is the one that covers most of it. Everything else is pressed up from it.
        flat = (rgb[plate] * 15.9).astype(int)
        shades, counts = np.unique(flat @ np.array([256, 16, 1]), return_counts=True)
        big = shades[np.argmax(counts)]
        ground = np.median(rgb[plate][(flat @ np.array([256, 16, 1])) == big], 0)
        dark = ground.sum() < .3
        if dark and len(counts) > 1:  # black is always the mark, never the sheet
            order = [s for s in shades[np.argsort(-counts)] if s != big]
            ground = np.median(rgb[plate][(flat @ np.array([256, 16, 1])) == order[0]], 0)
        m = sdf((np.abs(rgb - ground).sum(-1) > .45) & plate)
        fine = job.get("fine")
        shoulder, soft, lift = (-.42, .06, .62) if fine else (-.75, .10, .85)
        seat = smooth(d, -.95, -.55)
        h = h * (1 - seat) - seat * 1.25 - .22 * smooth(d, -2.0, -.9) * (1 - seat)
        sheet = -.35 - .45 * (1 - smooth(d, 0, .9)) + .06 * noise(12, 12, 2) + lift * smooth(blur(m, soft * S), shoulder, .25)
        lamp = (rgb.max(-1) > .6) & (rgb.min(-1) < .32) & (np.abs(rgb - ground).sum(-1) > .45) & plate
        if job["out"].endswith("bamboo-3"):  # the three lamps bulge from their housing
            bulb = np.clip(sdf(lamp) / 3.4, 0, 1)
            sheet += 1.1 * np.sqrt(np.clip(1 - (1 - bulb) ** 2, 0, 1)) - .35 * np.exp(-(sdf(lamp) / .25) ** 2)
        paint = lin(rgb)
        paint = paint * (1 + .07 * noise(10, 14, 3) + .03 * noise(1.5, 1.5, 2))[..., None]
        bolt = np.zeros((H, W), np.float32)
        for bx, by in job["bolts"]:
            r = np.hypot(X - bx, Y - by)
            sheet -= .45 * np.exp(-(r / 2.1) ** 2)
            dome = np.minimum(.95 * np.sqrt(np.clip(1 - (r / 1.55) ** 2, 0, 1)) ** .8, .78 + .03 * wob)
            sheet = np.where(r < 1.55, sheet + dome, sheet)
            bolt = np.maximum(bolt, smooth(-r, -1.60, -1.52))
            paint = mix(paint, hexc("#2a1508"), np.clip(np.exp(-((r - 1.7) / .38) ** 2) * (.6 + .3 * wob), 0, .85))
        sheet += .006 * noise(.5, .5, 2)
        on = smooth(d, -.06, .06)
        h = h * (1 - on) + sheet * on
        # Grime along the foot of every raised edge, and bare steel where the enamel has chipped.
        foot = np.exp(-((m + .16) / .13) ** 2) * np.clip(.50 + .35 * noise(2.5, 2.5, 3), 0, 1) * (.6 if fine else 1)
        paint = mix(paint, hexc("#24150a"), foot * .8)
        worn = smooth(noise(3.2, 3.2, 2), .75, 1.5)  # a thin worn edge all round, and a few bites out of it
        chip = np.maximum(smooth(.07 + worn * (.26 + .14 * wob) - d, -.05, .05), smooth(noise(.9, .9, 3), 2.75, 2.95))
        steel = np.clip(hexc("#6f675c") * (1 + .35 * noise(.8, .8, 3))[..., None], 0, 1)
        steel = mix(steel, hexc("#4a2a14"), smooth(noise(3, 3, 3), .4, 1.4) * .55)
        scratch = np.zeros((H, W), np.float32)
        for _ in range(26):
            x0, y0, a, length, w = rng.uniform(4, 56), rng.uniform(14, 66), rng.normal(-.7, .5), rng.uniform(1.5, 8), rng.uniform(.02, .04)
            u = (X - x0) * np.cos(a) + (Y - y0) * np.sin(a)
            v = -(X - x0) * np.sin(a) + (Y - y0) * np.cos(a) + .01 * u * u
            scratch = np.maximum(scratch, np.exp(-(v / w) ** 2) * smooth(u, 0, .5) * smooth(-u, -length, -length + 1) * rng.uniform(.15, .6))
        paint = mix(paint, paint * .6 + .28 * (1 - paint.mean(-1, keepdims=True)), scratch)
        bare = np.maximum(chip, bolt)
        color = mix(mix(color, hexc("#3a2410"), smooth(d, -.75, -.2) * .9), mix(paint, steel, bare), on)
        metal = bare * on * .9
        glaze = glaze * (1 - on) + on * (1 - bare)
        rough = rough * (1 - on) + on * ((1 - bare) * (.27 + .05 * noise(4, 4, 3) + .25 * scratch + .25 * foot) + bare * .42)
        h -= on * (.10 * chip * (1 - bolt) + .03 * scratch)

    if job.get("bird"):  # a feather-by-feather carving, standing in a pocket cut for it
        bird = job["bird"](S)
        pad = lambda a: np.pad(a, ((PAD * S, PAD * S), (PAD * S, PAD * S)) + ((0, 0),) * (a.ndim - 2))
        on, tall, cover, shine, glint = (pad(getattr(bird, k)) for k in ("on", "h", "color", "gloss", "sheen"))
        near = edt(on < .5, return_distances=False, return_indices=True)
        cover = np.where(on[..., None] > .5, cover, cover[near[0], near[1]])
        d = sdf(on > .5)
        seat = smooth(d, -.75, -.12)
        h = h * (1 - seat) - seat * 1.45 - .22 * smooth(d, -2.2, -.7) * (1 - seat)
        h = h * (1 - on) + on * (tall - 1.45)
        color = mix(mix(color, hexc(wood["pocket"] if wood else "#6b4520"), smooth(d, -.62, -.05) * .75), cover, on)
        glaze = glaze * (1 - on) + on * shine * (1 - glint)
        metal = metal * (1 - on) + on * glint
        rough = rough * (1 - on) + on * (.34 - .08 * glint + .04 * noise(3, 3, 3))

    return {k: v.astype(np.float32) for k, v in
            dict(h=h, color=np.clip(color, 0, 1), rough=np.clip(rough, .12, .9), metal=metal, glaze=glaze).items()}

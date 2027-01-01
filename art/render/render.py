"""Builds each tile as a solid and photographs it in Blender's Cycles renderer.

python art/render/render.py <work folder> [name ...]     the game's pictures, leaning like the board
STUDIO=1 python art/render/render.py <work folder> name   a close-up from straight above, on felt
"""
import json
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image
from scipy.ndimage import map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import maps  # noqa: E402
from felt import fibers  # noqa: E402

S, PAD, U = maps.S, maps.PAD, .1
STUDIO = bool(os.environ.get("STUDIO"))
T = 18 if STUDIO else 15                      # thickness in tile units
PX = int(os.environ.get("PX", 720 if STUDIO else 300))   # picture pixels across one 60 unit tile
SAMPLES = int(os.environ.get("SAMPLES", 96 if STUDIO else 64))


def solid(M):
    """The carved sheet, wrapped over a block with rounded edges."""
    H, W = M["h"].shape
    step = S / (16 if STUDIO else 10)
    nx, ny = int(W / step), int(H / step)
    gy, gx = np.meshgrid(np.linspace(0, H - 1, ny), np.linspace(0, W - 1, nx), indexing="ij")
    h = map_coordinates(M["h"], [gy, gx], order=1)
    X, Y = gx / S - PAD - 30, 40 - (gy / S - PAD)
    R, r = (8.0, 4.3) if STUDIO else (7.5, 2.6)
    cx, cy = np.clip(X, -(30 - R), 30 - R), np.clip(Y, -(40 - R), 40 - R)
    vx, vy = X - cx, Y - cy
    s = np.hypot(vx, vy)
    ux, uy = vx / np.maximum(s, 1e-6), vy / np.maximum(s, 1e-6)
    k = np.clip((s - (R - r)) / r, 0, np.pi / 2)
    out = np.minimum(s, R - r) + r * np.sin(k)
    z = np.maximum(-r * (1 - np.cos(k)) - np.maximum(s - (R - r) - r * np.pi / 2, 0), -T)
    P = np.stack([cx + ux * (out + h * np.sin(k)), cy + uy * (out + h * np.sin(k)), z + h * np.cos(k)], -1)
    if not STUDIO:  # the board is seen from above with a slight lean, so lower parts slide right and down
        P[..., 0] -= P[..., 2] * 10 / T
        P[..., 1] += P[..., 2] * 10 / T
    P = (P * U).reshape(-1, 3).astype(np.float32)
    i = np.arange(nx * ny).reshape(ny, nx)
    F = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new("tile")
    me.vertices.add(len(P)); me.vertices.foreach_set("co", P.ravel())
    me.loops.add(F.size); me.loops.foreach_set("vertex_index", F.ravel().astype(np.int32))
    me.polygons.add(len(F)); me.polygons.foreach_set("loop_start", np.arange(0, F.size, 4, dtype=np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(len(F), bool)); me.update(calc_edges=True)
    uv = np.stack([gx / (W - 1), 1 - gy / (H - 1)], -1).reshape(-1, 2)[F.ravel()].astype(np.float32)
    me.uv_layers.new().data.foreach_set("uv", uv.ravel())
    return me


def surface(M):
    H, W = M["h"].shape
    m = bpy.data.materials.new("tile"); m.use_nodes = True
    nt = m.node_tree; bs = nt.nodes["Principled BSDF"]; link = nt.links.new

    def tex(name):
        b = bpy.data.images.new(name, W, H, float_buffer=True, is_data=True)
        q = np.ones((H, W, 4), np.float32); a = M[name]; q[..., :3] = a if a.ndim == 3 else a[..., None]
        b.pixels.foreach_set(q[::-1].ravel()); b.pack()
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = b; t.interpolation = "Cubic"
        return t.outputs[0]

    def calc(op, a, b):
        q = nt.nodes.new("ShaderNodeMath"); q.operation = op; q.use_clamp = True
        for slot, v in enumerate((a, b)):
            if isinstance(v, (int, float)): q.inputs[slot].default_value = v
            else: link(v, q.inputs[slot])
        return q.outputs[0]
    g, metal = tex("glaze"), tex("metal")
    link(tex("color"), bs.inputs["Base Color"]); link(tex("rough"), bs.inputs["Roughness"]); link(metal, bs.inputs["Metallic"])
    link(calc("MULTIPLY", g, .85), bs.inputs["Coat Weight"]); bs.inputs["Coat Roughness"].default_value = .10
    # Light sinks a little way into bare ivory, never into paint or steel.
    link(calc("MULTIPLY", calc("SUBTRACT", 1, calc("ADD", g, metal)), .14), bs.inputs["Subsurface Weight"])
    bs.inputs["Subsurface Radius"].default_value = (.16, .10, .055); bs.inputs["Subsurface Scale"].default_value = 1
    return m


def area(sc, loc, size, power, color):
    l = bpy.data.lights.new("a", "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y = size; l.energy = power; l.color = color
    o = bpy.data.objects.new("a", l); o.location = loc
    o.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)


def grade(path, out):
    """Puts back the color that the film curve takes from enamel, without touching the light."""
    a = np.asarray(Image.open(path)).astype(np.float32) / 255; c = a[..., :3]
    l = (c @ np.array([.25, .65, .10], np.float32))[..., None]
    yellow = np.clip((np.minimum(c[..., :1], c[..., 1:2]) - c[..., 2:3]) * 3 - .55, 0, 1)
    c = np.clip(l + (c - l) * (1.17 + .55 * yellow), 0, 1)
    red = np.clip((c[..., :1] - c[..., 1:2]) * 3 - 1.2, 0, 1)
    warm = np.clip((c[..., :1] - c[..., 2:3]) * 8 - .6, 0, 1) * (1 - red)
    c = c * (1 - .14 * red)
    c = np.clip(c * (1 + warm * np.array([.004, -.003, -.02])) * (1 + yellow * np.array([-.05, .05, 0])), 0, 1)
    Image.fromarray((np.concatenate([c, a[..., 3:]], -1) * 255).round().astype(np.uint8)).save(out)


def shoot(job, work):
    t0 = time.time(); M = maps.build(job, work); H, W = M["h"].shape; print("maps", round(time.time() - t0, 1))
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    if not STUDIO:  # the sides sit in the stack's shade, so each tile reads apart from its neighbours
        yy, xx = np.mgrid[0:H, 0:W] / S - PAD
        q = np.hypot(np.maximum(np.abs(xx - 30) - 22.5, 0), np.maximum(np.abs(yy - 40) - 32.5, 0)) - 7.5
        M["color"] *= (1 - np.clip((q - .6) / 1.6, 0, 1)[..., None] * np.array([.38, .43, .49])).astype(np.float32)
    me = solid(M); me.materials.append(surface(M)); sc.collection.objects.link(bpy.data.objects.new("tile", me))
    area(sc, (-11, 13, 11), (5, 5), 2300, (1, .95, .87)); area(sc, (-4.6, 7.2, 20), (4, 2.6), 330, (1, .97, .92))
    area(sc, (14, -8, 14), (12, 12), 430, (.90, .94, 1))
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (1, .97, .93, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .30
    cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.clip_end = 100
    co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -T * U - (0 if STUDIO else .02))); ground = bpy.context.object
    gm = bpy.data.materials.new("ground"); gm.use_nodes = True; ground.data.materials.append(gm)
    if STUDIO:
        vw, vh = 90, 120; co.location = (0, 0, 40)
        gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.006, .085, .045, 1)
        fibers(sc, 10.4, 13.6, -T * U, wrap=False)
    else:
        vw, vh = 70, 90; co.location = (.5, -.5, 40); sc.render.film_transparent = True; ground.visible_camera = False
        gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.35, .28, .16, 1)
    cam.ortho_scale = max(vw, vh) * U
    film(sc, round(PX * vw / 60), round(PX * vh / 60), SAMPLES, not STUDIO)
    raw, out = f"{work}/{job['out']}.raw.png", f"{work}/{job['out']}{'.studio' if STUDIO else ''}.png"
    sc.render.filepath = raw; t0 = time.time(); bpy.ops.render.render(write_still=True); print("light", round(time.time() - t0, 1)); grade(raw, out)


def film(sc, w, h, samples, clear):
    r = sc.render; r.engine = "CYCLES"; r.resolution_x, r.resolution_y = w, h
    c = sc.cycles; c.device = "CPU"; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
    c.use_denoising = True; c.max_bounces = 6; c.caustics_reflective = c.caustics_refractive = False
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - High Contrast"; sc.view_settings.exposure = .65
    r.threads_mode = "FIXED"; r.threads = int(os.environ.get("THREADS", os.cpu_count() or 4))
    r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"


if __name__ == "__main__":
    work, wanted = sys.argv[1], sys.argv[2:]
    for job in json.load(open(f"{work}/jobs.json")):
        if wanted and job["out"] not in wanted: continue
        t = time.time(); shoot(job, work); print(job["out"], f"{time.time() - t:.0f}s", flush=True)

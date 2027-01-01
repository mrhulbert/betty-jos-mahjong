"""Wool felt: many short, fine, curled fibers. Run directly, it renders the game's table as a seamless square."""
import os
import sys

import bpy
import numpy as np


def fibers(sc, width, height, z, wrap, density=5200, seed=5):
    rng = np.random.default_rng(seed); n = int(width * height * density); K = 5
    a, curl, step = rng.uniform(0, 2 * np.pi, n), rng.normal(0, .55, n), rng.gamma(4, .0085, n)
    P = np.zeros((n, K, 3), np.float32)
    P[:, 0] = np.stack([rng.uniform(-width / 2, width / 2, n), rng.uniform(-height / 2, height / 2, n), rng.uniform(-.02, .04, n)], -1)
    for j in range(1, K):
        a += curl * .5 + rng.normal(0, .25, n)
        P[:, j] = P[:, j - 1] + np.stack([np.cos(a) * step, np.sin(a) * step, rng.normal(.004, .014, n)], -1)
    P[..., 2] = np.clip(P[..., 2], -.02, .08) + z
    if wrap:  # fibers near an edge appear again across it, so the square repeats without a seam
        edge = .3; copies = [P]
        for dx in (-width, 0, width):
            for dy in (-height, 0, height):
                q = P + np.array([dx, dy, 0], np.float32)
                near = (np.abs(q[:, 0, 0]) < width / 2 + edge) & (np.abs(q[:, 0, 1]) < height / 2 + edge)
                if dx or dy: copies.append(q[near])
        P = np.concatenate(copies); n = len(P)
    hc = bpy.data.hair_curves.new("felt"); hc.add_curves([K] * n)
    hc.points.foreach_set("position", P.ravel()); hc.points.foreach_set("radius", np.full(n * K, .0032, np.float32))
    sc.collection.objects.link(bpy.data.objects.new("felt", hc))
    m = bpy.data.materials.new("wool"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = .9; b.inputs["Specular IOR Level"].default_value = .12
    info, ramp = nt.nodes.new("ShaderNodeHairInfo"), nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (.010, .115, .062, 1); ramp.color_ramp.elements[1].color = (.018, .175, .098, 1)
    nt.links.new(info.outputs["Random"], ramp.inputs[0]); nt.links.new(ramp.outputs[0], b.inputs["Base Color"]); hc.materials.append(m)


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from render import area, film
    out, size, px = sys.argv[1], 6.0, 768
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    fibers(sc, size, size, 0, wrap=True)
    sun = bpy.data.lights.new("s", "SUN"); sun.energy = 5; sun.angle = .3; sun.color = (1, .96, .9)
    o = bpy.data.objects.new("s", sun); o.rotation_euler = (.75, -.6, 0); sc.collection.objects.link(o)
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[1].default_value = .5
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -.02)); g = bpy.context.object
    gm = bpy.data.materials.new("g"); gm.use_nodes = True; gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.006, .085, .045, 1); g.data.materials.append(gm)
    cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = size; co = bpy.data.objects.new("c", cam); co.location = (0, 0, 20)
    sc.collection.objects.link(co); sc.camera = co
    film(sc, px, px, 96, False); sc.render.filepath = out; bpy.ops.render.render(write_still=True)

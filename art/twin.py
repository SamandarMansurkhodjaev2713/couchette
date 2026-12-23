"""The train that stops beside ours at 00:15: one carriage side with three large windows and the
three kinds of place behind them. Every room is lit by its own lamp only, so a single bake is
enough: the page dims each room by itself. The same rooms give the stills for Compartments.
Usage: blender -b -P art/twin.py -- [draft] [stills]"""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
from kit import *

ROOT = os.path.join(os.path.dirname(__file__), "..")
DRAFT = "draft" in ARGS
S = reset(24 if DRAFT else 128)
PITCH, HALF, DEEP, CEIL = 2.12, 1.0, 1.95, 2.40
Z0, Z1, WH = 0.98, 2.06, 0.80
lacq = mat("lacquer", "#0f4a47", 0.35)
rose = mat("laminate", "#c98775", 0.45)
cream = mat("ceiling", "#d9d3c2", 0.6)
alu = mat("alu", "#b9bdba", 0.32)
steel = mat("steel", "#c9ccca", 0.2)
sheet = mat("linen", "#dcd9cf", 0.9)
wool = mat("wool", "#a8483a", 0.95)
mattr = mat("mattress", "#1d5a55", 0.95)
seatm = mat("seat", "#b4513d", 0.95)
dark = mat("rubber", "#141716", 0.8)
floor = mat("floor", "#3a2b27", 0.8)
bulb = mat("bulb", "#ffe2b8", 0.4)
band = mat("band", "#e9a893", 0.4)
mirror = mat("mirror", "#8fa8a4", 0.05)
china = mat("china", "#e8ece8", 0.15)
P = []
add = lambda o: (P.append(o), o)[1]


def soft_box(c, s, m, puff=0.02, seed=0, amp=0.008, n=2):
    """Upholstery and bedding: a rounded, slightly uneven cushion."""
    o = box(c, s, m, min(s) * 0.38, 5)
    o.modifiers.clear()
    # an even grid of points: folds need them in the middle of a face, a bevelled box has them at the edges
    modify(o, "REMESH", mode="VOXEL", voxel_size=0.034 if n < 3 else 0.02, use_smooth_shade=True)
    t = bpy.data.textures.new("n", "CLOUDS")
    t.noise_scale = 0.16
    modify(o, "DISPLACE", strength=amp * 2.4, mid_level=0.5)
    d = o.modifiers[-1]
    d.texture = t
    d.texture_coords = "GLOBAL"
    modify(o, "SMOOTH", factor=0.5, iterations=6)
    return add(o)


def shell(cx):
    for s in (-1, 1):
        add(box((cx + s * (HALF + 0.02), -DEEP / 2, CEIL / 2), (0.04, DEEP, CEIL), rose, 0.002))
        add(box((cx + s * (HALF - 0.004), -DEEP / 2, 1.28), (0.012, DEEP, 0.03), alu, 0.004))
    add(box((cx, -DEEP / 2, CEIL + 0.02), (2 * HALF, DEEP, 0.04), cream, 0.01))
    add(box((cx, -DEEP / 2, -0.02), (2 * HALF, DEEP, 0.04), floor, 0))
    add(box((cx, -DEEP, CEIL / 2), (2 * HALF, 0.04, CEIL), rose, 0))
    add(upright(plate(rrect(cx - 0.34, cx + 0.34, 0.02, 2.06, 0.03), [rrect(cx - 0.21, cx + 0.21, 1.05, 1.86, 0.06)], 0.03, lacq, 0.004), -DEEP + 0.035))
    add(box((cx, -DEEP + 0.03, 1.45), (0.42, 0.01, 0.82), dark, 0))
    add(tube([(cx + 0.27, -DEEP + 0.05, 0.93), (cx + 0.27, -DEEP + 0.10, 0.95), (cx + 0.27, -DEEP + 0.10, 1.11), (cx + 0.27, -DEEP + 0.05, 1.13)], 0.009, steel))


def lamp(p, d):
    p, d = Vector(p), Vector(d).normalized()
    add(cyl(p - d * 0.05, p + d * 0.05, 0.024, cream, 24, r2=0.045, bevel=0.003))
    add(cyl(p + d * 0.044, p + d * 0.0505, 0.037, bulb, 20))
    l = bpy.data.lights.new("l", "SPOT")
    l.energy = 26
    l.spot_size = 2.7
    l.spot_blend = 0.9
    l.shadow_soft_size = 0.04
    l.color = (1.0, 0.78, 0.56)
    o = link(bpy.data.objects.new("l", l), None, False)
    o.location = p + d * 0.07
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def fill(cx):
    l = bpy.data.lights.new("f", "AREA")
    l.size = 0.35
    l.energy = 9
    l.color = (1.0, 0.80, 0.60)
    o = link(bpy.data.objects.new("f", l), None, False)
    o.location = (cx, -1.05, CEIL - 0.03)


def berth(cx, s, z, w=0.70, open_=False):
    x = cx + s * (HALF - w / 2)
    add(box((x, -DEEP / 2, z - 0.10), (w, DEEP - 0.03, 0.05), lacq, 0.012, 3))
    add(box((cx + s * (HALF - w), -DEEP / 2, z - 0.08), (0.024, DEEP - 0.03, 0.10), alu, 0.009, 3))
    soft_box((x, -DEEP / 2, z - 0.02), (w - 0.03, DEEP - 0.08, 0.12), mattr, amp=0.003)
    p = soft_box((x, -0.30, z + 0.09), (w - 0.12, 0.36, 0.15), sheet, amp=0.022, n=3)
    p.rotation_euler = (0.16, 0, 0.08 * s)
    b = soft_box((x + 0.01 * s, -1.22, z + 0.065), (w - 0.01, 1.28, 0.07), wool, amp=0.024, n=3)
    t = soft_box((x + 0.01 * s, -0.66, z + 0.085), (w + 0.0, 0.24, 0.055), sheet, amp=0.016, n=3)
    if open_:
        b.scale.y = 0.72
        b.location.y -= 0.18
        t.location = Vector(t.location) + Vector((0, -0.18, 0.03))
        t.rotation_euler = (0, 0, 0.22 * s)


def rail(cx, s, z, w=0.70):
    x = cx + s * (HALF - w - 0.004)
    add(tube([(x, -0.55, z - 0.06), (x, -0.55, z + 0.15), (x, -0.60, z + 0.20), (x, -1.25, z + 0.20), (x, -1.30, z + 0.15), (x, -1.30, z - 0.06)], 0.012, steel, 5, bez=False))


def seats(cx):
    for s in (-1, 1):
        for k in range(3):
            y = -0.36 - k * 0.62
            x = cx + s * 0.62
            soft_box((x, y, 0.42), (0.62, 0.56, 0.17), seatm, amp=0.004)
            o = soft_box((cx + s * 0.86, y, 0.86), (0.17, 0.56, 0.86), seatm, amp=0.004)
            o.rotation_euler = (0, s * 0.17, 0)
            o = soft_box((cx + s * 0.835, y, 1.29), (0.12, 0.40, 0.24), sheet, amp=0.005)
            o.rotation_euler = (0, s * 0.17, 0)
            add(box((x, y, 0.20), (0.50, 0.50, 0.24), lacq, 0.02))
            for d in (-1, 1):
                add(box((x + s * 0.02, y + d * 0.29, 0.62), (0.46, 0.045, 0.05), dark, 0.018, 3))
        # rack with a suitcase
        for k in range(5):
            add(cyl((cx + s * (0.62 + k * 0.085), -0.05, 1.86), (cx + s * (0.62 + k * 0.085), -1.9, 1.86), 0.009, steel, 10))
        for y in (-0.2, -1.0, -1.8):
            add(box((cx + s * 0.80, y, 1.845), (0.40, 0.03, 0.02), alu, 0.005))
    add(box((cx - 0.79, -0.75, 1.99), (0.34, 0.62, 0.22), lacq, 0.04, 4))
    add(box((cx - 0.615, -0.75, 2.0), (0.012, 0.14, 0.03), steel, 0.004))
    soft_box((cx + 0.79, -1.2, 1.97), (0.34, 0.5, 0.2), wool, amp=0.03, n=3)
    lamp((cx, -1.72, 2.26), (0, 0.55, -0.8))


def four(cx):
    for s in (-1, 1):
        berth(cx, s, 0.52)
        berth(cx, s, 1.50, open_=s > 0)
        rail(cx, s, 1.50)
    for x in (-0.15, 0.15):
        add(tube([(cx + x, -1.60, 0.03), (cx + x, -1.44, 2.02)], 0.012, steel, bez=False))
    for k in range(6):
        z = 0.3 + k * 0.29
        add(cyl((cx - 0.15, -1.60 + 0.16 * z / 2, z), (cx + 0.15, -1.60 + 0.16 * z / 2, z), 0.011, steel, 12))
    lamp((cx + 0.86, -0.12, 2.14), (-0.62, -0.5, -0.6))


def two(cx):
    berth(cx, -1, 0.50, 0.84, open_=True)
    berth(cx, -1, 1.52, 0.84)
    rail(cx, -1, 1.52, 0.84)
    # basin cabinet with a mirror
    add(box((cx + 0.80, -0.62, 0.42), (0.40, 0.80, 0.84), lacq, 0.02))
    add(box((cx + 0.78, -0.62, 0.855), (0.46, 0.86, 0.03), cream, 0.012, 3))
    add(cyl((cx + 0.76, -0.62, 0.87), (cx + 0.76, -0.62, 0.885), 0.19, china, 40, bevel=0.006))
    add(cyl((cx + 0.76, -0.62, 0.8855), (cx + 0.76, -0.62, 0.8865), 0.155, mirror, 40))
    add(tube([(cx + 0.94, -0.62, 0.87), (cx + 0.94, -0.62, 1.03), (cx + 0.90, -0.62, 1.06), (cx + 0.82, -0.62, 1.04)], 0.012, steel))
    add(side(plate(rrect(-0.96, -0.28, 1.14, 1.92, 0.06), [], 0.016, alu, 0.004), cx + 0.985))
    add(side(plate(rrect(-0.94, -0.30, 1.16, 1.90, 0.05), [], 0.012, mirror, 0.002), cx + 0.976))
    soft_box((cx + 0.80, -1.02, 0.93), (0.30, 0.16, 0.09), sheet, amp=0.01)
    add(cyl((cx + 0.62, -0.38, 0.87), (cx + 0.62, -0.38, 0.97), 0.03, china, 24, bevel=0.004))
    for y in (-1.45, -1.62):
        add(cyl((cx + 0.985, y, 1.72), (cx + 0.93, y, 1.72), 0.012, steel, 12))
    o = soft_box((cx + 0.92, -1.54, 1.32), (0.10, 0.34, 0.80), lacq, amp=0.035, n=3)
    lamp((cx - 0.86, -0.12, 2.16), (0.62, -0.5, -0.6))


for i, room in enumerate((seats, four, two)):
    cx = (i - 1) * PITCH
    shell(cx)
    room(cx)
    fill(cx)
    P.append(tube([(cx - WH - 0.1, -0.075, Z1 + 0.04), (cx + WH + 0.1, -0.075, Z1 + 0.04)], 0.005, steel, bez=False))
    for s in (-1, 1):
        v, f = [], []
        nu, nv, cw = 60, 14, 0.19
        for j in range(nv + 1):
            t = j / nv
            for k in range(nu + 1):
                u = k / nu
                p = u * math.pi * 2 * 5
                v.append((cx + s * (WH - 0.03) + (u - 0.5) * cw * (1 + 0.14 * t), -0.075 + 0.018 * math.sin(p + 0.4 * math.sin(2 * t)) * (0.5 + 0.5 * t), Z1 + 0.05 - t * (Z1 - Z0 + 0.16)))
        for j in range(nv):
            for k in range(nu):
                a = j * (nu + 1) + k
                f.append((a, a + 1, a + nu + 2, a + nu + 1))
        add(mesh("curtain", v, f, wool))

# the carriage side
LW = 3 * PITCH + 5.2
holes = [rrect((i - 1) * PITCH - WH, (i - 1) * PITCH + WH, Z0, Z1, 0.10) for i in range(3)]
extra = [rrect(s * (1.5 * PITCH + 1.2) - 0.5, s * (1.5 * PITCH + 1.2) + 0.5, Z0 + 0.1, Z1, 0.1) for s in (-1, 1)]
face = [add(upright(plate([(-LW / 2, -0.45), (LW / 2, -0.45), (LW / 2, 2.72), (-LW / 2, 2.72)], holes + extra, 0.05, lacq, 0.006), 0.03))]
for h in holes + extra:
    x0, x1, a, b = min(q[0] for q in h), max(q[0] for q in h), min(q[1] for q in h), max(q[1] for q in h)
    add(upright(ring(rrect(x0 - 0.045, x1 + 0.045, a - 0.045, b + 0.045, 0.14), rrect(x0 + 0.004, x1 - 0.004, a + 0.004, b - 0.004, 0.097), 0.035, alu, 0.008), 0.055))
    add(upright(ring(rrect(x0 - 0.002, x1 + 0.002, a - 0.002, b + 0.002, 0.10), rrect(x0 + 0.014, x1 - 0.014, a + 0.014, b - 0.014, 0.086), 0.05, dark, 0.004), 0.04))
for h in extra:
    add(box((sum(q[0] for q in h) / len(h), 0.0, 1.55), (1.1, 0.01, 1.2), dark, 0))
add(box((0, 0.058, 0.55), (LW, 0.008, 0.26), band, 0.002))
add(box((0, 0.065, 2.60), (LW, 0.05, 0.045), alu, 0.014))
add(box((0, 0.05, -0.42), (LW, 0.06, 0.06), dark, 0.014))
for k in range(int(LW / 0.12)):
    add(cyl((-LW / 2 + 0.06 + k * 0.12, 0.053, 2.66), (-LW / 2 + 0.06 + k * 0.12, 0.0585, 2.66), 0.007, alu, 8))
for l, e in ((-1.5 * PITCH - 1.2, 0), (1.5 * PITCH + 1.2, 0)):
    pass
# platform light falls on the lacquer from above and in front
a = bpy.data.lights.new("p", "AREA")
a.shape = "RECTANGLE"
a.size, a.size_y = LW, 0.3
a.energy = 60
ao_ = link(bpy.data.objects.new("p", a), None, False)
ao_.location = (0, 2.2, 3.4)
ao_.rotation_euler = (Vector((0, -2.2, -2.4))).to_track_quat("-Z", "Y").to_euler()

o = join(P, "Twin")
print("TRIS", sum(len(p.vertices) - 2 for p in o.data.polygons))
modes = ("stills" in ARGS)
if not modes:
    while o.data.uv_layers:
        o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name="lm")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.001, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    n_ = 512 if DRAFT else 2048
    im = bpy.data.images.new("lm", n_, n_, float_buffer=True, is_data=True)
    for m in o.data.materials:
        nd = m.node_tree.nodes.new("ShaderNodeTexImage")
        nd.image = im
        m.node_tree.nodes.active = nd
    world((0, 0, 0), 0)
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=6)
    import numpy as np

    a = np.empty(n_ * n_ * 4, dtype=np.float32)
    im.pixels.foreach_get(a)
    g = a.reshape(n_, n_, 4)[..., :3].mean(-1)
    print("lm p50 %.3f p99 %.3f max %.3f" % (np.percentile(g, 50), np.percentile(g, 99), g.max()))
    p = np.pad(g, 1, mode="edge")
    g = (4 * g + 2 * (p[1:-1, :-2] + p[1:-1, 2:] + p[:-2, 1:-1] + p[2:, 1:-1]) + p[:-2, :-2] + p[2:, 2:] + p[:-2, 2:] + p[2:, :-2]) / 16
    g = np.sqrt(np.clip(g / 6.0, 0, 1))
    out = bpy.data.images.new("o", n_, n_, is_data=True)
    out.pixels.foreach_set(np.dstack([g, g, g, np.ones_like(g)]).astype(np.float32).ravel())
    out.filepath_raw = os.path.join(ROOT, ".work", "twin-lm.png")
    out.file_format = "PNG"
    out.save()
    export(os.path.join(ROOT, ".work", "twin.glb"), [o])
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "art", "twin.blend"), compress=True)
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"
world((0.10, 0.16, 0.18), 0.25)
S.cycles.samples = 24 if DRAFT else 96
cam = bpy.data.cameras.new("c")
co = link(bpy.data.objects.new("c", cam), None, False)
S.camera = co
co.rotation_euler = (math.pi / 2, 0, math.pi)
if modes:
    S.view_settings.exposure = 0.6
    S.render.resolution_x, S.render.resolution_y = (480, 360) if DRAFT else (1440, 1080)
    cam.angle = math.radians(66)
    for i, nm in enumerate(("seat", "four", "two")):
        # seen from the window seat looking in: the camera stands just inside the glass
        co.location = ((i - 1) * PITCH, 0.62, 1.52)
        S.render.filepath = os.path.join(ROOT, ".work", f"room-{nm}.png")
        bpy.ops.render.render(write_still=True)
else:
    S.render.resolution_x, S.render.resolution_y = 1400, 560
    cam.angle = math.radians(92)
    co.location = (0, 4.2, 1.7)
    S.render.filepath = os.path.join(ROOT, ".work", "check-twin.png")
    bpy.ops.render.render(write_still=True)

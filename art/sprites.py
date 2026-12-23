"""Everything that goes past the window as a picture: spruces, bare larches, bushes, houses.
One orthographic sheet, 16 m x 8 m cells, moon from behind the left shoulder.
Writes the lit sheet and a mask of the lit windows.
With "relief" it writes only the shape of the same things: normal (right, up) and depth towards the
line, so that the page can light every branch and slide the near ones across the far ones.
Usage: blender -b -P art/sprites.py -- [draft] [relief]"""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
from kit import *

ROOT = os.path.join(os.path.dirname(__file__), "..")
DRAFT = "draft" in ARGS
CW, CH, COLS, ROWS = 12.0, 24.0, 8, 2
S = reset(24 if DRAFT else 72)


def snowy(name, col, amount):
    """Needles or tiles with snow lying wherever the surface looks up."""
    m = mat(name, col, 0.85)
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    g = t.nodes.new("ShaderNodeNewGeometry")
    sep = t.nodes.new("ShaderNodeSeparateXYZ")
    noise = t.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.7
    add = t.nodes.new("ShaderNodeMath")
    add.operation = "MULTIPLY_ADD"
    ramp = t.nodes.new("ShaderNodeMapRange")
    ramp.inputs[1].default_value = 1.05 - amount
    ramp.inputs[2].default_value = 1.25 - amount
    mix = t.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs[6].default_value = (*lin(col), 1)
    mix.inputs[7].default_value = (0.78, 0.83, 0.85, 1)
    ab = t.nodes.new("ShaderNodeMath")
    ab.operation = "ABSOLUTE"
    t.links.new(g.outputs["True Normal"], sep.inputs[0])
    t.links.new(sep.outputs[2], ab.inputs[0])
    t.links.new(noise.outputs[0], add.inputs[0])
    add.inputs[1].default_value = 0.8
    t.links.new(ab.outputs[0], add.inputs[2])
    t.links.new(add.outputs[0], ramp.inputs[0])
    t.links.new(ramp.outputs[0], mix.inputs[0])
    t.links.new(mix.outputs[2], b.inputs["Base Color"])
    return m


needle = snowy("needle", "#1b3a2c", 0.12)
bark = mat("bark", "#2c241f", 0.95)
twigm = mat("twig", "#4a4038", 0.95)
snowm = mat("snow", "#e4ebee", 0.9)
wood = mat("wood", "#4d3528", 0.9)
plaster = mat("plaster", "#b8ab98", 0.9)
shut = mat("shutter", "#17423f", 0.7)
win = mat("winlit", "#ffc98a", 0.5, emit=0)
windk = mat("windark", "#0c1416", 0.2)


def spruce(h, seed, lean=0.0, snow_=True):
    r = random.Random(seed)
    vs, fs = [], []
    R = h * r.uniform(0.155, 0.20)
    # the years of growth: long boughs at the foot of every tier, shorter ones up to the next
    tier, phase = h * r.uniform(0.050, 0.064), r.random()
    side = [(r.random() * 6.28, r.uniform(0.05, 0.16)) for _ in range(3)]
    z = h * r.uniform(0.05, 0.10)
    while z < h * 0.985:
        k = 1 - z / h
        ln = R * (k ** 0.82) * r.uniform(0.86, 1.1) + 0.10
        ln *= 1.12 - 0.34 * ((z / tier * (0.75 + 0.5 * (1 - k)) + phase) % 1.0) * min(1, k * 5)
        n = max(7, int(19 * k + 8))
        a0 = r.random() * 6.28
        for i in range(n):
            a = a0 + i * 6.283 / n + r.uniform(-0.22, 0.22)
            if k > 0.1 and r.random() < 0.10:
                continue
            L = ln * r.uniform(0.55, 1.18) * (1 + sum(g * math.sin(a * (j + 1) + f + z * 0.9) for j, (f, g) in enumerate(side)))
            up = r.uniform(0.0, 0.16) + 0.50 * max(0.0, 1 - k / 0.22)
            seg = max(5, int(L * 5.5))
            dx, dy = math.cos(a), math.sin(a)
            for s in range(seg):
                u = (s + 0.4) / seg
                x = L * u
                y = z + L * (up * u - 0.52 * u * u + (0.16 * max(0, u - 0.7)))
                w = min(0.8, L * 0.42) * (1 - u * 0.72) * min(1, 0.45 + u * 2.4) * r.uniform(0.8, 1.2)
                for sd in (-1, 1):
                    b = len(vs)
                    px, py = -dy * sd, dx * sd
                    dr = -0.30 * w - r.uniform(0, 0.10)
                    f = 0.42 * w
                    t = L / seg * 0.95
                    vs += [(dx * (x - t * 0.5), dy * (x - t * 0.5), y + 0.02), (dx * (x + t * 0.6), dy * (x + t * 0.6), y - 0.01),
                           (dx * (x + f + t * 0.35) + px * w, dy * (x + f + t * 0.35) + py * w, y + dr), (dx * (x + f - t * 0.2) + px * w * 0.72, dy * (x + f - t * 0.2) + py * w * 0.72, y + dr * 0.62)]
                    fs.append((b, b + 1, b + 2, b + 3))
        z += h * 0.0098 * (0.75 + k * 1.1) * r.uniform(0.85, 1.15)
    o = mesh("spruce", vs, fs, needle, False)
    t = cyl((0, 0, 0), (0, 0, h * 1.006), h * 0.014 + 0.05, bark, 10, r2=0.015)
    return [o, t]


def bare(h, seed):
    r = random.Random(seed)
    out = []

    def grow(p, d, ln, rad, depth):
        pts = [p]
        for _ in range(4):
            d = (d + Vector((r.uniform(-0.16, 0.16), r.uniform(-0.16, 0.16), 0.05))).normalized()
            p = p + d * ln / 4
            pts.append(p)
        out.append((pts, rad))
        if depth == 0:
            return
        for _ in range(r.choice((3, 3, 4))):
            q = pts[r.choice((2, 3, 4))]
            e = (d + Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-0.1, 0.5))) * 0.85).normalized()
            grow(q, e, ln * r.uniform(0.55, 0.78), rad * 0.55, depth - 1)

    grow(Vector((0, 0, 0)), Vector((0, 0, 1)), h * 0.42, h * 0.011 + 0.03, 4)
    obs = []
    for lv in sorted({round(x[1], 5) for x in out}, reverse=True):
        c = bpy.data.curves.new("b", "CURVE")
        c.dimensions = "3D"
        c.bevel_depth = max(0.012, lv)
        c.bevel_resolution = 1
        for pts, rad in out:
            if round(rad, 5) != lv:
                continue
            s = c.splines.new("POLY")
            s.points.add(len(pts) - 1)
            for a, b in zip(s.points, pts):
                a.co = (*b, 1)
        obs.append(to_mesh(bpy.data.objects.new("b", c), twigm))
    return obs


def bush(seed, w):
    obs = []
    r = random.Random(seed)
    for k in range(7):
        for o in bare(r.uniform(2.4, 4.6), seed * 31 + k):
            o.location.x = r.uniform(-w, w)
            o.location.z -= 0.2
            obs.append(o)
    return obs


def house(seed, w, d, h, roofh, lit, stone=0.45, deep=0.8, bal=True):
    r = random.Random(seed)
    P = [box((0, 0, h * stone / 2), (w, d, h * stone), plaster, 0.03), box((0, 0, h * (stone + (1 - stone) / 2)), (w - 0.06, d - 0.06, h * (1 - stone)), wood, 0.03)]
    # gable, facing the line
    g = [(-w / 2, -d / 2, h), (w / 2, -d / 2, h), (0, -d / 2, h + roofh), (-w / 2, d / 2, h), (w / 2, d / 2, h), (0, d / 2, h + roofh)]
    P.append(mesh("gable", g, [(0, 1, 2), (4, 3, 5)], wood, False))
    for s in (-1, 1):
        a = Vector((0, 0, h + roofh + 0.10))
        b = Vector((s * (w / 2 + deep), 0, h - deep * roofh / (w / 2) + 0.10))
        m = (a + b) / 2
        ang = math.atan2(a.z - b.z, abs(b.x))
        ln = (a - b).length
        P.append(box(m, (ln, d + 1.8, 0.14), wood, 0.02, rot=(0, s * ang, 0)))
        P.append(box(m + Vector((0, 0, 0.24)), (ln + 0.16, d + 1.9, 0.36), snowm, 0.15, 4, rot=(0, s * ang, 0)))
    P.append(box((w * 0.22, 0.6, h + roofh * 0.85), (0.6, 0.6, 1.5), plaster, 0.03))
    P.append(box((w * 0.22, 0.6, h + roofh * 0.85 + 0.85), (0.74, 0.74, 0.24), snowm, 0.09, 3))
    fl = 2 if h > 4 else 1
    n = max(2, int(w / 2.3))
    for f in range(fl):
        z = 1.55 + f * 2.65
        for i in range(n):
            x = (i - (n - 1) / 2) * w / n
            on = r.random() < lit
            P.append(box((x, -d / 2 - 0.02, z), (0.92, 0.07, 1.12), wood, 0.01))
            P.append(box((x, -d / 2 - 0.045, z), (0.78, 0.05, 0.98), win if on else windk, 0))
            P.append(box((x, -d / 2 - 0.08, z), (0.05, 0.03, 1.0), wood, 0))
            P.append(box((x, -d / 2 - 0.08, z + 0.12), (0.8, 0.03, 0.05), wood, 0))
            for s in (-1, 1):
                P.append(box((x + s * 0.68, -d / 2 - 0.05, z), (0.40, 0.05, 1.1), shut, 0.01))
    if r.random() < lit:
        P.append(box((0, -d / 2 - 0.045, h + roofh * 0.33), (0.7, 0.05, 0.8), win, 0))
    if bal and fl > 1:
        P.append(box((0, -d / 2 - 0.5, 3.0), (w * 0.94, 0.95, 0.10), wood, 0.02))
        P.append(box((0, -d / 2 - 0.95, 3.45), (w * 0.94, 0.05, 0.62), wood, 0.02))
        P.append(box((0, -d / 2 - 0.95, 3.82), (w * 0.95, 0.16, 0.12), snowm, 0.05))
    P.append(box((0, -d / 2 - 0.5, 0.05), (w + 1.6, 1.2, 0.5), snowm, 0.2, 4))
    return P


def chapel():
    P = [box((-1.6, 0, 2.0), (5.4, 4.0, 4.0), plaster, 0.03), box((2.4, 0, 4.4), (2.7, 2.7, 8.8), plaster, 0.04)]
    for s in (-1, 1):
        P.append(box((-1.8, s * 1.12, 4.95), (5.9, 2.9, 0.42), snowm, 0.12, 3, rot=(s * -0.75, 0, 0)))
    P.append(cyl((2.4, 0, 8.8), (2.4, 0, 14.6), 1.95, wood, 4, r2=0.02))
    P[-1].rotation_euler.rotate_axis("Z", math.pi / 4)
    P.append(cyl((2.4, 0, 14.4), (2.4, 0, 15.6), 0.05, bark, 8))
    P.append(box((2.4, 0, 15.2), (0.6, 0.06, 0.06), bark, 0))
    for x in (-3.2, -1.4):
        P.append(box((x, -2.02, 2.2), (0.7, 0.05, 1.7), win, 0))
    P.append(box((2.4, -1.37, 7.4), (0.8, 0.05, 1.2), windk, 0))
    return P


cells = [
    lambda: spruce(21.5, 11), lambda: spruce(17.5, 12), lambda: spruce(14.0, 13), lambda: spruce(22.5, 14),
    lambda: spruce(10.0, 15), lambda: spruce(18.5, 16), lambda: bare(15.5, 21), lambda: bare(12.0, 22),
    lambda: house(1, 8.4, 7.5, 5.4, 2.6, 0.7), lambda: house(2, 7.0, 6.0, 5.2, 2.1, 0.55), lambda: house(3, 6.6, 7.0, 2.7, 2.7, 0.9, 0.9, 0.7, False),
    lambda: chapel(), lambda: bush(5, 3.6), lambda: bush(9, 4.2), lambda: spruce(6.0, 17), lambda: house(4, 9.0, 6.4, 5.4, 1.7, 0.5),
]
for i, make in enumerate(cells):
    cx = (i % COLS - COLS / 2 + 0.5) * CW
    cz = (ROWS - 1 - i // COLS) * CH + 0.4
    for o in make():
        o.location = Vector(o.location) + Vector((cx, 0, cz))
tw, th = CW * COLS, CH * ROWS
cam = bpy.data.cameras.new("c")
cam.type = "ORTHO"
cam.ortho_scale = tw
co = link(bpy.data.objects.new("c", cam), None, False)
co.location = (0, -80, th / 2)
co.rotation_euler = (math.pi / 2, 0, 0)
cam.clip_end = 300
S.camera = co
k = 1024 if DRAFT else 4096
S.render.resolution_x, S.render.resolution_y = k, k // 2
S.render.film_transparent = True
S.view_settings.view_transform = "Standard"
world((0.45, 0.62, 0.70), 0.30)
su = bpy.data.lights.new("s", "SUN")
su.energy = 2.4
su.angle = 0.02
su.color = (0.86, 0.95, 1.0)
so = link(bpy.data.objects.new("s", su), None, False)
so.rotation_euler = Vector((0.62, 0.55, -0.62)).to_track_quat("-Z", "Y").to_euler()
S.render.image_settings.file_format = "PNG"
if "relief" in ARGS:
    m = bpy.data.materials.new("relief")
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    geo = t.nodes.new("ShaderNodeNewGeometry")
    n = t.nodes.new("ShaderNodeSeparateXYZ")
    p = t.nodes.new("ShaderNodeSeparateXYZ")
    out = t.nodes.new("ShaderNodeCombineXYZ")
    t.links.new(geo.outputs["Normal"], n.inputs[0])
    t.links.new(geo.outputs["Position"], p.inputs[0])
    for src, dst, lo, hi in ((n.outputs[0], 0, -1, 1), (n.outputs[2], 1, -1, 1), (p.outputs[1], 2, 6, -6)):
        r = t.nodes.new("ShaderNodeMapRange")
        r.inputs[1].default_value, r.inputs[2].default_value = lo, hi
        t.links.new(src, r.inputs[0])
        t.links.new(r.outputs[0], out.inputs[dst])
    e = t.nodes.new("ShaderNodeEmission")
    o = t.nodes.new("ShaderNodeOutputMaterial")
    t.links.new(out.outputs[0], e.inputs[0])
    t.links.new(e.outputs[0], o.inputs[0])
    bpy.context.view_layer.material_override = m
    so.hide_render = True
    world((0.5, 0.5, 0.5), 1)
    S.view_settings.view_transform = "Raw"
    S.render.film_transparent = False
    S.render.resolution_x, S.render.resolution_y = k // 2, k // 4
    S.cycles.samples = 24
    S.cycles.max_bounces = 0
    S.cycles.use_denoising = False
    S.render.image_settings.color_mode = "RGB"
    S.render.filepath = os.path.join(ROOT, ".work", "sprites-relief.png")
    bpy.ops.render.render(write_still=True)
    sys.exit()
S.render.image_settings.color_mode = "RGBA"
S.render.filepath = os.path.join(ROOT, ".work", "sprites.png")
bpy.ops.render.render(write_still=True)
# windows alone
world((0, 0, 0), 0)
so.hide_render = True
b = win.node_tree.nodes["Principled BSDF"]
b.inputs["Emission Color"].default_value = (1, 1, 1, 1)
b.inputs["Emission Strength"].default_value = 1
S.cycles.samples = 16
S.cycles.max_bounces = 0
S.render.film_transparent = False
S.render.image_settings.color_mode = "BW"
S.render.filepath = os.path.join(ROOT, ".work", "sprites-lit.png")
bpy.ops.render.render(write_still=True)

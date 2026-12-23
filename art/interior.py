"""The compartment around the window. Geometry with bevels and fixings, bedding from the cloth
solver, and three light bakes: sky through the window, the reading lamp, ambient occlusion.
Usage: blender -b -P art/interior.py -- wide|tall [draft]"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from kit import *

TALL = "tall" in ARGS
DRAFT = "draft" in ARGS
NAME = "tall" if TALL else "wide"
ROOT = os.path.join(os.path.dirname(__file__), "..")
S = reset(24 if DRAFT else 128)
W = 0.36 if TALL else 0.80  # half width of the glass
Z0, Z1 = (1.20, 2.16) if TALL else (1.20, 2.08)
R = 0.09
HALF = 0.98  # compartment half width
DEEP = 1.96
CEIL = 2.44

lacq = mat("lacquer", "#0f4a47", 0.35)
rose = mat("laminate", "#c98775", 0.45)
cream = mat("ceiling", "#d9d3c2", 0.6)
alu = mat("alu", "#b9bdba", 0.32, metal=0.0)
rub = mat("rubber", "#141716", 0.8)
steel = mat("steel", "#c9ccca", 0.2)
sheet = mat("linen", "#dcd9cf", 0.9)
wool = mat("wool", "#a8483a", 0.95)
matt = mat("mattress", "#1d5a55", 0.95)
floor = mat("floor", "#3a2b27", 0.8)
netm = mat("net", "#e4dcc8", 0.8)
paper = mat("paper", "#e9b7a6", 0.8)
glassm = mat("bottle", "#3d6b57", 0.1)
bulb = mat("bulb", "#ffe2b8", 0.4)
curt = mat("curtain", "#c4604e", 0.95)
yarn = mat("yarn", "#e6cfae", 0.95)
static = []


def add(o):
    static.append(o)
    return o


# window wall: one sheet with a real opening, a rubber seal and a clamped aluminium frame
hole = rrect(-W, W, Z0, Z1, R)
add(upright(plate([(-HALF, 0), (HALF, 0), (HALF, CEIL), (-HALF, CEIL)], [rrect(-W - 0.015, W + 0.015, Z0 - 0.015, Z1 + 0.015, R + 0.015)], 0.05, lacq, 0.002), -0.0))
add(upright(ring(rrect(-W - 0.052, W + 0.052, Z0 - 0.052, Z1 + 0.052, R + 0.05), hole, 0.026, alu, 0.007), -0.036))
add(upright(ring(rrect(-W - 0.004, W + 0.004, Z0 - 0.004, Z1 + 0.004, R + 0.004), rrect(-W + 0.013, W - 0.013, Z0 + 0.013, Z1 - 0.013, R - 0.013), 0.03, rub, 0.005), -0.012))
n = 5 if TALL else 9
for i in range(n):
    x = -W + 0.09 + (2 * W - 0.18) * i / (n - 1)
    for z in (Z0 - 0.028, Z1 + 0.028):
        add(cyl((x, -0.047, z), (x, -0.052, z), 0.0065, steel, 14, bevel=0.0015))
        add(box((x, -0.0525, z), (0.0085, 0.001, 0.0016), rub, 0, rot=(0, 0.6 * i, 0)))
for z in (1.42, 1.64, 1.86):
    for x in (-W - 0.028, W + 0.028):
        add(cyl((x, -0.047, z), (x, -0.052, z), 0.0065, steel, 14, bevel=0.0015))
# sill with a raised lip
add(box((0, -0.085, Z0 - 0.075), (2 * W + 0.24, 0.12, 0.022), lacq, 0.008, 3))
add(tube([(-W - 0.1, -0.14, Z0 - 0.055), (W + 0.1, -0.14, Z0 - 0.055)], 0.006, alu, bez=False))
# blind box over the glass
add(box((0, -0.062, Z1 + 0.105), (2 * W + 0.16, 0.075, 0.085), alu, 0.018, 4))
add(tube([(-0.05, -0.105, Z1 + 0.064), (-0.05, -0.112, Z1 + 0.03), (0, -0.114, Z1 + 0.018), (0.05, -0.112, Z1 + 0.03), (0.05, -0.105, Z1 + 0.064)], 0.0035, steel))

# partitions, ceiling, floor, door wall
for s in (-1, 1):
    add(box((s * (HALF + 0.015), -DEEP / 2, CEIL / 2), (0.03, DEEP + 0.06, CEIL), rose, 0.002))
    add(box((s * (HALF - 0.004), -0.95, 1.40), (0.012, 1.9, 0.03), alu, 0.004))
    add(box((s * (HALF - 0.004), -0.95, 2.20), (0.010, 1.9, 0.016), alu, 0.004))
v, f = [], []
N = 28
for i in range(N + 1):
    a = i / N
    x = -HALF + 2 * HALF * a
    z = CEIL - 0.13 * (abs(2 * a - 1) ** 3.2)
    v += [(x, 0.0, z), (x, -DEEP, z)]
for i in range(N):
    f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
add(mesh("ceil", v, f, cream))
for y in (-0.62, -1.24):
    add(tube([(-HALF + 2 * HALF * i / 12, y, CEIL - 0.13 * (abs(2 * i / 12 - 1) ** 3.2) - 0.001) for i in range(13)], 0.0045, alu, 3))
for k in range(9):
    add(box((0, -0.80 - k * 0.028, CEIL - 0.006), (0.34, 0.012, 0.010), rub, 0.003))
add(box((0, -DEEP / 2, -0.01), (2 * HALF, DEEP, 0.02), floor, 0))
add(upright(plate([(-HALF, 0), (HALF, 0), (HALF, CEIL), (-HALF, CEIL)], [rrect(-0.31, 0.31, 0.04, 2.05, 0.04)], 0.04, rose), -DEEP))
add(upright(plate(rrect(-0.33, 0.33, 0.02, 2.07, 0.03), [rrect(-0.20, 0.20, 1.05, 1.86, 0.06)], 0.03, lacq, 0.004), -DEEP - 0.03))
add(upright(ring(rrect(-0.225, 0.225, 1.025, 1.885, 0.08), rrect(-0.195, 0.195, 1.055, 1.855, 0.055), 0.02, alu, 0.005), -DEEP - 0.008))
add(tube([(0.255, -DEEP + 0.0, 0.93), (0.255, -DEEP + 0.05, 0.95), (0.255, -DEEP + 0.05, 1.11), (0.255, -DEEP, 1.13)], 0.009, steel))


def berth(s, z):
    x = s * 0.635
    add(box((x, -DEEP / 2, z - 0.10), (0.69, DEEP - 0.03, 0.05), lacq, 0.012, 3))
    add(box((s * 0.284, -DEEP / 2, z - 0.085), (0.022, DEEP - 0.03, 0.10), alu, 0.009, 3))
    for y in (-0.12, -0.7, -1.3, -1.84):
        add(cyl((s * 0.274, y, z - 0.085), (s * 0.268, y, z - 0.085), 0.008, steel, 14, bevel=0.002))
    add(box((x, -DEEP / 2 - 0.01, z - 0.03), (0.655, DEEP - 0.08, 0.10), matt, 0.035, 5))


ZU, ZL = 1.52, 0.52
for s in (-1, 1):
    berth(s, ZU)
    berth(s, ZL)
    # guard rail of the upper berth
    x = s * 0.300
    arc = lambda cy, a0: [(x, cy + 0.075 * math.cos(math.radians(a0 + 11.25 * i)), ZU + 0.085 + 0.075 * math.sin(math.radians(a0 + 11.25 * i))) for i in range(9)]
    add(tube([(x, -0.325, ZU - 0.06), *arc(-0.40, 0), *arc(-0.70, 90), (x, -0.775, ZU - 0.06)], 0.0095, steel, 6, bez=False))
    for y in (-0.325, -0.775):
        add(cyl((x, y, ZU - 0.05), (x, y, ZU - 0.036), 0.024, steel, 20, bevel=0.003))
    # reading lamp: base, joint, shade, bulb
    lx = s * (HALF - 0.05) if not TALL else s * 0.50
    lz = 2.06 if not TALL else 1.98
    add(cyl((lx, -0.024, lz), (lx, -0.046, lz), 0.034, alu, 28, bevel=0.005))
    add(cyl((lx, -0.046, lz), (lx, -0.105, lz - 0.012), 0.008, steel, 14))
    e = Vector((lx, -0.112, lz - 0.014))
    d = Vector((-s * 0.55, -0.62, -0.56)).normalized()
    add(cyl(e - d * 0.045, e + d * 0.052, 0.022, cream, 28, r2=0.041, bevel=0.003))
    add(cyl(e + d * 0.046, e + d * 0.0525, 0.034, bulb, 24, bevel=0.002))
# ladder on the door side
for x in (0.14, 0.42):
    add(tube([(x, -1.70, 0.05), (x, -1.52, 2.0)], 0.012, steel, bez=False))
for k in range(6):
    z = 0.3 + k * 0.28
    y = -1.70 + 0.18 * (z - 0.05) / 1.95
    add(cyl((0.14, y, z), (0.42, y, z), 0.011, steel, 14))
# net pocket with a few belongings
nx = HALF - 0.012
ny0, ny1 = -0.30, -0.86
if TALL:
    ny0, ny1 = -0.24, -0.7
sag = lambda u, w: 0.085 * math.sin(math.pi * min(1, max(0, u))) ** 0.6 * (0.35 + 0.65 * (1 - w))
gu, gw = 22, 9
v, f = [], []
for j in range(gw * 2 + 1):
    for i in range(gu * 2 + 1):
        u, w = i / (gu * 2), j / (gw * 2)
        v.append((-(nx - 0.004 - sag(u, w)), ny0 + (ny1 - ny0) * u, 1.76 + 0.20 * w))
row = gu * 2 + 1
for j in range(0, gw * 2 - 1):
    for i in range(0, gu * 2 - 1):
        if (i + j) % 2 == 0 and i + 2 <= gu * 2 and j + 2 <= gw * 2:
            a = j * row + i + 1
            f.append((a, a + row + 1, a + 2 * row, a + row - 1))
net = mesh("net", v, f, netm)
modify(net, "WELD", merge_threshold=0.0002)
modify(net, "WIREFRAME", thickness=0.0032, use_replace=True, use_even_offset=False)
add(net)
top = [(-(nx - 0.004 - sag(i / 12, 1.0)), ny0 + (ny1 - ny0) * i / 12, 1.962) for i in range(13)]
add(tube(top, 0.0045, steel))
add(box((-(nx - 0.05), (ny0 + ny1) / 2 - 0.06, 1.875), (0.026, 0.20, 0.20), paper, 0.003, rot=(0.12, 0.05, 0)))
add(box((-(nx - 0.024), (ny0 + ny1) / 2 - 0.04, 1.86), (0.018, 0.17, 0.23), lacq, 0.003, rot=(-0.16, 0.03, 0)))
b = Vector((-(nx - 0.05), (ny0 + ny1) / 2 + 0.17, 1.775))
add(cyl(b, b + Vector((0, 0.01, 0.17)), 0.032, glassm, 24, bevel=0.008))
add(cyl(b + Vector((0, 0.01, 0.17)), b + Vector((0, 0.012, 0.215)), 0.030, glassm, 24, r2=0.013))
add(cyl(b + Vector((0, 0.012, 0.215)), b + Vector((0, 0.013, 0.237)), 0.015, alu, 20, bevel=0.002))
# hook
hx = W + 0.105 if not TALL else W + 0.085
hz = 1.90
add(cyl((hx, -0.024, hz + 0.02), (hx, -0.032, hz + 0.02), 0.017, steel, 24, bevel=0.003))
add(tube([(hx, -0.03, hz + 0.02), (hx, -0.055, hz + 0.018), (hx, -0.068, hz - 0.002), (hx, -0.062, hz - 0.022), (hx, -0.047, hz - 0.024)], 0.0045, steel))


# bedding, from the cloth solver
def collide(o, t=0.004):
    modify(o, "COLLISION")
    o.collision.thickness_outer = t
    o.collision.cloth_friction = 12
    return o


def cloth(o, frames, pressure=0.0, mass=0.25, bend=0.6, tension=14, shrink=0.0, self_=True):
    d = o.modifiers.new("c", "CLOTH")
    q = d.settings
    q.quality = 7
    q.mass = mass
    q.bending_stiffness = bend
    q.tension_stiffness = q.compression_stiffness = tension
    q.shrink_min = shrink
    if pressure:
        q.use_pressure = True
        q.uniform_pressure_force = pressure
    d.collision_settings.use_self_collision = self_
    d.collision_settings.self_distance_min = 0.004
    d.collision_settings.distance_min = 0.004
    d.point_cache.frame_end = frames
    return o


def grid(w, h, nx_, ny_, fn):
    v = [fn(i / nx_, j / ny_) for j in range(ny_ + 1) for i in range(nx_ + 1)]
    f = [(j * (nx_ + 1) + i, j * (nx_ + 1) + i + 1, (j + 1) * (nx_ + 1) + i + 1, (j + 1) * (nx_ + 1) + i) for j in range(ny_) for i in range(nx_)]
    return v, f


def pillow(cx, cy, z, w, h, rz, tilt, seed):
    """A stuffed case written as a formula: corners stay out, the middle of every side is pulled in by the seam."""

    def skin(half, up):
        def at(u, t):
            x, y = 2 * u - 1, 2 * t - 1
            puff = max(0.0, (1 - abs(x) ** 3.2) * (1 - abs(y) ** 3.2)) ** 0.55
            px = x * w / 2 * (1 - 0.045 * (1 - y * y))
            py = y * h / 2 * (1 - 0.06 * (1 - x * x))
            pull = (1 - puff) * puff * 0.030 * (math.sin(17 * x + seed) + math.sin(13 * y + 2 * seed))
            dent = 0.022 * math.exp(-((x - 0.1) ** 2 + (y + 0.05) ** 2) / 0.22) if up > 0 else 0
            soft_ = 0.004 * math.sin(4 * x + 3 * y + seed) * puff
            return Vector((px, py, up * (0.003 + half * puff) + (pull + soft_ - dent) * (1 if up > 0 else 0.15)))

        return at

    a, f1 = grid(w, h, 44, 30, skin(0.082, 1))
    b, f2 = grid(w, h, 44, 30, skin(0.030, -1))
    k = len(a)
    bm_edge = []
    for i in range(44):
        bm_edge += [(i + 1, i, k + i, k + i + 1), (30 * 45 + i, 30 * 45 + i + 1, k + 30 * 45 + i + 1, k + 30 * 45 + i)]
    for j in range(30):
        bm_edge += [(j * 45, (j + 1) * 45, k + (j + 1) * 45, k + j * 45), ((j + 1) * 45 + 44, j * 45 + 44, k + j * 45 + 44, k + (j + 1) * 45 + 44)]
    o = mesh("pillow", a + b, f1 + [tuple(k + n for n in reversed(q)) for q in f2] + bm_edge, sheet)
    # it lies on the mattress: the start height is where the blankets are dropped from
    o.location = (cx, cy, z - 0.13 + 0.056)
    o.rotation_euler = (tilt * 0.4, 0.02, rz)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


col = []
for s in (-1, 1):
    col.append(collide(box((s * 0.635, -DEEP / 2 - 0.01, ZU - 0.03), (0.66, DEEP - 0.08, 0.10), matt, 0.035, 4)))
    col.append(collide(box((s * 0.635, -DEEP / 2 - 0.01, ZL - 0.03), (0.66, DEEP - 0.08, 0.10), matt, 0.035, 4)))
wallc = collide(box((0, 0.02, 1.4), (2.4, 0.09, 2.4), matt, 0))
sidec = collide(box((-HALF - 0.03, -1, 1.4), (0.08, 2.4, 2.4), matt, 0))
sidec2 = collide(box((HALF + 0.03, -1, 1.4), (0.08, 2.4, 2.4), matt, 0))
soft = [
    pillow(-0.60, -1.19, ZU + 0.13, 0.60, 0.42, 0.06, -0.10, 1.0),
    pillow(0.64, -0.27, ZU + 0.13, 0.58, 0.38, -0.16, 0.10, 2.0),
    pillow(-0.64, -0.27, ZL + 0.13, 0.58, 0.38, 0.1, 0.1, 3.0),
    pillow(0.64, -0.27, ZL + 0.13, 0.58, 0.38, -0.1, 0.1, 4.0),
]
# feet, shins and hips under the blanket, never seen, only guessed
lump = []
for p, r in (((-0.74, -0.17, ZU + 0.07), (0.055, 0.085, 0.125)), ((-0.50, -0.19, ZU + 0.06), (0.06, 0.09, 0.11)), ((-0.72, -0.48, ZU + 0.05), (0.075, 0.30, 0.075)), ((-0.52, -0.52, ZU + 0.05), (0.08, 0.30, 0.07)), ((-0.60, -0.98, ZU + 0.05), (0.17, 0.26, 0.08))):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, location=p)
    o = bpy.context.object
    o.scale = r
    bpy.ops.object.transform_apply(scale=True)
    lump.append(collide(o))
import random

rnd = random.Random(5)
ph = [(rnd.uniform(4, 13), rnd.uniform(-9, 9), rnd.uniform(0, 6)) for _ in range(6)]
wob = lambda u, t: sum(0.006 * math.sin(a * u * 3 + b * t + c) for a, b, c in ph)


def cover(cx, y0, y1, w, z, m, nx_, ny_, wav=1.0):
    v, f = grid(w, 1, nx_, ny_, lambda u, t: Vector((cx + (u - 0.5) * w * (1 + 0.04 * math.sin(t * 7)), y0 + (y1 - y0) * t + 0.03 * math.sin(u * 5 + 1), z + wav * wob(u, t))))
    o = mesh("cover", v, f, m)
    return cloth(o, 44, mass=0.35, bend=1.3 if m is wool else 0.4, tension=16)


blanket = cover(-0.60, -0.03, -1.10, 0.90, ZU + 0.23, wool, 84, 100)
blanket.data.materials.append(sheet)
for q in blanket.data.polygons:
    if q.index // 84 > 80:  # the sheet turned back over the edge
        q.material_index = 1
folded = [cover(0.63, -0.62, -1.86, 0.80, ZU + 0.10, wool, 60, 80, 1.6), cover(-0.63, -0.62, -1.86, 0.80, ZL + 0.10, wool, 48, 60, 1.6), cover(0.63, -0.62, -1.86, 0.80, ZL + 0.10, wool, 48, 60, 1.6)]
soft += [blanket, *folded]
S.frame_start, S.frame_end = 1, 44
for fr in range(1, 45):
    S.frame_set(fr)
for o in soft:
    modify(o, "SMOOTH", iterations=3, factor=0.4)
bake_mods(soft)


def unfold(o, rect, cells):
    """Cloth is flat before it is laid, so its light map is the flat sheet: one island, no seams."""
    x0, y0, x1, y1 = rect
    nx_, ny_ = cells
    row = nx_ + 1
    count = row * (ny_ + 1)
    uv = o.data.uv_layers.new(name="lm").data
    two = o.name.startswith("pillow")
    for f in o.data.polygons:
        ids = [o.data.vertices[i].index for i in f.vertices]
        rim = two and min(ids) < count <= max(ids)
        for li, i in zip(f.loop_indices, ids):
            under = i >= count
            k = i - count if under else i
            u, v = (k % row) / nx_, (k // row) / ny_
            if rim and under:
                u += (u > 0.999) * 0.02 - (u < 0.001) * 0.02
                v += (v > 0.999) * 0.02 - (v < 0.001) * 0.02
            u, v = 0.03 + u * 0.94, 0.03 + v * 0.94
            if two:
                u = u / 2 + (0.5 if under and not rim else 0)
            uv[li].uv = (x0 + u * (x1 - x0), y0 + v * (y1 - y0))


for i, o in enumerate(soft):
    if o.name.startswith("cover") and sum(f.normal.z for f in o.data.polygons) < 0:
        o.data.flip_normals()
    if o.name.startswith("pillow"):
        c = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
        if sum((f.center - c).dot(f.normal) * f.area for f in o.data.polygons) < 0:
            o.data.flip_normals()
    o.data.shade_smooth()
    if i < 4:
        unfold(o, (i / 4, 0.64, i / 4 + 0.25, 0.80), (44, 30))
unfold(blanket, (0, 0, 0.5, 0.64), (84, 100))
unfold(folded[0], (0.5, 0, 1, 0.64), (60, 80))
unfold(folded[1], (0, 0.80, 0.5, 1), (48, 60))
unfold(folded[2], (0.5, 0.80, 1, 1), (48, 60))
for o in (*col, *lump, wallc, sidec, sidec2):
    bpy.data.objects.remove(o)


def whip(o, cells, hem=None):
    """Blanket stitch in thick yarn round three sides of a cover, and a machine hem on the turned-back sheet.
    Every stitch borrows the light of the thread it goes through: it takes the UV of that point of the cloth."""
    nx_, ny_ = cells
    me = o.data
    row = nx_ + 1
    uv = [None] * len(me.vertices)
    lay = me.uv_layers["lm"].data
    for li, l in enumerate(me.loops):
        uv[l.vertex_index] = lay[li].uv.copy()
    P = lambda i, j: me.vertices[j * row + i].co
    N = lambda i, j: me.vertices[j * row + i].normal
    vs, fs, us = [], [], []

    def thread(a, b, n, r, w):
        d = (b - a).normalized()
        s_ = d.cross(n).normalized() * r
        k = len(vs)
        for c, e in ((a, 0.35), ((a + b) / 2, 1.5), (b, 0.35)):
            for q in (-s_, n * r * e, s_):
                vs.append(c + n * 0.0004 + q)
                us.append(w)
        for h in (0, 3):
            fs.extend([(k + h, k + h + 1, k + h + 4, k + h + 3), (k + h + 1, k + h + 2, k + h + 5, k + h + 4)])

    def edge(path, inward, step, long, r):
        """path: vertex indices along the border, inward: the neighbour one cell in"""
        left = 0.0
        last = None
        for (i0, j0), (i1, j1) in zip(path, path[1:]):
            a, b = P(i0, j0), P(i1, j1)
            ln = (b - a).length
            t = left
            while t < ln:
                k = t / ln
                p = a.lerp(b, k)
                n = N(i0, j0).lerp(N(i1, j1), k).normalized()
                di, dj = inward
                q = P(i0 + di, j0 + dj).lerp(P(i1 + di, j1 + dj), k)
                dirn = (q - p).normalized()
                w = uv[(j0 + dj) * row + i0 + di]
                j_ = rnd.uniform(-0.0012, 0.0012)
                tip = p + dirn * (long + j_)
                thread(p - dirn * 0.001, tip, n, r, w)
                if last is not None and (p - last).length < step * 1.8:
                    thread(last, p, n, r * 1.05, w)
                last = p
                t += step * rnd.uniform(0.92, 1.08)
            left = t - ln

    end = hem if hem else ny_
    edge([(i, 0) for i in range(nx_ + 1)], (0, 1), 0.0115, 0.0095, 0.0011)
    edge([(0, j) for j in range(end + 1)], (1, 0), 0.0115, 0.0095, 0.0011)
    edge([(nx_, j) for j in range(end + 1)], (-1, 0), 0.0115, 0.0095, 0.0011)
    if not hem:
        edge([(i, ny_) for i in range(nx_ + 1)], (0, -1), 0.0115, 0.0095, 0.0011)
    else:  # two rows of white machine stitches along the hem of the sheet
        for j in (ny_ - 2, ny_ - 4):
            for i in range(nx_):
                a, b = P(i, j), P(i + 1, j)
                n = N(i, j)
                for k in range(3):
                    thread(a.lerp(b, k / 3 + 0.05), a.lerp(b, k / 3 + 0.25), n, 0.0005, uv[j * row + i])
    m = bpy.data.meshes.new("yarn")
    m.from_pydata(vs, [], fs)
    lm = m.uv_layers.new(name="lm").data
    for l in m.loops:
        lm[l.index].uv = us[l.vertex_index]
    y = link(bpy.data.objects.new("yarn", m), yarn)
    m.shade_smooth()
    return y


yarns = [whip(blanket, (84, 100), 80), whip(folded[0], (60, 80)), whip(folded[1], (48, 60)), whip(folded[2], (48, 60))]

# curtains hang free, so they stay separate and sway in the page
curtains = []
for s in (-1, 1):
    v, f = [], []
    cw = 0.10 if TALL else 0.16
    cx = s * (W + (0.035 if TALL else 0.02))
    nu, nv = 90, 40
    for j in range(nv + 1):
        t = j / nv
        z = Z1 + 0.075 - t * (Z1 - Z0 + 0.20)
        sp = 1 + 0.18 * math.sin(math.pi * t) + 0.10 * t
        for i in range(nu + 1):
            u = i / nu
            p = u * math.pi * 2 * 6.5
            v.append((cx + (u - 0.5) * cw * sp * (1 + 0.05 * math.sin(3 * t + p * 0.3)), -0.088 + 0.017 * math.sin(p + 0.5 * math.sin(2.2 * t + s) + 0.25 * math.sin(p * 0.5)) * (0.55 + 0.45 * t), z))
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i
            f.append((a, a + 1, a + nu + 2, a + nu + 1))
    curtains.append(mesh("curtain", v, f, curt))
cur = join(curtains, "Curtain")
add(tube([(-W - 0.14, -0.088, Z1 + 0.062), (W + 0.14, -0.088, Z1 + 0.062)], 0.005, steel, bez=False))

room = join(static, "Room")
bed = join(soft, "Bed")
for o in (room, cur):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    while o.data.uv_layers:
        o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name="lm")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0012, area_weight=0.0, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")
print("TRIS", sum(len(p.vertices) - 2 for p in room.data.polygons), sum(len(p.vertices) - 2 for p in cur.data.polygons))

SIZE = 512 if DRAFT else (1536 if TALL else 2048)
kinds = {}


def bake(tag, kind):
    for o, size in ((room, SIZE), (cur, SIZE // 4), (bed, SIZE // 2 if not DRAFT else SIZE)):
        im = bpy.data.images.new(f"{tag}-{o.name}", size, size, float_buffer=True, is_data=True)
        for m in o.data.materials:
            t = m.node_tree
            nd = t.nodes.get("bk") or t.nodes.new("ShaderNodeTexImage")
            nd.name = "bk"
            nd.image = im
            t.nodes.active = nd
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        if kind == "AO":
            bpy.ops.object.bake(type="AO", margin=6)
        else:
            bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=6)
        kinds[(tag, o.name)] = im


world((0, 0, 0), 0)
win = bpy.data.lights.new("win", "AREA")
win.shape = "RECTANGLE"
win.size, win.size_y = 2 * W, Z1 - Z0
win.energy = 14
wo = link(bpy.data.objects.new("win", win), None, False)
wo.location = (0, 0.05, (Z0 + Z1) / 2)
wo.rotation_euler = (-math.pi / 2, 0, 0)
S.world.light_settings.distance = 0.35
bake("sky", "D")
bpy.data.objects.remove(wo)
lx = -(HALF - 0.05) if not TALL else -0.50
lz = 2.06 if not TALL else 1.98
sp = bpy.data.lights.new("l", "SPOT")
sp.energy = 16
sp.spot_size = 2.5
sp.spot_blend = 0.7
sp.shadow_soft_size = 0.03
so = link(bpy.data.objects.new("l", sp), None, False)
d = Vector((0.55, -0.62, -0.56)).normalized()
so.location = Vector((lx, -0.112, lz - 0.014)) + d * 0.06
so.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
ov = bpy.data.lights.new("o", "AREA")
ov.size = 0.25
ov.energy = 9
oo = link(bpy.data.objects.new("o", ov), None, False)
oo.location = (0, -1.15, CEIL - 0.03)
bake("lamp", "D")
bpy.data.objects.remove(so)
bpy.data.objects.remove(oo)
bake("ao", "AO")
for o in yarns:
    if sum(p.normal.z for p in o.data.polygons) < 0:
        o.data.flip_normals()
bed = join([bed, *yarns], "Bed")
import numpy as np

for tag in ("sky", "lamp", "ao"):
    for on in ("Room", "Curtain", "Bed"):
        im = kinds[(tag, on)]
        n_ = im.size[0]
        a = np.empty(n_ * n_ * 4, dtype=np.float32)
        im.pixels.foreach_get(a)
        g = a.reshape(n_, n_, 4)[..., :3].mean(-1)
        # 3x3 tent takes the last sampling noise out without touching contact shadows
        p = np.pad(g, 1, mode="edge")
        g = (4 * g + 2 * (p[1:-1, :-2] + p[1:-1, 2:] + p[:-2, 1:-1] + p[2:, 1:-1]) + p[:-2, :-2] + p[2:, 2:] + p[:-2, 2:] + p[2:, :-2]) / 16
        print(tag, on, "p50 %.3f p99 %.3f max %.3f" % (np.percentile(g, 50), np.percentile(g, 99), g.max()))
        g = np.sqrt(np.clip(g / (1.0 if tag == "ao" else 4.0), 0, 1))
        out = bpy.data.images.new("o", n_, n_, is_data=True)
        out.pixels.foreach_set(np.dstack([g, g, g, np.ones_like(g)]).astype(np.float32).ravel())
        out.filepath_raw = os.path.join(ROOT, ".work", f"{NAME}-{on.lower()}-{tag}.png")
        out.file_format = "PNG"
        out.save()
export(os.path.join(ROOT, ".work", f"interior-{NAME}.glb"), [room, cur, bed])
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "art", f"interior-{NAME}.blend"), compress=True)
S.render.resolution_x, S.render.resolution_y = (480, 1000) if TALL else (1200, 750)
cam = bpy.data.cameras.new("c")
cam.angle = math.radians(80 if not TALL else 78)
cam.clip_start = 0.01
co = link(bpy.data.objects.new("c", cam), None, False)
co.location = (-0.16, -0.9, 1.79) if not TALL else (-0.08, -0.80, 1.80)
co.rotation_euler = (math.radians(84), 0, 0)
S.camera = co
wo = bpy.data.lights.new("win", "AREA")
wo.size = 1
wo.energy = 20
w2 = link(bpy.data.objects.new("w", wo), None, False)
w2.location = (0.3, -1.3, 2.2)
world((0.3, 0.35, 0.4), 0.6)
S.cycles.samples = 24
S.render.filepath = os.path.join(ROOT, ".work", f"check-{NAME}.png")
bpy.ops.render.render(write_still=True)

"""One engine and one sleeping car in metres, rail top at Z = 0, plus the bogie and the wheelset
that the page sets on the curve one by one. Occlusion is baked into vertex colours.
Usage: blender -b -P art/train.py -- [draft]"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from kit import *

ROOT = os.path.join(os.path.dirname(__file__), "..")
S = reset(24)
body = mat("body", "#0f4a47", 0.3)
roof = mat("roof", "#7d8583", 0.6)
dark = mat("dark", "#161b1c", 0.8)
glass = mat("window", "#ffd9a8", 0.1)
frame = mat("frame", "#b9bdba", 0.35)
band = mat("band", "#e9a893", 0.35)
snow = mat("snow", "#e6ecec", 0.9)
wheel = mat("wheel", "#5b5f5e", 0.4)
head = mat("head", "#fff4dc", 0.3)
tail = mat("tail", "#e0362c", 0.3)
HW = 1.415


def section(z0=1.02, zc=3.05, top=3.98, n=10):
    """Half-width and height along the shell, from the sill over the roof."""
    P = [(-HW, z0), (-HW, zc)]
    for i in range(1, n):
        a = math.pi * i / n
        P.append((-HW * math.copysign(abs(math.cos(a)) ** 0.72, math.cos(a)), zc + (top - zc) * abs(math.sin(a)) ** 0.8))
    return P + [(HW, zc), (HW, z0)]


def loft(stations, m):
    vs, fs = [], []
    k = len(stations[0][1])
    for x, sec in stations:
        vs += [(x, y, z) for y, z in sec]
    for i in range(len(stations) - 1):
        for j in range(k - 1):
            a = i * k + j
            fs.append((a, a + 1, a + k + 1, a + k))
    fs.append(tuple(range(k)))
    fs.append(tuple((len(stations) - 1) * k + j for j in reversed(range(k))))
    o = mesh("shell", vs, fs, m)
    modify(o, "BEVEL", width=0.03, segments=2, limit_method="ANGLE", angle_limit=0.7)
    return sharp(o)


def flank(L, s, holes, z0=1.02, z1=3.07):
    o = upright(plate([(-L / 2, z0), (L / 2, z0), (L / 2, z1), (-L / 2, z1)], holes, 0.05, body, 0.012, 2))
    o.matrix_world = Matrix.Translation((0, s * (HW + 0.005), 0)) @ o.matrix_world
    return o


def car():
    P = []
    L = 25.6
    sec = section()
    inner = [(y * 0.955, z) for y, z in sec]
    P.append(loft([(-L / 2, sec), (L / 2, sec)], roof))
    P[-1].data.materials.append(body)
    for p in P[-1].data.polygons:
        if p.center.z < 3.0:
            p.material_index = 1
    xs = [-9.6 + i * 1.92 for i in range(11)]
    for s in (-1, 1):
        big = [rrect(x - 0.62, x + 0.62, 1.98, 2.86, 0.11, 5) for x in xs]
        door = [rrect(x - 0.30, x + 0.30, 2.0, 2.80, 0.08, 4) for x in (-11.75, 11.75)]
        wc = [rrect(x - 0.22, x + 0.22, 2.35, 2.80, 0.07, 4) for x in (-10.75, 10.75)]
        P.append(flank(L, s, big + door + wc))
        for i, h in enumerate(big + door + wc):
            x = sum(q[0] for q in h) / len(h)
            x0, x1 = min(q[0] for q in h), max(q[0] for q in h)
            zz0, zz1 = min(q[1] for q in h), max(q[1] for q in h)
            r = upright(ring(rrect(x0 - 0.045, x1 + 0.045, zz0 - 0.045, zz1 + 0.045, 0.13, 5), h, 0.03, frame, 0.008))
            r.matrix_world = Matrix.Translation((0, s * (HW + 0.034), 0)) @ r.matrix_world
            P.append(r)
            g = box((x, s * (HW - 0.012), (zz0 + zz1) / 2), (x1 - x0 + 0.06, 0.02, zz1 - zz0 + 0.06), glass, 0)
            P.append(g)
        # painted band, door joints, handrails, steps
        P.append(box((0, s * (HW + 0.032), 1.46), (L - 3.1, 0.006, 0.24), band, 0.002))
        for x in (-11.75, 11.75):
            for dx in (-0.45, 0.45):
                P.append(box((x + dx, s * (HW + 0.031), 2.02), (0.018, 0.012, 1.96), dark, 0))
                P.append(tube([(x + dx * 1.32, s * (HW + 0.03), 1.25), (x + dx * 1.32, s * (HW + 0.09), 1.30), (x + dx * 1.32, s * (HW + 0.09), 1.98), (x + dx * 1.32, s * (HW + 0.03), 2.03)], 0.014, frame, 2, bez=False))
            for k in range(3):
                P.append(box((x, s * (HW - 0.10 + 0.05 * k), 0.92 - 0.24 * k), (0.84, 0.24, 0.035), dark, 0.006))
        P.append(box((0, s * (HW + 0.03), 3.05), (L, 0.05, 0.04), frame, 0.012))
        P.append(box((0, s * (HW + 0.02), 1.02), (L, 0.05, 0.05), dark, 0.012))
    for i in range(24):
        x = -L / 2 + 0.55 + i * (L - 1.1) / 23
        o = tube([(x, y * 1.004, z + 0.006) for y, z in sec[1:-1]], 0.012, roof, 1, bez=False)
        P.append(o)
    for x in (-8.4, -2.9, 3.1, 8.6):
        P.append(box((x, 0, 4.0), (1.9, 1.25, 0.16), roof, 0.05, 3))
        for k in range(5):
            P.append(box((x - 0.6 + k * 0.3, 0, 4.085), (0.16, 0.9, 0.012), dark, 0))
    P.append(loft([(-L / 2 + 0.6, [(y * 0.86, 3.72 + (z - 3.72) * 1.0 + 0.03) for y, z in sec if z > 3.72]), (L / 2 - 0.6, [(y * 0.86, z + 0.03) for y, z in sec if z > 3.72])], snow))
    for x0, w, h in ((-5.0, 2.2, 0.62), (-1.9, 1.5, 0.52), (0.6, 2.6, 0.66), (4.4, 1.9, 0.55)):
        for s in (-1, 1):
            P.append(box((x0, s * 0.92, 0.68), (w, 0.72, h), dark, 0.03))
            for k in range(3):
                P.append(box((x0 - w / 3 + k * w / 3, s * 1.29, 0.68), (0.03, 0.02, h * 0.7), frame, 0.004))
    P.append(box((0, 0, 0.98), (L, 2.5, 0.12), dark, 0.02))
    for e in (-1, 1):
        x = e * L / 2
        for k in range(5):
            P.append(box((x + e * (0.05 + k * 0.085), 0, 2.15), (0.055, 1.35 + 0.05 * (k % 2), 2.25), dark, 0.02))
        for s in (-1, 1):
            P.append(cyl((x, s * 0.875, 1.06), (x + e * 0.36, s * 0.875, 1.06), 0.075, dark, 14))
            P.append(cyl((x + e * 0.36, s * 0.875, 1.06), (x + e * 0.42, s * 0.875, 1.06), 0.23, wheel, 20, bevel=0.01))
            P.append(cyl((x, s * 1.05, 2.95), (x + e * 0.02, s * 1.05, 2.95), 0.075, tail, 14))
    return join(P, "Car")


def loco():
    P = []
    L = 18.2
    base = section(1.0, 3.0, 3.86)

    def nose(k, cut, dz):
        return [(y * k, z if z < 1.02 else 1.0 + (z - 1.0) * dz) for y, z in base]

    st = [(-L / 2, nose(0.80, 0, 0.88)), (-L / 2 + 0.28, nose(0.90, 0, 0.95)), (-L / 2 + 1.5, nose(1, 0, 1)), (L / 2 - 1.5, nose(1, 0, 1)), (L / 2 - 0.28, nose(0.90, 0, 0.95)), (L / 2, nose(0.80, 0, 0.88))]
    b = loft(st, body)
    b.data.materials.append(roof)
    for p in b.data.polygons:
        if p.center.z > 3.45 and p.normal.z > 0.55:
            p.material_index = 1
    P.append(b)
    for s in (-1, 1):
        P.append(box((0, s * (HW + 0.004), 1.42), (L - 3.2, 0.012, 0.30), band, 0.003))
        for k in range(4):
            x = -3.9 + k * 2.6
            P.append(box((x, s * (HW + 0.004), 2.5), (1.9, 0.03, 0.62), dark, 0.01))
            for j in range(7):
                P.append(box((x, s * (HW + 0.022), 2.25 + j * 0.083), (1.82, 0.03, 0.028), frame, 0.006, rot=(0.5 * s, 0, 0)))
        for x in (-7.0, 7.0):
            P.append(box((x, s * (HW - 0.004), 2.42), (0.86, 0.04, 0.66), frame, 0.02))
            P.append(box((x, s * (HW + 0.006), 2.42), (0.76, 0.04, 0.56), dark, 0.02))
            P.append(tube([(x - 0.62 * math.copysign(1, x), s * (HW), 1.1), (x - 0.62 * math.copysign(1, x), s * (HW + 0.08), 1.16), (x - 0.62 * math.copysign(1, x), s * (HW + 0.08), 2.7), (x - 0.62 * math.copysign(1, x), s * HW, 2.76)], 0.016, frame, 2, bez=False))
    for e in (-1, 1):
        x = e * L / 2
        for s in (-1, 1):
            P.append(box((x + e * 0.0, s * 0.50, 2.55), (0.05, 0.92, 0.70), frame, 0.02, 3))
            P.append(box((x + e * 0.012, s * 0.50, 2.55), (0.05, 0.82, 0.60), dark, 0.02, 3))
            P.append(tube([(x + e * 0.05, s * 0.12, 2.28), (x + e * 0.05, s * 0.62, 2.70)], 0.012, dark, 1, bez=False))
            P.append(cyl((x - e * 0.1, s * 0.78, 1.52), (x + e * 0.05, s * 0.78, 1.52), 0.16, frame, 22, bevel=0.015))
            P.append(cyl((x, s * 0.78, 1.52), (x + e * 0.062, s * 0.78, 1.52), 0.125, head if e > 0 else tail, 22))
            P.append(cyl((x - e * 0.1, s * 0.875, 1.06), (x + e * 0.36, s * 0.875, 1.06), 0.08, dark, 14))
            P.append(cyl((x + e * 0.36, s * 0.875, 1.06), (x + e * 0.43, s * 0.875, 1.06), 0.24, wheel, 20, bevel=0.012))
        P.append(cyl((x - e * 0.3, 0, 3.30), (x + e * 0.0, 0, 3.30), 0.13, frame, 22, bevel=0.012))
        P.append(cyl((x - e * 0.2, 0, 3.30), (x + e * 0.012, 0, 3.30), 0.10, head if e > 0 else dark, 22))
        P.append(box((x + e * 0.004, 0, 1.92), (0.03, 2.1, 0.22), band, 0.008))
        # plough
        v = [(x + e * 0.55, 0, 0.12), (x + e * 0.05, 1.42, 0.12), (x + e * 0.05, -1.42, 0.12), (x + e * 0.28, 0, 0.92), (x + e * 0.0, 1.36, 0.86), (x + e * 0.0, -1.36, 0.86)]
        P.append(modify(mesh("plough", v, [(0, 1, 4, 3), (0, 3, 5, 2)], band, False), "SOLIDIFY", thickness=0.04))
        P.append(box((x - e * 0.15, 0, 0.95), (0.35, 2.6, 0.22), dark, 0.03))
    for x, w in ((-4.6, 2.4), (-1.6, 2.2), (1.4, 2.6), (4.4, 1.9)):
        P.append(box((x, 0, 3.90), (w, 1.5, 0.26), roof, 0.05, 3))
        for k in range(4):
            P.append(box((x - w * 0.36 + k * w * 0.24, 0, 4.035), (w * 0.17, 1.2, 0.014), dark, 0))
    for x in (-3.1, -0.1, 3.0):
        for y in (-0.55, 0.55):
            P.append(cyl((x, y, 3.85), (x, y, 4.28), 0.07, frame, 12))
    P.append(tube([(-3.1, 0.55, 4.28), (-0.1, 0.55, 4.31), (3.0, 0.55, 4.28)], 0.022, frame, 2))
    # raised pantograph
    px = -6.3
    for s in (-1, 1):
        P.append(box((px, s * 0.55, 3.98), (1.7, 0.06, 0.06), dark, 0.01))
        P.append(tube([(px - 0.7, s * 0.5, 4.02), (px + 0.75, s * 0.20, 4.72)], 0.035, frame, 2, bez=False))
        P.append(tube([(px + 0.75, s * 0.20, 4.72), (px - 0.45, s * 0.42, 5.36)], 0.024, frame, 2, bez=False))
    for dx in (-0.62, -0.28):
        P.append(tube([(px + dx, -0.98, 5.22), (px + dx, -0.72, 5.40), (px + dx, 0.72, 5.40), (px + dx, 0.98, 5.22)], 0.026, dark, 2, bez=False))
    P.append(cyl((px + 0.75, -0.24, 4.72), (px + 0.75, 0.24, 4.72), 0.04, frame, 12))
    for x0, w in ((-1.4, 2.4), (1.5, 2.6)):
        for s in (-1, 1):
            P.append(box((x0, s * 0.95, 0.62), (w, 0.7, 0.7), dark, 0.04))
    P.append(box((0, 0, 0.98), (L - 0.5, 2.5, 0.14), dark, 0.02))
    return join(P, "Loco")


def bogie():
    P = []
    for s in (-1, 1):
        y = s * 1.02
        P.append(box((0, y, 0.62), (2.0, 0.12, 0.20), dark, 0.02))
        for e in (-1, 1):
            P.append(box((e * 1.25, y, 0.50), (0.62, 0.13, 0.17), dark, 0.02, rot=(0, e * 0.35, 0)))
            P.append(cyl((e * 1.28, s * 0.98, 0.46), (e * 1.28, s * 1.17, 0.46), 0.155, wheel, 18, bevel=0.012))
            P.append(box((e * 1.28, y, 0.46), (0.36, 0.20, 0.30), dark, 0.03))
            for k in range(5):
                P.append(cyl((e * 0.92, y, 0.60 + k * 0.05), (e * 0.92, y, 0.625 + k * 0.05), 0.085, wheel, 14))
        P.append(tube([(-0.35, s * 1.12, 0.55), (0.45, s * 1.12, 0.95)], 0.035, frame, 2, bez=False))
        P.append(cyl((0, y, 0.70), (0, y, 0.98), 0.22, dark, 16))
    P.append(box((0, 0, 0.72), (0.5, 2.0, 0.20), dark, 0.03))
    return join(P, "Bogie")


def wheelset():
    P = [cyl((0, -1.0, 0), (0, 1.0, 0), 0.08, wheel, 14)]
    for s in (-1, 1):
        P.append(cyl((0, s * 0.72, 0), (0, s * 0.855, 0), 0.46, wheel, 40, bevel=0.012))
        P.append(cyl((0, s * 0.695, 0), (0, s * 0.725, 0), 0.49, wheel, 40, bevel=0.008))
        P.append(cyl((0, s * 0.85, 0), (0, s * 0.862, 0), 0.37, dark, 36))
        # lightening holes make the turning visible
        for k in range(6):
            a = k * math.pi / 3
            P.append(cyl((0.24 * math.cos(a), s * 0.858, 0.24 * math.sin(a)), (0.24 * math.cos(a), s * 0.868, 0.24 * math.sin(a)), 0.055, wheel, 12))
        P.append(cyl((0, s * 0.85, 0), (0, s * 0.95, 0), 0.12, wheel, 18, bevel=0.01))
    return join(P, "Wheelset")


objs = [car(), loco(), bogie(), wheelset()]
S.world.light_settings.distance = 0.8
for o in objs:
    c = o.data.color_attributes.new("Color", "BYTE_COLOR", "CORNER")
    o.data.color_attributes.active_color = c
    for other in objs:
        other.hide_render = other is not o
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    print("TRIS", o.name, sum(len(p.vertices) - 2 for p in o.data.polygons))
for o in objs:
    o.hide_render = False
export(os.path.join(ROOT, ".work", "train.glb"), objs)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "art", "train.blend"), compress=True)
objs[1].location = (0, 0, 0)
objs[0].location = (-23.0, 0, 0)
objs[2].location = (5.4, 0, 0)
S.render.resolution_x, S.render.resolution_y = 1400, 640
cam = bpy.data.cameras.new("c")
cam.angle = math.radians(44)
co = link(bpy.data.objects.new("c", cam), None, False)
co.location = (19, -17, 5.5)
co.rotation_euler = (Vector((1, 0, 2.2)) - co.location).to_track_quat("-Z", "Y").to_euler()
S.camera = co
su = bpy.data.lights.new("s", "SUN")
su.energy = 3
so = link(bpy.data.objects.new("s", su), None, False)
so.rotation_euler = (0.9, 0.2, 0.5)
world((0.5, 0.6, 0.7), 0.6)
S.render.filepath = os.path.join(ROOT, ".work", "check-train.png")
bpy.ops.render.render(write_still=True)

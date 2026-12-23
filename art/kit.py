"""Shared Blender helpers: metres, Z up, X along the track, the window wall at Y = 0."""
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []


def reset(samples=48):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    p = bpy.context.preferences.addons["cycles"].preferences
    p.compute_device_type = "METAL"
    p.get_devices()
    for d in p.devices:
        d.use = d.type == "METAL"
    s.cycles.device = "GPU"
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.world = bpy.data.worlds.new("w")
    s.world.use_nodes = True
    return s


def world(rgb, k):
    b = bpy.context.scene.world.node_tree.nodes["Background"]
    b.inputs[0].default_value = (*rgb, 1)
    b.inputs[1].default_value = k


def lin(h):
    c = [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def mat(name, col="#888888", rough=0.6, emit=0, metal=0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin(col), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*lin(col), 1)
        b.inputs["Emission Strength"].default_value = emit
    m.diffuse_color = (*lin(col), 1)
    return m


def link(o, m=None, smooth=True):
    if o.name not in bpy.context.scene.collection.all_objects:
        bpy.context.scene.collection.objects.link(o)
    if m:
        o.data.materials.clear()
        o.data.materials.append(m)
    if smooth and o.type == "MESH":
        o.data.shade_smooth()
    return o


def mesh(name, vs, fs, m, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in vs], [], fs)
    me.update()
    return link(bpy.data.objects.new(name, me), m, smooth)


def modify(o, kind, **k):
    d = o.modifiers.new(kind, kind)
    for a, b in k.items():
        setattr(d, a, b)
    return o


def sharp(o, deg=35):
    modify(o, "WEIGHTED_NORMAL", keep_sharp=True)
    return o


def box(c, s, m, bevel=0.004, seg=2, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    b = min(bevel, min(s) * 0.45)
    if b > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=0.5, affect="EDGES")
    me = bpy.data.meshes.new("box")
    bm.to_mesh(me)
    bm.free()
    o = link(bpy.data.objects.new("box", me), m)
    o.location = c
    o.rotation_euler = rot
    return sharp(o)


def cyl(a, b, r, m, v=20, r2=None, bevel=0.0):
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=v, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
    if bevel:
        caps = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
        bmesh.ops.bevel(bm, geom=caps, offset=bevel, segments=2, profile=0.5, affect="EDGES")
    me = bpy.data.meshes.new("cyl")
    bm.to_mesh(me)
    bm.free()
    o = link(bpy.data.objects.new("cyl", me), m)
    o.matrix_world = Matrix.Translation((a + b) / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    return sharp(o)


def tube(pts, r, m, res=5, cyclic=False, bez=True):
    c = bpy.data.curves.new("t", "CURVE")
    c.dimensions = "3D"
    c.bevel_depth = r
    c.bevel_resolution = res
    c.resolution_u = 8
    c.use_fill_caps = True
    s = c.splines.new("BEZIER" if bez else "POLY")
    q = s.bezier_points if bez else s.points
    q.add(len(pts) - 1)
    for p, v in zip(q, pts):
        if bez:
            p.co = v
            p.handle_left_type = p.handle_right_type = "AUTO"
        else:
            p.co = (*v, 1)
    s.use_cyclic_u = cyclic
    return to_mesh(bpy.data.objects.new("tube", c), m)


def rrect(x0, x1, y0, y1, r, n=8):
    P = []
    for cx, cy, a in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
        for i in range(n + 1):
            t = math.radians(a + 90 * i / n)
            P.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return P


def plate(outer, holes, thick, m, bevel=0.002, seg=2):
    """A flat sheet with real holes in it, drawn in XY and extruded along Z."""
    c = bpy.data.curves.new("p", "CURVE")
    c.dimensions = "2D"
    c.fill_mode = "BOTH"
    c.extrude = max(0.0001, thick / 2 - bevel)
    c.bevel_depth = bevel
    c.bevel_resolution = seg
    c.offset = -bevel
    for loop in [outer, *holes]:
        s = c.splines.new("POLY")
        s.points.add(len(loop) - 1)
        for p, v in zip(s.points, loop):
            p.co = (v[0], v[1], 0, 1)
        s.use_cyclic_u = True
    return to_mesh(bpy.data.objects.new("plate", c), m)


def to_mesh(o, m):
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    n = bpy.data.objects.new(o.name, me)
    n.matrix_world = o.matrix_world
    bpy.data.objects.remove(o)
    link(n, m)
    return sharp(n)


def ring(outer, inner, depth, m, bevel=0.003):
    return plate(outer, [inner], depth, m, bevel)


def upright(o, y=0):
    """Turns a plate drawn in XY to stand in XZ at depth y."""
    o.matrix_world = Matrix.Translation((0, y, 0)) @ Matrix.Rotation(math.pi / 2, 4, "X") @ o.matrix_world
    return o


def side(o, x=0):
    """Turns a plate drawn in (Y, Z) to stand in the YZ plane at x."""
    r = Matrix(((0, 0, 1, x), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    o.matrix_world = r @ o.matrix_world
    return o


def bake_mods(objs):
    g = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(g), preserve_all_data_layers=True, depsgraph=g)
        o.modifiers.clear()
        o.data = me


def join(objs, name):
    bake_mods(objs)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.name = name
    return o


def export(path, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_apply=False,
        export_texcoords=True, export_normals=True, export_materials="EXPORT",
        export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_yup=True,
    )

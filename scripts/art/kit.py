"""Shared Blender helpers for the terminal's rendered artwork."""

import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector


def reset(samples, width, height, transparent):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("METAL", "OPTIX", "CUDA", "HIP", "ONEAPI"):
        try:
            prefs.compute_device_type = backend
        except TypeError:
            continue
        prefs.get_devices()
        for device in prefs.devices:
            device.use = device.type != "CPU"
        scene.cycles.device = "GPU"
        break
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 88
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    # Film-like response: lights roll off instead of clipping to a flat, plastic colour.
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    scene.world = world
    return scene


def sky(color, strength):
    node = bpy.context.scene.world.node_tree.nodes["Background"]
    node.inputs["Color"].default_value = (*linear(color), 1)
    node.inputs["Strength"].default_value = strength


def linear(value):
    """#rrggbb to scene-linear."""
    out = []
    for i in (1, 3, 5):
        c = int(value[i : i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out


def surface(name, color, rough=0.55, metal=0.0, wear=0.0, grain=0.25, edge=0.004, dirt=0.6):
    """A used surface: uneven gloss, rubbed edges and dust in the corners.

    wear   how bright the rubbed edges get, 0 for none
    grain  how much gloss and tone vary across the surface
    edge   width of a rubbed edge in metres
    dirt   how much enclosed corners darken
    """
    found = bpy.data.materials.get(name)
    if found:
        return found
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    link = tree.links.new
    shader = tree.nodes["Principled BSDF"]
    shader.inputs["Metallic"].default_value = metal

    def node(kind, **values):
        n = tree.nodes.new(kind)
        for key, value in values.items():
            n.inputs[key.replace("_", " ")].default_value = value
        return n

    def math_node(operation, a, b):
        n = tree.nodes.new("ShaderNodeMath")
        n.operation = operation
        n.use_clamp = operation != "MULTIPLY"
        for i, value in enumerate((a, b)):
            if isinstance(value, (int, float)):
                n.inputs[i].default_value = value
            else:
                link(value, n.inputs[i])
        return n.outputs[0]

    def span(source, low, high, to_low, to_high):
        n = node("ShaderNodeMapRange", From_Min=low, From_Max=high, To_Min=to_low, To_Max=to_high)
        link(source, n.inputs["Value"])
        return n.outputs["Result"]

    place = tree.nodes.new("ShaderNodeNewGeometry")
    scale = 0.02 / edge
    broad = node("ShaderNodeTexNoise", Scale=1.1 * scale, Detail=8.0, Roughness=0.62)
    fine = node("ShaderNodeTexNoise", Scale=9.0 * scale, Detail=5.0, Roughness=0.7)
    for n in (broad, fine):
        link(place.outputs["Position"], n.inputs["Vector"])
    blotch = span(broad.outputs[0], 0.35, 0.65, 0.0, 1.0)
    speck = span(fine.outputs[0], 0.38, 0.62, 0.0, 1.0)

    # A rounded normal differs from the real one only near an edge.
    bevel = tree.nodes.new("ShaderNodeBevel")
    bevel.samples = 6
    bevel.inputs["Radius"].default_value = edge
    dot = tree.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    link(bevel.outputs[0], dot.inputs[0])
    link(place.outputs["Normal"], dot.inputs[1])
    rim = span(dot.outputs["Value"], 0.985, 0.86, 0.0, 1.0)
    rub = math_node("MULTIPLY", rim, math_node("MULTIPLY", span(speck, 0.25, 0.8, 0.15, 1.0), wear))

    corner = node("ShaderNodeAmbientOcclusion", Distance=edge * 9)
    corner.samples = 6
    shade = span(corner.outputs["AO"], 0.15, 0.9, 1 - dirt, 1.0)
    tone = math_node("MULTIPLY", shade, span(blotch, 0, 1, 1 - grain * 0.5, 1 + grain * 0.35))

    tint = tree.nodes.new("ShaderNodeVectorMath")
    tint.operation = "SCALE"
    tint.inputs[0].default_value = linear(color)
    link(tone, tint.inputs["Scale"])
    mix = tree.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    link(rub, mix.inputs[0])
    link(tint.outputs["Vector"], mix.inputs[6])
    mix.inputs[7].default_value = (0.42, 0.43, 0.45, 1)
    link(mix.outputs[2], shader.inputs["Base Color"])

    gloss = math_node("ADD", span(speck, 0, 1, -grain * 0.18, grain * 0.18), rough)
    link(math_node("ADD", gloss, span(blotch, 0, 1, -grain * 0.2, grain * 0.2)),
         shader.inputs["Roughness"])  # fmt: skip
    bump = tree.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = edge * 0.25
    link(fine.outputs[0], bump.inputs["Height"])
    link(bump.outputs[0], shader.inputs["Normal"])
    return mat


def light(name, color, power, seen=2.2):
    """A lamp strip: `seen` is its own brightness, `power` is what it throws on its surroundings."""
    found = bpy.data.materials.get(name)
    if found:
        return found
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.remove(tree.nodes["Principled BSDF"])
    glow = tree.nodes.new("ShaderNodeEmission")
    glow.inputs["Color"].default_value = (*linear(color), 1)
    path = tree.nodes.new("ShaderNodeLightPath")
    level = tree.nodes.new("ShaderNodeMix")
    level.inputs[2].default_value = power
    level.inputs[3].default_value = seen
    tree.links.new(path.outputs["Is Camera Ray"], level.inputs[0])
    tree.links.new(level.outputs[0], glow.inputs["Strength"])
    tree.links.new(glow.outputs[0], tree.nodes["Material Output"].inputs["Surface"])
    return mat


def add(name, bm, mat, bevel=0.0, segments=2, smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    mesh.materials.append(mat)
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(28)
        mod.harden_normals = False
    return obj


def loft(name, lower, upper, z0, z1, mat, bevel=0.0):
    """Solid between two outlines with the same number of corners: walls, decks and ramps."""
    bm = bmesh.new()
    a = [bm.verts.new((x, y, z0)) for x, y in lower]
    b = [bm.verts.new((x, y, z1)) for x, y in upper]
    bm.faces.new(b)
    bm.faces.new(a[::-1])
    for i in range(len(a)):
        j = (i + 1) % len(a)
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return add(name, bm, mat, bevel)


def prism(name, outline, z0, z1, mat, bevel=0.0):
    return loft(name, outline, outline, z0, z1, mat, bevel)


def box(name, size, at, mat, bevel=0.0, turn=(0, 0, 0), segments=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    obj = add(name, bm, mat, bevel, segments)
    obj.location = at
    obj.rotation_euler = [math.radians(a) for a in turn]
    return obj


def rod(name, radius, depth, at, mat, axis="Z", bevel=0.0, sides=40, taper=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        segments=sides,
        radius1=radius,
        radius2=radius if taper is None else taper,
        depth=depth,
    )
    if axis == "X":
        bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi / 2, 3, "Y"), verts=bm.verts)
    if axis == "Y":
        bmesh.ops.rotate(bm, matrix=Matrix.Rotation(-math.pi / 2, 3, "X"), verts=bm.verts)
    obj = add(name, bm, mat, bevel, 2, sides > 12)
    if sides > 12:
        obj.modifiers.new("edges", "EDGE_SPLIT").split_angle = math.radians(35)
    obj.location = at
    return obj


def lamp(name, kind, at, toward, power, color, size=1.0):
    data = bpy.data.lights.new(name, kind)
    data.energy = power
    data.color = linear(color)
    if kind == "AREA":
        data.shape = "DISK"
        data.size = size
    if kind == "SUN":
        data.angle = math.radians(size)
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = at
    obj.rotation_euler = (Vector(toward) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    return obj


def cable(points, radius, mat):
    """A hose or wire through the given points."""
    curve = bpy.data.curves.new("cable", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 4
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for knot, point in zip(spline.bezier_points, points):
        knot.co = point
        knot.handle_left_type = knot.handle_right_type = "AUTO"
    curve.materials.append(mat)
    obj = bpy.data.objects.new("cable", curve)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def camera(at, toward, scale=None, lens=85.0):
    data = bpy.data.cameras.new("camera")
    if scale:
        data.type = "ORTHO"
        data.ortho_scale = scale
    else:
        data.lens = lens
    obj = bpy.data.objects.new("camera", data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = at
    obj.rotation_euler = (Vector(toward) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = obj
    return obj


def render(path, crop=False):
    """Writes the picture. `crop` trims the transparent border, so every subject fills its frame."""
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    if not crop:
        return
    image = bpy.data.images.load(str(path))
    width, height = image.size
    pixels = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(height, width, 4)
    rows = np.flatnonzero(pixels[..., 3].max(axis=1) > 0.02)
    cols = np.flatnonzero(pixels[..., 3].max(axis=0) > 0.02)
    part = pixels[rows[0] : rows[-1] + 1, cols[0] : cols[-1] + 1]
    trimmed = bpy.data.images.new("trimmed", part.shape[1], part.shape[0], alpha=True)
    trimmed.alpha_mode = image.alpha_mode
    trimmed.pixels.foreach_set(part.ravel())
    trimmed.file_format = "WEBP"
    trimmed.save(filepath=str(path), quality=88)

"""
Everything to eat and drink on the site, modelled and photographed here. No picture is from
somebody else.

    node art/paper.mjs
    blender --background --disable-autoexec --python-exit-code 1 --python art/food.py -- <out> [names] [size] [samples]

Sizes are in units of about ten centimetres.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector, noise

args = sys.argv[sys.argv.index("--") + 1 :]
OUT = os.path.abspath(args[0])
WANTED = args[1].split(",") if len(args) > 1 and args[1] != "all" else []
SIZE = int(args[2]) if len(args) > 2 else 1000
SAMPLES = int(args[3]) if len(args) > 3 else 200
PAPER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "paper")
TAU = math.tau
scene = bpy.context.scene


# ---------- materials ----------


def material(name, colour=(0.8, 0.8, 0.8), rough=0.5, **more):
    found = bpy.data.materials.get(name)
    if found:
        return found
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    shader = made.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*colour, 1)
    shader.inputs["Roughness"].default_value = rough
    for key, value in more.items():
        shader.inputs[key.replace("_", " ")].default_value = value
    return made


def hexed(text):
    """#rrggbb as the linear numbers that Blender wants."""
    parts = [int(text[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)


def printed(name, rough=0.42, coat=0.25):
    """Paper with one of the prints on it."""
    key = f"paper {name}"
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    made = material(key, rough=rough, Coat_Weight=coat, Coat_Roughness=0.25)
    tree = made.node_tree
    image = tree.nodes.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(os.path.join(PAPER, f"{name}.png"))
    tree.links.new(image.outputs["Color"], tree.nodes["Principled BSDF"].inputs["Base Color"])
    return made


def ramp(tree, source, stops):
    node = tree.nodes.new("ShaderNodeValToRGB")
    while len(node.color_ramp.elements) < len(stops):
        node.color_ramp.elements.new(0.5)
    for element, (at, colour) in zip(node.color_ramp.elements, stops):
        element.position = at
        element.color = (*hexed(colour), 1)
    tree.links.new(source, node.inputs["Fac"])
    return node.outputs["Color"]


def popcorn_skin(kind):
    """White where it is puffed up, golden in the folds, brown where the shell still sticks."""
    key = f"popcorn {kind}"
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    caramel = kind == "caramel"
    made = material(key, rough=0.28 if caramel else 0.62)
    tree = made.node_tree
    shader = tree.nodes["Principled BSDF"]
    shader.inputs["Subsurface Weight"].default_value = 0.25 if caramel else 0.45
    shader.inputs["Subsurface Radius"].default_value = (0.12, 0.07, 0.03)
    shader.inputs["Subsurface Scale"].default_value = 0.35
    if caramel:
        shader.inputs["Coat Weight"].default_value = 0.7
        shader.inputs["Coat Roughness"].default_value = 0.12
    fold = tree.nodes.new("ShaderNodeAttribute")
    fold.attribute_name = "fold"
    colours = (
        [(0.0, "#7a3308"), (0.35, "#c46a17"), (0.75, "#eda844"), (1.0, "#f7cf7f")]
        if caramel
        else [(0.0, "#8a4a10"), (0.14, "#e0a13a"), (0.42, "#f8dc96"), (0.75, "#fff5df")]
    )
    tree.links.new(ramp(tree, fold.outputs["Fac"], colours), shader.inputs["Base Color"])
    grain = tree.nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 30
    bump = tree.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.18
    bump.inputs["Distance"].default_value = 0.02
    tree.links.new(grain.outputs["Fac"], bump.inputs["Height"])
    tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return made


def baked(name, stops, scale=9, rough=0.55, bump=0.5):
    """Something from the oven or the pan: a few shades of brown."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    made = material(name, rough=rough, Subsurface_Weight=0.12, Subsurface_Scale=0.1)
    tree = made.node_tree
    shader = tree.nodes["Principled BSDF"]
    spots = tree.nodes.new("ShaderNodeTexNoise")
    spots.inputs["Scale"].default_value = scale
    spots.inputs["Detail"].default_value = 8
    spots.inputs["Roughness"].default_value = 0.7
    place = tree.nodes.new("ShaderNodeTexCoord")
    tree.links.new(place.outputs["Object"], spots.inputs["Vector"])
    tree.links.new(ramp(tree, spots.outputs["Fac"], stops), shader.inputs["Base Color"])
    height = tree.nodes.new("ShaderNodeBump")
    height.inputs["Strength"].default_value = bump
    height.inputs["Distance"].default_value = 0.03
    tree.links.new(spots.outputs["Fac"], height.inputs["Height"])
    tree.links.new(height.outputs["Normal"], shader.inputs["Normal"])
    return made


# ---------- shapes ----------


def link(mesh, name, skin, smooth=True):
    made = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(made)
    if skin:
        mesh.materials.append(skin)
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    return made


def lathe(name, profile, skin, steps=128, closed=False):
    """Turns a line of (radius, height) around the middle. The print goes around the outside."""
    mesh = bmesh.new()
    uv = mesh.loops.layers.uv.new()
    length = [0.0]
    for (r0, z0), (r1, z1) in zip(profile, profile[1:]):
        length.append(length[-1] + math.hypot(r1 - r0, z1 - z0))
    rings = [
        [mesh.verts.new((r * math.cos(TAU * i / steps), r * math.sin(TAU * i / steps), z)) for i in range(steps)]
        for r, z in profile
    ]
    for j in range(len(profile) - 1):
        for i in range(steps):
            k = (i + 1) % steps
            face = mesh.faces.new((rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]))
            for loop, (u, v) in zip(face.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                loop[uv].uv = (u / steps, length[v] / length[-1])
    if closed:
        mesh.faces.new(reversed(rings[0]))
        mesh.faces.new(rings[-1])
    mesh.normal_update()
    data = bpy.data.meshes.new(name)
    mesh.to_mesh(data)
    mesh.free()
    return link(data, name, skin)


def evaluated(made):
    """The mesh of an object with its modifiers, and the object gone."""
    data = bpy.data.meshes.new_from_object(made.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(made)
    return data


def rounded_box(name, size, radius, skin, segments=5):
    mesh = bmesh.new()
    bmesh.ops.create_cube(mesh, size=1)
    for vert in mesh.verts:
        vert.co = Vector(a * b for a, b in zip(vert.co, size))
    bmesh.ops.bevel(mesh, geom=mesh.edges[:], offset=radius, segments=segments, profile=0.5, affect="EDGES")
    data = bpy.data.meshes.new(name)
    mesh.to_mesh(data)
    mesh.free()
    return link(data, name, skin)


def flake(seed):
    """One popcorn: a few puffs around a shell, melted together, with folds between them."""
    dice = random.Random(seed)
    mesh = bmesh.new()
    balls = [(Vector((0, 0, 0)), 0.42)]
    for i in range(dice.randint(5, 7)):
        angle = i * 2.4 + dice.uniform(-0.4, 0.4)
        rise = dice.uniform(-0.25, 0.95)
        way = Vector((math.cos(angle) * math.cos(rise), math.sin(angle) * math.cos(rise), math.sin(rise)))
        size = dice.uniform(0.27, 0.44)
        middle = way * dice.uniform(0.42, 0.66)
        balls.append((middle, size))
        for _ in range(dice.randint(1, 3)):
            turn = Vector((dice.gauss(0, 1), dice.gauss(0, 1), dice.gauss(0, 1))).normalized()
            balls.append((middle + (turn + way * 0.6).normalized() * size * 0.75, size * dice.uniform(0.45, 0.7)))
    for middle, size in balls:
        bmesh.ops.create_icosphere(mesh, subdivisions=3, radius=size, matrix=Matrix.Translation(middle))
    data = bpy.data.meshes.new("puffs")
    mesh.to_mesh(data)
    mesh.free()
    puffs = link(data, "puffs", None)
    melt = puffs.modifiers.new("melt", "REMESH")
    melt.mode = "VOXEL"
    melt.voxel_size = 0.032
    soft = puffs.modifiers.new("soft", "SMOOTH")
    soft.factor = 0.6
    soft.iterations = 4
    data = evaluated(puffs)
    shell = Vector((0, 0, -0.35))
    folds = data.attributes.new("fold", "FLOAT", "POINT")
    values = []
    offset = Vector((seed * 3.1, seed * 1.7, 0))
    for vert in data.vertices:
        # Far from the middle it is puffed up and white.
        out = min(1.0, max(0.0, (vert.co.length - 0.42) / 0.42))
        burnt = max(0.0, 1 - (vert.co - shell).length / 0.36)
        values.append(max(0.0, out * 0.9 + 0.12 + noise.noise(vert.co * 4 + offset) * 0.18 - burnt * 1.3))
    for vert, normal in zip(data.vertices, [v.normal.copy() for v in data.vertices]):
        wrinkle = noise.noise(vert.co * 3.2 + offset) * 0.07 + noise.noise(vert.co * 8 + offset) * 0.025
        vert.co += normal * wrinkle
    folds.data.foreach_set("value", values)
    data.update()
    return data


flakes = []


def popcorn(kind, place, scale, dice):
    if not flakes:
        flakes.extend(flake(seed) for seed in range(9))
    data = dice.choice(flakes).copy()
    data.materials.clear()
    made = link(data, "popcorn", popcorn_skin(kind))
    made.location = place
    made.rotation_euler = Euler([dice.uniform(0, TAU) for _ in range(3)])
    made.scale = [scale * dice.uniform(0.85, 1.18)] * 3
    return made


def on_floor(made, floor=0.0):
    """Puts something down so that it touches the floor."""
    bpy.context.view_layer.update()
    low = min((made.matrix_world @ vert.co).z for vert in made.data.vertices)
    made.location.z += floor - low


def scatter(kind, spots, dice, scale=0.15):
    for x, y in spots:
        on_floor(popcorn(kind, (x, y, 0), scale, dice))


def bucket(at, kind="salt", scale=1.0, seed=1, turn=0.0):
    """A paper bucket, full to the top and above it."""
    dice = random.Random(seed)
    before = set(scene.objects)
    wall = [(0.74, 0.0), (1.0, 1.72)]
    lathe("bucket", wall, printed("bucket"))
    lathe("inside", [(0.985, 1.72), (0.72, 0.02)], material("white paper", hexed("#f3e7d4"), 0.7))
    lathe("bottom", [(0.0001, 0.02), (0.74, 0.0)], material("white paper"))
    lip = [(1.0 + 0.028 * math.cos(a), 1.72 + 0.028 * math.sin(a)) for a in [TAU * i / 12 for i in range(13)]]
    lathe("lip", lip, material("white paper"))
    for layer, count in ((0.0, 110), (0.5, 120), (1.0, 130)):
        for i in range(count):
            # Sunflower order fills a circle evenly.
            r = math.sqrt((i + 0.5) / count) * (0.97 - 0.07 * layer)
            angle = i * 2.39996 + layer * 1.3
            dome = (1 - r * r) * 0.48 + 0.02
            place = (r * math.cos(angle) + dice.uniform(-0.03, 0.03), r * math.sin(angle) + dice.uniform(-0.03, 0.03))
            popcorn(kind, (*place, 1.66 + dome - layer * 0.16 + dice.uniform(-0.03, 0.05)), 0.155, dice)
    for _ in range(7):
        angle = dice.uniform(0, TAU)
        r = dice.uniform(0.1, 0.6)
        popcorn(kind, (r * math.cos(angle), r * math.sin(angle), 1.72 + (1 - r * r) * 0.5 + 0.1), 0.155, dice)
    return group(before, at, scale, turn)


def group(before, at, scale=1.0, turn=0.0):
    """Moves everything that was added since `before` as one thing."""
    parent = bpy.data.objects.new("group", None)
    scene.collection.objects.link(parent)
    for made in set(scene.objects) - before - {parent}:
        if made.parent is None:
            made.parent = parent
    parent.location = at if len(at) == 3 else (*at, 0)
    parent.scale = [scale] * 3
    parent.rotation_euler.z = turn
    return parent


def straw(height, lean=(0.1, 0.05), skin=None):
    made = lathe("straw", [(0.05, 0), (0.05, height), (0.042, height), (0.042, 0)], skin or printed("straw", 0.35), 32)
    made.rotation_euler = (lean[1], lean[0], 0)
    return made


def cup(at, scale=1.0, turn=0.0):
    """Something cold with a lid and a straw."""
    before = set(scene.objects)
    lathe("cup", [(0.47, 0), (0.66, 1.62)], printed("cup"))
    lathe("cup bottom", [(0.0001, 0.01), (0.47, 0)], material("white paper", hexed("#f3e7d4"), 0.7))
    plastic = material("lid", hexed("#fff2e2"), 0.22, Transmission_Weight=0.35, Coat_Weight=0.5)
    lid = [
        (0.665, 1.57), (0.7, 1.58), (0.705, 1.66), (0.69, 1.69), (0.66, 1.695), (0.635, 1.68),
        (0.625, 1.75), (0.6, 1.775), (0.5, 1.78), (0.48, 1.755), (0.1, 1.75), (0.085, 1.765), (0.06, 1.765), (0.055, 1.74),
    ]
    lathe("lid", lid, plastic)
    made = straw(1.5, (0.12, 0.0))
    made.location = (-0.09, 0, 1.2)
    return group(before, at, scale, turn)


def tea(at, scale=1.0):
    """Ceylon tea over ice, in a clear cup."""
    before = set(scene.objects)
    clear = material("clear", (1, 1, 1), 0.02, Transmission_Weight=1.0, IOR=1.06, Coat_Weight=1.0, Coat_Roughness=0.03)
    # Behind a real glass the photographer hides a white card. Here the tea glows a little itself.
    amber = material("tea", hexed("#c9661a"), 0.05, Transmission_Weight=0.35, IOR=1.15, Emission_Color=(*hexed("#a83a06"), 1), Emission_Strength=0.22)
    ice = material("ice", (0.97, 0.985, 1), 0.06, Transmission_Weight=1.0, IOR=1.3)
    lathe("glass", [(0.0001, 0), (0.46, 0), (0.5, 0.05), (0.68, 1.75), (0.7, 1.76), (0.66, 1.75), (0.48, 0.07), (0.0001, 0.06)], clear)
    lathe("drink", [(0.0001, 0.075), (0.462, 0.08), (0.615, 1.5), (0.0001, 1.5)], amber)
    dice = random.Random(4)
    for i in range(11):
        angle = i * 2.4
        r = 0.12 + 0.26 * ((i * 0.618) % 1)
        cube = rounded_box("ice", (0.3, 0.28, 0.26), 0.05, ice)
        cube.location = (r * math.cos(angle), r * math.sin(angle), 1.5 - (i % 4) * 0.27 + 0.04)
        cube.rotation_euler = [dice.uniform(0, TAU) for _ in range(3)]
    slice_ = lathe("lemon", [(0.0001, 0.035), (0.3, 0.035), (0.31, 0.02), (0.31, -0.02), (0.3, -0.035), (0.0001, -0.035)], None, 64)
    skin = printed("lemon", 0.25, 0.6)
    slice_.data.materials.append(skin)
    layer = slice_.data.uv_layers[0]
    for loop in slice_.data.loops:
        co = slice_.data.vertices[loop.vertex_index].co
        layer.data[loop.index].uv = (0.5 + co.x / 0.63, 0.5 + co.y / 0.63)
    slice_.rotation_euler = (math.radians(82), 0, math.radians(24))
    slice_.location = (0.5, -0.36, 1.78)
    made = straw(2.0, (0.13, -0.04), material("dark straw", hexed("#2a1230"), 0.3))
    made.location = (-0.14, 0.05, 0.3)
    return group(before, at, scale)


def tray(width, depth, height, lean=0.14):
    """A shallow paper tray with sloping sides."""
    mesh = bmesh.new()
    uv = mesh.loops.layers.uv.new()
    ring = lambda w, d, z: [mesh.verts.new((sx * w / 2, sy * d / 2, z)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    low, high = ring(width - lean * 2, depth - lean * 2, 0), ring(width, depth, height)
    mesh.faces.new(low)
    for i in range(4):
        k = (i + 1) % 4
        face = mesh.faces.new((low[i], low[k], high[k], high[i]))
        part = (width if i % 2 == 0 else depth) / 4
        for loop, at in zip(face.loops, ((0, 0), (part, 0), (part, 1), (0, 1))):
            loop[uv].uv = at
    data = bpy.data.meshes.new("tray")
    mesh.to_mesh(data)
    mesh.free()
    made = link(data, "tray", printed("tray"), smooth=False)
    thick = made.modifiers.new("thick", "SOLIDIFY")
    thick.thickness = 0.025
    thick.offset = 1
    edge = made.modifiers.new("edge", "BEVEL")
    edge.width = 0.03
    edge.segments = 3
    return made


def dip(at, colour, rough=0.12):
    """A small cup with a sauce."""
    lathe("dip", [(0.0001, 0.01), (0.24, 0), (0.32, 0.3), (0.335, 0.3), (0.325, 0.29), (0.25, 0.03)], material("dip cup", hexed("#1d1420"), 0.35), 64).location = at
    wave = [(0.0001, 0.265), (0.05, 0.27), (0.1, 0.25), (0.17, 0.262), (0.25, 0.25), (0.305, 0.262)]
    sauce = lathe("sauce", wave, material(f"sauce {colour}", hexed(colour), rough, Subsurface_Weight=0.3, Subsurface_Scale=0.1, Coat_Weight=0.6), 64)
    sauce.location = at


def roll(at, turn, seed, lean=0.0):
    """A Chinese roll, the one that every bakery in Sri Lanka sells: crumbs outside, fried golden."""
    mesh = bmesh.new()
    length, radius = 1.15, 0.235
    rows, steps = 260, 150
    rings = []
    for j in range(rows + 1):
        t = j / rows
        x = (t - 0.5) * length
        end = min(t, 1 - t) * length
        r = radius * (1 if end > 0.13 else math.sqrt(max(0.0, 1 - ((0.13 - end) / 0.13) ** 2)) * 0.35 + 0.65 if end > 0.001 else 0.62)
        rings.append([(x, r * math.cos(TAU * i / steps), r * math.sin(TAU * i / steps)) for i in range(steps)])
    verts = [[mesh.verts.new(co) for co in ring] for ring in rings]
    for j in range(rows):
        for i in range(steps):
            k = (i + 1) % steps
            mesh.faces.new((verts[j][i], verts[j][k], verts[j + 1][k], verts[j + 1][i]))
    mesh.faces.new(verts[0])
    mesh.faces.new(reversed(verts[-1]))
    mesh.normal_update()
    offset = Vector((seed * 5.3, seed * 2.1, 0))
    for vert in mesh.verts:
        co = vert.co + offset
        crumb = noise.voronoi(co * 17)[0]
        lump = noise.noise(co * 2.4) * 0.03
        vert.co += vert.normal * (lump + max(0.0, 0.55 - crumb[0]) * 0.055 + noise.noise(co * 42) * 0.008)
    data = bpy.data.meshes.new("roll")
    mesh.to_mesh(data)
    mesh.free()
    golden = [(0.3, "#6e2f08"), (0.45, "#b3611a"), (0.58, "#dc8f31"), (0.75, "#f0b862")]
    made = link(data, "roll", baked("crumbs", golden, 7, 0.5, 0.6))
    made.location = at
    made.rotation_euler = (seed, lean, turn)
    return made


def chip(at, turn, seed, size=0.52):
    """A tortilla chip: a round triangle that the hot oil has bent."""
    dice = random.Random(seed)
    mesh = bmesh.new()
    steps = 30
    grid = {}
    corners = [Vector((math.cos(a), math.sin(a), 0)) for a in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6)]
    bend = dice.uniform(0.16, 0.34)
    way = dice.uniform(0, TAU)
    offset = Vector((seed * 2.7, seed * 1.3, 0))
    for i in range(steps + 1):
        for j in range(steps + 1 - i):
            a, b = i / steps, j / steps
            flat = corners[0] * a + corners[1] * b + corners[2] * (1 - a - b)
            # Corners are round.
            far = flat.length
            flat *= 1 - 0.2 * max(0, far - 0.55) ** 1.4 / 0.45**1.4
            along = flat.x * math.cos(way) + flat.y * math.sin(way)
            z = along * along * bend + noise.noise(flat * 3 + offset) * 0.05 + noise.noise(flat * 9 + offset) * 0.016
            grid[i, j] = mesh.verts.new((flat.x * size, flat.y * size, z * size * 1.3))
    for i in range(steps):
        for j in range(steps - i):
            mesh.faces.new((grid[i, j], grid[i + 1, j], grid[i, j + 1]))
            if j < steps - i - 1:
                mesh.faces.new((grid[i + 1, j], grid[i + 1, j + 1], grid[i, j + 1]))
    data = bpy.data.meshes.new("chip")
    mesh.to_mesh(data)
    mesh.free()
    corn = [(0.28, "#a85f16"), (0.42, "#e0a032"), (0.6, "#f2c25a"), (0.8, "#f9dc92")]
    made = link(data, "chip", baked("corn", corn, 6, 0.5, 0.35))
    thick = made.modifiers.new("thick", "SOLIDIFY")
    thick.thickness = 0.024
    made.location = at
    made.rotation_euler = turn
    return made


def ticket(at, turn, scale=1.0, bend=0.16):
    """A paper ticket with round bites at both ends of the line to tear."""
    wide, high = 1.6, 0.72
    mesh = bmesh.new()
    uv = mesh.loops.layers.uv.new()
    nx, ny = 160, 72
    tear = 1152 / 1600 * wide - wide / 2
    grid = {}
    for i in range(nx + 1):
        for j in range(ny + 1):
            x, y = (i / nx - 0.5) * wide, (j / ny - 0.5) * high
            for side in (-1, 1):
                if math.hypot(x - tear, y - side * high / 2) < 0.06:
                    break
            else:
                grid[i, j] = mesh.verts.new((x, y, math.sin(x * 1.9 + 0.6) * bend))
    for i in range(nx):
        for j in range(ny):
            around = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if all(key in grid for key in around):
                face = mesh.faces.new([grid[key] for key in around])
                for loop, (a, b) in zip(face.loops, around):
                    loop[uv].uv = (a / nx, b / ny)
    data = bpy.data.meshes.new("ticket")
    mesh.to_mesh(data)
    mesh.free()
    made = link(data, "ticket", printed("ticket", 0.5, 0.15))
    thick = made.modifiers.new("thick", "SOLIDIFY")
    thick.thickness = 0.008
    made.location = at
    made.rotation_euler = [math.radians(a) for a in turn]
    made.scale = [scale] * 3
    return made


# ---------- the studio ----------


def lamp(name, at, look, size, power, colour, things=None):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "DISK"
    data.size = size
    data.energy = power
    data.color = hexed(colour)
    made = bpy.data.objects.new(name, data)
    made.location = at
    made.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(made)
    if things:
        # Light from behind would be a bright pool on the table. It only falls on the food.
        made.light_linking.receiver_collection = things


def dusk():
    """The table, and a soft glow on the wall behind it."""
    if "table" in bpy.data.materials:
        return bpy.data.materials["table"]
    made = material("table", hexed("#2d1a35"), 0.42)
    tree = made.node_tree
    shader = tree.nodes["Principled BSDF"]
    place = tree.nodes.new("ShaderNodeTexCoord")
    far = tree.nodes.new("ShaderNodeVectorMath")
    far.operation = "DISTANCE"
    far.inputs[1].default_value = (0, 7, 1.6)
    fade = tree.nodes.new("ShaderNodeMapRange")
    fade.interpolation_type = "SMOOTHERSTEP"
    fade.inputs["From Min"].default_value = 0.5
    fade.inputs["From Max"].default_value = 6.5
    fade.inputs["To Min"].default_value = 0.075
    fade.inputs["To Max"].default_value = 0.0
    tree.links.new(place.outputs["Object"], far.inputs[0])
    tree.links.new(far.outputs["Value"], fade.inputs["Value"])
    tree.links.new(fade.outputs["Result"], shader.inputs["Emission Strength"])
    shader.inputs["Emission Color"].default_value = (*hexed("#d8336b"), 1)
    return made


def studio(look, distance, rise, turn=0, lens=70, wide=False):
    """A dark table with the lights of the hall: ember from the front, rose from behind."""
    look = Vector(look)
    things = bpy.data.collections.new("things")
    for made in scene.objects:
        things.objects.link(made)
    # A floor that turns into a wall without an edge.
    bend = [(-9.0, 0.0)] + [(4 + 3 * math.sin(a), 3 - 3 * math.cos(a)) for a in [math.pi / 2 * i / 16 for i in range(17)]] + [(7.0, 14.0)]
    mesh = bmesh.new()
    rows = [[mesh.verts.new((x, y, z)) for x in (-16, 16)] for y, z in bend]
    for a, b in zip(rows, rows[1:]):
        mesh.faces.new((a[0], a[1], b[1], b[0]))
    data = bpy.data.meshes.new("table")
    mesh.to_mesh(data)
    mesh.free()
    link(data, "table", dusk())
    lamp("key", (-3.4, -4.2, 5.2), look, 2.6, 560, "#ffe6cb")
    lamp("front", (3.6, -5.5, 2.2), look, 3.4, 110, "#ffb27a")
    lamp("rim", (3.8, 3.4, 3.6), look, 1.6, 520, "#ff4f7c", things)
    lamp("edge", (-4.2, 3.0, 2.6), look, 1.4, 330, "#ff8a3d", things)
    data = bpy.data.cameras.new("camera")
    data.lens = lens
    camera = bpy.data.objects.new("camera", data)
    rise, turn = math.radians(rise), math.radians(turn)
    camera.location = look + Vector((math.sin(turn) * math.cos(rise), -math.cos(turn) * math.cos(rise), math.sin(rise))) * distance
    camera.rotation_euler = (look - camera.location).to_track_quat("-Z", "Y").to_euler()
    data.dof.use_dof = True
    data.dof.focus_distance = distance * 0.95
    data.dof.aperture_fstop = 5.6
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.render.resolution_x = SIZE * 16 // 9 if wide else SIZE
    scene.render.resolution_y = SIZE


def salted():
    bucket((0, 0), "salt", seed=1, turn=math.radians(45))
    scatter("salt", [(-1.25, -0.5), (-1.0, -0.95), (1.2, -0.65), (1.5, -0.15), (0.55, -1.15)], random.Random(3))
    studio((0, 0, 1.08), 7.3, 11)


def caramel():
    bucket((0, 0), "caramel", seed=6, turn=math.radians(45))
    scatter("caramel", [(-1.35, -0.3), (1.15, -0.8), (1.4, -0.35), (-0.7, -1.1)], random.Random(8))
    studio((0, 0, 1.08), 7.3, 11)


def cold():
    cup((0, 0), 1.0, math.radians(20))
    studio((0, 0, 1.24), 7.2, 8)


def iced():
    tea((0, 0))
    studio((0.05, 0, 1.12), 6.5, 9)


def rolls():
    tray(2.5, 1.5, 0.42)
    for i, (x, y, z, turn) in enumerate([(-0.55, -0.3, 0.27, 0.12), (-0.5, 0.25, 0.27, -0.06), (-0.52, 0.0, 0.66, 0.05), (0.34, 0.32, 0.27, 1.2)]):
        roll((x, y, z), turn, i + 1, 0.05 if z > 0.5 else 0.0)
    dip((0.72, -0.28, 0.03), "#a3140c")
    studio((0, 0, 0.36), 6.4, 27, -14)


def nachos():
    tray(2.5, 1.8, 0.42)
    dice = random.Random(12)
    for i in range(52):
        layer = i / 52
        x, y = dice.uniform(-0.82, 0.3), dice.uniform(-0.42, 0.45)
        chip(
            (x, y, 0.2 + layer * 0.6),
            (dice.uniform(-0.55, 0.55), dice.uniform(-0.5, 0.5), dice.uniform(0, TAU)),
            i,
            dice.uniform(0.42, 0.54),
        )
    dip((0.78, -0.3, 0.05), "#ffae0a", 0.18)
    chip((0.9, 0.02, 0.5), (1.25, 0.1, 0.15), 77, 0.4)
    studio((0, 0, 0.38), 6.5, 27, -14)


def together():
    bucket((-0.1, 0.35), "salt", 1.0, 1, math.radians(45))
    cup((-1.55, -0.25), 0.92, math.radians(20))
    cup((1.5, -0.35), 0.92, math.radians(70))
    scatter("salt", [(-0.55, -1.05), (0.25, -1.2), (0.75, -0.9)], random.Random(5))
    studio((0, 0, 1.04), 9.4, 10)


def offer_tickets():
    ticket((0.6, 0.1, 0.92), (74, 6, 14), 1.25)
    ticket((1.5, 0.75, 1.05), (80, -9, -10), 1.25)
    scatter("salt", [(-0.4, -0.6), (0.15, -0.95), (2.3, -0.5), (2.75, 0.2), (1.3, -1.0), (-0.9, 0.2), (3.1, -0.9)], random.Random(21), 0.17)
    studio((0.1, 0, 0.9), 9.4, 9, 0, 70, True)


def offer_family():
    bucket((1.5, 0.3), "salt", 1.0, 1, math.radians(45))
    bucket((2.9, 1.3), "caramel", 0.86, 6, math.radians(45))
    cup((0.05, 0.2), 0.95, math.radians(20))
    cup((-0.9, 1.1), 0.9, math.radians(60))
    scatter("salt", [(0.75, -0.85), (1.4, -1.05), (2.5, -0.7), (-0.2, -0.9)], random.Random(5))
    studio((0.62, 0, 1.08), 11.9, 9, 0, 70, True)


def offer_late():
    tea((0.9, 0.1))
    before = set(scene.objects)
    tray(2.5, 1.5, 0.42)
    for i, (x, y, z, turn) in enumerate([(-0.55, -0.3, 0.27, 0.12), (-0.5, 0.25, 0.27, -0.06), (-0.52, 0.0, 0.66, 0.05), (0.34, 0.32, 0.27, 1.2)]):
        roll((x, y, z), turn, i + 1)
    dip((0.72, -0.28, 0.03), "#a3140c")
    group(before, (2.75, -0.1), 0.95, math.radians(-16))
    studio((0.95, 0, 0.98), 10.6, 14, 0, 70, True)


PICTURES = {
    "popcorn": salted,
    "caramel": caramel,
    "cola": cold,
    "iced-tea": iced,
    "rolls": rolls,
    "nachos": nachos,
    "combo": together,
    "offer-tickets": offer_tickets,
    "offer-family": offer_family,
    "offer-late": offer_late,
}


def clear():
    for group_ in list(bpy.data.collections):
        bpy.data.collections.remove(group_)
    for made in list(scene.objects):
        bpy.data.objects.remove(made)
    for kind in (bpy.data.meshes, bpy.data.lights, bpy.data.cameras):
        for data in list(kind):
            if data not in flakes and not data.users:
                kind.remove(data)


def engine():
    scene.render.engine = "CYCLES"
    cards = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            cards.compute_device_type = kind
            cards.get_devices()
            for device in cards.devices:
                device.use = device.type == kind
            if any(device.use for device in cards.devices):
                scene.cycles.device = "GPU"
                break
        except TypeError:
            continue
    scene.cycles.samples = SAMPLES
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 16
    scene.cycles.transmission_bounces = 16
    scene.render.use_persistent_data = False
    world = bpy.data.worlds.new("dark")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (*hexed("#1a1020"), 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.6
    scene.world = world
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.render.image_settings.file_format = "PNG"


engine()
os.makedirs(OUT, exist_ok=True)
for name, build in PICTURES.items():
    if WANTED and name not in WANTED:
        continue
    clear()
    build()
    scene.render.filepath = os.path.join(OUT, f"{name}.png")
    bpy.ops.render.render(write_still=True)
    print("done", name, flush=True)

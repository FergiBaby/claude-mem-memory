# Builds a suburban street set and exports it as a .glb for three.js.
# Run: blender -b --python blender/set_street.py -- assets/street.glb
# The street runs along Blender's Y axis (three.js -Z goes down the street). Units: 1 = one Roblox stud-ish.
import bpy, sys, math, random

out = (sys.argv[sys.argv.index("--") + 1:] or ["assets/street.glb"])[0] if "--" in sys.argv else "assets/street.glb"
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)

_mats = {}


def mat(hex_, rough=0.55, emit=0.0, metal=0.0, coat=0.0):
    key = (hex_, rough, emit, metal, coat)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(hex_)
    h = hex_.lstrip("#")
    c = tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = c
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat   # glossy car paint
    if emit:
        b.inputs["Emission Color"].default_value = c
        b.inputs["Emission Strength"].default_value = emit
    _mats[key] = m
    return m


def box(size, center, color, bevel=0.06, rough=0.55, emit=0.0, rot=0.0, name="Box", metal=0.0, coat=0.0, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center, rotation=(0, 0, rot))
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat(color, rough, emit, metal, coat))
    if parent:
        o.parent = parent
    if bevel:
        m = o.modifiers.new("b", "BEVEL"); m.width, m.segments = bevel, 2
        bpy.ops.object.modifier_apply(modifier="b")
    return o


def prism_roof(w, d, h, center, color, overhang=0.6):
    """Gable roof: a triangular prism running along X."""
    x, y, z = center
    w2, d2 = w / 2 + overhang, d / 2 + overhang
    verts = [(-w2, -d2, 0), (w2, -d2, 0), (w2, 0, h), (-w2, 0, h), (-w2, d2, 0), (w2, d2, 0)]
    faces = [(0, 1, 2, 3), (3, 2, 5, 4), (0, 3, 4), (1, 5, 2), (0, 4, 5, 1)]
    me = bpy.data.meshes.new("roof"); me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new("Roof", me); bpy.context.collection.objects.link(o)
    o.location = (x, y, z)
    o.data.materials.append(mat(color, 0.7))
    return o


def tree(x, y, s=1.0):
    bark = mat("#6b4a2b", 0.9)
    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.45 * s, radius2=0.22 * s, depth=3.6 * s, location=(x, y, 1.8 * s))
    bpy.context.object.data.materials.append(bark); bpy.ops.object.shade_smooth()
    if random.random() < 0.3:   # pine
        for k in range(4):
            bpy.ops.mesh.primitive_cone_add(vertices=14, radius1=(1.6 - k * 0.33) * s, radius2=0.1, depth=2.2 * s, location=(x, y, (3.0 + k * 1.25) * s))
            o = bpy.context.object; o.name = "Leaf"
            o.data.materials.append(mat(random.choice(["#2f6b3a", "#356f3c"]), 0.85)); bpy.ops.object.shade_smooth()
        return
    s *= 0.72   # leafy crown is wider than a pine: keep it clear of the porch and walls
    for k in range(2):   # two branches reaching into the crown
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.14 * s, depth=1.8 * s, location=(x + (0.5 if k else -0.5) * s, y, 3.6 * s), rotation=(0, 0.6 if k else -0.6, 0))
        bpy.context.object.data.materials.append(bark)
    for dx, dy, dz, r in ((0, 0, 4.6, 1.9), (1.1, 0.4, 3.9, 1.35), (-1.0, -0.3, 4.0, 1.45), (0.3, -1.0, 5.3, 1.2), (-0.5, 0.9, 5.5, 1.15),
                          (0.9, -0.6, 5.0, 1.1), (-0.9, 0.5, 4.8, 1.2), (0.1, 0.2, 6.2, 1.0)):
        blob(x + dx * s, y + dy * s, dz * s, r * s, random.choice(["#4f9a3a", "#5aab3f", "#468c34", "#63b347"]), name="Leaf")


def blob(x, y, z, r, color, squash=1.0, name="Bush"):
    """Soft, slightly lumpy ball for leaves and bushes."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=(x, y, z))
    o = bpy.context.object
    o.name = name
    o.scale.z = squash
    for v in o.data.vertices:
        v.co *= random.uniform(0.94, 1.06)
    o.data.materials.append(mat(color, 0.85))
    bpy.ops.object.shade_smooth()
    return o


def lamp(x, y):
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.14, depth=6, location=(x, y, 3))
    bpy.context.object.data.materials.append(mat("#2b2b30", 0.5))
    box((0.3, 1.6, 0.2), (x, y + (0.7 if x < 0 else -0.7) * 0, 6.0), "#2b2b30")
    box((0.6, 0.6, 0.4), (x + (0.8 if x < 0 else -0.8), y, 5.8), "#fff1c4", emit=0.25, name="LampHead")


def car(x, y, color, name="Car"):
    bpy.ops.object.empty_add(location=(x, y, 0)); e = bpy.context.object; e.name = name
    paint = dict(rough=0.22, coat=1.0)
    parts = [box((2.3, 4.8, 0.9), (x, y, 0.85), color, bevel=0.32, **paint),                    # body
             box((2.0, 2.6, 0.85), (x, y + 0.25, 1.72), color, bevel=0.35, **paint),             # cabin
             box((2.03, 2.2, 0.55), (x, y + 0.25, 1.78), "#1f2a35", bevel=0.2, rough=0.05),      # side windows
             box((1.72, 2.66, 0.55), (x, y + 0.25, 1.78), "#1f2a35", bevel=0.2, rough=0.05)]     # windscreen + rear window
    for sy in (-1, 1):
        parts += [box((2.36, 0.3, 0.35), (x, y + sy * 2.38, 0.6), "#2b2b2e", bevel=0.1),         # bumpers
                  box((0.7, 0.05, 0.25), (x, y + sy * 2.55, 0.62), "#f4f4f4", bevel=0.02)]       # plates
        for sx in (-1, 1):
            parts.append(box((0.5, 0.1, 0.22), (x + sx * 0.75, y + sy * 2.4, 1.0), "#fff6d8" if sy < 0 else "#e0262b", bevel=0.05, emit=0.6, rough=0.1))
    parts.append(box((1.0, 0.06, 0.25), (x, y - 2.42, 0.8), "#1c1c1e", bevel=0.03))                 # grille
    for sx in (-1, 1):
        parts.append(box((0.25, 0.15, 0.15), (x + sx * 1.2, y - 0.85, 1.42), color, bevel=0.05, **paint))   # mirrors
        for dy in (-0.15, 0.95):
            parts.append(box((2.33, 0.03, 0.7), (x, y + dy, 1.0), "#151515", bevel=0))              # door lines
        parts.append(box((0.05, 0.3, 0.06), (x + sx * 1.17, y + 0.35, 1.15), "#c8c8cc", bevel=0.01, metal=1, rough=0.3))  # handles
        for dy in (-1.5, 1.5):
            bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.5, depth=0.4, location=(x + sx * 1.05, y + dy, 0.5), rotation=(0, math.pi / 2, 0))
            o = bpy.context.object; o.data.materials.append(mat("#1c1c1c", 0.85)); bpy.ops.object.shade_smooth(); parts.append(o)
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.3, depth=0.42, location=(x + sx * 1.05, y + dy, 0.5), rotation=(0, math.pi / 2, 0))
            o = bpy.context.object; o.data.materials.append(mat("#c8c8cc", 0.3, metal=1.0)); bpy.ops.object.shade_smooth(); parts.append(o)
    for o in parts:
        o.parent = e
        o.matrix_parent_inverse = e.matrix_world.inverted()
    return e


def hydrant(x, y):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.28, depth=1.1, location=(x, y, 0.77))
    o = bpy.context.object; o.data.materials.append(mat("#d62f2f", 0.4)); bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.3, location=(x, y, 1.32)); bpy.context.object.data.materials.append(mat("#d62f2f", 0.4)); bpy.ops.object.shade_smooth()
    box((0.8, 0.2, 0.2), (x, y, 1.0), "#c9c9c9", bevel=0.05, metal=1, rough=0.35)


def bin_(x, y, color):
    box((0.9, 0.9, 1.4), (x, y, 0.92), color, bevel=0.1, rough=0.5)
    box((1.0, 1.0, 0.15), (x, y, 1.68), shade(color), bevel=0.05)


def shade(hex_, k=0.8):
    h = hex_.lstrip("#")
    return "#" + "".join(f"{min(255, int(int(h[i:i + 2], 16) * k)):02x}" for i in (0, 2, 4))


def fence(x0, x1, y):
    n = int(abs(x1 - x0) / 0.6)
    for i in range(n):
        box((0.22, 0.12, 1.3), (x0 + i * 0.6 * (1 if x1 > x0 else -1), y, 0.65), "#ffffff", bevel=0.04)
    box((abs(x1 - x0), 0.1, 0.15), ((x0 + x1) / 2, y, 0.9), "#ffffff", bevel=0.02)


def s_x(side, x):
    return side * x


def house(cx, cy, side, wall, roof, door, shutter="#2f4a6b"):
    """side=+1 for the right side of the street (faces -X), -1 for the left."""
    w, d, h = 9, 7, 5.5
    box((d, w, h), (cx, cy, h / 2), wall, bevel=0.08)
    r = prism_roof(w, d, 3.2, (cx, cy, h), roof); r.rotation_euler[2] = math.pi / 2
    face = cx - side * (d / 2 + 0.06)
    box((0.12, 1.4, 2.6), (face, cy, 1.3), door, bevel=0.04)
    for wy in (-2.8, 2.8):
        for wz in (1.9, 4.1):
            box((0.1, 1.5, 1.2), (face, cy + wy, wz), "#8fb8d6", rough=0.05, metal=0.3, bevel=0.02)  # glass
            cur = random.choice(["#f4efe2", "#e8c8a0", "#c96a6a", "#9fc0e0"])
            for sy in (-0.6, 0.6):
                box((0.12, 0.3, 1.15), (face - side * 0.01, cy + wy + sy, wz), cur, bevel=0.02, rough=0.9)   # curtains
            box((0.14, 1.8, 0.15), (face, cy + wy, wz - 0.7), "#ffffff", bevel=0.02)
    box((0.7, 2.6, 0.3), (face - side * 0.5, cy, 0.15), "#c9c2b5")  # step
    for wy in (-2.8, 2.8):
        for wz in (1.9, 4.1):
            box((0.08, 1.8, 1.5), (face + side * 0.02, cy + wy, wz), "#ffffff", bevel=0.02)   # window frame
            box((0.13, 0.08, 1.2), (face - side * 0.01, cy + wy, wz), "#ffffff", bevel=0)     # mullion
            box((0.13, 1.5, 0.08), (face - side * 0.01, cy + wy, wz), "#ffffff", bevel=0)
            for sy in (-1.15, 1.15):
                box((0.12, 0.45, 1.5), (face, cy + wy + sy, wz), shutter, bevel=0.03)   # shutters
    box((0.16, 1.8, 2.9), (face + side * 0.02, cy, 1.4), "#ffffff", bevel=0.03)          # door frame
    box((0.2, 0.12, 0.12), (face - side * 0.1, cy + 0.45, 1.3), "#d4af37", bevel=0.02)  # knob
    box((1.6, 2.8, 0.18), (face - side * 0.8, cy, 3.1), roof, bevel=0.05)                 # porch roof
    for py in (-1.25, 1.25):
        box((0.18, 0.18, 3.0), (face - side * 1.45, cy + py, 1.55), "#ffffff", bevel=0.03)
    box((1.1, 0.8, 2.6), (cx + side * 1.5, cy - 2.6, h + 1.6), "#9a4a3a", bevel=0.05)    # chimney
    box((1.3, 1.0, 0.2), (cx + side * 1.5, cy - 2.6, h + 2.9), "#6e6e6e", bevel=0.03)
    box((0.4, 9.2, 0.25), (face + side * 0.05, cy, 0.12), "#8f8a80", bevel=0.02)          # foundation
    for by in (-4.0, -2.8, -1.6, 1.6, 2.8, 4.0):                                          # bushes + flowers
        b = blob(face - side * 0.75, cy + by, 0.55, 0.62, random.choice(["#3f8a35", "#4a9a3c"]), 0.8)
        for _ in range(3):
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.1,
                location=(face - side * random.uniform(0.3, 1.2), cy + by + random.uniform(-0.5, 0.5), random.uniform(0.8, 1.0)))
            bpy.context.object.data.materials.append(mat(random.choice(["#ff6b8a", "#ffd23f", "#ffffff", "#c06bff"]), 0.6))
    # front path of paving stones from the sidewalk to the steps
    for k in range(5):
        box((0.6, 1.3, 0.06), (s_x(side, 8.9) + side * k * 0.75, cy, 0.03), "#cfc8ba", bevel=0.03, rough=0.8)
    # mailbox by the sidewalk
    mx = side * 9.5
    box((0.12, 0.12, 1.2), (mx, cy - 1.6, 0.6), "#5a3d2a", bevel=0.02)
    box((0.5, 0.35, 0.35), (mx, cy - 1.6, 1.3), "#3a5f9a", bevel=0.1, rough=0.3)


# Ground, road, sidewalks
box((300, 300, 0.2), (0, 0, -0.1), "#62b04a", bevel=0, rough=0.9, name="Grass")
box((10, 300, 0.1), (0, 0, 0.02), "#3c3d44", bevel=0, rough=0.85, name="Road")
for y in range(-140, 140, 6):
    box((0.25, 3, 0.02), (0, y, 0.08), "#f3d34a", bevel=0, rough=0.6)
for s in (-1, 1):
    box((0.35, 300, 0.3), (s * 5.15, 0, 0.15), "#bdbdbd", bevel=0.04)          # curb
    box((3.2, 300, 0.22), (s * 6.9, 0, 0.11), "#bdb8ae", bevel=0, rough=0.8)    # sidewalk

def driveway(x0, y):
    box((abs(x0) - 8.5 + 3, 2.8, 0.1), ((abs(x0) + 8.5 - 3) / 2 * (1 if x0 > 0 else -1) + (1.5 if x0 > 0 else -1.5), y, 0.05), "#cfcac0", bevel=0.02, rough=0.85, name="Driveway")


walls = ["#f3e6c8", "#a8c8e8", "#c9604a", "#b7d0a6", "#f0c7a0", "#e8e8e8", "#d9b3d9"]
roofs = ["#5a5f6b", "#8a4b3a", "#3f4a5a", "#6b5a4a"]
doors = ["#7a3b2a", "#2d5a8a", "#2f6b3a", "#c0392b"]
for i, cy in enumerate(range(-90, 60, 15)):
    for s in (-1, 1):
        cx = s * 15.2   # front wall 11.7 from the road centre: a small front yard, like the references
        house(cx, cy + (4 if s > 0 else 0), s, random.choice(walls), random.choice(roofs), random.choice(doors),
              random.choice(["#2f4a6b", "#3a5a3a", "#5a2f2f", "#ffffff"]))
        tree(s * 9.8, cy + 7.5, random.uniform(0.85, 1.0))   # small front-yard tree, clear of the porch roof and walls
        fence(s * 9.0, s * 11.3, cy - 3)
        driveway(s * 19, cy + (11.5 if s > 0 else 9.5))
        if i % 2:
            car(s * 15.5, cy + (11.5 if s > 0 else 9.5), random.choice(["#e23b3b", "#2f74d0", "#ecf0f1", "#2b2b30"]))
            bin_(s * 9.2, cy + (13.2 if s > 0 else 11.2), random.choice(["#2f6b3a", "#2f4a8a"]))
        if i % 2 == 0:
            lamp(s * 8.8, cy + 2)
for y in range(-130, 130, 30):   # manholes and storm drains
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.8, depth=0.04, location=(1.8, y + 5, 0.08))
    bpy.context.object.data.materials.append(mat("#55565c", 0.6, metal=0.4))
    for sd in (-1, 1):
        box((0.3, 1.4, 0.03), (sd * 4.8, y, 0.08), "#1c1c1e", bevel=0, name="Drain")
for y in range(-120, 10, 24):   # hydrants on the left pavement and the right one away from the walking path
    hydrant(-5.7, y)
    if y < 0:
        hydrant(5.7, y + 7)
car(-1.25, 60, "#2f74d0", name="MovingCar")   # three.js drives this one down the street
cars = ["#e23b3b", "#2f74d0", "#f2c230", "#8e44ad", "#e67e22", "#ecf0f1"]
for i, cy in enumerate(range(-110, 40, 9)):   # parked along both kerbs
    car(-3.6, cy, cars[i % len(cars)])
    car(3.6, cy + 4, cars[(i + 3) % len(cars)])

bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True, export_yup=True)
print("exported", out)

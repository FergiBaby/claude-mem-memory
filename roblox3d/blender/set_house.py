# Builds the family living room (with the yellow door) and exports it as a .glb for three.js.
# Run: blender -b --python blender/set_house.py -- assets/house.glb
# Same units as the characters (an adult is about 6 tall), loaded at scale 1. Blender -Y = three.js +Z (towards camera).
# Named pieces three.js changes per scene: YellowDoor (hinged), DoorGlow, UnderGlow, WindowSky, LampShade, Wall*, Ceiling.
import bpy, sys, math, random

out = (sys.argv[sys.argv.index("--") + 1:] or ["assets/house.glb"])[0] if "--" in sys.argv else "assets/house.glb"
random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
_mats = {}


def mat(hex_, rough=0.55, emit=0.0):
    key = (hex_, rough, emit)
    if key not in _mats:
        m = bpy.data.materials.new(hex_)
        h = hex_.lstrip("#")
        c = tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = c
        b.inputs["Roughness"].default_value = rough
        if emit:
            b.inputs["Emission Color"].default_value = c
            b.inputs["Emission Strength"].default_value = emit
        _mats[key] = m
    return _mats[key]


def box(size, center, color, bevel=0.04, rough=0.55, emit=0.0, name="Box", parent=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat(color, rough, emit))
    if bevel:
        m = o.modifiers.new("b", "BEVEL"); m.width, m.segments = bevel, 2
        bpy.ops.object.modifier_apply(modifier="b")
    if parent:
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o


def cyl(r, h, center, color, verts=24, rough=0.55, emit=0.0, name="Cyl"):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=center)
    o = bpy.context.object; o.name = name
    o.data.materials.append(mat(color, rough, emit))
    bpy.ops.object.shade_smooth()
    return o


def ball(r, center, color, rough=0.8, name="Leaf"):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=center)
    o = bpy.context.object; o.name = name
    for v in o.data.vertices:
        v.co *= random.uniform(0.93, 1.07)
    o.data.materials.append(mat(color, rough))
    bpy.ops.object.shade_smooth()
    return o


WALL, TRIM, WOOD = "#c9df6e", "#f4f1e6", "#7a4a2a"
# Floor, ceiling, walls (the back wall leaves an opening for the door)
box((30, 24, 0.2), (0, -2, -0.1), "#a06c44", bevel=0, rough=0.45, name="Floor")
box((30, 24, 0.3), (0, -2, 13.15), "#fbf8ef", bevel=0, name="Ceiling")
box((13.1, 0.5, 13), (-8.45, 10.25, 6.5), WALL, bevel=0, name="WallBackL")
box((13.1, 0.5, 13), (8.45, 10.25, 6.5), WALL, bevel=0, name="WallBackR")
box((3.8, 0.5, 5.1), (0, 10.25, 10.45), WALL, bevel=0, name="WallBackTop")
box((0.5, 24, 13), (-15.25, -2, 6.5), WALL, bevel=0, name="WallL")
box((0.5, 24, 13), (15.25, -2, 6.5), WALL, bevel=0, name="WallR")
# Wainscoting, rails, skirting and crown moulding on the three walls
for (sx, sy, cx, cy) in ((30, 0.12, 0, 9.94), (0.12, 24, -14.94, -2), (0.12, 24, 14.94, -2)):
    box((sx, sy, 3.6), (cx, cy, 1.8), TRIM, bevel=0.02, name="Wainscot")
    box((sx + (0.1 if sx > 1 else 0), sy + (0.1 if sy > 1 else 0.12), 0.2), (cx, cy - (0.06 if sy < 1 else 0), 3.65), "#e2dccb", bevel=0.03, name="Rail")
    box((sx, sy + 0.1 if sy < 1 else sy, 0.45), (cx, cy, 12.75), TRIM, bevel=0.04, name="Crown")
for x in [-13, -10.5, -8, -5.5, 5.5, 8, 10.5, 13]:   # panel lines on the back wainscoting
    box((1.9, 0.06, 2.6), (x, 9.86, 1.8), "#ebe5d4", bevel=0.03, name="Panel")

# The yellow door: frame, a dark room behind it, a red glow, and the door itself hinged on its left edge
for x in (-2.05, 2.05):
    box((0.35, 0.7, 8.2), (x, 9.95, 4.1), "#e9dcb8", bevel=0.05, name="DoorFrame")
box((4.45, 0.7, 0.35), (0, 9.95, 8.1), "#e9dcb8", bevel=0.05, name="DoorFrame")
for size, c in (((0.1, 2.8, 8.0), (-1.95, 11.8, 4.0)), ((0.1, 2.8, 8.0), (1.95, 11.8, 4.0)), ((3.9, 2.8, 0.1), (0, 11.8, 8.0)),
                ((3.9, 2.8, 0.1), (0, 11.8, 0.0))):   # the dark room behind the door: open at the front
    box(size, c, "#120404", bevel=0, rough=1, name="Void")
box((3.4, 0.05, 7.4), (0, 13.0, 3.9), "#ff2a2a", bevel=0, emit=4.0, name="DoorGlow")
box((3.4, 0.4, 0.03), (0, 9.6, 0.02), "#ff2a2a", bevel=0, emit=4.0, name="UnderGlow")
bpy.ops.object.empty_add(location=(-1.8, 10.0, 0))
hinge = bpy.context.object; hinge.name = "YellowDoor"
box((3.6, 0.25, 7.8), (0, 10.0, 3.95), "#f3e7a6", bevel=0.04, name="DoorLeaf", parent=hinge)
for x, z in ((-0.8, 5.6), (0.8, 5.6), (-0.8, 2.6), (0.8, 2.6)):
    box((1.15, 0.06, 2.2 if z > 4 else 2.6), (x, 9.86, z), "#e3d38c", bevel=0.05, name="DoorPanel", parent=hinge)
cyl(0.16, 0.25, (1.4, 9.78, 3.8), "#d4af37", rough=0.3, name="Knob").parent = hinge
bpy.data.objects["Knob"].matrix_parent_inverse = hinge.matrix_world.inverted()

# Window on the left wall with curtains
box((0.1, 4.6, 4.6), (-14.95, 4.0, 6.6), "#ffffff", bevel=0.03, name="WindowFrame")
box((0.12, 4.0, 4.0), (-14.92, 4.0, 6.6), "#bfe3ff", bevel=0, emit=1.2, name="WindowSky")
box((0.16, 0.15, 4.0), (-14.88, 4.0, 6.6), "#ffffff", bevel=0, name="WindowBar")
box((0.16, 4.0, 0.15), (-14.88, 4.0, 6.6), "#ffffff", bevel=0, name="WindowBar")
box((0.25, 6.4, 0.2), (-14.75, 4.0, 9.4), "#6b4a2b", bevel=0.05, name="CurtainRod")
for y in (1.2, 6.8):
    for k in range(4):
        cyl(0.24, 6.2, (-14.65, y - 0.5 + k * 0.33, 6.2), "#c0392b", verts=12, rough=0.9, name="Curtain")

# Couch, cushions, pillows, rug, coffee table with a mug and books
SOFA, CUSH = "#3f6fb0", "#5584c4"
box((7.4, 2.6, 1.3), (-8.6, 8.2, 0.85), SOFA, bevel=0.2, name="Couch")
box((7.4, 0.9, 2.6), (-8.6, 9.25, 2.1), SOFA, bevel=0.3, name="Couch")
for x in (-12.0, -5.2):
    box((0.8, 2.6, 2.1), (x, 8.2, 1.4), SOFA, bevel=0.3, name="Couch")
for x in (-10.25, -6.95):
    box((3.2, 2.0, 0.5), (x, 7.95, 1.75), CUSH, bevel=0.2, name="Cushion")
box((1.4, 0.5, 1.2), (-11.0, 8.6, 2.5), "#f2c230", bevel=0.25, name="Pillow", rot=(0.2, 0, 0.3))
box((1.4, 0.5, 1.2), (-6.4, 8.6, 2.5), "#e8559a", bevel=0.25, name="Pillow", rot=(0.2, 0, -0.25))
for leg in ((-12.2, 7.1), (-5.0, 7.1)):
    box((0.3, 0.3, 0.25), (leg[0], leg[1], 0.12), WOOD, name="CouchLeg")
box((10, 7, 0.04), (-6.5, 3.6, 0.02), "#b5423a", bevel=0, rough=0.95, name="Rug")
box((9, 6, 0.05), (-6.5, 3.6, 0.03), "#ead9b0", bevel=0, rough=0.95, name="RugInner")
box((8, 5, 0.06), (-6.5, 3.6, 0.04), "#b5423a", bevel=0, rough=0.95, name="RugCenter")
box((4.2, 2.2, 0.25), (-8.6, 4.3, 1.45), WOOD, bevel=0.06, rough=0.35, name="Table")
for dx in (-1.8, 1.8):
    for dy in (-0.85, 0.85):
        box((0.22, 0.22, 1.35), (-8.6 + dx, 4.3 + dy, 0.67), WOOD, name="TableLeg")
cyl(0.28, 0.5, (-7.6, 4.1, 1.83), "#ffffff", rough=0.3, name="Mug")
for i, c in enumerate(("#2f74d0", "#e23b3b", "#f2c230")):
    box((1.2 - i * 0.1, 0.9, 0.18), (-9.6, 4.4, 1.67 + i * 0.18), c, bevel=0.02, name="Book", rot=(0, 0, i * 0.2))

# Floor lamp (glows warm) and a plant
cyl(0.5, 0.15, (-13.4, 8.6, 0.08), "#2b2b30", name="LampBase")
cyl(0.08, 6.0, (-13.4, 8.6, 3.0), "#2b2b30", name="LampPole")
bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=1.1, radius2=0.7, depth=1.3, location=(-13.4, 8.6, 6.4))
bpy.context.object.name = "LampShade"; bpy.context.object.data.materials.append(mat("#fff0c0", 0.6, 1.2))
cyl(0.8, 1.6, (5.6, 8.8, 0.8), "#c0703a", rough=0.7, name="Pot")
for dx, dy, dz, r in ((0, 0, 2.6, 1.0), (0.6, 0.2, 3.4, 0.8), (-0.6, -0.1, 3.3, 0.85), (0.1, -0.3, 4.1, 0.7)):
    ball(r, (5.6 + dx, 8.8 + dy, dz), random.choice(["#4f9a3a", "#5aab3f"]))

# Bookshelf on the left wall, full of books
box((1.4, 5.2, 8.4), (-14.3, -3.0, 4.2), WOOD, bevel=0.05, name="Shelf")
for k in range(5):
    z = 0.9 + k * 1.75
    box((1.2, 4.8, 0.12), (-14.1, -3.0, z), "#8a5a35", bevel=0, name="ShelfBoard")
    y = -5.1
    while y < -1.0:
        w = random.uniform(0.18, 0.35); h = random.uniform(1.0, 1.45)
        box((0.9, w, h), (-14.0, y + w / 2, z + 0.06 + h / 2), random.choice(["#c0392b", "#2f74d0", "#27ae60", "#f2c230", "#8e44ad", "#e67e22", "#ecf0f1"]),
            bevel=0.02, name="Book", rot=(random.uniform(-0.06, 0.06), 0, 0))
        y += w + 0.03

# Stairs up the right wall, with a banister
for i in range(12):
    h = 0.7 * (i + 1)
    box((4, 1.2, h), (13, -2.6 + i * 1.2 + 0.6, h / 2), "#8a5a35", bevel=0.02, rough=0.5, name="Step")
    box((4.02, 0.12, 0.12), (13, -2.6 + i * 1.2 + 0.06, h - 0.02), "#6b4428", bevel=0.02, name="Nosing")
    box((0.18, 0.18, 2.4), (11.1, -2.6 + i * 1.2 + 0.6, h + 1.2), "#ffffff", bevel=0.03, name="Baluster")
rail_len = math.hypot(12 * 1.2, 12 * 0.7)
box((0.3, rail_len, 0.25), (11.1, -2.6 + 7.2, 0.7 * 6 + 2.5), WOOD, bevel=0.06, name="Handrail", rot=(math.atan2(0.7, 1.2), 0, 0))
box((0.45, 0.45, 4.0), (11.1, -2.8, 2.0), "#ffffff", bevel=0.05, name="NewelPost")

# Pictures and a clock on the walls
for (x, z, w, h, c) in ((-8.6, 7.6, 4.0, 2.6, "#5a8fd0"), (6.5, 7.0, 2.4, 3.0, "#e07a5a"), (-3.6, 8.0, 1.6, 1.6, "#9b59b6")):
    box((w + 0.35, 0.12, h + 0.35), (x, 9.95, z), "#5a3d2a", bevel=0.04, name="Frame")
    box((w, 0.14, h), (x, 9.93, z), c, bevel=0, name="Picture")
    box((w * 0.5, 0.15, h * 0.35), (x - w * 0.15, 9.92, z - h * 0.15), "#ffffff", bevel=0, name="PictureMark")
cyl(0.9, 0.15, (4.0, 9.92, 10.3), "#ffffff", name="Clock").rotation_euler = (math.pi / 2, 0, 0)
cyl(1.0, 0.12, (4.0, 9.96, 10.3), "#2b2b30", name="ClockRim").rotation_euler = (math.pi / 2, 0, 0)
box((0.08, 0.05, 0.6), (4.0, 9.82, 10.5), "#151515", bevel=0, name="ClockHand")
box((0.45, 0.05, 0.08), (4.2, 9.82, 10.3), "#151515", bevel=0, name="ClockHand")
# Ceiling light
cyl(1.2, 0.3, (-3, 2, 12.85), "#fff6dc", rough=0.4, emit=1.0, name="CeilingLight")

bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True, export_yup=True)
print("exported", out)

# Builds a classic Roblox-style character and exports it as a .glb for three.js.
# Run: blender -b --python blender/character.py -- blender/hero.json assets/hero.glb
# Each body part's origin sits at its joint (neck, shoulder, hip) so three.js can rotate it naturally.
# The face is not modelled: three.js draws it on the head so expressions can change during a shot.
import bpy, json, sys, math

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
spec = json.load(open(args[0])) if args else {}
out = args[1] if len(args) > 1 else "assets/hero.glb"

C = {"skin": "#f5cd30", "shirt": "#d9312b", "pants": "#2d4f9e", "hair": "#2a1a12", "shoes": "#f2f2f2", **spec.get("colors", spec)}
hair_style = spec.get("hair_style", "short")   # short | bob | none
hoodie = spec.get("hoodie", True)

bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, hex_, rough=0.42):
    m = bpy.data.materials.new(name)
    h = hex_.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (r ** 2.2, g ** 2.2, b ** 2.2, 1)  # sRGB -> linear
    bsdf.inputs["Roughness"].default_value = rough  # soft plastic
    return m


M = {k: mat(k, C[k]) for k in ("skin", "shirt", "pants", "hair", "shoes")}
M["dark"] = mat("dark", "#1d1d22")
M["string"] = mat("string", "#f4f4f4")


def finish(o, material, bevel, segs=3, pivot=None, parent=None, name=None):
    o.name = name or o.name
    o.data.materials.append(material)
    if bevel:
        b = o.modifiers.new("Bevel", "BEVEL")
        b.width, b.segments = bevel, segs
        b.limit_method = "ANGLE"
        bpy.ops.object.modifier_apply(modifier="Bevel")
    bpy.ops.object.shade_smooth()
    if pivot is not None:
        bpy.context.scene.cursor.location = pivot
        bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    if parent:
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o


def block(name, size, center, material, bevel=0.07, pivot=None, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return finish(o, material, bevel, pivot=pivot, parent=parent, name=name)


root = bpy.data.objects.new("Character", None)
bpy.context.collection.objects.link(root)

# Torso and hoodie details (front is -Y in Blender, +Z in three.js)
torso = block("Torso", (2, 1, 2), (0, 0, 3), M["shirt"], pivot=(0, 0, 3), parent=root)
if hoodie:
    block("Pocket", (1.3, 0.06, 0.5), (0, -0.52, 2.45), M["shirt"], bevel=0.03, parent=torso)
    block("Hood", (1.7, 0.5, 0.45), (0, 0.42, 4.05), M["shirt"], bevel=0.18, parent=torso)
    for x in (-0.28, 0.28):
        block("String", (0.06, 0.05, 0.55), (x, -0.53, 3.6), M["string"], bevel=0.02, parent=torso)

# Classic head: a rounded cylinder
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.62, depth=1.2, location=(0, 0, 4.66))
head = finish(bpy.context.object, M["skin"], 0.22, segs=5, pivot=(0, 0, 4.0), parent=torso, name="Head")
block("Neck", (0.6, 0.6, 0.2), (0, 0, 4.03), M["skin"], bevel=0.05, parent=head)

if hair_style != "none":
    block("HairTop", (1.34, 1.34, 0.28), (0, 0.03, 5.32), M["hair"], bevel=0.2, parent=head)
    block("HairBack", (1.34, 0.3, 0.8), (0, 0.55, 4.95), M["hair"], bevel=0.2, parent=head)
    block("Fringe", (1.0, 0.2, 0.16), (0.08, -0.6, 5.22), M["hair"], bevel=0.12, parent=head)
    if spec.get("bow"):
        M["bow"] = mat("bow", spec["bow"])
        for x in (-0.28, 0.28):
            block("Bow", (0.5, 0.25, 0.42), (0.45 + x, 0.1, 5.55), M["bow"], bevel=0.1, parent=head)
        block("BowKnot", (0.22, 0.3, 0.26), (0.45, 0.1, 5.55), M["bow"], bevel=0.06, parent=head)
    if hair_style == "bob":
        for x in (-0.7, 0.7):
            block("HairSide", (0.22, 1.0, 0.85), (x, 0.12, 4.78), M["hair"], bevel=0.12, parent=head)

for side, x in (("Left", 1.5), ("Right", -1.5)):
    arm = block(f"{side}Arm", (1, 1, 1.45), (x, 0, 3.28), M["shirt"], pivot=(x, 0, 3.8), parent=torso)
    block(f"{side}Hand", (0.9, 0.9, 0.6), (x, 0, 2.3), M["skin"], bevel=0.12, parent=arm)
    leg = block(f"{side}Leg", (0.98, 1, 1.7), (x / 3, 0, 1.15), M["pants"], pivot=(x / 3, 0, 2), parent=torso)
    block(f"{side}Shoe", (1.0, 1.08, 0.32), (x / 3, -0.03, 0.16), M["shoes"], bevel=0.08, parent=leg)

bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True, export_yup=True)
print("exported", out)

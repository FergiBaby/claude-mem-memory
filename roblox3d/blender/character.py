# Builds a blocky Roblox-style character and exports it as a .glb for three.js.
# Run: blender -b --python blender/character.py -- character.json assets/hero.glb
# Each body part's origin sits at its joint (neck, shoulder, hip) so three.js can rotate it naturally.
import bpy, json, sys

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
spec = json.load(open(args[0])) if args else {}
out = args[1] if len(args) > 1 else "assets/hero.glb"

skin = spec.get("skin", "#f2c69b")
shirt = spec.get("shirt", "#2f6fdf")
pants = spec.get("pants", "#2b2b3a")
hair = spec.get("hair", "#3a2414")

bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, hex_):
    m = bpy.data.materials.new(name)
    h = hex_.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (r ** 2.2, g ** 2.2, b ** 2.2, 1)  # sRGB -> linear
    bsdf.inputs["Roughness"].default_value = 0.45  # soft plastic look
    return m


M = {k: mat(k, v) for k, v in
     {"Skin": skin, "Shirt": shirt, "Pants": pants, "Hair": hair, "Face": "#1b1b1b", "White": "#ffffff"}.items()}


def block(name, size, center, pivot, material, bevel=0.06, parent=None):
    """A rounded box of `size` centred at `center`, with its origin moved to `pivot`."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(material)
    if bevel:
        b = o.modifiers.new("Bevel", "BEVEL")
        b.width, b.segments = bevel, 3
        bpy.ops.object.modifier_apply(modifier="Bevel")
    bpy.ops.object.shade_smooth()
    bpy.context.scene.cursor.location = pivot
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    if parent:
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o


# Classic proportions in metres: legs 2 tall, torso 2 tall x 2 wide, arms 1 wide, head ~1.2.
root = bpy.data.objects.new("Character", None)
bpy.context.collection.objects.link(root)
torso = block("Torso", (2, 1, 2), (0, 0, 3), (0, 0, 3), M["Shirt"], parent=root)
head = block("Head", (1.25, 1.15, 1.15), (0, 0, 4.62), (0, 0, 4.0), M["Skin"], bevel=0.2, parent=torso)
block("Hair", (1.32, 1.22, 0.4), (0, 0.04, 5.12), (0, 0, 4.0), M["Hair"], bevel=0.12, parent=head)
# simple drawn face on the front (-Y is the front in Blender, +Z in three.js after export)
for x in (-0.25, 0.25):
    block("Eye", (0.14, 0.04, 0.24), (x, -0.585, 4.72), (0, 0, 4.0), M["Face"], bevel=0.02, parent=head)
block("Mouth", (0.42, 0.04, 0.08), (0, -0.585, 4.36), (0, 0, 4.0), M["Face"], bevel=0.02, parent=head)
for side, x in (("Left", 1.5), ("Right", -1.5)):
    arm = block(f"{side}Arm", (1, 1, 1.4), (x, 0, 3.3), (x, 0, 3.8), M["Shirt"], parent=torso)
    block(f"{side}Hand", (0.92, 0.92, 0.62), (x, 0, 2.32), (x, 0, 3.8), M["Skin"], bevel=0.08, parent=arm)
    block(f"{side}Leg", (0.98, 1, 2), (x / 3, 0, 1), (x / 3, 0, 2), M["Pants"], parent=torso)

bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True, export_yup=True)
print("exported", out)

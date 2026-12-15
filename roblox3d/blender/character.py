# Builds a classic Roblox-style character and exports it as a .glb for three.js.
# Run: blender -b --python blender/character.py -- blender/hero.json assets/hero.glb
# Each body part's origin sits at its joint (neck, shoulder, hip) so three.js can rotate it naturally.
# The face is not modelled: three.js draws it on the head so expressions can change during a shot.
import bpy, json, sys, math

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
spec = json.load(open(args[0])) if args else {}
out = args[1] if len(args) > 1 else "assets/hero.glb"

C = {"skin": "#ffd52e", "shirt": "#d9312b", "pants": "#2d4f9e", "hair": "#2a1a12", "shoes": "#f2f2f2", **spec.get("colors", spec)}
# short | bob | long | curly | afro | locs | spiky | buzz | none
hair_style = spec.get("hair_style", "short")
pattern = spec.get("pattern", {})   # e.g. {"pants": "jeans", "shirt": "stripes"}: three.js paints these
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


pattern.setdefault("hair", "strands")
M = {k: mat(k + ("~" + pattern[k] if k in pattern else ""), C[k]) for k in ("skin", "shirt", "pants", "hair", "shoes")}
M["jacket"] = mat("jacket" + ("~" + pattern["jacket"] if "jacket" in pattern else ""), spec["jacket"]) if spec.get("jacket") else M["shirt"]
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
torso = block("Torso", (2, 1, 2), (0, 0, 3), M["jacket"], pivot=(0, 0, 3), parent=root)
if spec.get("jacket"):
    block("ShirtFront", (0.75, 0.06, 1.9), (0, -0.5, 3.0), M["shirt"], bevel=0.02, parent=torso)
    for x in (-0.42, 0.42):
        block("Lapel", (0.12, 0.08, 1.9), (x, -0.52, 3.0), M["jacket"], bevel=0.03, parent=torso)
if spec.get("graphic"):   # simple print on a t-shirt
    M["graphic"] = mat("graphic", spec["graphic"])
    block("Graphic", (0.8, 0.05, 0.55), (0, -0.51, 3.3), M["graphic"], bevel=0.1, parent=torso)
if hoodie and not spec.get("jacket"):
    block("Pocket", (1.3, 0.06, 0.5), (0, -0.52, 2.45), M["shirt"], bevel=0.03, parent=torso)
    block("Hood", (1.7, 0.5, 0.45), (0, 0.42, 4.05), M["shirt"], bevel=0.18, parent=torso)
    for x in (-0.28, 0.28):
        block("String", (0.06, 0.05, 0.55), (x, -0.53, 3.6), M["string"], bevel=0.02, parent=torso)

# Classic head: a rounded cylinder
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.62, depth=1.2, location=(0, 0, 4.66))
head = finish(bpy.context.object, M["skin"], 0.22, segs=5, pivot=(0, 0, 4.0), parent=torso, name="Head")
block("Neck", (0.6, 0.6, 0.2), (0, 0, 4.03), M["skin"], bevel=0.05, parent=head)

import bmesh


def shade(hex_, k):
    """A darker (k<1) or lighter (k>1) version of a colour, for seams, cuffs and soles."""
    h = hex_.lstrip("#")
    return "#" + "".join(f"{min(255, int(int(h[i:i + 2], 16) * k)):02x}" for i in (0, 2, 4))


def hair_shell(name, material, r, top, cut, drop=0.0, curls=0.0, quiff=0.0, thick=0.07, cz=4.98, plain=False):
    """One smooth piece of hair: a rounded cap (radius r, height `top` above cz) that continues straight down
    `drop` below cz like a curtain. cut(ang, z) says which parts to remove (ang = 0 at the front, pi at the back).
    Strand grooves follow the UVs (top to bottom); `curls` adds a bumpy, curly surface; `quiff` lifts the front."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=40, radius=1, location=(0, 0, 0))
    o = bpy.context.object
    bm = bmesh.new(); bm.from_mesh(o.data)
    for v in bm.verts:
        x, y, z = v.co
        if z >= 0:
            v.co = (x * r, y * r + 0.03, cz + z * top)
        else:   # lower half becomes a straight curtain of hair
            rr = math.hypot(x, y) or 1
            v.co = (x / rr * r, y / rr * r + 0.03, cz + z * drop)
        x, y, z = v.co
        if quiff and y < 0 and z > cz + top * 0.45:   # swept-up front
            v.co.z += quiff * min(1, -y / r) * min(1, (z - cz - top * 0.45) / (top * 0.4))
            v.co.y -= quiff * 0.4 * min(1, -y / r)
    gone = [v for v in bm.verts if cut(math.atan2(v.co.x, -v.co.y), v.co.z)]
    bmesh.ops.delete(bm, geom=gone, context="VERTS")
    bm.to_mesh(o.data); bm.free()
    if plain:
        o.modifiers.new("Thick", "SOLIDIFY").thickness = thick
        bpy.ops.object.modifier_apply(modifier="Thick")
        return finish(o, material, 0, parent=head, name=name)
    tex = bpy.data.textures.new(name + "Strands", "WOOD")
    tex.wood_type, tex.noise_basis_2, tex.noise_scale = "BANDNOISE", "SIN", 0.08
    d = o.modifiers.new("Strands", "DISPLACE"); d.texture, d.texture_coords, d.strength = tex, "UV", 0.025
    n = bpy.data.textures.new(name + "Volume", "CLOUDS"); n.noise_scale = 0.12 if curls else 0.45
    d = o.modifiers.new("Volume", "DISPLACE"); d.texture, d.strength = n, (curls or 0.02)
    t = o.modifiers.new("Thick", "SOLIDIFY"); t.thickness, t.offset = thick, 1
    o.modifiers.new("Smooth", "SUBSURF").levels = 1
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    return finish(o, material, 0, parent=head, name=name)


def hairline(front, side, back, face=1.05, wave=0.04):
    """Cut rule: keep hair above `front` over the face (with a soft uneven fringe), `side` by the ears, `back` behind."""
    def cut(ang, z):
        a = abs(ang)
        if a < face:
            return z < front + wave * math.sin(ang * 9)
        k = min(1, (a - face) / (math.pi - face))
        return z < side + (back - side) * k
    return cut


H = M["hair"]
if hair_style != "none":
    H.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.5  # soft sheen, not wet
    if hair_style == "short":
        hair_shell("Hair", H, 0.71, 0.56, hairline(5.12, 4.75, 4.45), drop=0.6)
    elif hair_style == "buzz":
        hair_shell("Hair", H, 0.655, 0.47, hairline(5.08, 4.8, 4.6, wave=0), drop=0.5, thick=0.03)
    elif hair_style == "spiky":   # short sides, swept-up front
        hair_shell("Hair", H, 0.71, 0.58, hairline(5.14, 4.75, 4.5), drop=0.6, quiff=0.35)
    elif hair_style == "bob":
        hair_shell("Hair", H, 0.76, 0.58, hairline(5.12, 4.2, 4.2), drop=0.9)
    elif hair_style == "long":
        hair_shell("Hair", H, 0.77, 0.58, hairline(5.12, 3.35, 3.2), drop=1.8)
    elif hair_style == "curly":
        hair_shell("Hair", H, 0.74, 0.66, hairline(5.14, 4.7, 4.45, wave=0.06), drop=0.6, curls=0.09, thick=0.09)
    elif hair_style == "afro":
        hair_shell("Hair", H, 0.98, 0.95, hairline(5.12, 4.75, 4.6, face=1.0, wave=0.03), drop=0.5, curls=0.13, thick=0.12, cz=5.0)
    elif hair_style == "locs":   # neat cap plus long locs hanging evenly around the sides and back
        hair_shell("Hair", H, 0.7, 0.56, hairline(5.12, 4.8, 4.6), drop=0.5)
        for k in range(26):
            a = 1.15 + k * (2 * math.pi - 2.3) / 25
            for row, (ln, rr) in enumerate(((1.15, 0.74), (0.95, 0.66))):
                aa = a + row * 0.12
                bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.075, depth=ln,
                    location=(rr * math.sin(aa), -rr * math.cos(aa) + 0.03, 5.28 - row * 0.05 - ln / 2))
                o = bpy.context.object
                o.modifiers.new("Smooth", "SUBSURF").levels = 1
                bpy.ops.object.modifier_apply(modifier="Smooth")
                finish(o, H, 0, parent=head, name="Loc")
    if spec.get("bow"):
        M["bow"] = mat("bow", spec["bow"])
        for x in (-0.28, 0.28):
            block("Bow", (0.5, 0.25, 0.42), (0.45 + x, 0.1, 5.62), M["bow"], bevel=0.1, parent=head)
        block("BowKnot", (0.22, 0.3, 0.26), (0.45, 0.1, 5.62), M["bow"], bevel=0.06, parent=head)
if spec.get("beard"):   # one full, soft beard wrapping the jaw below the mouth
    M["beard"] = mat("beard~strands", spec["beard"], rough=0.7)
    hair_shell("Beard", M["beard"], 0.66, 0.1, lambda ang, z: abs(ang) > 1.5 or z > 4.3, drop=0.22, curls=0.03, thick=0.1, cz=4.3)
if spec.get("cap"):   # baseball cap, brim forward
    M["cap"] = mat("cap", spec["cap"])
    hair_shell("Cap", M["cap"], 0.76, 0.6, lambda ang, z: z < 5.04, drop=0.1, thick=0.04, plain=True)
    block("Brim", (0.9, 0.6, 0.06), (0, -0.85, 5.12), M["cap"], bevel=0.03, parent=head)

# Clothing details: collar, waistband or belt, sleeve cuffs, trouser hems, shoe soles and laces
trim = mat("trim", shade(spec.get("jacket") or C["shirt"], 0.82))
block("Collar", (0.95, 0.08, 0.14), (0, -0.5, 3.93), trim, bevel=0.03, parent=torso)
if hoodie and not spec.get("jacket"):
    block("Waistband", (2.03, 1.03, 0.2), (0, 0, 2.1), trim, bevel=0.04, parent=torso)
else:
    block("Belt", (2.03, 1.03, 0.16), (0, 0, 2.08), M["dark"], bevel=0.03, parent=torso)
    block("Buckle", (0.3, 0.06, 0.13), (0, -0.53, 2.08), mat("buckle", "#c9c9c9", 0.25), bevel=0.02, parent=torso)
lum = sum(int(C["shoes"].lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)) / 3
sole = mat("sole", "#2a2a2e" if lum > 128 else "#f4f4f4")   # contrasting sole
cuffm = mat("cuff", shade(C["pants"], 0.8))
for side, x in (("Left", 1.5), ("Right", -1.5)):
    arm = block(f"{side}Arm", (1, 1, 1.45), (x, 0, 3.28), M["jacket"], pivot=(x, 0, 3.8), parent=torso)
    block(f"{side}Cuff", (1.03, 1.03, 0.16), (x, 0, 2.62), trim, bevel=0.04, parent=arm)
    block(f"{side}Hand", (0.9, 0.9, 0.6), (x, 0, 2.3), M["skin"], bevel=0.12, parent=arm)
    leg = block(f"{side}Leg", (0.98, 1, 1.7), (x / 3, 0, 1.15), M["pants"], pivot=(x / 3, 0, 2), parent=torso)
    block(f"{side}Hem", (1.0, 1.02, 0.14), (x / 3, 0, 0.38), cuffm, bevel=0.03, parent=leg)
    block(f"{side}Pocket", (0.06, 0.5, 0.5), (x / 3 + (0.5 if x > 0 else -0.5), -0.1, 1.75), cuffm, bevel=0.02, parent=leg)
    block(f"{side}Shoe", (1.0, 1.08, 0.32), (x / 3, -0.03, 0.18), M["shoes"], bevel=0.08, parent=leg)
    block(f"{side}Sole", (1.02, 1.1, 0.1), (x / 3, -0.03, 0.05), sole, bevel=0.03, parent=leg)
    for k in range(3):
        block(f"{side}Lace", (0.4, 0.06, 0.04), (x / 3, -0.4 + k * 0.14, 0.35), mat("lace", "#ffffff"), bevel=0.01, parent=leg)

exec(open("/tmp/claude-0/s/652260692880/scratchpad/chk.py").read()) if "--chk" in sys.argv else None
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_apply=True, export_yup=True)
print("exported", out)

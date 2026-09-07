"""Builds the meadow scenery kit (public/models/meadow_kit.glb) from scratch.

Sculpted-looking props with rounded asymmetric silhouettes, made by unioning
primitives with a voxel remesh and smoothing them. Every prop is one object per
material so the app can draw each as a single InstancedMesh. Origins sit on the
ground (z = 0); the exporter converts to glTF's y-up.

    Blender -b --python art/blender/build_meadow_kit.py -- public/models/meadow_kit.glb
"""

import math
import os
import random
import sys

import bpy

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "public/models/meadow_kit.glb"
OUT = os.path.abspath(OUT)
BLEND = os.path.join(os.path.dirname(os.path.abspath(__file__)), "meadow_kit.blend")

bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------- materials ----------

def srgb(hexstr):
    h = hexstr.lstrip("#")
    r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]

    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (lin(r), lin(g), lin(b), 1.0)


def material(name, hexc, rough=0.92):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb(hexc)
    bsdf.inputs["Roughness"].default_value = rough
    return m


MAT = {
    "canopy": material("canopy", "#66AC5E"),
    "pine": material("pine", "#3F8C5B"),
    "broad": material("broad", "#7DB865"),
    "oak": material("oak", "#5A9E52"),
    "bark": material("bark", "#8A5A3A"),
    "oakbark": material("oakbark", "#75492E"),
    "rock": material("rock", "#9EA59B"),
    "nut": material("nut", "#D99C3C", 0.55),
    "cap": material("cap", "#7B4A26"),
    "petal": material("petal", "#FFF8E8"),
    "center": material("center", "#F4C542"),
    "clover": material("clover", "#4C9A4A"),
    "bush": material("bush", "#6DB461"),
}


# ---------- helpers ----------

def active():
    return bpy.context.active_object


def select_only(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def sphere(loc, r, scale=(1, 1, 1), seg=24, ring=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=r, location=loc)
    o = active()
    o.scale = scale
    return o


def cone(loc, r1, r2, h, verts=16):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=h, location=loc)
    return active()


def cylinder(loc, r, h, verts=8):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc)
    return active()


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = active()
    o.name = name
    o.data.name = name
    return o


def finish(o, mat, smooth=True):
    select_only(o)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    if smooth:
        bpy.ops.object.shade_smooth()
    o.data.materials.clear()
    o.data.materials.append(mat)
    return o


def blob(objs, name, mat, voxel=0.3, smooth=6, ratio=None):
    """Union primitives into one rounded sculpted mass."""
    o = join(objs, name)
    select_only(o)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    rm = o.modifiers.new("remesh", "REMESH")
    rm.mode = "VOXEL"
    rm.voxel_size = voxel
    sm = o.modifiers.new("smooth", "SMOOTH")
    sm.factor = 0.7
    sm.iterations = smooth
    if ratio:
        dm = o.modifiers.new("dec", "DECIMATE")
        dm.ratio = ratio
    return finish(o, mat)


def canopy(base_z, r, n, spread, squash=(1, 1, 0.85), jitter=0.5):
    out = []
    for i in range(n):
        a = i / n * math.tau + random.uniform(-0.4, 0.4)
        d = random.uniform(0.2, 1) * spread
        rr = r * random.uniform(0.72, 1.0)
        z = base_z + random.uniform(-jitter, jitter) * r
        out.append(sphere((math.cos(a) * d, math.sin(a) * d, z), rr, squash))
    return out


def trunk(name, h, r_base, r_top, mat, roots=3, voxel=None, ratio=0.4):
    parts = [cone((0, 0, h / 2), r_base, r_top, h, 14)]
    for i in range(roots):
        a = i / roots * math.tau + 0.4
        parts.append(
            sphere(
                (math.cos(a) * r_base * 0.8, math.sin(a) * r_base * 0.8, 0.05),
                r_base * 0.6,
                (1.3, 1.3, 0.55),
            )
        )
    return blob(parts, name, mat, voxel=voxel or max(0.09, r_base * 0.3), smooth=3, ratio=ratio)


# ---------- trees ----------

random.seed(4)

# Round: a plump asymmetric crown. Nominal height 9.
trunk("TreeRound_Trunk", 4.4, 0.55, 0.3, MAT["bark"])
blob(canopy(6.4, 2.3, 6, 1.2), "TreeRound_Crown", MAT["canopy"], voxel=0.32, smooth=6, ratio=0.5)

# Pine: soft stacked tiers. Nominal height 11.
trunk("TreePine_Trunk", 3.4, 0.45, 0.28, MAT["bark"])
tiers = []
for z, r, h in ((3.3, 2.4, 3.2), (5.5, 1.9, 3.0), (7.5, 1.4, 2.8), (9.2, 0.9, 2.4)):
    c = cone((random.uniform(-0.15, 0.15), random.uniform(-0.15, 0.15), z + h / 2), r, 0.12, h, 9)
    c.rotation_euler[2] = random.uniform(0, math.tau)
    tiers.append(c)
blob(tiers, "TreePine_Crown", MAT["pine"], voxel=0.3, smooth=3, ratio=0.5)

# Broad: wide, layered, low. Nominal height 8.
trunk("TreeBroad_Trunk", 3.6, 0.62, 0.38, MAT["bark"], roots=4)
layers = canopy(5.0, 2.6, 5, 1.7, (1.25, 1.25, 0.7)) + canopy(6.6, 2.0, 3, 1.0, (1.1, 1.1, 0.75))
blob(layers, "TreeBroad_Crown", MAT["broad"], voxel=0.34, smooth=6, ratio=0.5)

# Oak: the landmark. Nominal height 16.
trunk("Oak_Trunk", 6.5, 1.6, 0.95, MAT["oakbark"], roots=5, voxel=0.3, ratio=0.45)
crown = canopy(10.0, 4.3, 10, 3.4, (1.15, 1.15, 0.8)) + canopy(12.8, 3.2, 4, 1.6, (1.1, 1.1, 0.8))
blob(crown, "Oak_Crown", MAT["oak"], voxel=0.5, smooth=6, ratio=0.5)

# Bush: knee-high mass for path edges. Nominal height 1.4.
bush = canopy(0.55, 0.72, 5, 0.6, (1.1, 1.1, 0.8), jitter=0.25)
blob(bush, "Bush", MAT["bush"], voxel=0.16, smooth=5, ratio=0.5)


# ---------- rocks ----------

def rock(name, r, scale, seed):
    random.seed(seed)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=(0, 0, r * scale[2] * 0.5))
    o = active()
    o.scale = scale
    for v in o.data.vertices:
        v.co += v.co.normalized() * random.uniform(-0.12, 0.16) * r
    sm = o.modifiers.new("smooth", "SMOOTH")
    sm.factor = 0.55
    sm.iterations = 2
    dm = o.modifiers.new("dec", "DECIMATE")
    dm.ratio = 0.45
    o.name = name
    o.data.name = name
    return finish(o, MAT["rock"])


rock("Rock_A", 1.0, (1.0, 0.85, 0.75), 11)
rock("Rock_B", 1.0, (1.35, 1.0, 0.55), 12)


# ---------- acorn ----------

nut = sphere((0, 0, 0.21), 0.16, (1, 1, 1.25))
tip = sphere((0, 0, 0.03), 0.045)
blob([nut, tip], "Acorn_Nut", MAT["nut"], voxel=0.02, smooth=3, ratio=0.35)
cap = sphere((0, 0, 0.35), 0.18, (1, 1, 0.62))
stem = cylinder((0, 0, 0.47), 0.028, 0.08, 6)
finish(join([cap, stem], "Acorn_Cap"), MAT["cap"])


# ---------- flower and clover ----------

finish(cylinder((0, 0, 0.17), 0.018, 0.34, 6), MAT["clover"]).name = "Flower_Stem"
bpy.data.objects["Flower_Stem"].data.name = "Flower_Stem"
petals = []
for i in range(5):
    a = i / 5 * math.tau
    petals.append(sphere((math.cos(a) * 0.075, math.sin(a) * 0.075, 0.36), 0.062, (1, 1, 0.45), 12, 8))
finish(join(petals, "Flower_Petal"), MAT["petal"])
finish(sphere((0, 0, 0.375), 0.05, (1, 1, 0.7), 12, 8), MAT["center"]).name = "Flower_Center"
bpy.data.objects["Flower_Center"].data.name = "Flower_Center"

leaves = []
for i in range(3):
    a = i / 3 * math.tau + 0.5
    leaves.append(sphere((math.cos(a) * 0.09, math.sin(a) * 0.09, 0.12), 0.11, (1, 1, 0.35), 12, 8))
leaves.append(cylinder((0, 0, 0.06), 0.015, 0.12, 5))
finish(join(leaves, "Clover"), MAT["clover"])


# ---------- bear ----------
# Chunky and round, ~2 tall. Faces -Y like the fox (three.js +z after export).
# Legs are a separate mesh with its origin at the hip so the app can swing them.

MAT["bearFur"] = material("bearFur", "#6B4A33")
MAT["bearSnout"] = material("bearSnout", "#CDA981")
MAT["bearDark"] = material("bearDark", "#2A1F1A", 0.6)

body = [
    sphere((0, 0, 1.2), 0.9, (1.15, 1.4, 0.85)),      # torso
    sphere((0, 0.35, 1.65), 0.55, (1.0, 1.0, 0.8)),   # hump
    sphere((0, -1.1, 1.6), 0.62),                     # head
    sphere((-0.42, -1.15, 2.12), 0.2),                # ears
    sphere((0.42, -1.15, 2.12), 0.2),
]
blob(body, "Bear_Body", MAT["bearFur"], voxel=0.12, smooth=4, ratio=0.4)
snout = [
    sphere((0, -1.62, 1.45), 0.3, (1.0, 0.8, 0.8), 16, 12),
    sphere((-0.42, -1.24, 2.12), 0.11, (1, 0.5, 1), 12, 8),
    sphere((0.42, -1.24, 2.12), 0.11, (1, 0.5, 1), 12, 8),
]
finish(join(snout, "Bear_Snout"), MAT["bearSnout"])
finish(join([sphere((0, -1.9, 1.55), 0.11, (1.1, 0.8, 0.9), 12, 8)], "Bear_Nose"), MAT["bearDark"])
# Face parts sit at the origin; the app places them and animates the
# expression: eyes squash shut while it sleeps, brows and an open mouth
# appear when it is angry.
MAT["bearMouth"] = material("bearMouth", "#5B1E22", 0.7)
finish(join([sphere((0, 0, 0), 0.075, (1, 1, 1), 12, 8)], "Bear_Eye"), MAT["bearDark"])
finish(join([sphere((0, 0, 0), 0.1, (1.5, 0.55, 0.45), 12, 8)], "Bear_Brow"), MAT["bearDark"])
finish(join([sphere((0, 0, 0), 0.1, (1.5, 0.6, 1.0), 16, 10)], "Bear_Mouth"), MAT["bearMouth"])
leg = [
    cylinder((0, 0, -0.45), 0.24, 0.9, 12),
    sphere((0, -0.06, -0.8), 0.27, (1.1, 1.3, 0.65)),
]
blob(leg, "Bear_Leg", MAT["bearFur"], voxel=0.06, smooth=3, ratio=0.4)


# ---------- dog ----------
# Same face anchors and hip layout as the bear, with a slimmer puppy sculpt.
# The app scales this character to 70% of the bear and shares its pose system.
MAT["dogFur"] = material("dogFur", "#D59B5B")
MAT["dogCream"] = material("dogCream", "#FFF0D5")
MAT["dogBrown"] = material("dogBrown", "#71452E")
MAT["dogCollar"] = material("dogCollar", "#3DABA4")
body = [sphere((0, 0, 1.18), 0.8, (0.85, 1.45, 0.8)),
        sphere((0, -0.7, 1.4), 0.48, (1, 1, 1.25)),
        sphere((0, -1.08, 1.65), 0.60, (1, 1, 1.05))]
blob(body, "Dog_Body", MAT["dogFur"], voxel=0.07, smooth=4, ratio=0.5)
blob([sphere((sign * 0.57, -1.03, 1.53), 0.23, (0.95, 1.05, 1.95)) for sign in [-1, 1]],
     "Dog_Ears", MAT["dogBrown"], voxel=0.045, smooth=3, ratio=0.5)
finish(join([sphere((0, -1.65, 1.46), 0.3, (1.05, 1.1, 0.8)),
             sphere((0, -0.86, 1.05), 0.3, (1.1, 0.4, 1.25))], "Dog_Snout"), MAT["dogCream"])
finish(join([sphere((0, -1.96, 1.54), 0.12, (1.2, 0.8, 0.8))], "Dog_Nose"), MAT["bearDark"])
for name, radius, scale, mat in [("Eye", 0.09, (1, 1.15, 0.7), "bearDark"),
                                 ("Brow", 0.1, (1.5, 0.55, 0.45), "bearDark"),
                                 ("Mouth", 0.1, (1.5, 0.6, 1), "bearMouth")]:
    finish(join([sphere((0, 0, 0), radius, scale)], "Dog_" + name), MAT[mat])
blob([sphere((0, 0, 0), 0.25), cylinder((0, 0, -0.44), 0.19, 0.88, 12), sphere((0, -0.08, -0.8), 0.24, (1, 1.3, 0.65))],
     "Dog_Leg", MAT["dogFur"], voxel=0.045, smooth=3, ratio=0.5)
# Collar follows the neck, with a small gold tag at the front.
bpy.ops.mesh.primitive_torus_add(major_radius=0.52, minor_radius=0.065, major_segments=32, minor_segments=10,
                               location=(0, -0.83, 1.27))
finish(active(), MAT["dogCollar"]).name = "Dog_Collar"
finish(join([sphere((0, -1.36, 1.18), 0.10, (0.8, 0.3, 1))], "Dog_Tag"), MAT["nut"])
# Tail origin at its base; runtime adds the base position and a gentle wag.
blob([sphere((0, i * 0.105, i * 0.115), 0.16 - i * 0.012) for i in range(7)],
     "Dog_Tail", MAT["dogBrown"], voxel=0.04, smooth=3, ratio=0.5)


# ---------- winter bear and varied discoveries ----------
# Reuse the bear's rig anchors so all wake/chase poses stay aligned.
polar_fur = material("polarFur", "#F6F2DF")
polar_snout = material("polarSnout", "#DBE4E5")
for part in ["Body", "Snout", "Nose", "Leg", "Eye", "Brow", "Mouth"]:
    source = bpy.data.objects["Bear_" + part]
    obj = source.copy()
    obj.data = source.data.copy()
    obj.name = "Polar_" + part
    bpy.context.collection.objects.link(obj)
    if part in ["Body", "Leg", "Snout"]:
        obj.data.materials.clear()
        obj.data.materials.append(polar_snout if part == "Snout" else polar_fur)

berry = material("berry", "#D94168")
leaf = material("berryLeaf", "#467C46")
cream = material("mushroomStem", "#FFF0CB")
red = material("mushroomCap", "#DB6A42")
ice = material("iceCrystal", "#40BCE3")
ice_light = material("iceLight", "#AAF5FF")
finish(join([sphere((x,y,z), .24) for x,y,z in [(-.17,0,.28),(.17,0,.28),(0,-.15,.52)]], "Berry_Nut"), berry)
finish(join([sphere((-.14,0,.77), .22, (1,.35,.3)), sphere((.14,0,.77), .22, (1,.35,.3))], "Berry_Cap"), leaf)
finish(join([cylinder((0,0,.27), .15, .54, 12)], "Mushroom_Nut"), cream)
finish(join([sphere((0,0,.6), .43, (1,1,.48))], "Mushroom_Cap"), red)
finish(join([cone((0,0,.46), .3, 0, .92, 6)], "Crystal_Nut"), ice)
finish(join([cone((-.26,0,.26), .17, 0, .52, 5), cone((.24,0,.2), .15, 0, .4, 5)], "Crystal_Cap"), ice_light)

# ---------- export ----------

for o in bpy.data.objects:
    o.location = (0, 0, 0)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_apply=True,
    export_yup=True,
    export_texcoords=False,
    export_normals=True,
    export_materials="EXPORT",
    export_animations=False,
    export_skins=False,
    export_cameras=False,
    export_lights=False,
)

tris = 0
for o in bpy.data.objects:
    o.data.calc_loop_triangles()
    n = len(o.data.loop_triangles)
    tris += n
    print(f"  {o.name:18s} {n:6d} tris")
print(f"kit: {len(bpy.data.objects)} objects, {tris} tris -> {OUT} ({os.path.getsize(OUT)} bytes)")

# Lay the props out in a row and save the editable .blend for later tweaks.
x = 0.0
for o in sorted(bpy.data.objects, key=lambda o: o.name):
    o.location.x = x
    x += max(o.dimensions.x, 1.0) + 1.5
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print(f"saved {BLEND}")

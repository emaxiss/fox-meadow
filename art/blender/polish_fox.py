"""Refine the split fox sculpt without changing its game-facing mesh contract.

Run Blender with cartoon_fox.blend open, then --python this script -- --help.
Original vertex coordinates are retained in the .blend, so rerunning does not
compound the sculpt. The GLB exports only the named fox meshes, with z up.
"""
import argparse
import math
from pathlib import Path
import sys

import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--blend-output', type=Path, default=ROOT / 'art/blender/cartoon_fox.blend')
parser.add_argument('--glb-output', type=Path, default=ROOT / 'public/models/cartoon_fox.glb')
parser.add_argument('--render-dir', type=Path)
args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
fox = list(bpy.data.collections['FOX | export meshes'].objects)
expected_names = {o.name for o in fox}
expected_materials = {'orange', 'cream', 'brown', 'black', 'white', 'iris', 'pink'}


def smooth(a, b, value):
    t = min(1.0, max(0.0, (value - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def bell(value, center, width):
    return math.exp(-((value - center) / width) ** 2)


face_names = {'Head', 'Muzzle', 'Nose', 'Mouth', 'HairTuft'}
face_prefixes = ('Blush.', 'Eye', 'Iris.', 'Pupil.', 'Brow.')
for obj in fox:
    assert obj.type == 'MESH', obj.name
    assert obj.location.length < 1e-6 and obj.rotation_euler.to_matrix().is_identity, obj.name
    assert all(abs(s - 1) < 1e-6 for s in obj.scale), obj.name
    mesh = obj.data
    original = mesh.attributes.get('fox_polish_original')
    if original is None:
        original = mesh.attributes.new('fox_polish_original', 'FLOAT_VECTOR', 'POINT')
        for vertex, stored in zip(mesh.vertices, original.data):
            stored.vector = vertex.co
    for vertex, stored in zip(mesh.vertices, original.data):
        x, y, z = stored.vector
        if obj.name in face_names or obj.name.startswith(face_prefixes):
            # Plump the lower cheeks, retaining the eye sockets and forehead.
            cheek = bell(z, 0.555, 0.085) * smooth(0.09, 0.21, abs(x))
            x *= 1 + 0.075 * cheek
            # A slightly softer chin; the same deformation carries mouth/blush.
            z -= 0.01 * bell(z, 0.50, 0.065) * bell(x, 0, 0.22)
        if obj.name.startswith('Paw.'):
            # Round the toes without moving the ankle joins or planted soles.
            toe = 1 - smooth(0.045, 0.125, z)
            cx = 0.104 if '.FL' in obj.name or '.BL' in obj.name else -0.104
            cy = -0.13 if '.F' in obj.name else 0.25
            x = cx + (x - cx) * (1 + 0.12 * toe)
            y = cy + (y - cy) * (1 + 0.08 * toe)
        if obj.name.startswith('Tail.'):
            # Keep the tail root fixed; broaden the brush and lift its tip.
            flow = smooth(0.38, 0.68, y)
            spine_x = 0.075 + 0.16 * smooth(0.38, 0.68, y)
            x = spine_x + (x - spine_x) * (1 + 0.14 * flow)
            z = 0.26 + (z - 0.26) * (1 + 0.18 * flow) + 0.045 * flow
        vertex.co = (x, y, z)
    mesh.update()
    for polygon in mesh.polygons:
        polygon.use_smooth = True

# Split material regions share vertex positions but lose their neighbours when
# normals are recalculated separately. Average only coincident seam normals in
# each original sculpt, preserving the independently editable named objects.
families = [
    ['Head', 'Muzzle'],
    ['Body', 'Belly'] + [f'{part}.{side}' for part in ('Leg', 'Paw') for side in ('FL', 'FR', 'BL', 'BR')] + [f'Tail.{i}' for i in range(5)],
    *[[f'{part}.{side}' for part in ('Ear', 'EarTip', 'InnerEar')] for side in ('L', 'R')],
]
for names in families:
    meshes = [bpy.data.objects[name].data for name in names]
    shared = {}
    for mesh in meshes:
        # Recompute from topology, ignoring any custom normals from a prior pass.
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bm.normal_update()
        for vertex in bm.verts:
            key = tuple(round(c, 5) for c in vertex.co)
            shared.setdefault(key, []).append(vertex.normal.copy())
        bm.free()
    normals = {key: sum(vectors, Vector()).normalized() for key, vectors in shared.items()}
    for mesh in meshes:
        mesh.normals_split_custom_set_from_vertices([normals[tuple(round(c, 5) for c in vertex.co)] for vertex in mesh.vertices])

assert {o.name for o in fox} == expected_names
assert {m.name for o in fox for m in o.data.materials} == expected_materials
assert all(math.isfinite(c) for o in fox for v in o.data.vertices for c in v.co)
bpy.context.scene['fox_polish_version'] = 1
bpy.ops.object.select_all(action='DESELECT')
for obj in fox:
    obj.select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects['Head']
args.glb_output.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(args.glb_output), export_format='GLB', use_selection=True,
    export_yup=False, export_apply=True, export_materials='EXPORT',
    export_normals=True, export_texcoords=False, export_animations=False,
    export_skins=False, export_morph=False, export_cameras=False,
    export_lights=False, export_vertex_color='NONE',
)
args.blend_output.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(args.blend_output), compress=True)
print('POLISH_CONTRACT_OK', len(fox), 'meshes; materials:', sorted(expected_materials))

if args.render_dir:
    args.render_dir.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x = scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    for label, camera in [('front', 'CAM | 09_final_front'), ('three-quarter', 'CAM | 10_final_three_quarter'), ('side', 'CAM | 11_final_side')]:
        scene.camera = bpy.data.objects[camera]
        scene.render.filepath = str(args.render_dir / f'after-{label}.png')
        bpy.ops.render.render(write_still=True)

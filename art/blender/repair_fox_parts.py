"""Seal the split fox solids and author complete Puff-tail and round-ear options.
Run after polish_fox.py. Keeps the original sculpt and its named material regions.
"""
import bpy,bmesh,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
FOX=bpy.data.collections['FOX | export meshes']
report=[]
for obj in list(FOX.objects):
    if obj.name.startswith('Blush.'): continue  # intentional surface decals, rebuilt by the app
    bm=bmesh.new();bm.from_mesh(obj.data)
    edges=[e for e in bm.edges if e.is_boundary]
    if edges:
        # Color-region cuts can meet at a pinched vertex; trace each connected
        # rim and cap it explicitly instead of relying on an ngon hole fill.
        pending=set(edges)
        while pending:
            first=pending.pop();component={first};todo=[first]
            while todo:
                edge=todo.pop()
                for v in edge.verts:
                    for other in v.link_edges:
                        if other in pending:
                            pending.remove(other);component.add(other);todo.append(other)
            vertices={v for e in component for v in e.verts}
            from mathutils import Vector
            center=bm.verts.new(sum((v.co for v in vertices),Vector())/len(vertices))
            original=bm.verts.layers.float_vector.get('fox_polish_original')
            if original:center[original]=center.co
            for edge in component:
                loop=edge.link_loops[0]
                face=bm.faces.new((loop.link_loop_next.vert,loop.vert,center))
                face.smooth=False
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    remaining=sum(e.is_boundary for e in bm.edges)
    report.append({'name':obj.name,'before':len(edges),'after':remaining})
    assert remaining==0,(obj.name,remaining)
    bm.to_mesh(obj.data);bm.free();obj.data.update()

def sphere(name,center,size,material):
    old=bpy.data.objects.get(name)
    if old: bpy.data.objects.remove(old,do_unlink=True)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,location=center)
    o=bpy.context.object;o.name=name;o.scale=size
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    for c in list(o.users_collection):c.objects.unlink(o)
    FOX.objects.link(o);o.data.materials.append(bpy.data.materials[material])
    for p in o.data.polygons:p.use_smooth=True
    return o
sphere('TailPuff',(0.07,0.445,0.31),(0.115,0.12,0.11),'orange')
for side,sign in [('L',1),('R',-1)]:
    sphere('EarRound.'+side,(sign*0.19,-0.105,0.805),(0.085,0.047,0.095),'orange')
    sphere('InnerEarRound.'+side,(sign*0.19,-0.143,0.81),(0.052,0.012,0.06),'cream')
# These are optional complete meshes. Hide them in the editable default view;
# export visibility is intentionally left to the game's selected style.
for o in FOX.objects:
    if 'Round.' in o.name or o.name=='TailPuff': o.hide_render=True
bpy.ops.object.select_all(action='DESELECT')
for o in FOX.objects:o.select_set(True)
bpy.context.view_layer.objects.active=bpy.data.objects['Head']
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/models/cartoon_fox.glb'),export_format='GLB',use_selection=True,export_yup=False,export_apply=True,export_materials='EXPORT',export_normals=True,export_texcoords=False,export_animations=False,export_skins=False,export_morph=False,export_cameras=False,export_lights=False,export_vertex_color='NONE')
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art/blender/cartoon_fox.blend'),compress=True)
(ROOT/'art/fox-asset-audit').mkdir(parents=True, exist_ok=True)
(ROOT/'art/fox-asset-audit/topology.json').write_text(json.dumps(report,indent=2))
print('SEALED',len(report),'original solids; complete Puff tail and round ears added')

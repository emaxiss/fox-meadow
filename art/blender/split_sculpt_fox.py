# Rebuild public/models/cartoon_fox.glb from the original sculpt:
#   /Applications/Blender.app/Contents/MacOS/Blender -b art/blender/sculpt-pass/cartoon_fox_sculpt.blend --python art/blender/split_sculpt_fox.py
# Splits the unified sculpt into the app's named parts by vertex-colour region, remaps to 7 flat materials, exports z-up.
import bpy, bmesh, os, sys, json, collections
from mathutils import Vector
SRC=bpy.data.filepath
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_GLB=ROOT+"/public/models/cartoon_fox.candidate.glb"
OUT_BLEND=ROOT+"/art/blender/cartoon_fox.blend"

FOX=bpy.data.collections["FOX | export meshes"]
fox_objs=list(FOX.objects)
# ---- 1. delete references/boards/labels (keep studio cams+lights for render checks)
for o in list(bpy.data.objects):
    if o in fox_objs: continue
    if o.type in ('CAMERA','LIGHT'): continue
    if o.name.startswith('STUDIO'): continue
    bpy.data.objects.remove(o, do_unlink=True)
# ---- 2. apply transforms
bpy.ops.object.select_all(action='DESELECT')
for o in fox_objs:
    o.select_set(True)
bpy.context.view_layer.objects.active=fox_objs[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.select_all(action='DESELECT')

# ---- 3. materials (linear RGB)
PAL={
 'orange':(0.92,0.205,0.012,1),
 'cream':(0.96,0.79,0.54,1),
 'brown':(0.095,0.03,0.012,1),
 'black':(0.02,0.012,0.008,1),
 'white':(0.94,0.93,0.86,1),
 'iris':(0.33,0.12,0.02,1),
 'pink':(0.96,0.50,0.36,1),
}
ROUGH={'orange':0.75,'cream':0.75,'brown':0.7,'black':0.35,'white':0.3,'iris':0.3,'pink':0.75}
MATS={}
for name,col in PAL.items():
    old=bpy.data.materials.get(name)
    if old: old.name=name+"_old"
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    b=[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]
    b.inputs['Base Color'].default_value=col
    b.inputs['Roughness'].default_value=ROUGH[name]
    m.diffuse_color=col; m.roughness=ROUGH[name]
    MATS[name]=m

def nearest(c):
    o=(0.92,0.205,0.012); cr=(0.96,0.79,0.54); d=(0.095,0.03,0.012)
    best=None
    for k,p in (('O',o),('C',cr),('D',d)):
        dist=sum((a-b)**2 for a,b in zip(c[:3],p))
        if best is None or dist<best[0]: best=(dist,k)
    # blush: orange with elevated green (gradient toward pink)
    return best[1]

def face_color(bm, layer, f):
    n=len(f.loops)
    return [sum(l[layer][i] for l in f.loops)/n for i in range(3)]

def split(obj, classify, mats):
    """classify(face_center, colorclass) -> part name or None. Returns dict name->obj"""
    me=obj.data
    bm=bmesh.new(); bm.from_mesh(me)
    layer=bm.loops.layers.float_color.get("FurColor") or (bm.loops.layers.color.get("FurColor"))
    # point-domain color attr shows up as vertex layer in bmesh
    vlayer=bm.verts.layers.float_color.get("FurColor")
    classes={}
    for f in bm.faces:
        if vlayer is not None:
            n=len(f.verts); col=[sum(v[vlayer][i] for v in f.verts)/n for i in range(3)]
        elif layer is not None:
            col=face_color(bm,layer,f)
        else: col=(0.92,0.205,0.012)
        cc=nearest(col)
        part=classify(f.calc_center_median(), cc)
        classes.setdefault(part,[]).append(f.index)
    out={}
    for part,faces in classes.items():
        if part is None: continue
        bm2=bm.copy(); bm2.faces.ensure_lookup_table()
        keep=set(faces)
        bmesh.ops.delete(bm2, geom=[f for f in bm2.faces if f.index not in keep], context='FACES')
        me2=bpy.data.meshes.new(part+"_mesh")
        bm2.to_mesh(me2); bm2.free()
        for ca in list(me2.color_attributes): me2.color_attributes.remove(ca)
        me2.materials.append(mats[part])
        o2=bpy.data.objects.new(part, me2)
        FOX.objects.link(o2)
        out[part]=o2
        print(f"  {part}: {len(faces)} faces")
    bm.free()
    bpy.data.objects.remove(obj, do_unlink=True)
    return out

PAWS={'FL':(0.104,-0.144),'FR':(-0.104,-0.144),'BL':(0.106,0.242),'BR':(-0.107,0.241)}
def nearest_paw(c):
    return min(PAWS, key=lambda k:(c.x-PAWS[k][0])**2+(c.y-PAWS[k][1])**2)
TAIL_Y=0.375
def body_classify(c,cc):
    if c.y>TAIL_Y:
        return 'Tail.4' if cc=='C' else 'TAILORANGE'
    if cc=='D': return 'Paw.'+nearest_paw(c)
    if c.z<0.21: return 'Leg.'+nearest_paw(c)
    if cc=='C': return 'Belly'
    return 'Body'
body_mats={'Tail.4':MATS['cream'],'TAILORANGE':MATS['orange'],'Belly':MATS['cream'],'Body':MATS['orange']}
for k in PAWS: body_mats['Paw.'+k]=MATS['brown']; body_mats['Leg.'+k]=MATS['orange']
print("split body"); parts=split(bpy.data.objects["Fox_Body_Chest_Paws_Tail"], body_classify, body_mats)
# tail orange -> 4 bands by y quantile
to=parts['TAILORANGE']
me=to.data; ys=sorted(p.center.y for p in me.polygons)
qs=[ys[len(ys)*i//4] for i in (1,2,3)]
def tail_classify(c,cc):
    i=sum(1 for q in qs if c.y>q)
    return f"Tail.{i}"
print("split tail"); split(to, tail_classify, {f"Tail.{i}":MATS['orange'] for i in range(4)})

def head_classify(c,cc):
    if cc=='C': return 'Muzzle'
    return 'Head'
print("split head"); split(bpy.data.objects["Fox_Head"], head_classify, {'Muzzle':MATS['cream'],'Head':MATS['orange']})
for s in ('L','R'):
    def ear_classify(c,cc,s=s):
        return {'C':f'InnerEar.{s}','D':f'EarTip.{s}'}.get(cc, f'Ear.{s}')
    print("split ear",s); split(bpy.data.objects[f"Fox_Ear_{s}"], ear_classify, {f'InnerEar.{s}':MATS['cream'],f'EarTip.{s}':MATS['brown'],f'Ear.{s}':MATS['orange']})

def rename(old,new,mat):
    o=bpy.data.objects[old]; o.name=new
    for ca in list(o.data.color_attributes): o.data.color_attributes.remove(ca)
    o.data.materials.clear(); o.data.materials.append(MATS[mat])
    return o
def join(names,new,mat):
    objs=[bpy.data.objects[n] for n in names]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    bpy.ops.object.join()
    return rename(objs[0].name,new,mat)
for s in ('L','R'):
    rename(f"Fox_EyeWhite_{s}",f"EyeWhite.{s}",'white')
    rename(f"Fox_Iris_{s}",f"Iris.{s}",'iris')
    rename(f"Fox_Pupil_{s}",f"Pupil.{s}",'black')
    rename(f"Fox_Brow_{s}",f"Brow.{s}",'brown')
    rename(f"Fox_UpperEyelid_{s}",f"Eyelid.{s}",'black')
    join([f"Fox_EyeHighlight_{s}_1",f"Fox_EyeHighlight_{s}_2"],f"EyeShine.{s}",'white')
join(["Fox_Nose","Fox_Nostril_L","Fox_Nostril_R"],"Nose",'black')
join(["Fox_Philtrum","Fox_Smile_L","Fox_Smile_R"],"Mouth",'black')
join(["Fox_Forelock_1","Fox_Forelock_2","Fox_Forelock_3"],"HairTuft",'orange')
join(["Fox_Chest_SoftLayer_1","Fox_Chest_SoftLayer_2","Fox_Chest_SoftLayer_3"],"Chest",'cream')


# ---- blush: flat subdivided discs snapped onto the cheek surface (no bulge)
import math
for s,sx in (('L',1),('R',-1)):
    # a slightly domed cap keeps the patch round once it lands on the cheek,
    # instead of the flat disc that the curved surface squashed into an oval
    bpy.ops.mesh.primitive_circle_add(vertices=28, radius=0.040, fill_type='TRIFAN',
        location=(sx*0.155,-0.325,0.558), rotation=(math.pi/2, 0, sx*0.30))
    b=bpy.context.active_object; b.name=f"Blush.{s}"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bm=bmesh.new(); bm.from_mesh(b.data)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)
    bm.to_mesh(b.data); bm.free()
    mod=b.modifiers.new("wrap",'SHRINKWRAP'); mod.target=bpy.data.objects["Muzzle"]
    mod.auxiliary_target=bpy.data.objects["Head"]
    mod.wrap_method='PROJECT'; mod.use_negative_direction=True; mod.use_positive_direction=True
    mod.use_project_x=False; mod.use_project_y=True; mod.use_project_z=False
    mod.cull_face='OFF'; mod.offset=0.003
    bpy.ops.object.modifier_apply(modifier="wrap")
    # face outward
    bm=bmesh.new(); bm.from_mesh(b.data); bm.normal_update()
    avg=Vector((0,0,0))
    for f in bm.faces: avg+=f.normal
    if avg.dot(Vector((sx,-1,0)))<0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.to_mesh(b.data); bm.free()
    b.data.materials.append(MATS['pink'])
    for c in b.users_collection: c.objects.unlink(b)
    FOX.objects.link(b)
    print("blush",s,len(b.data.polygons))

# smooth shading + purge
for o in FOX.objects:
    for p in o.data.polygons: p.use_smooth=True
    o.data.update()
for m in list(bpy.data.materials):
    if m.users==0: bpy.data.materials.remove(m)
for im in list(bpy.data.images):
    if im.users==0: bpy.data.images.remove(im)
bpy.ops.outliner.orphans_purge(do_recursive=True) if False else None

# ---- validate
REQ="Body Head Chest Muzzle Nose Cheek.L Cheek.R Ear.L Ear.R InnerEar.L InnerEar.R EyeWhite.L EyeWhite.R Iris.L Iris.R Pupil.L Pupil.R EyeShine.L EyeShine.R Brow.L Brow.R Leg.FL Leg.FR Leg.BL Leg.BR Paw.FL Paw.FR Paw.BL Paw.BR Tail.0 Tail.1 Tail.2 Tail.3 Tail.4 HairTuft".split()
names=[o.name for o in FOX.objects]
missing=[n for n in REQ if n not in names]; extra=[n for n in names if n not in REQ]
mats=sorted({m.name for o in FOX.objects for m in o.data.materials})
tris=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in FOX.objects)
print("REPORT nodes",len(names),"missing",missing,"extra",extra)
print("REPORT materials",mats)
print("REPORT tris",tris)
bad=[n for n in names if '.0' in n and not n.startswith('Tail')]+[m for m in mats if m not in PAL]
assert not bad, bad
for o in FOX.objects:
    assert tuple(o.location)==(0,0,0) and tuple(o.scale)==(1,1,1), o.name

# ---- export (z-up kept: app rotates -90 about x)
bpy.ops.object.select_all(action='DESELECT')
for o in FOX.objects: o.select_set(True)
kw=dict(filepath=OUT_GLB, export_format='GLB', use_selection=True, export_yup=False, export_apply=True,
        export_materials='EXPORT', export_normals=True, export_texcoords=False, export_animations=False,
        export_skins=False, export_morph=False, export_cameras=False, export_lights=False)
for extra_kw in ({'export_vertex_color':'NONE'},{}):
    try:
        bpy.ops.export_scene.gltf(**kw, **extra_kw); break
    except TypeError as e: print("retry export without",extra_kw,e)
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND, compress=True)
print("DONE")

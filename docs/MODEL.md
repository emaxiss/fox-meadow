# The 3D fox model

Read this before touching anything in `art/blender/`. The app drives the model
entirely through **node names and material names**, so a re-export that renames
either one silently breaks customisation with no error.

## Files

| Path | What it is |
| --- | --- |
| `public/models/cartoon_fox.glb` | What the app loads. z-up, 46 named meshes. **Generated — do not hand-edit.** |
| `art/blender/cartoon_fox.blend` | The editable working file |
| `art/blender/split_sculpt_fox.py` | Splits the original sculpt into editable parts |
| `art/blender/polish_fox.py` | Refines the split sculpt |
| `art/blender/repair_fox_parts.py` | Closes split surfaces, authors Puff/round ears, exports the final game model |
| `art/blender/sculpt-pass/` | The original sculpt plus its progress renders (~53 MB, untracked) |
| `public/models/meadow_kit.glb` | The meadow scenery kit. y-up, ~31k tris, 560 KB. **Generated — do not hand-edit.** |
| `art/blender/build_meadow_kit.py` | Builds the kit from primitives, headless |
| `art/blender/meadow_kit.blend` | The kit, saved after the build, laid out in a row |

## Regenerating the GLB

The sculpt is a single merged body mesh painted with vertex colours. The script
splits it into the app's named parts by colour region and flattens 12 descriptive
materials down to the 7 the app knows about.

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b \
  art/blender/sculpt-pass/cartoon_fox_sculpt.blend \
  --python art/blender/split_sculpt_fox.py
```

Headless is the reliable path. The Blender MCP integration only works when the
Blender GUI is open with the add-on server started.

### Fox sculpt polish

The current working file includes a Blender geometry pass: fuller lower cheeks,
rounder toes with the soles planted, and a broader tail with a lifted tip.
Coincident normals are averaged across split material regions to keep their
shading continuous. The original 41 mesh names, seven materials, z-up coordinates and
baked transforms are preserved. The repair pass below adds five alternative meshes.

![Before and after the Blender refinement](images/fox-model-polish.png)

After rebuilding the split sculpt, apply the refinement followed by the repair pass:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b \
  art/blender/cartoon_fox.blend --python art/blender/polish_fox.py
/Applications/Blender.app/Contents/MacOS/Blender -b \
  art/blender/cartoon_fox.blend --python art/blender/repair_fox_parts.py
```

Use `-- --render-dir /tmp/fox-renders` to also render front, three-quarter and
side views. `--blend-output` and `--glb-output` can target candidate files before
replacing the working model.

Each mesh retains its pre-polish coordinates in the `fox_polish_original`
attribute. Repeating the script replays the same pass without compounding it.
For subsequent manual sculpting, export those edits directly; rerunning this
script intentionally restores its retained starting coordinates first.
The runner uses its separate 2D drawing and is unaffected by this Blender pass.

### How the split classifies geometry

| Region | Rule |
| --- | --- |
| Tail | `y > 0.375` |
| Legs | `z < 0.21` |
| Paws | dark (cocoa) vertex colour, assigned to the nearest paw centroid |
| Belly / tail tip | cream vertex colour |

Blush is **not** recoverable from vertex colour — it shares a gradient with the
orange-to-cream body blend. It is generated separately as a circle shrink-wrapped
onto the cheek with `PROJECT` along the y axis.

## The contract

`src/parts/FoxModel.tsx` looks parts up by exact, case-sensitive name.

**Materials (7):** `orange`, `cream`, `brown`, `black`, `white`, `iris`, `pink`

**Nodes:** `Body`, `Head`, `Chest`, `Muzzle`, `Nose`, `Ear.L/R`, `InnerEar.L/R`,
`EyeWhite.L/R`, `Iris.L/R`, `Pupil.L/R`, `EyeShine.L/R`, `Brow.L/R`,
`Leg.FL/FR/BL/BR`, `Paw.FL/FR/BL/BR`, `Tail.0`–`Tail.4`, `HairTuft`,
`Belly`, `Mouth`, `EarTip.L/R`, `Blush.L/R`, `TailPuff`, `EarRound.L/R`, `InnerEarRound.L/R`

**Known deviation:** `Cheek.L/R` do not exist. The cheek tufts are part of `Head`.
The "smooth" fur option therefore hides only `Chest` and `HairTuft`.

## Gotchas that will bite you

**Axes.** `x` = left/right, `y` = length (head is at `-y`), `z` = up. This is not
the axis order most three.js code assumes.

**Transforms are baked.** Every node's local transform is empty; the geometry
carries the position. Two consequences:

1. Parts split from one original mesh (`Body`/`Belly`/`Chest`,
   `Head`/`Muzzle`/face pieces, `Ear`/`InnerEar`/`EarTip`) must be scaled around
   a **shared anchor**, or they drift apart instead of moving as one piece.
2. Per-part style scaling has to *compose* with the head-shape scaling —
   `setScaleComposed()` exists for exactly this. Applying them independently
   makes eyes and noses float off the face.

**Generated geometry.** Runtime eyelids, mouths, brows, blush outlines and shaped noses
replace or supplement the authored face pieces. `faceGeometry.ts` projects brows
and every blush vertex onto the actual head/muzzle surface; the complete face
assembly then follows the head scale and neck offset. Mouth rims must scale their
depth along with their width and height.

**Closed parts.** The repair pass seals the cut surfaces of all structural meshes;
only the two blush surface decals intentionally have an open outline. Puff uses
`TailPuff`, a complete solid, instead of hiding four slices of the long tail.
Round ears use the four new outer/inner meshes. `bodyFit.ts` deforms adjacent body,
leg and paw material regions with one continuous map, keeping the soles grounded
and the neck/tail attachments aligned. Each rendered fox owns its geometry.
See [the asset review](ASSET_REVIEW.md) for the full option ledger and visual checks.

**Shared materials.** Tail, ear and paw nodes are given private material clones
at load time (see `OWN_MATERIAL`) so they can be recoloured independently while
everything else keeps sharing.

## The meadow kit

Forty-eight named meshes: scenery uses one object per material for instancing,
and the bear/dog/polar bear use separate face and limb meshes for animation:

| Objects | Nominal size | Notes |
| --- | --- | --- |
| `TreeRound_Trunk/_Crown` | 9 tall | plump asymmetric crown |
| `TreePine_Trunk/_Crown` | 11 tall | soft stacked tiers |
| `TreeBroad_Trunk/_Crown` | 8 tall | wide, layered, low |
| `Oak_Trunk/_Crown` | 16 tall | the landmark; one instance |
| `Bush` | 1.4 tall | also scaled up and lifted as clouds |
| `Rock_A`, `Rock_B` | ~1 | displaced icospheres |
| `Acorn_Nut`, `Acorn_Cap` | 0.5 tall | instanced per acorn, bob and spin per frame |
| `Flower_Stem/_Petal/_Center`, `Clover` | ~0.4 | ground cover |
| `Bear_Body`, `Bear_Snout`, `Bear_Nose`, `Bear_Leg` | ~2 tall | one bear; `Bear_Leg` has its origin at the hip and is placed four times |
| `Bear_Eye`, `Bear_Brow`, `Bear_Mouth` | face-sized | at the origin; the app places two eyes and two brows and animates the expression (shut, startled, angry) |

The dog adds `Dog_Body`, `Dog_Snout`, `Dog_Nose`, `Dog_Ears`, `Dog_Collar`,
`Dog_Tag`, `Dog_Tail`, `Dog_Leg`, `Dog_Eye`, `Dog_Brow` and `Dog_Mouth`.
It shares the bear's face/hip anchors and `MeadowAnimal` pose renderer, scaled to
70% of the bear. Its tail has a local origin at the base and wags separately.
All eleven dog pieces are generated in `build_meadow_kit.py` and preserved in
the editable meadow kit. `dog.ts` adds the sleep/patrol cycle and delegates
warning/chase/catch/return logic to `stepBear` with the dog's own home position.

The winter variant adds seven `Polar_*` meshes, with cream-white fur and a
cool pale muzzle, sharing the bear's geometry and animation anchors. Six new
collectible meshes (`Berry_Nut/_Cap`, `Mushroom_Nut/_Cap`, `Crystal_Nut/_Cap`)
join the acorn pair. Each type is instanced independently with bobbing/spinning
pickup animation. Snowy scenery uses private material overrides, preserving
the meadow kit's original green materials. The kit is 38,512 triangles and
702,884 bytes.

Trees are instanced at `h / nominal` so the generator's height drives scale.
Rebuild with:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b \
  --python art/blender/build_meadow_kit.py -- public/models/meadow_kit.glb
```

The shapes come from unioning primitives with a **voxel remesh** and then
smoothing, which is what makes them read as sculpted rather than primitive.
Keep object names exact: `WorldScene.tsx` looks them up by name.

## Gait

The fox GLB has no armature. `FoxModel` takes a `motion` ref (`FoxMotion`: phase,
stride, bob, wag, air). Diagonal leg pairs trot, while airborne poses reach the
front legs forward and trail the hind legs. `poseFit.ts` bends the fitted rest
geometry around shared hip pivots and fades the motion to zero before the
original sculpt's cut lines. Leg and paw regions use the same weights, so the
ankle boundary remains joined. All tail slices use the same root and continuous
weight field; the body/tail boundary stays fixed while the tip wags. Poses always
start from a retained rest copy and do not accumulate deformation.

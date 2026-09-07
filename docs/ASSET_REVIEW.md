# Fox asset review — 7 September 2026

Reviewed **137/137 selectable options** individually in four 3D views (front,
three-quarter, side, rear), alongside the SVG picker and canvas runner. Also
reviewed **32 mixed configurations**: every body × tail pair in a stride/jump
pose, and every head × ear pair with varied legs, expressions and outfits.
The review covers fox parts and their integration; meadow scenery is separate.
Every individual choice is covered; the mixed checks sample interactions rather
than claiming every possible combination was rendered.

## Repairs

- **Tails:** Puff previously exposed a hollow slice. Blender now supplies a complete
  Puff solid. Sealed the original split meshes, retained complete tips, and made
  tail deformations and wag weights continuous across all five slices.
- **Body and feet:** replaced independent scaling with a shared deformation that
  keeps ankles joined and feet grounded. Head and tail roots follow the body.
  Weighted leg bends keep the upper cut edges attached during movement.
- **Ears:** authored complete round ears with inset interiors; big/folded ears and
  all their layers now follow the head shape. Ear tips follow the selected ear shade.
- **Face:** rebuilt blush outlines directly on the cheek surface; replaced inflated
  closed eyelids with seated creases; corrected floating/reversed brows, excessive
  mouth-rim depth, and shaped heart/triangle noses. All face pieces move with the head.
- **Accessories:** seated hats, narrowed the top-hat brim to clear ears, added neck
  ribbons, and positioned backpacks from the actual back surface.
- **Previews:** shared silhouette framing for builder/lobby and gallery, accounting
  for body height, long legs, head, ears, hats and perspective depth. Removed the
  overlaid name badge that covered the mouth/feet in the builder. Each fox owns its geometry so
  changing one fox cannot distort another saved fox.
- **Runner:** implemented the missing Laugh and Kitty mouth variants.

Puff before:

![Original hollow Puff tail](images/fox-tail-before.png)

Puff after:

![Complete Puff tail, four views plus picker and runner](images/fox-tail-after.png)

## Complete selectable-option ledger

All choices below were captured and inspected. “None” and “Match fur” are included.
The 52 part/expression/accessory options and 85 color choices total 137.

| Slot | Count | Reviewed choices |
| --- | ---: | --- |
| hat | 4 | None, Party hat, Top hat, Head bow |
| neckwear | 3 | None, Bow tie, Bandana |
| bodyAccessory | 2 | None, Backpack |
| accessoryColor | 14 | Classic, Rust, Golden, Sunshine, Cherry, Coral, Rose, Berry, Midnight, Ocean, Mint, Lime, Slate, Arctic |
| body | 4 | Round, Bean, Chunky, Tall |
| head | 4 | Round, Wedge, Chubby, Heart |
| legs | 3 | Stubby, Long, Socks |
| tail | 4 | Bushy, Curly, Wispy, Puff |
| fur | 2 | Fluffy, Smooth |
| ears | 4 | Pointy, Big, Round, Folded |
| mouth | 4 | Smile, Laugh, Tongue, Kitty |
| nose | 4 | Button, Triangle, Heart, Boop |
| furColor | 14 | Classic, Rust, Golden, Sunshine, Cherry, Coral, Rose, Berry, Midnight, Ocean, Mint, Lime, Slate, Arctic |
| bellyColor | 4 | Cream, Snow, Peach, Smoke |
| eyeColor | 5 | Cocoa, Amber, Forest, Sky, Violet |
| tailColor | 15 | Match fur, Classic, Rust, Golden, Sunshine, Cherry, Coral, Rose, Berry, Midnight, Ocean, Mint, Lime, Slate, Arctic |
| earColor | 15 | Match fur, Classic, Rust, Golden, Sunshine, Cherry, Coral, Rose, Berry, Midnight, Ocean, Mint, Lime, Slate, Arctic |
| pawColor | 10 | Match fur, Cocoa, Ink, Snow, Cream, Rust, Rose, Midnight, Mint, Sunshine |
| blushColor | 8 | Peach, Rose, Berry, Coral, Plum, Sky, Mint, None |
| blush | 6 | Round, Oval, Wide, Heart, Star, Stripes |
| eyes | 8 | Round, Happy, Sparkle, Sleepy, Angry, Sad, Surprised, Wink |

## Reproducing the review

With the Vite development server on port 5173:

```bash
node art/fox-asset-audit/capture.mjs after
node art/fox-asset-audit/mixes.mjs
node art/fox-asset-audit/screens.mjs
npm test
npm run lint
npm run build
```

The [interactive audit scene](http://127.0.0.1:5173/art/fox-asset-audit/index.html)
uses the actual application renderers. The [screenshot index](../art/fox-asset-audit/results.html)
links every individual capture and the mixed cases. Generated screenshot folders
are ignored by git; the [ledger](../art/fox-asset-audit/ledger.json), capture tools
and [Blender topology report](../art/fox-asset-audit/topology.json) are retained.

Validation: **148 tests pass**, lint passes, production build passes. Regression
checks read the shipped GLB, check all 44 structural solids for open edges, check
body/leg/tail attachments, project all six blush outlines onto the actual skull,
and verify motion pins roots and returns to the rest pose. The two blush decals
are intentional surface patches. Desktop (1440 px) and mobile (390 px) builder/full-face and gallery views, plus
lobby, meadow movement and the runner screen were captured and inspected. Browser
captures recorded no JavaScript errors.

The SVG picker and runner retain their existing 2D art style; they are not renders
of the Blender sculpt. “Smooth” still hides the chest tuft and hair tuft; cheek
fur is part of the head sculpt.

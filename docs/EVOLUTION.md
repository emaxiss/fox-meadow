# How the fox evolved

This project was built in public, one small step at a time. Nothing here was
planned up front beyond the first spec — each stage happened because the
previous one was in front of us and something about it was worth improving.

This document is the trail of that, so the next stage has somewhere to start
from. Stage 7 onwards is intentionally empty.

---

## Stage 0 — A spec and a scaffold

**Where it started:** a design doc for a kid-friendly fox builder
and a plan to go with it.

Vite + React + TypeScript + Vitest, and a parts manifest describing a fox as
layers: head, ears, eyes, tail. Every layer was a transparent PNG stacked at a
fixed z-index.

**What it taught us:** the layered compositor was more machinery than the art
justified. Six good whole-fox images beat twenty-four parts that had to line up
perfectly.

---

## Stage 1 — Six foxes, six furs, four scenes

The layered compositor was replaced by pre-rendered foxes. Pick a fox, pick a
fur colour, pick a backdrop, name it, save it. The fur colours were CSS/canvas
`filter` palette swaps, so one image served every colour.

Persistence arrived here too: a Zustand store writing a sanitised config to
localStorage, designed so that a config saved before fur and scenes existed
would still hydrate cleanly instead of crashing.

**Shipped:** the whole builder, working, deployable.
**Limitation:** you could pick a fox, but you could not *make* one. Every player
ended up with one of six.

---

## Stage 2 — The runner

An endless runner, so the fox had something to do. Pure game logic in
[`src/runner/engine.ts`](../src/runner/engine.ts) — `tick`, `jump`, `start` as
plain functions over a state object, with no canvas anywhere near them. That
choice is why the physics, spawning and collision rules are all unit-tested
today and why every later change to them was cheap.

The first version was one rock, one jump, one distance counter.

---

## Stage 3 — From flat art to a real 3D fox

The biggest jump. The pre-rendered PNGs became a procedural SVG fox
([`src/parts/FoxAvatar.tsx`](../src/parts/FoxAvatar.tsx)), then a genuine 3D
model on a react-three-fiber stage.

The model pipeline is the interesting part. A sculpted fox arrived as a single
merged mesh with 30 arbitrarily-named nodes and 12 materials — beautiful, but it
ignored the naming contract the app drives everything through. Rather than
remodel it, [`art/blender/split_sculpt_fox.py`](../art/blender/split_sculpt_fox.py)
splits that sculpt into the app's named parts by vertex-colour region and
collapses the materials down to seven. 7.2 MB became 1.6 MB.

That contract is now load-bearing:
[`src/parts/FoxModel.tsx`](../src/parts/FoxModel.tsx) finds every part by node
name and recolours by material name. See
[MODEL.md](MODEL.md) before touching the `.blend`.

**Shipped:** a real 3D fox you can rotate, with body/head/leg/tail/ear shapes
that actually change the geometry.

---

## Stage 4 — Making it yours

Customisation went deep. Fur went from 6 colours to 14, and colour stopped being
one global choice: tail, ears, paws and blush each got their own palette, with a
`MATCH` sentinel so "same as the body" stays the default and stays in sync.

The face became its own view — the stage glides into a head-only close-up when
you open the Face tab — because the detail work needed the camera closer:

- **Eyes** grew from a few styles to eight, drawn as real geometry. Eyelids and
  brows are generated polar caps of the eye ellipsoid, so "happy" genuinely
  closes the eye with an upward lash seam and "wink" closes one side lower than
  the other.
- **Blush** became shaped patches (round, oval, wide, heart, star, stripes) with
  their own colours, remapped in the cheek plane.
- **Mouths** became real geometry too: smile, laugh, tongue and kitty, built from
  tubes and torus rims anchored to the muzzle front.

Saved foxes became a collection rather than a single slot. Every save is a new
fox, so editing one and saving keeps both. **My foxes** lists them as wide cards,
each with a live 3D view, every attribute as a chip, and that fox's own best run.

**A note on how these got built:** several of these took three or four passes.
The mouth was too high, then too low, then hidden behind the nose before the
anchor was derived from the muzzle geometry rather than guessed. Happy eyes were
rejected twice. That iteration is normal here and worth budgeting for — the
model has baked transforms, so anything placed on the face has to be positioned
from the geometry, not from constants.

---

## Stage 5 — The runner grows up

The runner caught up with the builder.

**Animation.** The runner fox is drawn on canvas from the same parts config as
the builder ([`src/runner/foxSprite.ts`](../src/runner/foxSprite.ts)) and posed
by [`src/runner/pose.ts`](../src/runner/pose.ts): a rotary gallop with four
articulated legs, head bob, tail wag, ear lag, a tuck on takeoff, a gather
before landing, and a squash on impact.

**Feel.** The jump arc was tuned across four commits — longer, then longer but
not higher, then higher *and* longer — and obstacles were spaced twice as far
apart to match. Air control landed after that: lunge forward, hold back, or
fast-drop while airborne.

**Content.** Obstacles went from rocks alone to rocks, stumps, bushes, logs, dug
holes and sleeping dogs. Four run scenes (sunny mountains, snowy peaks, desert,
rainy valley) each carry their own sky, terrain, treeline and weather.
Backgrounds gained a sun, parallax snow-capped mountains, layered clouds and
flying birds.

**Sound.** Fully synthesised in [`src/runner/sound.ts`](../src/runner/sound.ts)
with WebAudio — no audio files ship. Effects and music are on separate buses so
music can be muted while footsteps and barks survive.

**A mechanic instead of a wall.** The sleeping dog is the one obstacle that does
not end the run. Bump it and it wakes with a startled hop, then chases, barking.
Every dog you wake joins the pack, and they do not tire — the run ends when they
catch you or when you hit something else.

**The view.** Widened to 1280×400, with every background layer retiled to match.

---

## Stage 6 — The meadow (current)

The second game. The runner stayed exactly as it was; the meadow is a separate
screen reached from **Explore** in the builder and on every gallery card.

**Where it came from.** A separate review pass (concept art, a six-layer depth
study and a written recommendation) argued for one compact, cozy clearing
around the existing fox: a sandy S-trail, grove clusters, one big oak as the
landmark, warm key light with cool fill, and the fox as the strongest warm
accent. That review also pointed at the parked `src/world/` logic and said
"reuse this, don't restart" — so it was reused, and gained a trail, a
landmark, bushes and camera-relative input.

**The scenery is a Blender kit.** Rather than sphere-and-cone trees, seventeen
props were modelled headless in Blender
([`art/blender/build_meadow_kit.py`](../art/blender/build_meadow_kit.py)):
three tree families, the oak, two rocks, a bush, an acorn, a flower and clover.
Each is primitives unioned with a voxel remesh and smoothed into a rounded,
asymmetric mass, one object per material so the app can instance them. The
whole kit is 14k triangles and 275 KB.

**The fox walks.** The GLB has no rig, and a fox sliding across a meadow with
frozen legs would have looked worse than the 2D runner. Instead each leg and
paw rotates from a hip pivot derived from its own geometry, layered on top of
the anchored part scaling the builder already does, in diagonal pairs at a
rate tied to distance covered. The tail wags from its root the same way.

**The loop.** Spawn, follow the trail, collect 14 acorns along it and 10
hidden off it, reach the oak, see your time. Keyboard or a drag-anywhere touch
stick. The camera follows from behind, eases round as you turn, and pulls in
when a crown would otherwise swallow it.

**Jumping, then platforms.** A jump arrived first (Space or tap, a leap pose
in the air, pitch on the arc), then rocks became things to land on and bushes
things to hop. The landing check exposed a real floating-point bug: an arc can
end at `y ≈ 1e-16`, grounded but never zeroed. One epsilon later, 123 tests.

**A quiet lullaby.** The runner's music engine became tune-driven, and the
meadow got its own slow pentatonic loop at less than half the level, with a
separate remembered switch.

**A bear.** The meadow's first creature: a chunky sleeper from the same
Blender kit (four extra props, legs as a separate mesh swung from the hip).
Touch it and it chases at a pace between the fox's walk and run, cannot reach
a fox on a rock (it waits underneath rather than orbiting, which the first
version did), gives up on a long chase and goes home. Being caught sends the
fox back to the start. All of it is pure logic in `stepBear`, tested.

It then learned to act the part. The kit's face pieces were split out (eye,
brow, mouth, nose) so the app can pose them: it lies down with its eyes squashed
shut while it sleeps, and waking is a `waking` state of its own, 1.7 s during
which it cannot move or catch: eyes snap wide with a "!", it stands, glances
left and right, and only then drops its brows and opens its mouth to charge.
The pause doubles as the fox's head start.

**Mouse looks, keys move.** The first meadow let a mouse drag steer the fox,
which fought the keyboard. It now has the usual third-person split: keys move,
mouse drag orbits the camera (yaw and elevation), wheel zooms, and after a drag
the camera holds for a couple of seconds before easing back behind the fox.
Touch keeps a stick on the left half and orbits with the right, one thumb each.

**Tails that differ, and a grumpy mouth.** The tail styles had been the same
brush at three sizes. `tailShape.ts` now carries each tail vertex onto a spine
curve per style: Wispy is a long thin whip with a wave and a droop, Curly a
tight coil rolled up over the rump, Bushy fuller through the middle; Puff stays
its own pompom mesh. The mouth picker gained Grumpy, a turned-over smile, drawn
in all three renderers (3D tube, SVG thumbnail, runner sprite).

**A lobby.** With two games, the builder was no longer the natural front door.
The app now opens on the fox itself with five tiles: Play, Explore, Customize,
My foxes, Settings. Settings collected the sound switches that had been living
inside each game and added "Start fresh". The gallery lost its attribute chips
along the way, once it was clear nobody read them.

**What was deferred from the concept:** the brook and bridge (pure scenery, not
in the generator), 3D option thumbnails, and a 3D side-view runner.

---

## Stage 7 — Next

Deliberately open. The natural directions from here:

**Finish the concept.** The brook and footbridge, a second grove family with
broad leaves, distance fog tuned against the hills, and a time-of-day pass.

**Persist the meadow.** Best acorn time per fox, next to the runner's best run
on the gallery card. The store pattern (`recordBest`) is already there.

**A rig.** The procedural trot works, but a real walk/run cycle with planted
feet and turn blending would need a skinned fox. That is a modelling task with
one hard constraint: the builder's per-part scaling must keep working on the
rigged mesh.

**Bringing shapes to the 2D renderers.** The four mouth styles and eight eye
styles exist in 3D, but [`src/parts/FoxAvatar.tsx`](../src/parts/FoxAvatar.tsx)
(the option thumbnails) and [`src/runner/foxSprite.ts`](../src/runner/foxSprite.ts)
(the running fox) still draw a fixed smile. Closing that gap would make the
option cards honest.

**Runner extras.** Coins or collectibles, a double jump, per-scene obstacle sets,
a difficulty curve beyond raw speed.

**Sharing.** Snapshot the fox as a PNG; a shareable link that encodes the parts
config so a fox can travel without a backend.

**Accessories.** Hats, collars, scarves — the parts catalogue in
[`src/parts/parts.ts`](../src/parts/parts.ts) is structured to take new slots,
and `FoxModel` already handles per-part material isolation.

**Profiling.** The provisional targets were 60 fps desktop and a stable 30
fps on a midrange phone. Neither has been measured yet; the meadow enables
2048px shadow maps and a 200×200 terrain, which are the first knobs to turn.

### If you are adding a stage

The patterns that have held up across all five stages, and are worth keeping:

- **Logic stays pure.** Game rules live in `engine.ts` as functions over state.
  Rendering reads that state. This is why the physics is testable.
- **The model contract is exact.** Node and material names are case-sensitive
  and load-bearing. Re-export from Blender via the split script, never by hand.
- **Persisted data gets sanitised on read.** Every store hydrates defensively so
  that older saved data never crashes a newer build.
- **One canvas for many 3D views.** The gallery renders every card through a
  single WebGL context using drei's `View`, which is what keeps a long list of
  foxes from exhausting context limits.
- **Scenery is generated, never hand-placed.** Both the fox and the meadow kit
  come out of Blender scripts that can be re-run; the level comes out of a
  seeded generator. Nothing in the world is a one-off.

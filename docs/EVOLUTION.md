# How the fox evolved

This project was built in public, one small step at a time. Nothing here was
planned up front beyond the first spec — each stage happened because the
previous one was in front of us and something about it was worth improving.

This document is the trail of that, so the next stage has somewhere to start
from. Stage 6 onwards is intentionally empty.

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

## Stage 5 — The runner grows up (current)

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

## Stage 6 — Next

Deliberately open. The natural directions from here:

**The 3D world.** Started and parked. `src/world/` holds a movement/input/audio
prototype for a walk-run-collect world, unwired from the app. The intent was
always to graduate the fox out of a side-scroller. It stopped because the runner
was the better thing to finish first.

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

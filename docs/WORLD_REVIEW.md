# Expanded world review

The Meadow and Snowfall Valley have a 58-unit radius, up from 46, and 36 finds
instead of 24. Their trails differ; scenery, off-trail finds, trail offsets
and collectible types are reproducible from the expedition seed. Entering a
world or replaying creates a new layout. Snowfall Valley has snowy pines,
falling snow and the Blender-authored Polar material variant of the bear.

The dog still sleeps and patrols peacefully until approached. Shared chase
movement brakes while turning, follows a cached navigation grid around trees,
rocks and the landmark, and checks catches after resolving collisions. The
dog has a smaller collision footprint. Safe approach points let an animal
reach a grounded fox beside a trunk without entering the trunk. Jumping onto
a rock still protects the fox; animals eventually give up and return home.

Replay resets the fox, camera, controls, animal state, collected items and
clock. Keyboard listeners keep the same controls object after that reset.
The phone layout gives the world the available screen height and condenses
the instructions into one touch hint.

Validation:

- `npm test`: 172 passing tests, including all existing fox asset, builder,
  runner and bear tests.
- Generation checks over 50 seeds per biome: complete counts, all three
  types, deterministic layouts, safe placement and use of the expanded area.
- Grid reachability checks over 20 seeds per biome: all 36 finds accessible
  from spawn on foot.
- Chase regressions: every initial heading at 20/60/120 fps, changing target
  direction, multiple obstacles, targets across 20 generated levels, return
  home, collision boundaries and a fox standing tightly beside a tree.
- GLB contract checks for all dog, polar bear and collectible meshes, including
  the polar coat's color difference.
- World-picker UI test: both worlds, completion, fresh layout, cleared counters,
  world switching and return home.
- `npm run lint` and `npm run build` pass. Vite retains its existing warning
  about the large shared JavaScript chunk.
- `art/world-review/check.mjs`: desktop keyboard movement, jumping, camera
  input, dog/polar warning and chase, caught feedback, all pickups, completion,
  restart and movement after restart; phone touch movement in both worlds.
- `art/world-review/production.mjs`: both worlds load and collect items using
  keyboard controls from the production preview, with no development hooks,
  JavaScript errors or failed local asset responses.

Run the browser review with the Vite development server on port 5173. For the
production check, build first and run `npm run preview -- --host 127.0.0.1
--port 4174`. Screenshots stay local in `art/world-review`; representative
winter screenshots are in `docs/images`.

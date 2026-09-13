# Cabin exploration

Both outdoor biomes contain a compact log cabin southwest of spawn. The
exterior is scaled to 65% of its original size (7.8 by 6.5 units), independently
of the spacious interior. Its collision footprint and doorway use that same scale. Its foundation
blends into the terrain; the generator keeps scenery and finds clear of the
building. Player collisions use the footprint, and animals route around it.

The doorway offers an E-key or touch-button interaction. Entering loads a
separate 28-by-30-unit playable interior with a flat wooden floor, log walls,
hearth, dining table, pantry, two beds, reading chair, books and storage chest.
The ceiling is open for camera visibility. The follow camera has a wider,
higher indoor view, and the near doorway leaves the fox visible.

Twenty-four finds (12 fish and 12 acorns) appear in open aisles. Furniture and
room boundaries collide with the fox. Leaving at the doorway returns to the
same outdoor seed, just outside the front door and facing away from it.
Collections and outdoor animal state persist across visits in an expedition.
Completing a collection also offers Keep exploring; indoor completion offers
Go outside. A fresh layout resets both inventories and both simulations.

The cabin and fish use editable Three.js geometry in `CabinScene.tsx`.
Layout, collisions, doorway positions and seeded finds live in `cabin.ts`.
The existing fox and outdoor Blender meshes are reused without modification.

Checks completed:

- 178 unit/component tests pass, including 200 cabin seed/type/count checks,
  collectible clearance, furniture collision, room containment, exit proximity,
  connected floor aisles and both outdoor cabin clearings.
- Lint and production build pass; Vite still reports its existing shared
  JavaScript chunk-size advisory.
- Desktop browser checks cover entry with E, movement, jumping, fish/acorn
  pickups, partial collection, exit, re-entry with progress preserved, all 24
  finds, completion and return to each original biome.
- Phone checks cover touch entry, joystick movement, touch exit, viewport fit,
  indoor completion, and resetting both worlds from the replay button.
- Existing outdoor browser regression covers both worlds' movement, animal
  warning/chase/catch, all 36 outdoor finds, completion and movement after replay.

Browser scripts and results are in `art/cabin-review`; PNG captures remain
local except the representative interior image in `docs/images`.

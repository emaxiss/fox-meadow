Shared population review
========================

Run `node art/population-review/check.mjs` against the feature preview on port
5178. Set `FOX_REVIEW_URL` to check a different server. Screenshots are local
artifacts and ignored by Git.

The desktop Meadow and touch Snowfall checks cover:
- Exactly three persistent IDs, with only residents in the current area visible.
- Outdoor residents continuing their routines while the fox is inside.
- Both indoor residents walking through the actual doorway, leaving an empty cabin.
- Chest opening/looting without an invisible chase while everyone is outside.
- The third resident coming through the door, becoming visible, reacting, and chasing.
- Preserved people and valuables across return trips; pause and new-layout reset.
- The meadow dog's existing proximity warning/chase, without making people hostile.

For bounded browser duration, the script expires visit timers to start departures
and places one returning resident at the porch endpoint. Door movement and area
transfers then run normally. The final collection sweep extends only the grace
period to isolate completion/reset from the already-tested chase.

`residentRoaming.test.ts` separately simulates natural random routes for six
minutes across eight seed/biome combinations, without forcing visits or positions.
It checks doorway-only transfers, shared identity, clear routes, repeat visits,
and naturally empty cabins, plus cross-area interaction isolation.

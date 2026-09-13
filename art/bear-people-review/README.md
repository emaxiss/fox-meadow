Bear and visitor encounters
===========================

Run `node art/bear-people-review/check.mjs` against the feature preview on port
5179, or set `FOX_REVIEW_URL` to another server. Screenshots are local artifacts
ignored by Git.

The desktop Meadow and touch Snowfall checks cover people fleeing, the bear
chasing a person, target-specific HUD alerts, and a caught person returning to
the cabin without moving the fox or changing the three resident identities.
They also trigger an outdoor encounter while the fox is indoors, then exit
through the real doorway and verify that the chase and target survive.

The script places a visitor near the sleeping bear to start an encounter, and
later places that same target in contact during the chase to exercise catch
routing. Movement, fleeing, targeting, and area transitions run in the game loop.
It checks runtime errors and mobile overflow as well.

`bearEncounter.test.ts` covers target selection and retention, fox catches and
rock refuge, returning bears, offscreen encounters, recovery after fleeing,
and obstacle clearance across six seed/biome combinations. The existing world
and population browser reviews cover fox/dog behavior, collections, shared
people, cabin travel, chest interactions, pause, and restart.

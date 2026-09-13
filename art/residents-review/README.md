Cabin residents review
======================

Feature preview: `http://127.0.0.1:5176`. Override `FOX_REVIEW_URL` to check
another running checkout. Screenshots are generated locally and ignored by Git.

- `node art/residents-review/check.mjs`: both outdoor worlds and a phone viewport;
  three shared residents, friendly petting, locked chest, key pickup, unlocking, chase,
  voluntary escape, being escorted outside, preserved finds/key/chest, pause,
  and a fresh expedition reset. The catch checks run the real simulation; only
  the final collection sweep extends the re-entry grace period through the
  development hook so it can independently check completion and restart.
- `node art/residents-review/views.mjs`: entry and dining-table screenshots.
- Existing cabin desktop/mobile checks cover fish/acorns, movement, jumping,
  doorway round trips, touch steering, and both inventories.
- Existing world review covers meadow/snow exploration and bear/dog chasing.

`src/world/cabinResidents.test.ts` checks friendly/hostile state transitions,
repeated sitting/walking cycles, all residents' routes around furniture,
key reachability, interaction distance/height, and re-entry grace.

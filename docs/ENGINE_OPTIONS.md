# Engine options: parked

Notes on engines worth considering *later*. Nothing here is a decision. The game
ships on React Three Fiber and stays there until there is a concrete reason to move.

## Flutter Scene: https://fscene.dev/

Realtime 3D engine delivered as ordinary Flutter packages, built on Flutter GPU and
Impeller by the engineer who wrote Flutter GPU. Open source
([bdero/flutter_scene](https://github.com/bdero/flutter_scene)). Flutter 3.47+ stable;
web runs on WebGL2, and it also targets iOS, Android, macOS, Windows and Linux natively.

Noted 2026-09-20 as a possible future engine. Not being acted on.

### What it would give us that we hand-roll today

| Flutter Scene | Where we do it by hand now |
| --- | --- |
| Rigid-body physics | `world/cabinPhysics.ts`, `world/navigation.ts` |
| Particles / VFX | none, snowfall is bespoke |
| Post-processing (bloom, DOF, AO) | none |
| Hot-reloadable PBR materials (`.fmat`) | material tweaks need a reload |
| Real widgets on 3D surfaces | DOM overlay on top of the canvas |
| Accessibility via Flutter's semantic tree | canvas is opaque to screen readers |
| Desktop scene editor with an **MCP server for agents** | Blender + `art/blender/*.py`, driven over Blender MCP |

The agent-drivable scene editor is the genuinely interesting part given how this
project is built.

### What it would cost

A full rewrite in Dart, not a migration. Roughly 12k lines of TypeScript across
React Three Fiber, Zustand, Vitest + Testing Library, and the Puppeteer screenshot
workflow have no path across. Also lost: instant `vite --host` iteration from the
laptop, and the plain-URL "no install, open and play" distribution the README leads with.

Portable: the Blender sources in `art/blender/` and the exported `.glb` assets.

### Other strikes

- Pre-1.0. Minor releases carry breaking changes, rough for a project my daughter plays with.
- Dart is a new language for this repo.
- Web is a supported target, not the primary one; bundle size and cold start need
  measuring before believing the current distribution story survives.

### When to revisit

If the game ever wants native mobile builds, real physics, or post-processing badly
enough to justify a rewrite, or once Flutter Scene reaches 1.0 and its web numbers
are known.

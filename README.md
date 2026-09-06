# Create Your Own Fox

A tiny, kid-friendly 2D browser game: build your own fox in the avatar maker,
then take it for a run in an endless-runner mini-game. Your fox (and your best
run) is remembered the next time you open the page.

No backend, no login, no install. Open the URL and play. Works on desktop,
tablet, and phone.

## How to play

### Avatar maker

1. **Pick a fox** — tap one of the six foxes (Sunny, Scout, Blossom, Dreamer,
   Ranger, Blaze). The big preview updates instantly.
2. **Fur color** — pick one of six fur colors (Classic, Golden, Cherry, Berry,
   Ocean, Arctic). Applied as a palette swap over the fox art.
3. **Scene** — pick a backdrop (Meadow, Sunset, Night, Snow). Used in the
   preview and in the runner.
4. **Name it** — type a name in the "Name your fox" field (optional).
5. **Surprise me!** — randomizes fox, fur, and scene.
6. **Save my fox** — stores your choice in the browser. Reload and it's still
   there.

### My foxes

**Save my fox** adds the fox to a collection (localStorage, `src/state/partsStore.ts`).
Every save is a new fox, so editing a loaded one and saving keeps both; **+ New fox**
starts from defaults. The **My foxes** screen (`src/builder/FoxGallery.tsx`) lists every saved fox
as a wide card: a live 3D view (one shared canvas, a drei `View` per card), every attribute as
chips with colour swatches, the fox's own best run, and Play / Edit / Delete (with an in-app
confirm dialog). Best runs are stored per fox and recorded on game over or when leaving mid-run.

### Runner mini-game

Hit **Play!** to take your fox for a run. Tap, click, or press Space/Up to jump
over the rocks. The run speeds up over time; distance is your score and your
best is saved between visits.

Pick where to run before starting: sunny mountains, snowy peaks, desert or a
rainy valley (`src/runner/scenes.ts`), each with its own sky, terrain, treeline
and weather. The choice is remembered.

Obstacles are rocks, stumps, bushes, fallen logs and dug holes (a hole only
catches a fox that is on the ground). Bumping a sleeping dog does not end the
run: it wakes with a startled hop and chases, barking, until it catches the fox
or the fox hits something else. Every dog you wake joins the pack; lunging
forward in the air buys distance.

The runner fox is drawn on canvas from the same parts config as the builder
(`src/runner/foxSprite.ts`) and animated by `src/runner/pose.ts`: a rotary
gallop with four articulated legs, head bob, tail wag and ear lag on the
ground; a tuck on takeoff and a gather before landing in the air; a squash on
impact driven by `sinceLanding` in the engine state.

## Tech Stack

- **Vite + React 19 + TypeScript** — single-page app, static build
- **Zustand** — holds the current fox config (selected fox + name)
- **localStorage** — persists the saved fox between visits
- **Vitest + Testing Library** — unit and component tests

The fox art is pre-rendered: each fox is a single transparent PNG in
`public/foxes/` (the source images had a baked-in checkerboard background that
was stripped with a flood-fill script). Fur colors are CSS/canvas `filter`
palette swaps, so they work on every fox without extra art.
(An earlier design used a layered parts compositor — head/ears/eyes/tail stacked
as transparent PNGs — but the build was simplified to whole-fox images. )

## Getting Started

### Prerequisites

- Node.js 20+

### Setup

```bash
npm install
npm run dev
```

Open the printed local URL (default [http://localhost:5173](http://localhost:5173)).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server with HMR |
| `npm run build` | Type-check and build the static site to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |
| `npm test` | Run unit + component tests (Vitest) |
| `npm run test:watch` | Run tests in watch mode |

## Project Structure

```
src/
  App.tsx                  # switches between Builder and RunnerGame
  builder/
    Builder.tsx            # avatar maker: stage + controls + save + play
    FoxStage.tsx           # renders the selected fox (fur filter + scene)
    FoxPicker.tsx          # the six selectable foxes
    FurPicker.tsx          # fur color swatches
    ScenePicker.tsx        # scene backdrop cards
    NameField.tsx          # optional fox name input
    SurpriseButton.tsx     # randomize fox + fur + scene
  runner/
    engine.ts              # pure runner game logic (tick/jump/collisions)
    RunnerGame.tsx         # canvas rendering, input, score, best-score UI
  foxes/
    foxes.ts               # FOXES + FURS + SCENES manifests + FoxConfig
  state/
    foxStore.ts            # Zustand store + localStorage persistence
  ui/styles.css            # shared styles
public/
  foxes/                   # the six fox PNGs (+ favicon)
```

### How state works

`foxStore` (Zustand) holds a `FoxConfig` of `{ foxId, furId, sceneId, name }`:

- **selectFox / selectFur / selectScene / setName** — update the config
  (select* actions ignore unknown ids)
- **randomize** — picks a random fox, fur, and scene
- **save** — writes the config to `localStorage` under
  `create-your-own-fox:config`
- **hydrate** — loads + sanitizes a saved config on startup; corrupt or
  unknown data falls back to defaults so it never crashes (configs saved
  before fur/scene existed hydrate cleanly with defaults)

The runner keeps its best score under `create-your-own-fox:best`.

The runner's game logic lives in `src/runner/engine.ts` as pure functions
(`tick`, `jump`, `start`), so physics, spawning, and collisions are unit-tested
without a canvas.

## Dev workflow (quick loop)

All development happens on the laptop (`~/dev/personal/create-your-own-fox`),
working directly on `main` — no PRs or CI for day-to-day iteration.

1. Start the dev server exposed on the network:
   ```bash
   npm run dev -- --host
   ```
2. Open it from any device on the network (e.g. a phone or tablet):
   - LAN: `http://<lan-ip>:5173`
   - Tailscale: `http://<tailscale-ip>:5173` (stable; LAN IP may change with DHCP)
3. Edit code on the laptop — Vite HMR updates the open page instantly.
   No push, no build, no test run needed to see changes.

Run `npm test` and `npm run lint` before pushing to GitHub, not on every edit.

## Deployment

It's a static site. `npm run build` outputs `dist/`, which can be served by any
static host (or opened locally).

For self-hosting, a Docker setup is included (multi-stage build, nginx serving
`dist/` on port 8080):

```bash
docker compose up -d --build
# open http://localhost:8080
```

## Roadmap (deferred)

From the original spec, not yet built:
- Snapshot/download the fox as a PNG
- More foxes / customization (hats, accessories)
- Runner extras: coins, double jump, sound effects

## License

Private. Not for distribution.

## 3D model

The builder loads `public/models/cartoon_fox.glb` (z-up, ~85k tris, 1.6 MB). The
editable source is `art/blender/cartoon_fox.blend`; `art/blender/sculpt-pass/` holds
the sculpt it was split from plus its progress renders.

`src/parts/FoxModel.tsx` finds parts by node name and recolours by material name
(`orange`, `cream`, `brown`, `black`, `white`, `iris`, `pink`). Node transforms are
empty (geometry is baked), so parts split from one sculpt (`Body`/`Belly`/`Chest`,
`Head`/`Muzzle`/face pieces, `Ear`/`InnerEar`/`EarTip`) are scaled around a shared
anchor so they keep moving as one piece. Keep node and material names exact when
re-exporting from Blender.

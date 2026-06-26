# Create Your Own Fox

A tiny, kid-friendly browser game for picking and naming your very own fox. Tap
through a set of cute foxes, give yours a name, hit "Surprise me!" for a random
pick, and save it. Your fox is remembered the next time you open the page.

No backend, no login, no install. Open the URL and play. Works on desktop,
tablet, and phone.

## How to play

1. **Pick a fox** — tap one of the six foxes (Sunny, Scout, Blossom, Dreamer,
   Ranger, Blaze). The big preview updates instantly.
2. **Name it** — type a name in the "Name your fox!" field (optional).
3. **Surprise me!** — randomly picks a fox for you.
4. **Save my fox** — stores your choice in the browser. Reload and it's still
   there.

## Tech Stack

- **Vite + React 19 + TypeScript** — single-page app, static build
- **Zustand** — holds the current fox config (selected fox + name)
- **localStorage** — persists the saved fox between visits
- **Vitest + Testing Library** — unit and component tests

The fox art is pre-rendered: each fox is a single PNG in `public/foxes/`.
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
  App.tsx                  # mounts the Builder
  builder/
    Builder.tsx            # main screen: stage + controls + save
    FoxStage.tsx           # renders the selected fox
    FoxPicker.tsx          # the six selectable foxes
    NameField.tsx          # optional fox name input
    SurpriseButton.tsx     # randomize the fox
  foxes/
    foxes.ts               # FOXES list + FoxConfig + helpers
  state/
    foxStore.ts            # Zustand store + localStorage persistence
  ui/styles.css            # shared styles
public/
  foxes/                   # the six fox PNGs (+ favicon)
```

### How state works

`foxStore` (Zustand) holds a `FoxConfig` of `{ foxId, name }`:

- **selectFox / setName** — update the config (selectFox ignores unknown ids)
- **randomize** — picks a random fox from `FOXES`
- **save** — writes the config to `localStorage` under
  `create-your-own-fox:config`
- **hydrate** — loads + sanitizes a saved config on startup; corrupt or
  unknown data falls back to defaults so it never crashes

`FoxStage` is a pure function of `FoxConfig`, so it can be reused to render the
same fox elsewhere (e.g. a future mini-game) without duplicating logic.

## Deployment

It's a static site. `npm run build` outputs `dist/`, which can be served by any
static host (or opened locally).

## Roadmap (deferred)

From the original spec, not yet built:
- Snapshot/download the fox as a PNG
- An endless-runner mini-game using the chosen fox
- More foxes / customization

## License

Private. Not for distribution.

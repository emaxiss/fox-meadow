# Create Your Own Fox

Build a fox in a 3D avatar maker, then take it into two games: an endless
runner and two 3D worlds to explore. Your foxes and their best runs are
remembered next time you open the page.

No backend, no login, no install. Open the URL and play. Works on desktop,
tablet and phone.

This is my daughter's game. She is still making it and improving it, and she really
likes doing that.

![The avatar maker](docs/images/builder.png)

## What's in it

**A lobby.** The app opens on your fox and five ways to go: **Play**, **Explore**,
**Customize**, **My foxes** and **Settings**. Every other screen comes back here.

![The lobby](docs/images/lobby.png)

**An avatar maker.** A real 3D fox you can orbit, driven by a parts catalogue:
body, head, legs and tail shapes; eight eye styles; four mouth shapes; blush
shapes; 14 fur colours with separate palettes for tail, ears, paws and blush.
The Face tab glides the camera into a head-only close-up for detail work.
The **Accessories** tab adds party hats, top hats, head bows, bow ties, bandanas
and backpacks. Mix one from each group and choose an accessory color; your
outfit appears in the lobby, collection, runner and meadow.

**A collection.** Every save adds a new fox rather than overwriting the last, so
editing one and saving keeps both. The **My foxes** screen lists them as wide
cards — live 3D, that fox's own best run, and Play / Explore / Edit / Delete.

**A runner.** Your fox, animated with a proper articulated gallop, jumping over
rocks, stumps, bushes, logs, dug holes and sleeping dogs across four scenes.

![Choosing a run scene](docs/images/runner-scenes.png)

![Mid-jump over a log](docs/images/runner-jump.png)

**Two worlds.** Choose the expanded Meadow or Snowfall Valley from Explore.
Both have a 58-unit radius (about 59% more area than the original meadow),
long winding trails, groves and 36 collectible treasures. Every new visit and
replay gets fresh, seeded scenery and item placement. The meadow has acorns,
berries and mushrooms; the winter world has crystals, berries and acorns.
Snow-covered pines, gentle snowfall and a polar bear give winter its own look.
Scenery and all collectible/animal meshes are modelled in Blender.

![Exploring the meadow](docs/images/meadow.png)

![Snowfall Valley](docs/images/snowfall-valley.png)

**A log cabin to step inside.** Both outdoor worlds now have a small cabin southwest
of the starting clearing. Its compact exterior opens into the spacious interior. Walk up to its front door and press **E**, or tap
**Enter the log cabin**. A separate, roomy lodge interior has a hearth, dining
table, pantry shelves, beds, reading corner, and a storage chest. Roam its
open aisles and collect **12 fish and 12 acorns**.

**Three people, shared between the cabin and outdoors.** Each person has their
own random walks, sitting breaks, and visits through the front door. They keep
moving in both areas while you play, so the cabin can sometimes be completely
empty. A small counter shows how many are inside and outside. Outdoors they
wander through the yard, trail, forest, and the dog's clearing; the dog keeps its usual
sleeping, walking, and proximity chase behavior.

People who get too close to the bear run away, and either the meadow bear or
polar bear can chase them. The bear keeps its chosen target during a chase.
If it catches a person, that person returns to the cabin; your fox and finds
stay where they are. Outdoor encounters continue while you explore indoors,
and there are still exactly three people shared between both areas.

Bump into a friendly person for a gentle pet and a little heart. Find the small
golden key hidden among the furniture, then approach the chest and press **E**
or tap **Unlock the big chest**. Opening it alerts the people currently inside;
someone returning later also notices the open chest while you are in the cabin.
Run to the doorway to escape. If caught, you are sent outside with your finds
intact. The same three people, key, and chest state persist when you return.
A new layout resets the population and chest, and hides the key again.

The chest contains **gold coins, a ruby, and a sapphire**. After unlocking it,
press **E** again or tap **Grab valuables** to take all three; jumping into the
open chest also collects them. The **Valuables 0/3** counter is separate from
fish and acorns, and carried valuables stay with you outside and after a catch.
A new layout resets the valuables too.

**Jump onto the furniture** with **Space**, or tap while steering on touch.
The table, beds, stools, chair, shelves, and chest now support the fox on top.
Use lower furniture to reach higher shelves; walk off an edge to drop back to
the floor. The open chest has a bottom and sides, so you can jump in and out.

Return to the indoor doorway and press **E** or tap **Go outside** to reappear
at the cabin in the same meadow or snowy world. Outdoor scenery, animal state,
and both collections are preserved for the current expedition. Completing a
collection lets you keep exploring; starting a new layout resets both areas.

![Inside the log cabin](docs/images/cabin-interior.png)

## How to play

### Lobby

Your current fox spins in the middle; drag to turn it. **Play** and **Explore**
start the two games with it, **Customize** opens the avatar maker, **My foxes**
opens the collection. A soft welcome tune plays here (🎵 toggles it). **Settings**
has switches for sound effects and each screen's music, plus **Start fresh**, which wipes every saved fox and record
behind a confirm dialog. There is no exit button on purpose: it is a web page,
so the browser's own back/close is the exit, and every screen has a Lobby button.

### Avatar maker

Work through the four tabs — **Body**, **Face**, **Accessories**, **Colors** — and the preview
updates live. **Surprise me!** randomises everything, including accessories. Choose **None**
in an accessory group to take that item off. **Save my fox** adds it to
your collection. **Play!** takes it straight to the runner and **Explore** into
the meadow, neither one saving a new fox.

### Runner

Pick where to run — sunny mountains, snowy peaks, desert or rainy valley — then
**Start running!**

| Input | Action |
| --- | --- |
| Tap / click / `Space` / `W` / `↑` | Jump |
| `→` (in the air) | Lunge forward |
| `←` (in the air) | Hold back |
| `↓` (in the air) | Drop fast |

Distance is your score. The run speeds up as you go, and your best is saved per
fox.

**The dogs.** Bumping a sleeping dog does *not* end the run. It wakes with a
startled hop and chases you, barking. Every dog you wake joins the pack and they
never tire — the run ends when they catch you, or when you hit something else.
Lunging forward in the air buys distance.

**Sound** is synthesised in the browser, so nothing is downloaded. Effects are
always on; music is opt-in via the note button and off by default.

### Explore: Meadow and Snowfall Valley

Choose a world, then follow its trail to the landmark tree. Half the treasures
line the trail and half are scattered through the wider clearing. The HUD
tracks each kind; find all 36 to finish, then try a new layout or another world. The keys move the fox and the mouse moves the
camera, the usual third-person split: drag to orbit round the fox, scroll to
zoom. Moving is always relative to what you see, and when you leave the mouse
alone the camera eases back behind the fox as it runs.

| Input | Action |
| --- | --- |
| `W A S D` / arrows | Wander (relative to the camera) |
| `Shift` | Run |
| `Space` / tap | Jump (steer freely in the air) |
| Mouse drag | Look around like mouse-look: drag right to turn right, down to look down from higher up |
| Scroll wheel | Zoom the camera in and out |
| Touch, left half | Stick: move (push past the ring to run) |
| Touch, right half | Look around |

A quiet synthesised lullaby plays in the meadow (on by default, its own
toggle in the header, remembered separately from the runner's music).

**The bear.** A bear lies asleep in a den on the far side of the meadow, eyes
shut, snoring. Bump it and it startles awake, gets to its feet, looks about,
then scowls and charges. That moment or two is your head start: it is faster
than a walking fox and slower than a running one, so run. Jump onto a rock and
it cannot reach you; it prowls underneath, then gives up and lumbers home to
sleep. If it catches you, you are bonked back to the start (the treasures you
found stay found).

![The bear asleep](docs/images/bear-asleep.png)
![The bear charging](docs/images/bear.png)

**The dog.** A floppy-eared dog naps in its own clearing off the early trail,
then gets up for a gentle walk before returning to sleep. It leaves you alone
until you come close. A bark and warning give you the same head start as the
bear; then it chases. Sprint away or climb a rock to escape. It gives up and
returns to its clearing, and getting caught sends you to the start while keeping
your collected treasures.

![The meadow dog](docs/images/dog.png)

The polar bear in Snowfall Valley shares the woodland bear's warning, chase,
rock refuge and return-home behavior. The dog stays in the meadow. All three
animals brake through tight turns and navigate around trees and rocks; the
dog uses its own smaller collision footprint.

![The polar bear](docs/images/polar-bear.png)


Collect all 24 and the run ends with your time. Trees and the oak are solid.
Rocks are platforms: jump onto one and you can stand on it and hop between
them; bushes can be hopped over. The forest ring is the edge of the world.

## Getting started

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open the printed local URL.

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Type-check and build the static site to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | ESLint |
| `npm test` | Unit + component tests (Vitest) |
| `npm run test:watch` | Tests in watch mode |

## Documentation

| Doc | What's in it |
| --- | --- |
| [docs/EVOLUTION.md](docs/EVOLUTION.md) | How the project grew, stage by stage, and where the next stage could go |
| [docs/MODEL.md](docs/MODEL.md) | The 3D model pipeline, the node/material contract, and the gotchas |

## Tech stack

- **Vite 8 + React 19 + TypeScript** (strict) — single-page app, static build
- **react-three-fiber v9 + drei v10 + three r185** — the 3D stage and gallery
- **Zustand** — parts config and the saved-fox collection
- **Canvas 2D** — the runner, drawn procedurally
- **WebAudio** — all music and effects, synthesised
- **localStorage** — persistence, sanitised on read
- **Vitest + Testing Library** — 130 tests

## Project structure

```
src/
  App.tsx                    # screen switch: lobby, builder, gallery, runner, meadow, settings
  lobby/
    Lobby.tsx                # home: the fox in 3D and the five destinations
    Settings.tsx             # sound switches, start fresh, about
  builder/
    PartsBuilder.tsx         # the avatar maker: tabs, controls, save, play
    Stage3D.tsx              # the 3D stage; camera rig for full/head framing
    FoxGallery.tsx           # My foxes: 3D cards, attributes, best runs
    ConfirmDialog.tsx        # in-app confirm modal
  parts/
    parts.ts                 # the parts catalogue, palettes and helpers
    FoxModel.tsx             # drives the GLB: recolour, reshape, build face geometry
    FoxAvatar.tsx            # flat SVG fox used for option thumbnails
  runner/
    engine.ts                # pure game logic: tick, jump, collisions, chasers
    pose.ts                  # gallop / jump / landing pose solver
    foxSprite.ts             # draws the fox on canvas from the parts config
    scenes.ts                # the four run scenes
    sound.ts                 # synthesised effects and music, separate buses, remembered switches
    RunnerGame.tsx           # canvas rendering, input, HUD
  state/
    partsStore.ts            # current fox + saved collection + best runs
  world/
    ExploreWorlds.tsx         # world picker
    navigation.ts            # cached obstacle grid and animal routes
    world.ts                 # pure world logic: terrain, trail, level gen, movement, pickup
    dog.ts                   # peaceful dog patrol using the bear chase/return mechanics
    input.ts                 # keyboard + touch stick
    audio.ts                 # pickup blip and fanfare
    WorldScene.tsx           # the R3F scene: instanced kit, terrain, fox actor, follow camera
    MeadowGame.tsx           # the explore screen: HUD, stick, timer, completion
public/
  models/cartoon_fox.glb     # the fox model (generated — see docs/MODEL.md)
  models/meadow_kit.glb      # the scenery kit (generated — see docs/MODEL.md)
art/blender/                 # the Blender sources, the fox split script, the kit builder
```

### Architecture notes

**Game logic is pure.** `src/runner/engine.ts` is plain functions over a state
object — `tick`, `jump`, `start` — with no canvas dependency. Physics, spawning
and collisions are unit-tested directly, which is why the jump arc could be
retuned repeatedly at low cost.

**The 3D model is name-driven.** Parts are found by node name and recoloured by
material name, both case-sensitive. Read [docs/MODEL.md](docs/MODEL.md) before
re-exporting.

**Persisted state is sanitised on read.** Stores hydrate defensively, so a fox
saved by an older build never crashes a newer one.

**The gallery shares one WebGL context.** Every card renders through a single
`<Canvas>` using drei's `View`, rather than one context per card.

**The meadow is instanced.** Every prop in the scene is one `InstancedMesh` per
kit mesh, so a few hundred trees, bushes and flowers cost a dozen draw calls.
The ground is one displaced plane with the trail painted into its vertex
colours; the fox is the builder's GLB with a procedural trot layered on top of
its part scaling (`FoxMotion` in `FoxModel.tsx`).

## Dev workflow

Keep the running game on `main`. Build each change on a feature branch in a
separate Git worktree, with its own installed dependencies and preview port.
Run tests, lint, build, and browser checks there, then merge the tested branch
locally into `main` and verify the main server.

```bash
npm run dev -- --host
```

Then open it from any device on the network (Tailscale `http://<tailscale-ip>:5173`
is stable; the LAN IP can change with DHCP). Vite HMR updates the open page
instantly.

## Deployment

A static site — `npm run build` outputs `dist/` for any static host. A Docker
setup is included (multi-stage build, nginx serving `dist/` on port 8080):

```bash
docker compose up -d --build
# http://localhost:8080
```

## License

Private. Not for distribution.

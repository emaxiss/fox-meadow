// Pure game logic for the runner mini-game. All units are world pixels
// (WORLD_W x WORLD_H canvas) and seconds; rendering lives in RunnerGame.

export const WORLD_W = 1280;
export const WORLD_H = 400;
export const GROUND_H = 62;

export const FOX_X = 130;
export const FOX_SIZE = 92;
const FOX_HITBOX_INSET = 14;

// low gravity with a firm launch: a high arc (~195 px peak) with a full
// second of hang, so the jump is both tall and long
const GRAVITY = 1560;
export const JUMP_VELOCITY = 780;
const START_SPEED = 260;
const MAX_SPEED = 560;
const SPEED_ACCEL = 9;
/** How much holding forward/back in the air scales the ground covered. */
export const AIR_CONTROL = 0.55;
/** Extra gravity while holding down in the air. */
const FAST_FALL = 2.4;
const MIN_GAP = 640;
const GAP_VARIANCE = 420;

export type ObstacleKind = "rock" | "stump" | "bush" | "log" | "hole" | "dog";

export interface Obstacle {
  x: number;
  w: number;
  h: number;
  kind: ObstacleKind;
}

/** Size ranges per kind: logs are long and low, stumps narrow and tall. */
const OBSTACLE_KINDS: { kind: ObstacleKind; w: [number, number]; h: [number, number] }[] = [
  { kind: "rock", w: [40, 74], h: [42, 86] },
  { kind: "stump", w: [34, 48], h: [52, 84] },
  { kind: "bush", w: [60, 92], h: [36, 54] },
  { kind: "log", w: [96, 136], h: [30, 42] },
  // a dug hole: no height, catches the fox only while it is on the ground
  { kind: "hole", w: [72, 112], h: [0, 0] },
  { kind: "dog", w: [64, 86], h: [40, 52] },
];

export function spawnObstacle(rng: Rng): Obstacle {
  const spec = OBSTACLE_KINDS[Math.min(OBSTACLE_KINDS.length - 1, Math.floor(rng() * OBSTACLE_KINDS.length))];
  const w = spec.w[0] + rng() * (spec.w[1] - spec.w[0]);
  const h = spec.h[0] + rng() * (spec.h[1] - spec.h[0]);
  return { x: WORLD_W + 40, w, h, kind: spec.kind };
}

export type RunnerStatus = "ready" | "running" | "gameover";

/** A woken dog running behind the fox. `x` is its left edge in world pixels. */
export interface Chaser {
  x: number;
  w: number;
  h: number;
  /** seconds since it woke (drives the startled hop and barks) */
  age: number;
}
/** How fast a dog closes on the fox, in world px/s. It never gives up. */
const CHASE_CLOSING = 22;

export interface RunnerState {
  status: RunnerStatus;
  /** Height of the fox above the ground (0 = standing on it). */
  foxY: number;
  velocity: number;
  speed: number;
  /** Distance travelled, in world pixels. */
  distance: number;
  obstacles: Obstacle[];
  untilNextSpawn: number;
  /** Seconds spent on the ground since the last landing (drives the squash). */
  sinceLanding: number;
  /** Held air steering: +1 lunge forward, -1 hold back, 0 none. */
  airControl: number;
  /** Held drop: pulls the fox down faster while airborne. */
  fastFall: boolean;
  /** Every dog on the fox's heels; they all keep chasing until one catches it. */
  chasers: Chaser[];
}

export type Rng = () => number;

export function createRunnerState(): RunnerState {
  return {
    status: "ready",
    foxY: 0,
    velocity: 0,
    speed: START_SPEED,
    distance: 0,
    obstacles: [],
    untilNextSpawn: MIN_GAP,
    sinceLanding: 1,
    airControl: 0,
    fastFall: false,
    chasers: [],
  };
}

export function start(): RunnerState {
  return { ...createRunnerState(), status: "running" };
}

export function jump(state: RunnerState): RunnerState {
  if (state.status !== "running" || state.foxY > 0) return state;
  return { ...state, velocity: JUMP_VELOCITY };
}

export function steer(state: RunnerState, airControl: number): RunnerState {
  const dir = Math.max(-1, Math.min(1, airControl));
  return dir === state.airControl ? state : { ...state, airControl: dir };
}

export function setFastFall(state: RunnerState, fastFall: boolean): RunnerState {
  return fastFall === state.fastFall ? state : { ...state, fastFall };
}

export function score(state: RunnerState): number {
  return Math.floor(state.distance / 10);
}

function foxHitbox(state: RunnerState) {
  return {
    x: FOX_X + FOX_HITBOX_INSET,
    y: state.foxY + FOX_HITBOX_INSET / 2,
    w: FOX_SIZE - FOX_HITBOX_INSET * 2,
    h: FOX_SIZE - FOX_HITBOX_INSET,
  };
}

/** The first obstacle the fox is touching, if any. */
function touching(state: RunnerState): Obstacle | undefined {
  const fox = foxHitbox(state);
  const centre = fox.x + fox.w / 2;
  return state.obstacles.find((o) => {
    if (o.kind === "hole") {
      // fall in when the paws land inside the gap (a little edge is forgiven)
      return state.foxY <= 0 && centre > o.x + 10 && centre < o.x + o.w - 10;
    }
    return (
      fox.x < o.x + o.w &&
      fox.x + fox.w > o.x &&
      // obstacles sit on the ground; overlap when the fox is low enough
      fox.y < o.h
    );
  });
}

/** Dogs don't hurt: a touched dog wakes up and gives chase instead. */
/** Where a newly woken dog appears, stacked behind any dogs already chasing. */
function wake(dog: Obstacle, pack: Chaser[]): Chaser {
  const base = FOX_X + FOX_HITBOX_INSET - dog.w * 0.8 - 95;
  const behind = pack.length ? Math.min(...pack.map((c) => c.x)) - dog.w - 18 : base;
  return { x: Math.min(base, behind), w: dog.w, h: dog.h, age: 0 };
}

function chase(chasers: Chaser[], dt: number, extraTravel: number): Chaser[] {
  // closes at a steady trot; lunging forward pushes it back, holding back lets it gain
  return chasers
    .map((c) => ({ ...c, x: c.x + CHASE_CLOSING * dt - extraTravel, age: c.age + dt }))
    .filter((c) => c.x + c.w > -80);
}

function caught(state: RunnerState): boolean {
  const fox = foxHitbox(state);
  return state.chasers.some((dog) => dog.x + dog.w * 0.8 >= fox.x + 8 && state.foxY < 30);
}

export function tick(state: RunnerState, dt: number, rng: Rng): RunnerState {
  if (state.status !== "running") return state;

  const airborne = state.foxY > 0;
  const gravity = airborne && state.fastFall ? GRAVITY * FAST_FALL : GRAVITY;
  let velocity = state.velocity - gravity * dt;
  let foxY = state.foxY + state.velocity * dt;
  let sinceLanding = state.sinceLanding + dt;
  if (foxY <= 0) {
    if (state.foxY > 0) sinceLanding = 0;
    foxY = 0;
    velocity = 0;
  }

  // air steering stretches or shortens the jump; the run speed itself is untouched
  const steerScale = airborne ? 1 + AIR_CONTROL * state.airControl : 1;
  const travelled = state.speed * steerScale * dt;
  const obstacles = state.obstacles
    .map((o) => ({ ...o, x: o.x - travelled }))
    .filter((o) => o.x + o.w > -40);
  const chasers = chase(state.chasers, dt, travelled - state.speed * dt);

  let untilNextSpawn = state.untilNextSpawn - travelled;
  if (untilNextSpawn <= 0) {
    obstacles.push(spawnObstacle(rng));
    untilNextSpawn = MIN_GAP + rng() * GAP_VARIANCE;
  }

  const next: RunnerState = {
    status: "running",
    foxY,
    velocity,
    speed: Math.min(MAX_SPEED, state.speed + SPEED_ACCEL * dt),
    distance: state.distance + travelled,
    obstacles,
    untilNextSpawn,
    sinceLanding,
    airControl: state.airControl,
    fastFall: state.fastFall,
    chasers,
  };

  const hit = touching(next);
  if (hit?.kind === "dog") {
    // bump into a sleeping dog: it wakes and joins the pack on the fox's heels
    const woken: RunnerState = {
      ...next,
      chasers: [...next.chasers, wake(hit, next.chasers)],
      obstacles: next.obstacles.filter((o) => o !== hit),
    };
    return caught(woken) ? { ...woken, status: "gameover" } : woken;
  }
  if (caught(next)) return { ...next, status: "gameover" };
  // hitting anything else ends the run, and the pack loses interest
  if (hit) return { ...next, status: "gameover", chasers: [] };
  return next;
}

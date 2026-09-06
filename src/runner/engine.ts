// Pure game logic for the runner mini-game. All units are world pixels
// (WORLD_W x WORLD_H canvas) and seconds; rendering lives in RunnerGame.

export const WORLD_W = 800;
export const WORLD_H = 360;
export const GROUND_H = 56;

export const FOX_X = 96;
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

function collides(state: RunnerState): boolean {
  const fox = foxHitbox(state);
  const centre = fox.x + fox.w / 2;
  return state.obstacles.some((o) => {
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
  };

  if (collides(next)) return { ...next, status: "gameover" };
  return next;
}

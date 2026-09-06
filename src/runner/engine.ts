// Pure game logic for the runner mini-game. All units are world pixels
// (WORLD_W x WORLD_H canvas) and seconds; rendering lives in RunnerGame.

export const WORLD_W = 800;
export const WORLD_H = 360;
export const GROUND_H = 56;

export const FOX_X = 96;
export const FOX_SIZE = 92;
const FOX_HITBOX_INSET = 14;

// low gravity with a soft launch: same peak height as before (~165 px) but
// nearly 1 s of hang, so the jump covers a lot more ground
const GRAVITY = 1400;
export const JUMP_VELOCITY = 680;
const START_SPEED = 260;
const MAX_SPEED = 560;
const SPEED_ACCEL = 9;
const MIN_GAP = 320;
const GAP_VARIANCE = 300;

export interface Obstacle {
  x: number;
  w: number;
  h: number;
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
  };
}

export function start(): RunnerState {
  return { ...createRunnerState(), status: "running" };
}

export function jump(state: RunnerState): RunnerState {
  if (state.status !== "running" || state.foxY > 0) return state;
  return { ...state, velocity: JUMP_VELOCITY };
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
  return state.obstacles.some(
    (o) =>
      fox.x < o.x + o.w &&
      fox.x + fox.w > o.x &&
      // obstacles sit on the ground; overlap when the fox is low enough
      fox.y < o.h,
  );
}

export function tick(state: RunnerState, dt: number, rng: Rng): RunnerState {
  if (state.status !== "running") return state;

  let velocity = state.velocity - GRAVITY * dt;
  let foxY = state.foxY + state.velocity * dt;
  let sinceLanding = state.sinceLanding + dt;
  if (foxY <= 0) {
    if (state.foxY > 0) sinceLanding = 0;
    foxY = 0;
    velocity = 0;
  }

  const travelled = state.speed * dt;
  const obstacles = state.obstacles
    .map((o) => ({ ...o, x: o.x - travelled }))
    .filter((o) => o.x + o.w > -40);

  let untilNextSpawn = state.untilNextSpawn - travelled;
  if (untilNextSpawn <= 0) {
    const h = 42 + rng() * 44;
    const w = 40 + rng() * 34;
    obstacles.push({ x: WORLD_W + 40, w, h });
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
  };

  if (collides(next)) return { ...next, status: "gameover" };
  return next;
}

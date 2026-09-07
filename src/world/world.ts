// Pure logic for the meadow world: terrain height, level generation, player
// movement and acorn pickup. No three.js here so it can be unit-tested.

export const WORLD_RADIUS = 46;
export const ACORN_COUNT = 24;
/** How many acorns line the trail; the rest are side discoveries. */
export const TRAIL_ACORNS = 14;
export const PICKUP_RADIUS = 1.7;
export const WALK_SPEED = 5.5;
export const RUN_SPEED = 11;
export const TURN_RATE = 9; // rad/s
export const JUMP_VELOCITY = 11;
export const GRAVITY = 30;
/** World units covered per gait cycle. */
export const STRIDE = 3.2;
/** Half the width of the sandy trail. */
export const PATH_HALF_WIDTH = 2.1;
/** The old oak at the end of the trail. */
export const LANDMARK = { x: 12, z: 41 };
export const LANDMARK_RADIUS = 2.6;
/** Where the bear sleeps: off the trail, on the far side of the meadow. */
export const BEAR_DEN: Point = { x: -17, z: 10 };
export const BEAR_SPEED = 8.4;
export const BEAR_HOME_SPEED = 4.5;
export const BEAR_TURN_RATE = 3.2; // rad/s
export const BEAR_WAKE_RADIUS = 2.6;
/** How long it takes the bear to get up and work out what happened. */
export const BEAR_WAKE_SECONDS = 1.7;
export const BEAR_CATCH_RADIUS = 1.35;
/** A fox this high up (a rock top) is out of reach. */
export const BEAR_REACH_HEIGHT = 0.6;
export const BEAR_GIVE_UP_DISTANCE = 22;
export const BEAR_CHASE_SECONDS = 14;

export function groundHeight(x: number, z: number): number {
  return (
    0.6 * Math.sin(x * 0.11) * Math.cos(z * 0.13) +
    0.35 * Math.sin(x * 0.23 + z * 0.17) +
    0.18 * Math.cos(x * 0.41 - z * 0.29)
  );
}

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Point {
  x: number;
  z: number;
}
export interface Tree extends Point {
  h: number;
  kind: number;
  r: number;
}
export interface Rock extends Point {
  s: number;
  rot: number;
  /** Which kit rock (0 = Rock_A, 1 = Rock_B); sets its height and footprint. */
  kind: number;
}

/** Top of each kit rock above the ground, per unit of scale (sunk 0.15). */
export const ROCK_TOP = [1.05, 0.8];
/** Radius of the flat-enough top a fox can stand on, per unit of scale. */
export const ROCK_STAND = [0.8, 1.0];
export function rockTop(r: Rock): number {
  return r.s * ROCK_TOP[r.kind] - 0.15;
}
/** Bush height per unit of scale; a jump clears it. */
export const BUSH_TOP = 1.0;
export interface Bush extends Point {
  s: number;
}
export interface Flower extends Point {
  c: number;
}
export interface Acorn extends Point {
  id: number;
}
export interface Level {
  seed: number;
  trees: Tree[];
  rocks: Rock[];
  bushes: Bush[];
  flowers: Flower[];
  acorns: Acorn[];
  /** Sampled centre line of the sandy trail, spawn to landmark. */
  path: Point[];
  landmark: Point;
  /** The bear's den; nothing else spawns on it. */
  den: Point;
}

/** Control points of the trail: an S-curve from the spawn to the oak. */
export const PATH_CONTROL: Point[] = [
  { x: 0, z: -6 },
  { x: 0, z: 0 },
  { x: 5, z: 7 },
  { x: 3, z: 15 },
  { x: -6, z: 22 },
  { x: -5, z: 31 },
  { x: 3, z: 37 },
  { x: LANDMARK.x - 3, z: LANDMARK.z - 3 },
];

/** Catmull-Rom samples along the control points, roughly `step` apart. */
export function samplePath(step = 1, control = PATH_CONTROL): Point[] {
  const pts = [control[0], ...control, control[control.length - 1]];
  const out: Point[] = [];
  for (let i = 1; i < pts.length - 2; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2];
    const len = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    const n = Math.max(1, Math.round(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const cr = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: cr(p0.x, p1.x, p2.x, p3.x), z: cr(p0.z, p1.z, p2.z, p3.z) });
    }
  }
  out.push(control[control.length - 1]);
  return out;
}

export function distanceToPath(x: number, z: number, path: Point[]): number {
  let best = Infinity;
  for (const p of path) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

function farFrom(x: number, z: number, items: Point[], min: number) {
  return items.every((i) => (i.x - x) ** 2 + (i.z - z) ** 2 >= min * min);
}

export function generateLevel(seed = 7): Level {
  const rng = mulberry32(seed);
  const path = samplePath(1);
  const landmark = { ...LANDMARK };
  const offPath = (x: number, z: number, min: number) => distanceToPath(x, z, path) >= min;
  const clearOfOak = (x: number, z: number, min: number) =>
    Math.hypot(x - landmark.x, z - landmark.z) >= min;
  const den = { ...BEAR_DEN };
  const clearOfDen = (x: number, z: number, min: number) => Math.hypot(x - den.x, z - den.z) >= min;

  const trees: Tree[] = [];
  // forest ring around the meadow: two staggered rows
  for (let row = 0; row < 2; row++) {
    const radius = WORLD_RADIUS + 2 + row * 3.6;
    const count = Math.floor((radius * 2 * Math.PI) / 3.4);
    for (let i = 0; i < count; i++) {
      const a = ((i + row * 0.5) / count) * Math.PI * 2 + (rng() - 0.5) * 0.05;
      const r = radius + (rng() - 0.5) * 1.5;
      trees.push({
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        h: 8 + rng() * 5,
        kind: Math.floor(rng() * 3),
        r: 1.1,
      });
    }
  }
  // groves inside, leaving the spawn, the trail and the oak clear
  const ringCount = trees.length;
  let tries = 0;
  while (trees.length < ringCount + 42 && tries++ < 4000) {
    const a = rng() * Math.PI * 2;
    const d = 9 + Math.sqrt(rng()) * (WORLD_RADIUS - 13);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!farFrom(x, z, trees, 5) || !offPath(x, z, 4.6) || !clearOfOak(x, z, 9) || !clearOfDen(x, z, 7)) continue;
    trees.push({ x, z, h: 6 + rng() * 6, kind: Math.floor(rng() * 3), r: 1 });
  }

  const rocks: Rock[] = [];
  tries = 0;
  while (rocks.length < 28 && tries++ < 3000) {
    const a = rng() * Math.PI * 2;
    const d = 6 + Math.sqrt(rng()) * (WORLD_RADIUS - 9);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!farFrom(x, z, trees, 2.8) || !farFrom(x, z, rocks, 3)) continue;
    if (!offPath(x, z, 3.4) || !clearOfOak(x, z, 6) || !clearOfDen(x, z, 5)) continue;
    rocks.push({ x, z, s: 0.6 + rng() * 1.1, rot: rng() * Math.PI * 2, kind: rocks.length % 2 });
  }

  // bushes: half hug the trail edges, half are scattered
  const bushes: Bush[] = [];
  tries = 0;
  while (bushes.length < 18 && tries++ < 2000) {
    const i = 4 + Math.floor(rng() * (path.length - 8));
    const p = path[i];
    const q = path[i + 1];
    const len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    const side = rng() < 0.5 ? 1 : -1;
    const off = PATH_HALF_WIDTH + 1.3 + rng() * 1.4;
    const x = p.x + (-(q.z - p.z) / len) * off * side;
    const z = p.z + ((q.x - p.x) / len) * off * side;
    if (!farFrom(x, z, bushes, 4) || !farFrom(x, z, trees, 2.5) || !farFrom(x, z, rocks, 2)) continue;
    if (Math.hypot(x, z) < 5 || !clearOfOak(x, z, 5)) continue;
    bushes.push({ x, z, s: 0.8 + rng() * 0.6 });
  }
  tries = 0;
  while (bushes.length < 34 && tries++ < 2000) {
    const a = rng() * Math.PI * 2;
    const d = 6 + Math.sqrt(rng()) * (WORLD_RADIUS - 9);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!farFrom(x, z, bushes, 4) || !farFrom(x, z, trees, 2.5) || !farFrom(x, z, rocks, 2)) continue;
    if (!offPath(x, z, 4) || !clearOfOak(x, z, 5) || !clearOfDen(x, z, 4)) continue;
    bushes.push({ x, z, s: 0.7 + rng() * 0.7 });
  }

  const flowers: Flower[] = [];
  tries = 0;
  while (flowers.length < 260 && tries++ < 1200) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * (WORLD_RADIUS - 2);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!offPath(x, z, PATH_HALF_WIDTH + 0.4)) continue;
    flowers.push({ x, z, c: Math.floor(rng() * 3) });
  }

  // acorns: a readable line along the trail, then side discoveries
  const acorns: Acorn[] = [];
  const first = 6;
  const last = path.length - 4;
  for (let k = 0; k < TRAIL_ACORNS; k++) {
    const i = Math.round(first + ((last - first) * k) / (TRAIL_ACORNS - 1));
    const p = path[i];
    const q = path[Math.min(i + 1, path.length - 1)];
    const len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    const off = (rng() - 0.5) * 1.8;
    acorns.push({
      id: acorns.length,
      x: p.x + (-(q.z - p.z) / len) * off,
      z: p.z + ((q.x - p.x) / len) * off,
    });
  }
  tries = 0;
  while (acorns.length < ACORN_COUNT && tries++ < 6000) {
    const a = rng() * Math.PI * 2;
    const d = 5 + Math.sqrt(rng()) * (WORLD_RADIUS - 10);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!farFrom(x, z, trees, 2.8) || !farFrom(x, z, rocks, 2) || !farFrom(x, z, bushes, 1.8)) continue;
    if (!farFrom(x, z, acorns, 5) || !offPath(x, z, 4.5) || !clearOfOak(x, z, 5) || !clearOfDen(x, z, 4)) continue;
    acorns.push({ id: acorns.length, x, z });
  }

  return { seed, trees, rocks, bushes, flowers, acorns, path, landmark, den };
}

export interface PlayerState {
  x: number;
  z: number;
  /** Facing angle; 0 = +z, so forward = (sin h, cos h). */
  heading: number;
  speed: number;
  /** Height above the terrain; 0 when standing on it. */
  y: number;
  vy: number;
  /** Height of whatever is under the fox (0 = terrain, else a rock top). */
  ground: number;
}

/** World-space movement request; dx/dz within the unit disc. */
export interface MoveInput {
  dx: number;
  dz: number;
  run: boolean;
  /** Takeoff request; only honoured on the ground. */
  jump?: boolean;
}

export const START_PLAYER: PlayerState = { x: 0, z: 0, heading: 0, speed: 0, y: 0, vy: 0, ground: 0 };

export function grounded(p: PlayerState): boolean {
  return p.y <= p.ground + 1e-6;
}

/** Turn a screen-space stick (x right, y forward) into a world move relative
 *  to a camera whose forward on the ground is (sin yaw, cos yaw). Right is
 *  forward × up = (-cos yaw, sin yaw): looking down +z, screen-right is -x. */
export function toWorldMove(x: number, y: number, yaw: number): { dx: number; dz: number } {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return { dx: -x * c + y * s, dz: x * s + y * c };
}

export function stepPlayer(
  p: PlayerState,
  input: MoveInput,
  dt: number,
  level: Pick<Level, "trees" | "rocks"> & Partial<Pick<Level, "bushes" | "landmark">>,
): PlayerState {
  const len = Math.hypot(input.dx, input.dz);
  let { x, z, heading, y, vy } = p;
  let speed = 0;
  if (len > 0.05) {
    const nx = input.dx / len;
    const nz = input.dz / len;
    const target = Math.atan2(nx, nz);
    let diff = target - heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    const maxTurn = TURN_RATE * dt;
    heading += Math.max(-maxTurn, Math.min(maxTurn, diff));
    speed = (input.run ? RUN_SPEED : WALK_SPEED) * Math.min(1, len);
    x += nx * speed * dt;
    z += nz * speed * dt;
  }
  const d = Math.hypot(x, z);
  const max = WORLD_RADIUS - 1;
  if (d > max) {
    x *= max / d;
    z *= max / d;
  }

  // rock tops the fox is over (and not below) become its floor
  const here = groundHeight(x, z);
  let ground = 0;
  const above = (r: Rock) => {
    const top = rockTop(r) + groundHeight(r.x, r.z) - here;
    return y >= top - 0.3 ? top : null;
  };
  for (const r of level.rocks) {
    const top = above(r);
    if (top !== null && Math.hypot(r.x - x, r.z - z) < r.s * ROCK_STAND[r.kind]) ground = Math.max(ground, top);
  }

  // vertical: a single arc from whatever is underfoot, full steering in the air
  if (input.jump && y <= ground + 1e-6) vy = JUMP_VELOCITY;
  if (y > ground || vy > 0) {
    vy -= GRAVITY * dt;
    y += vy * dt;
    if (y <= ground + 1e-6) {
      y = ground;
      vy = 0;
    }
  } else {
    y = ground;
    vy = 0;
  }

  // soft circular obstacles; anything the fox is above is passed over
  const pushOut = (ox: number, oz: number, radius: number) => {
    const ddx = x - ox;
    const ddz = z - oz;
    const dd = Math.hypot(ddx, ddz);
    if (dd < radius && dd > 1e-6) {
      x = ox + (ddx / dd) * radius;
      z = oz + (ddz / dd) * radius;
    }
  };
  for (const t of level.trees) pushOut(t.x, t.z, t.r + 0.9);
  for (const r of level.rocks) if (above(r) === null) pushOut(r.x, r.z, r.s * 0.9 + 0.7);
  for (const b of level.bushes ?? []) if (y < b.s * BUSH_TOP) pushOut(b.x, b.z, b.s * 0.9 + 0.5);
  if (level.landmark) pushOut(level.landmark.x, level.landmark.z, LANDMARK_RADIUS);
  return { x, z, heading, speed, y, vy, ground };
}

/** Ids of uncollected acorns within pickup range of (x, z). */
export function collectNearby(
  acorns: Acorn[],
  collected: ReadonlySet<number>,
  x: number,
  z: number,
): number[] {
  const r2 = PICKUP_RADIUS * PICKUP_RADIUS;
  return acorns
    .filter((a) => !collected.has(a.id) && (a.x - x) ** 2 + (a.z - z) ** 2 <= r2)
    .map((a) => a.id);
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/* ---------------- the bear ---------------- */

export type BearMode = "sleeping" | "waking" | "chasing" | "returning";

export interface BearState extends Point {
  heading: number;
  mode: BearMode;
  /** Seconds spent in the current chase. */
  chaseTime: number;
  /** Seconds since it was woken; drives the get-up animation. */
  wakeTime: number;
  speed: number;
}

export const START_BEAR: BearState = { ...BEAR_DEN, heading: 0.9, mode: "sleeping", chaseTime: 0, wakeTime: 0, speed: 0 };

function turnToward(heading: number, tx: number, tz: number, x: number, z: number, maxTurn: number) {
  const target = Math.atan2(tx - x, tz - z);
  let diff = target - heading;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  return heading + Math.max(-maxTurn, Math.min(maxTurn, diff));
}

/**
 * One tick of the bear. Asleep until the fox touches it; then it takes a
 * moment to get up and see what happened (the fox's head start), chases at a
 * pace between the fox's walk and run, gives up when the fox is far or it has
 * had enough, and lumbers home to sleep. A fox up on a rock is out of reach.
 */
export function stepBear(
  bear: BearState,
  fox: { x: number; z: number; y: number },
  dt: number,
  level: Pick<Level, "trees" | "rocks">,
): { bear: BearState; caught: boolean } {
  const dist = Math.hypot(fox.x - bear.x, fox.z - bear.z);
  let { x, z, heading, mode, chaseTime, wakeTime } = bear;
  let speed = 0;
  let caught = false;

  if (mode === "sleeping") {
    if (dist < BEAR_WAKE_RADIUS) {
      mode = "waking";
      wakeTime = 0;
    }
    return { bear: { x, z, heading, mode, chaseTime, wakeTime, speed }, caught };
  }

  if (mode === "waking") {
    wakeTime += dt;
    // eyes open first; once it is on its feet it turns to face the fox
    if (wakeTime > BEAR_WAKE_SECONDS * 0.45) {
      heading = turnToward(heading, fox.x, fox.z, x, z, BEAR_TURN_RATE * dt);
    }
    if (wakeTime >= BEAR_WAKE_SECONDS) {
      mode = "chasing";
      chaseTime = 0;
    }
    return { bear: { x, z, heading, mode, chaseTime, wakeTime, speed }, caught };
  }

  if (mode === "chasing") {
    chaseTime += dt;
    heading = turnToward(heading, fox.x, fox.z, x, z, BEAR_TURN_RATE * dt);
    // full tilt after a fox on the ground; a prowl under one it cannot reach,
    // so it paces at the rock instead of orbiting it at its turning radius
    const reachable = fox.y < BEAR_REACH_HEIGHT;
    speed = reachable || dist > 2.2 ? BEAR_SPEED : 0;
    x += Math.sin(heading) * speed * dt;
    z += Math.cos(heading) * speed * dt;
    const now = Math.hypot(fox.x - x, fox.z - z);
    if (now < BEAR_CATCH_RADIUS && fox.y < BEAR_REACH_HEIGHT) {
      caught = true;
      mode = "returning";
    } else if (now > BEAR_GIVE_UP_DISTANCE || chaseTime > BEAR_CHASE_SECONDS) {
      mode = "returning";
    }
  } else {
    const home = Math.hypot(BEAR_DEN.x - x, BEAR_DEN.z - z);
    if (home < 0.5) {
      mode = "sleeping";
      heading = START_BEAR.heading;
    } else {
      heading = turnToward(heading, BEAR_DEN.x, BEAR_DEN.z, x, z, BEAR_TURN_RATE * dt);
      speed = BEAR_HOME_SPEED;
      x += Math.sin(heading) * speed * dt;
      z += Math.cos(heading) * speed * dt;
    }
  }

  // a big animal: wider push-out than the fox
  const pushOut = (ox: number, oz: number, radius: number) => {
    const ddx = x - ox;
    const ddz = z - oz;
    const dd = Math.hypot(ddx, ddz);
    if (dd < radius && dd > 1e-6) {
      x = ox + (ddx / dd) * radius;
      z = oz + (ddz / dd) * radius;
    }
  };
  for (const t of level.trees) pushOut(t.x, t.z, t.r + 1.5);
  for (const r of level.rocks) pushOut(r.x, r.z, r.s * 0.9 + 1.2);
  const d = Math.hypot(x, z);
  const max = WORLD_RADIUS - 2;
  if (d > max) {
    x *= max / d;
    z *= max / d;
  }
  return { bear: { x, z, heading, mode, chaseTime, wakeTime, speed }, caught };
}

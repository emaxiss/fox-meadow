// Pure logic for the meadow world: terrain height, level generation, player
// movement and acorn pickup. No three.js here so it can be unit-tested.

export const WORLD_RADIUS = 46;
export const ACORN_COUNT = 24;
export const PICKUP_RADIUS = 1.7;
export const WALK_SPEED = 5.5;
export const RUN_SPEED = 11;
export const TURN_RATE = 9; // rad/s
/** World units covered per gait cycle. */
export const STRIDE = 3.2;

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

export interface Tree {
  x: number;
  z: number;
  h: number;
  kind: number;
  r: number;
}
export interface Rock {
  x: number;
  z: number;
  s: number;
  rot: number;
}
export interface Flower {
  x: number;
  z: number;
  c: number;
}
export interface Acorn {
  id: number;
  x: number;
  z: number;
}
export interface Level {
  seed: number;
  trees: Tree[];
  rocks: Rock[];
  flowers: Flower[];
  acorns: Acorn[];
}

function farFrom(x: number, z: number, items: { x: number; z: number }[], min: number) {
  return items.every((i) => (i.x - x) ** 2 + (i.z - z) ** 2 >= min * min);
}

export function generateLevel(seed = 7): Level {
  const rng = mulberry32(seed);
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
  // scattered groves inside, leaving the spawn clear
  const ringCount = trees.length;
  let tries = 0;
  while (trees.length < ringCount + 42 && tries++ < 3000) {
    const a = rng() * Math.PI * 2;
    const d = 9 + Math.sqrt(rng()) * (WORLD_RADIUS - 13);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!farFrom(x, z, trees, 5)) continue;
    trees.push({ x, z, h: 6 + rng() * 6, kind: Math.floor(rng() * 3), r: 1 });
  }

  const rocks: Rock[] = [];
  tries = 0;
  while (rocks.length < 28 && tries++ < 2000) {
    const a = rng() * Math.PI * 2;
    const d = 6 + Math.sqrt(rng()) * (WORLD_RADIUS - 9);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!farFrom(x, z, trees, 2.8) || !farFrom(x, z, rocks, 3)) continue;
    rocks.push({ x, z, s: 0.6 + rng() * 1.1, rot: rng() * Math.PI * 2 });
  }

  const flowers: Flower[] = [];
  for (let i = 0; i < 260; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * (WORLD_RADIUS - 2);
    flowers.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, c: Math.floor(rng() * 3) });
  }

  const acorns: Acorn[] = [];
  tries = 0;
  while (acorns.length < ACORN_COUNT && tries++ < 5000) {
    const a = rng() * Math.PI * 2;
    const d = 5 + Math.sqrt(rng()) * (WORLD_RADIUS - 10);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!farFrom(x, z, trees, 2.8) || !farFrom(x, z, rocks, 2) || !farFrom(x, z, acorns, 5))
      continue;
    acorns.push({ id: acorns.length, x, z });
  }

  return { seed, trees, rocks, flowers, acorns };
}

export interface PlayerState {
  x: number;
  z: number;
  /** Facing angle; 0 = +z, so forward = (sin h, cos h). */
  heading: number;
  speed: number;
}

/** World-space movement request; dx/dz within the unit disc. */
export interface MoveInput {
  dx: number;
  dz: number;
  run: boolean;
}

export const START_PLAYER: PlayerState = { x: 0, z: 0, heading: Math.PI, speed: 0 };

export function stepPlayer(
  p: PlayerState,
  input: MoveInput,
  dt: number,
  level: Pick<Level, "trees" | "rocks">,
): PlayerState {
  const len = Math.hypot(input.dx, input.dz);
  let { x, z, heading } = p;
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
  // soft circular obstacles
  const pushOut = (ox: number, oz: number, radius: number) => {
    const ddx = x - ox;
    const ddz = z - oz;
    const d = Math.hypot(ddx, ddz);
    if (d < radius && d > 1e-6) {
      x = ox + (ddx / d) * radius;
      z = oz + (ddz / d) * radius;
    }
  };
  for (const t of level.trees) pushOut(t.x, t.z, t.r + 0.9);
  for (const r of level.rocks) pushOut(r.x, r.z, r.s * 0.9 + 0.7);
  const d = Math.hypot(x, z);
  const max = WORLD_RADIUS - 1;
  if (d > max) {
    x *= max / d;
    z *= max / d;
  }
  return { x, z, heading, speed };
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

import { LANDMARK_RADIUS, WORLD_RADIUS, type Level, type Point } from "./world";

type Obstacles = Pick<Level, "trees" | "rocks"> & Partial<Pick<Level, "landmark" | "solids">>;
export interface Navigation { target: Point; route: Point[]; age: number }
interface Circle extends Point { radius: number }
const STEP = 2;

const caches = new WeakMap<Obstacles, Map<number, { circles: Circle[]; free: Uint8Array }>>();
const position = (i: number): Point => {
  const limit = WORLD_RADIUS - 1, width = Math.floor(limit * 2 / STEP) + 1;
  return { x: (i % width) * STEP - limit, z: Math.floor(i / width) * STEP - limit };
};

function grid(level: Obstacles, radius: number) {
  const LIMIT = WORLD_RADIUS - 1, WIDTH = Math.floor(LIMIT * 2 / STEP) + 1;
  let sizes = caches.get(level);
  if (!sizes) { sizes = new Map(); caches.set(level, sizes); }
  const cached = sizes.get(radius);
  if (cached) return cached;
  const circles = [
    ...(level.solids ?? []).map(s => ({...s,radius:Math.hypot(s.w,s.d)/2+radius+.12})),
    ...level.trees.map(t => ({ ...t, radius: t.r + radius + 0.12 })),
    ...level.rocks.map(r => ({ ...r, radius: r.s * 0.9 + radius * 0.8 + 0.12 })),
    ...(level.landmark ? [{ ...level.landmark, radius: LANDMARK_RADIUS + radius * 0.4 + 0.12 }] : []),
  ];
  const free = new Uint8Array(WIDTH * WIDTH);
  for (let i = 0; i < free.length; i++) {
    const p = position(i);
    free[i] = Number(Math.hypot(p.x, p.z) < LIMIT && circles.every(c => Math.hypot(p.x-c.x, p.z-c.z) > c.radius));
  }
  const result = { circles, free };
  sizes.set(radius, result);
  return result;
}

function clear(a: Point, b: Point, circles: Circle[]) {
  const dx = b.x-a.x, dz = b.z-a.z, length2 = dx*dx+dz*dz;
  return circles.every(c => {
    const t = length2 ? Math.max(0, Math.min(1, ((c.x-a.x)*dx+(c.z-a.z)*dz)/length2)) : 0;
    const startDistance = Math.hypot(a.x-c.x, a.z-c.z);
    // A collision correction can leave the animal inside the routing margin.
    // Allow it to leave that margin, without cutting farther into the obstacle.
    if (startDistance < c.radius && t === 0) return Math.hypot(b.x-c.x,b.z-c.z) > startDistance;
    return Math.hypot(a.x+t*dx-c.x, a.z+t*dz-c.z) >= c.radius;
  });
}

/** A small cached navigation grid; routes are replanned only as the fox moves.
 * Segment checks prevent diagonal corner cutting and smooth the resulting path. */
export function navigateAnimal(from: Point, target: Point, dt: number, level: Obstacles, radius: number, previous?: Navigation): { point: Point; navigation?: Navigation } {
  const WIDTH = Math.floor((WORLD_RADIUS - 1) * 2 / STEP) + 1;
  const { circles, free } = grid(level, radius);
  // A grounded fox can stand closer to a trunk than the wider bear can.
  // Aim at the nearest safe approach point, rather than an unreachable grid
  // cell or the tree's interior. Height protection remains in stepBear.
  const destination = { ...target };
  for (let pass = 0; pass < 4; pass++) for (const c of circles) {
    let dx = destination.x-c.x, dz = destination.z-c.z;
    let distance = Math.hypot(dx,dz);
    if (distance < c.radius + 0.03) {
      if (distance < 1e-6) { dx = from.x-c.x; dz = from.z-c.z; distance = Math.hypot(dx,dz); }
      if (distance < 1e-6) { dx = 1; dz = 0; distance = 1; }
      destination.x = c.x + dx/distance * (c.radius + 0.03);
      destination.z = c.z + dz/distance * (c.radius + 0.03);
    }
  }
  if (clear(from, destination, circles)) return { point: destination };
  let navigation = previous ? { ...previous, age: previous.age + dt, route: [...previous.route] } : undefined;
  if (!navigation || (navigation.age > 0.65 && Math.hypot(target.x-navigation.target.x, target.z-navigation.target.z) > 2) || navigation.age > 2) {
    const nearest = (p: Point, requireSight: boolean) => {
      let best = -1, distance = Infinity;
      for (let i = 0; i < free.length; i++) {
        if (!free[i]) continue;
        const q = position(i), d = (p.x-q.x)**2+(p.z-q.z)**2;
        if (d < distance && (!requireSight || clear(p, q, circles))) { best = i; distance = d; }
      }
      return best;
    };
    const start = nearest(from, true), end = nearest(destination, true);
    const route: Point[] = [];
    if (start >= 0 && end >= 0) {
      const cost = new Float32Array(free.length).fill(Infinity);
      const parent = new Int32Array(free.length).fill(-1);
      const closed = new Uint8Array(free.length);
      const open = new Set<number>([start]);
      const goal = position(end);
      cost[start] = 0;
      while (open.size) {
        let current = -1, best = Infinity;
        for (const i of open) {
          const p = position(i), score = cost[i] + Math.hypot(p.x-goal.x, p.z-goal.z);
          if (score < best) { best = score; current = i; }
        }
        if (current === end) {
          for (let i = end; i !== start && i >= 0; i = parent[i]) route.unshift(position(i));
          route.unshift(position(start));
          if (clear(goal, destination, circles)) route.push(destination);
          break;
        }
        open.delete(current); closed[current] = 1;
        const p = position(current), column = current % WIDTH, row = Math.floor(current / WIDTH);
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          if ((!dx && !dz) || column+dx < 0 || column+dx >= WIDTH || row+dz < 0 || row+dz >= WIDTH) continue;
          const next = current + dz*WIDTH+dx;
          if (!free[next] || closed[next]) continue;
          const q = position(next), nextCost = cost[current]+Math.hypot(dx,dz)*STEP;
          if (nextCost < cost[next] && clear(p,q,circles)) {
            parent[next] = current; cost[next] = nextCost; open.add(next);
          }
        }
      }
    }
    navigation = { target: { ...target }, route, age: 0 };
  }
  while (navigation.route.length && Math.hypot(navigation.route[0].x-from.x, navigation.route[0].z-from.z) < 0.35) navigation.route.shift();
  for (let i = navigation.route.length - 1; i > 0; i--) {
    if (clear(from, navigation.route[i], circles)) { navigation.route.splice(0, i); break; }
  }
  return { point: navigation.route[0] ?? from, navigation };
}

import { CABIN_BOUNDS, outsideSolid, type Solid } from "./cabin";
import type { Level, Point } from "./world";
const RADIUS = .48;
interface Graph {
  solids: Solid[];
  nodes: Point[];
  edges: {
    to: number;
    cost: number;
  }[][];
}
const graphs = new WeakMap<Level, Graph>();
export interface ResidentRoute {
  points: Point[];
  target: Point;
  age: number;
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
/** Segment vs expanded rectangles. Residents can use their stools, but never
* cut through a table, bed, chest or wall to reach the fox. */
export function clearResidentSegment(a: Point, b: Point, solids: Solid[], padding = RADIUS): boolean {
  return solids.every(s => {
    let low = 0, high = 1;
    for (const [start, delta, center, extent] of [[a.x, b.x - a.x, s.x, s.w / 2 + padding], [a.z, b.z - a.z, s.z, s.d / 2 + padding]]) {
      if (Math.abs(delta) < 1e-8) {
        if (Math.abs(start - center) >= extent)
          return true;
      }
      else {
        const t1 = (center - extent - start) / delta, t2 = (center + extent - start) / delta;
        low = Math.max(low, Math.min(t1, t2));
        high = Math.min(high, Math.max(t1, t2));
        if (low >= high)
          return true;
      }
    }
    return high <= 0 || low >= 1;
  });
}
function inside(p: Point) {
  return p.x >= CABIN_BOUNDS.minX && p.x <= CABIN_BOUNDS.maxX && p.z >= CABIN_BOUNDS.minZ && p.z <= CABIN_BOUNDS.maxZ;
}
function getGraph(level: Level): Graph {
  const cached = graphs.get(level);
  if (cached)
    return cached;
  const solids = (level.solids ?? []).filter(s => !("kind" in s && s.kind === "stool"));
  const nodes: Point[] = [];
  for (const s of solids)
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const p = { x: s.x + x * (s.w / 2 + RADIUS + .08), z: s.z + z * (s.d / 2 + RADIUS + .08) };
        if (inside(p) && solids.every(b => outsideSolid(p, b, RADIUS)))
          nodes.push(p);
      }
  const edges = nodes.map(() => [] as {
    to: number;
    cost: number;
  }[]);
  nodes.forEach((p, i) => nodes.forEach((q, j) => { if (i !== j && clearResidentSegment(p, q, solids))
    edges[i].push({ to: j, cost: distance(p, q) }); }));
  const graph = { solids, nodes, edges };
  graphs.set(level, graph);
  return graph;
}
export function residentCanStand(p: Point, level: Level) {
  return inside(p) && getGraph(level).solids.every(s => outsideSolid(p, s, RADIUS - .01));
}
export function residentCanReach(a: Point, b: Point, level: Level) { return clearResidentSegment(a, b, getGraph(level).solids, 0); }
export function residentTarget(from: Point, target: Point, dt: number, level: Level, old?: ResidentRoute): {
  point: Point;
  route?: ResidentRoute;
} {
  const graph = getGraph(level);
  const destination = { x: Math.max(CABIN_BOUNDS.minX, Math.min(CABIN_BOUNDS.maxX, target.x)), z: Math.max(CABIN_BOUNDS.minZ, Math.min(CABIN_BOUNDS.maxZ, target.z)) };
  for (let pass = 0; pass < 4; pass++)
    for (const s of graph.solids) {
      if (outsideSolid(destination, s, RADIUS + .03))
        continue;
      const dx = destination.x - s.x, dz = destination.z - s.z;
      const rx = s.w / 2 + RADIUS + .06, rz = s.d / 2 + RADIUS + .06;
      if (rx - Math.abs(dx) < rz - Math.abs(dz))
        destination.x = s.x + (dx < 0 ? -rx : rx);
      else
        destination.z = s.z + (dz < 0 ? -rz : rz);
    }
  if (clearResidentSegment(from, destination, graph.solids))
    return { point: destination };
  let route = old ? { ...old, age: old.age + dt, points: [...old.points] } : undefined;
  if (!route || (route.age > .5 && distance(target, route.target) > 1) || route.age > 2) {
    const nodes = [...graph.nodes, from, destination], start = nodes.length - 2, end = start + 1;
    const costs = nodes.map(() => Infinity), prev = nodes.map(() => -1), open = new Set<number>([start]);
    costs[start] = 0;
    while (open.size) {
      let current = -1, best = Infinity;
      for (const i of open)
        if (costs[i] < best) {
          best = costs[i];
          current = i;
        }
      if (current === end)
        break;
      open.delete(current);
      const edges = current === start ? graph.nodes.map((p, to) => ({ to, cost: distance(from, p) })).filter(e => clearResidentSegment(from, nodes[e.to], graph.solids)) : [...graph.edges[current]];
      if (clearResidentSegment(nodes[current], destination, graph.solids))
        edges.push({ to: end, cost: distance(nodes[current], destination) });
      for (const e of edges)
        if (costs[current] + e.cost < costs[e.to]) {
          costs[e.to] = costs[current] + e.cost;
          prev[e.to] = current;
          open.add(e.to);
        }
    }
    const points: Point[] = [];
    if (Number.isFinite(costs[end]))
      for (let i = end; i !== start && i >= 0; i = prev[i])
        points.unshift(nodes[i]);
    route = { target: { ...target }, points, age: 0 };
  }
  while (route.points.length && distance(from, route.points[0]) < .025)
    route.points.shift();
  for (let i = route.points.length - 1; i > 0; i--)
    if (clearResidentSegment(from, route.points[i], graph.solids)) {
      route.points.splice(0, i);
      break;
    }
  return { point: route.points[0] ?? from, route };
}

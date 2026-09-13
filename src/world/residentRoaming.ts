import { CABIN_DOOR, CABIN_EXIT, CABIN_RETURN, outsideSolid } from "./cabin";
import { BEAR_DEN, DOG_DEN, LANDMARK_RADIUS, WORLD_RADIUS, type Level, type Point } from "./world";
import { navigateAnimal, type Navigation } from "./navigation";
import { residentCanStand, residentTarget } from "./residentNavigation";
import type { Resident } from "./cabinResidents";

export type ResidentArea = "cabin" | "outdoor";
export interface ResidentWorlds { cabin: Level; outdoor: Level }
export const RESIDENT_SEATS = [
  { x: -7, z: -1.1, heading: 0 },
  { x: -7, z: 7.1, heading: Math.PI },
  { x: -10.4, z: 3, heading: Math.PI / 2 },
];
const INDOOR_STOPS = [{ x: -3, z: -3 }, { x: 1, z: 2 }, { x: 1, z: 9 }, { x: -4, z: 9 }, { x: 3, z: -5 }];
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export function residentRandom(r: Resident) {
  r.randomState = (Math.imul(r.randomState, 1664525) + 1013904223) >>> 0;
  return r.randomState / 4294967296;
}
export function turnResident(h: number, p: Point, q: Point, dt: number) {
  const desired = Math.atan2(q.x - p.x, q.z - p.z);
  const diff = Math.atan2(Math.sin(desired - h), Math.cos(desired - h));
  return h + Math.max(-4.5 * dt, Math.min(4.5 * dt, diff));
}
const outdoorCaches = new WeakMap<Level, Level>();
export function outdoorNavigationLevel(level: Level) {
  const cached = outdoorCaches.get(level);
  if (cached) return cached;
  const result: Level = { ...level, trees: [...level.trees, ...level.bushes.map(b => ({ ...b, r: b.s * .9, h: b.s, kind: 0 }))] };
  outdoorCaches.set(level, result);
  return result;
}
export function outdoorResidentCanStand(p: Point, level: Level) {
  return Math.hypot(p.x, p.z) < WORLD_RADIUS - 1 &&
    (level.solids ?? []).every(s => outsideSolid(p, s, .5)) &&
    level.trees.every(t => distance(p, t) > t.r + .5) &&
    level.rocks.every(r => distance(p, r) > r.s * .9 + .5) &&
    level.bushes.every(b => distance(p, b) > b.s * .9 + .5) &&
    distance(p, level.landmark) > LANDMARK_RADIUS + .5;
}
export function outdoorResidentCanReach(a: Point, b: Point, level: Level) {
  // Contact is short range; reject petting through trunks, rocks, or the cabin.
  const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  return outdoorResidentCanStand(mid, level);
}
function chooseStop(r: Resident, level: Level) {
  r.route = undefined; r.outdoorRoute = undefined; r.stuckTime = 0;
  r.intent = "wander";
  if (r.area === "cabin") {
    if (residentRandom(r) < .4) {
      r.target = { ...RESIDENT_SEATS[r.id] }; r.intent = "sit";
    } else {
      const p = INDOOR_STOPS[Math.floor(residentRandom(r) * INDOOR_STOPS.length)];
      r.target = { x: p.x + (residentRandom(r) - .5), z: p.z + (residentRandom(r) - .5) };
    }
  } else {
    // Most outings visit the dog's clearing, with detours through the yard and trail.
    const pick = residentRandom(r);
    const forest = pick >= .5 && pick < .65;
    const center = pick < .5 ? DOG_DEN : forest ? BEAR_DEN : pick < .85 ? { x: 0, z: 0 } : { x: -8, z: -19 };
    for (let attempt = 0; attempt < 24; attempt++) {
      const angle = residentRandom(r) * Math.PI * 2, radius = (forest ? 1.5 : 2.5) + residentRandom(r) * 3;
      const p = { x: center.x + Math.sin(angle) * radius, z: center.z + Math.cos(angle) * radius };
      if (outdoorResidentCanStand(p, level)) { r.target = p; return; }
    }
    r.target = { ...CABIN_RETURN };
  }
}
function transfer(r: Resident, area: ResidentArea, level: Level) {
  r.area = area; r.mode = "walking"; r.timer = 0; r.speed = 0;
  r.route = undefined; r.outdoorRoute = undefined; r.stuckTime = 0;
  const door = area === "cabin" ? CABIN_EXIT : CABIN_DOOR;
  r.x = door.x + (r.id - 1) * .45; r.z = door.z;
  r.heading = area === "cabin" ? 0 : Math.PI;
  r.visitTime = area === "cabin" ? 15 + residentRandom(r) * 24 : 35 + residentRandom(r) * 35;
  if (area === "outdoor") { r.target = { ...CABIN_RETURN }; r.intent = "leave"; }
  else chooseStop(r, level);
}
/** Advance everyone, including people in the area the player cannot currently see.
 * Randomness belongs to each resident, so rendering and door swaps never reset it. */
export function stepResidentRoaming(r: Resident, dt: number, cabin: Level | undefined, outdoor: Level | undefined) {
  const level = r.area === "cabin" ? cabin : outdoor;
  if (!level) return;
  r.visitTime -= dt;
  const traveling = r.intent === "exit" || r.intent === "enter" || r.intent === "door" || r.intent === "leave";
  if (r.visitTime <= 0 && cabin && outdoor && !traveling) {
    r.mode = "walking"; r.timer = 0; r.route = undefined; r.outdoorRoute = undefined;
    r.intent = r.area === "cabin" ? "exit" : "enter";
    r.target = { ...(r.area === "cabin" ? CABIN_EXIT : CABIN_RETURN) };
  }
  if (r.mode === "sitting" || r.timer > 0) {
    r.timer -= dt;
    if (r.timer > 0) return;
    r.mode = "walking"; chooseStop(r, level);
  }
  if (distance(r, r.target) < .22) {
    if (r.intent === "exit" && outdoor) { transfer(r, "outdoor", outdoor); return; }
    if (r.intent === "enter") { r.target = { ...CABIN_DOOR }; r.intent = "door"; r.outdoorRoute = undefined; }
    else if (r.intent === "door" && cabin) { transfer(r, "cabin", cabin); return; }
    else if (r.intent === "sit") {
      const seat = RESIDENT_SEATS[r.id]; r.x = seat.x; r.z = seat.z; r.heading = seat.heading;
      r.mode = "sitting"; r.timer = 4 + residentRandom(r) * 7; return;
    } else { chooseStop(r, level); r.timer = .5 + residentRandom(r) * 2; return; }
  }
  let point: Point;
  if (r.area === "cabin") {
    const nav = residentTarget(r, r.target, dt, level, r.route); r.route = nav.route; point = nav.point;
  } else if (r.intent === "door" || r.intent === "leave") {
    // The reserved porch is clear. Walk the last steps to the actual doorway,
    // rather than stopping at the navigation grid's wider cabin clearance.
    point = r.target;
  } else {
    const nav = navigateAnimal(r, r.target, dt, outdoorNavigationLevel(level), .55, r.outdoorRoute);
    r.outdoorRoute = nav.navigation; point = nav.point;
  }
  r.heading = turnResident(r.heading, r, point, dt);
  const desired = Math.atan2(point.x - r.x, point.z - r.z);
  const speed = r.area === "cabin" ? 1.8 : 2.8;
  r.speed = Math.min(speed * Math.max(0, Math.cos(desired - r.heading)) ** 2, distance(r, point) / Math.max(dt, 1e-6));
  const next = { x: r.x + Math.sin(desired) * r.speed * dt, z: r.z + Math.cos(desired) * r.speed * dt };
  if (r.area === "cabin" ? residentCanStand(next, level) : outdoorResidentCanStand(next, level)) {
    r.x = next.x; r.z = next.z;
  } else r.speed = 0;
  r.stuckTime = r.speed < .05 ? r.stuckTime + dt : 0;
  if (r.stuckTime > 3) {
    r.route = undefined; r.outdoorRoute = undefined;
    if (!traveling) chooseStop(r, level);
    r.stuckTime = 0;
  }
}
export type OutdoorResidentRoute = Navigation;

export function resumeResidentRoaming(r: Resident, level: Level) {
  r.mode="walking"; r.timer=0; r.fleeTarget=undefined;
  chooseStop(r,level);
}
export function shelterResident(r: Resident, cabin: Level) {
  r.fleeTarget=undefined;
  transfer(r,"cabin",cabin);
}

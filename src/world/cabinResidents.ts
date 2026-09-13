import { CABIN_FURNITURE, outsideSolid } from "./cabin";
import { mulberry32, type Level, type Point } from "./world";
import { residentCanReach, residentCanStand, residentTarget, type ResidentRoute } from "./residentNavigation";
export type ResidentMode = "walking" | "sitting" | "petting" | "startled" | "chasing";
export interface Resident extends Point {
  id: number;
  heading: number;
  mode: ResidentMode;
  timer: number;
  cooldown: number;
  waypoint: number;
  speed: number;
  resume: "walking" | "sitting";
  route?: ResidentRoute;
}
export interface CabinStory {
  residents: Resident[];
  key: Point;
  keyFound: boolean;
  chestOpen: boolean;
  valuablesTaken: boolean;
  grace: number;
}
export interface CabinStatus {
  keyFound: boolean;
  chestOpen: boolean;
  valuablesTaken: boolean;
  nearChest: boolean;
  petting: boolean;
}
export type CabinEvent = "key" | "locked" | "opened" | "pet" | "caught" | "valuables";
export const RESIDENT_SEATS = [{ x: -7, z: -1.1, heading: 0 }, { x: -7, z: 7.1, heading: Math.PI }];
export const TREASURE_CHEST = CABIN_FURNITURE.find(f => f.kind === "chest")!;
export const CHEST_APPROACH = { x: TREASURE_CHEST.x, z: TREASURE_CHEST.z - TREASURE_CHEST.d / 2 - .8 };
export const KEY_HIDING_PLACES: Point[] = [{ x: -12.3, z: 5 }, { x: 12.3, z: 6.5 }, { x: 5, z: 15 }, { x: 10.8, z: 15.5 }, { x: 12.3, z: -7.2 }, { x: -4.2, z: 12 }];
const PATROLS: Point[][] = [[{ x: -3, z: -3 }, { x: 1, z: 2 }, { x: 1, z: 9 }, { x: -4, z: 9 }, RESIDENT_SEATS[0]], [{ x: -3, z: 8 }, { x: 3, z: 6 }, { x: 3, z: -5 }, { x: -3, z: -3 }, RESIDENT_SEATS[1]]];
export function createCabinStory(seed: number): CabinStory {
  return { key: { ...KEY_HIDING_PLACES[Math.floor(mulberry32(seed ^ 0x4b4559)() * KEY_HIDING_PLACES.length)] }, keyFound: false, chestOpen: false, valuablesTaken: false, grace: 0,
    residents: RESIDENT_SEATS.map((p, id) => ({ ...p, id, mode: id === 0 ? "sitting" : "walking", timer: 7 + id * 3, cooldown: 0, waypoint: 0, speed: 0, resume: "walking" })) };
}
export function chestInReach(p: Point & {
  y: number;
}) { return (p.y < .6 && Math.hypot(p.x - CHEST_APPROACH.x, p.z - CHEST_APPROACH.z) < 2) || (p.y >= .3 && p.y < 2.9 && !outsideSolid(p, TREASURE_CHEST, -.15)); }
export function cabinStatus(story: CabinStory, p: Point & {
  y: number;
}): CabinStatus {
  return { keyFound: story.keyFound, chestOpen: story.chestOpen, valuablesTaken: story.valuablesTaken, nearChest: chestInReach(p), petting: story.residents.some(r => r.mode === "petting") };
}
function turn(h: number, p: Point, q: Point, dt: number) { const diff = Math.atan2(Math.sin(Math.atan2(q.x - p.x, q.z - p.z) - h), Math.cos(Math.atan2(q.x - p.x, q.z - p.z) - h)); return h + Math.max(-4.5 * dt, Math.min(4.5 * dt, diff)); }
/** Only opening the chest grants permission to chase. Friendly contact never
* changes that permission; collecting the key alone doesn't either. */
export function stepCabinStory(story: CabinStory, fox: Point & {
  y: number;
}, dt: number, level: Level, interact = false): {
  story: CabinStory;
  events: CabinEvent[];
} {
  const next: CabinStory = { ...story, grace: Math.max(0, story.grace - dt), residents: story.residents.map(r => ({ ...r, cooldown: Math.max(0, r.cooldown - dt) })) };
  const events: CabinEvent[] = [];
  if (!next.keyFound && fox.y < .6 && Math.hypot(fox.x - next.key.x, fox.z - next.key.z) < 1.15) {
    next.keyFound = true;
    events.push("key");
  }
  if (interact && !next.chestOpen && chestInReach(fox)) {
    if (!next.keyFound)
      events.push("locked");
    else {
      next.chestOpen = true;
      events.push("opened");
      next.residents.forEach(r => { r.mode = "startled"; r.timer = 1.1; r.speed = 0; r.route = undefined; });
    }
  }
  // A second interaction grabs the contents; jumping into the open chest does too.
  // Use the previous open state so unlocking never silently takes the valuables.
  const insideChest = fox.y >= .3 && fox.y < 2.9 && !outsideSolid(fox, TREASURE_CHEST, -.15);
  if (story.chestOpen && !next.valuablesTaken && chestInReach(fox) && (interact || insideChest)) {
    next.valuablesTaken = true;
    events.push("valuables");
  }
  for (const r of next.residents) {
    const distance = Math.hypot(fox.x - r.x, fox.z - r.z);
    r.speed = 0;
    if (next.chestOpen) {
      if (r.mode === "startled" && r.timer > 0) {
        r.timer = Math.max(0, r.timer - dt);
        r.heading = turn(r.heading, r, fox, dt);
        continue;
      }
      r.mode = "chasing";
      if (next.grace > 0)
        continue;
    }
    else {
      // Contact gives a short, stationary pet; it never starts pursuit.
      if (distance < 1.7 && fox.y < .7 && r.cooldown === 0 && residentCanReach(r, fox, level)) {
        r.resume = r.mode === "sitting" ? "sitting" : "walking";
        r.mode = "petting";
        r.timer = 1.6;
        r.cooldown = 5;
        events.push("pet");
      }
      if (r.mode === "petting") {
        r.heading = turn(r.heading, r, fox, dt);
        r.timer -= dt;
        if (r.timer <= 0) {
          r.mode = r.resume;
          r.timer = 5;
        }
        continue;
      }
      if (r.mode === "sitting") {
        r.timer -= dt;
        if (r.timer <= 0) {
          r.mode = "walking";
          r.waypoint = 0;
        }
        continue;
      }
      r.mode = "walking";
    }
    const target = next.chestOpen ? fox : PATROLS[r.id][r.waypoint];
    if (!next.chestOpen && Math.hypot(target.x - r.x, target.z - r.z) < .2) {
      r.route = undefined;
      if (r.waypoint === PATROLS[r.id].length - 1) {
        r.mode = "sitting";
        r.heading = RESIDENT_SEATS[r.id].heading;
        r.x = RESIDENT_SEATS[r.id].x;
        r.z = RESIDENT_SEATS[r.id].z;
        r.timer = 8 + r.id * 3;
      }
      else
        r.waypoint++;
      continue;
    }
    const nav = residentTarget(r, target, dt, level, r.route);
    r.route = nav.route;
    r.heading = turn(r.heading, r, nav.point, dt);
    const desired = Math.atan2(nav.point.x - r.x, nav.point.z - r.z);
    r.speed = Math.min((next.chestOpen ? 7.2 : 1.65) * Math.max(0, Math.cos(desired - r.heading)) ** 2, Math.hypot(nav.point.x - r.x, nav.point.z - r.z) / Math.max(dt, 1e-6));
    // Follow the clear segment exactly; rotating movement at corners can clip furniture.
    const position = { x: r.x + Math.sin(desired) * r.speed * dt, z: r.z + Math.cos(desired) * r.speed * dt };
    if (residentCanStand(position, level)) {
      r.x = position.x;
      r.z = position.z;
    }
    else {
      r.speed = 0;
      r.route = undefined;
    }
    if (next.chestOpen && fox.y < .75 && Math.hypot(fox.x - r.x, fox.z - r.z) < 1.2 && residentCanReach(r, fox, level)) {
      if (!events.includes("caught"))
        events.push("caught");
      next.grace = 2;
    }
  }
  return { story: next, events };
}

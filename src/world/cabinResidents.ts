import { RESIDENT_SEATS, stepResidentRoaming, turnResident, outdoorResidentCanReach, type ResidentArea, type ResidentWorlds, type OutdoorResidentRoute } from "./residentRoaming";
export { RESIDENT_SEATS } from "./residentRoaming";
import { CABIN_FURNITURE, outsideSolid } from "./cabin";
import { DOG_DEN, mulberry32, type Level, type Point } from "./world";
import { residentCanReach, residentCanStand, residentTarget, type ResidentRoute } from "./residentNavigation";
export type ResidentMode = "walking" | "sitting" | "petting" | "startled" | "chasing" | "fleeing";
export interface Resident extends Point {
  id: number;
  heading: number;
  mode: ResidentMode;
  timer: number;
  cooldown: number;
  area: ResidentArea;
  intent: "wander" | "sit" | "exit" | "enter" | "door" | "leave";
  target: Point;
  visitTime: number;
  randomState: number;
  stuckTime: number;
  outdoorRoute?: OutdoorResidentRoute;
  fleeTarget?: Point;
  bearCooldown?: number;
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
  insideCount: number;
  outsideCount: number;
  petting: boolean;
}
export type CabinEvent = "key" | "locked" | "opened" | "pet" | "caught" | "valuables" | "bear-caught";
export const TREASURE_CHEST = CABIN_FURNITURE.find(f => f.kind === "chest")!;
export const CHEST_APPROACH = { x: TREASURE_CHEST.x, z: TREASURE_CHEST.z - TREASURE_CHEST.d / 2 - .8 };
export const KEY_HIDING_PLACES: Point[] = [{ x: -12.3, z: 5 }, { x: 12.3, z: 6.5 }, { x: 5, z: 15 }, { x: 10.8, z: 15.5 }, { x: 12.3, z: -7.2 }, { x: -4.2, z: 12 }];
export function createCabinStory(seed: number): CabinStory {
  const rng = mulberry32(seed ^ 0x4b4559);
  return {
    key: { ...KEY_HIDING_PLACES[Math.floor(rng() * KEY_HIDING_PLACES.length)] },
    keyFound: false, chestOpen: false, valuablesTaken: false, grace: 0,
    residents: RESIDENT_SEATS.map((seat, id) => ({
      ...(id === 2 ? { x: DOG_DEN.x + 3, z: DOG_DEN.z, heading: -Math.PI / 2 } : seat),
      id, area: id === 2 ? "outdoor" : "cabin", mode: id === 0 ? "sitting" : "walking",
      timer: id === 0 ? 7 : 0, cooldown: 0, speed: 0, resume: "walking",
      intent: "wander", target: id === 2 ? { x: DOG_DEN.x, z: DOG_DEN.z + 3 } : { x: -3, z: 8 },
      visitTime: id === 2 ? 45 + rng() * 20 : 12 + rng() * 16,
      randomState: (seed + Math.imul(id + 1, 0x9e3779b9)) >>> 0, stuckTime: 0,
    })),
  };
}
export function chestInReach(p: Point & {
  y: number;
}) { return (p.y < .6 && Math.hypot(p.x - CHEST_APPROACH.x, p.z - CHEST_APPROACH.z) < 2) || (p.y >= .3 && p.y < 2.9 && !outsideSolid(p, TREASURE_CHEST, -.15)); }
export function cabinStatus(story: CabinStory, p: Point & {
  y: number;
}, indoor = true): CabinStatus {
  return { keyFound: story.keyFound, chestOpen: story.chestOpen, valuablesTaken: story.valuablesTaken, nearChest: indoor && chestInReach(p), insideCount: story.residents.filter(r => r.area === "cabin").length, outsideCount: story.residents.filter(r => r.area === "outdoor").length, petting: story.residents.some(r => r.mode === "petting" && r.area === (indoor ? "cabin" : "outdoor")) };
}
/** Only opening the chest grants permission to chase. Friendly contact never
* changes that permission; collecting the key alone doesn't either. */
export function stepCabinStory(story: CabinStory, fox: Point & {
  y: number;
}, dt: number, level: Level, interact = false, worlds?: ResidentWorlds): {
  story: CabinStory;
  events: CabinEvent[];
} {
  const next: CabinStory = { ...story, grace: Math.max(0, story.grace - dt), residents: story.residents.map(r => ({ ...r, cooldown: Math.max(0, r.cooldown - dt) })) };
  const events: CabinEvent[] = [];
  const indoor = !!level.interior;
  const cabin = worlds?.cabin ?? (indoor ? level : undefined);
  const outdoor = worlds?.outdoor ?? (!indoor ? level : undefined);
  if (indoor && !next.keyFound && fox.y < .6 && Math.hypot(fox.x - next.key.x, fox.z - next.key.z) < 1.15) {
    next.keyFound = true;
    events.push("key");
  }
  if (indoor && interact && !next.chestOpen && chestInReach(fox)) {
    if (!next.keyFound)
      events.push("locked");
    else {
      next.chestOpen = true;
      events.push("opened");
      next.residents.filter(r => r.area === "cabin").forEach(r => { r.mode = "startled"; r.timer = 1.1; r.speed = 0; r.route = undefined; });
    }
  }
  // A second interaction grabs the contents; jumping into the open chest does too.
  // Use the previous open state so unlocking never silently takes the valuables.
  const insideChest = fox.y >= .3 && fox.y < 2.9 && !outsideSolid(fox, TREASURE_CHEST, -.15);
  if (indoor && story.chestOpen && !next.valuablesTaken && chestInReach(fox) && (interact || insideChest)) {
    next.valuablesTaken = true;
    events.push("valuables");
  }
  for (const r of next.residents) {
    // The outdoor bear encounter owns fleeing movement in either view.
    if (r.mode === "fleeing" && r.area === "outdoor") continue;
    r.speed = 0;
    const sameArea = r.area === (indoor ? "cabin" : "outdoor");
    const hostile = indoor && next.chestOpen && sameArea;
    if (!hostile) {
      if (r.mode === "startled" || r.mode === "chasing") { r.mode = "walking"; r.timer = 0; r.route = undefined; }
      const canPet = sameArea && Math.hypot(fox.x-r.x, fox.z-r.z) < 1.7 && fox.y < .7 &&
        (indoor ? residentCanReach(r, fox, level) : outdoorResidentCanReach(r, fox, level));
      if (canPet && r.cooldown === 0) {
        r.resume = r.mode === "sitting" ? "sitting" : "walking";
        r.mode = "petting"; r.timer = 1.6; r.cooldown = 5; events.push("pet");
      }
      if (r.mode === "petting") {
        if (sameArea) r.heading = turnResident(r.heading, r, fox, dt);
        r.timer -= dt;
        if (r.timer <= 0) { r.mode = r.resume; r.timer = r.resume === "sitting" ? 3 : 0; }
      } else stepResidentRoaming(r, dt, cabin, outdoor);
      continue;
    }
    if (r.mode !== "chasing" && r.mode !== "startled") { r.mode = "startled"; r.timer = 1.1; r.route = undefined; }
    if (r.mode === "startled" && r.timer > 0) {
      r.timer = Math.max(0, r.timer-dt); r.heading = turnResident(r.heading, r, fox, dt); continue;
    }
    r.mode = "chasing";
    if (next.grace > 0) continue;
    const nav = residentTarget(r, fox, dt, level, r.route); r.route = nav.route;
    r.heading = turnResident(r.heading, r, nav.point, dt);
    const desired = Math.atan2(nav.point.x-r.x, nav.point.z-r.z);
    r.speed = Math.min(7.2 * Math.max(0, Math.cos(desired-r.heading)) ** 2, Math.hypot(nav.point.x-r.x, nav.point.z-r.z) / Math.max(dt, 1e-6));
    const position = { x: r.x + Math.sin(desired)*r.speed*dt, z: r.z + Math.cos(desired)*r.speed*dt };
    if (residentCanStand(position, level)) { r.x=position.x; r.z=position.z; }
    else { r.speed=0; r.route=undefined; }
    if (fox.y < .75 && Math.hypot(fox.x-r.x, fox.z-r.z) < 1.2 && residentCanReach(r, fox, level)) {
      if (!events.includes("caught")) events.push("caught");
      next.grace=2;
    }
  }
  return { story: next, events };
}

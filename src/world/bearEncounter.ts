import { BEAR_DEN, BEAR_WAKE_RADIUS, stepBear, WORLD_RADIUS, type BearState, type Level, type Point } from "./world";
import type { Resident } from "./cabinResidents";
import { navigateAnimal } from "./navigation";
import { outdoorNavigationLevel, outdoorResidentCanStand, resumeResidentRoaming, shelterResident, turnResident } from "./residentRoaming";

export type BearTarget = { kind: "fox" } | { kind: "resident"; id: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x, a.z-b.z);
const NO_TARGET = { x: 1000, z: 1000, y: 0 };
const FLEE_SPEED = 7.4;

function flee(r: Resident, bear: BearState, dt: number, level: Level) {
  if (r.mode !== "fleeing") {
    r.mode = "fleeing"; r.intent = "wander"; r.timer = 0;
    r.outdoorRoute = undefined; r.fleeTarget = undefined;
    r.visitTime = Math.max(15, r.visitTime);
  }
  const navLevel = outdoorNavigationLevel(level);
  if (!r.fleeTarget || distance(r, r.fleeTarget) < 2 || distance(r.fleeTarget, bear) < distance(r, bear) + 1) {
    const away = distance(r, bear) > .01 ? Math.atan2(r.x-bear.x, r.z-bear.z) : r.id * 2.1;
    let best: Point | undefined, score = -Infinity;
    for (const length of [10, 6, 3]) for (const turn of [0, -.6, .6, -1.2, 1.2]) {
      const point = { x: r.x + Math.sin(away+turn)*length, z: r.z + Math.cos(away+turn)*length };
      if (Math.hypot(point.x,point.z) > WORLD_RADIUS-2 || !outdoorResidentCanStand(point,level)) continue;
      const value = distance(point,bear) - Math.abs(turn)*2;
      if (value > score) { best=point; score=value; }
    }
    r.fleeTarget = best ?? { x:r.x,z:r.z };
    r.outdoorRoute = undefined;
  }
  const nav = navigateAnimal(r,r.fleeTarget,dt,navLevel,.55,r.outdoorRoute);
  r.outdoorRoute = nav.navigation;
  const desired = Math.atan2(nav.point.x-r.x,nav.point.z-r.z);
  r.heading = turnResident(r.heading,r,nav.point,dt);
  r.speed = Math.min(FLEE_SPEED * Math.max(0,Math.cos(desired-r.heading)) ** 2, distance(r,nav.point)/Math.max(dt,1e-6));
  const next = { x:r.x+Math.sin(desired)*r.speed*dt,z:r.z+Math.cos(desired)*r.speed*dt };
  if (outdoorResidentCanStand(next,level)) { r.x=next.x; r.z=next.z; }
  else { r.speed=0; r.fleeTarget=undefined; r.outdoorRoute=undefined; }
}

/** One bear, one stable target. A person's catch must never become a fox catch.
 * Passing a null fox keeps the outdoor encounter alive while the fox is indoors. */
export function stepBearEncounter(
  previous: BearState,
  previousTarget: BearTarget | null,
  people: Resident[],
  fox: (Point & {y:number}) | null,
  dt: number,
  outdoor: Level,
  cabin: Level,
) {
  const residents = people.map(r=>({...r,bearCooldown:Math.max(0,(r.bearCooldown ?? 0)-dt)}));
  let bear = previous, target = previousTarget;
  const personFor = (t: BearTarget | null) => t?.kind === "resident" ? residents.find(r=>r.id===t.id && r.area==="outdoor" && !r.bearCooldown) : undefined;
  const valid = target?.kind === "fox" ? !!fox : !!personFor(target);
  if (target && !valid) {
    target=null;
    if (bear.mode==="waking" || bear.mode==="chasing") bear={...bear,mode:"returning",navigation:undefined};
  }
  if (bear.mode==="sleeping" || bear.mode==="returning") {
    const candidates: { target: BearTarget; position: Point }[] = [
      ...(fox && bear.mode==="sleeping" ? [{ target:{kind:"fox"} as BearTarget,position:fox }] : []),
      ...residents.filter(r=>r.area==="outdoor" && !r.bearCooldown).map(r=>({target:{kind:"resident",id:r.id} as BearTarget,position:r})),
    ];
    candidates.sort((a,b)=>distance(a.position,bear)-distance(b.position,bear));
    target=candidates.length && distance(candidates[0].position,bear)<BEAR_WAKE_RADIUS ? candidates[0].target : null;
  }
  // Any visitor right beside an active bear also takes flight, even if the fox is its target.
  for (const r of residents) {
    if (r.area!=="outdoor") { if(r.mode==="fleeing") resumeResidentRoaming(r,cabin); continue; }
    const pursued=target?.kind==="resident" && target.id===r.id;
    const nearby=distance(r,bear)<BEAR_WAKE_RADIUS && !r.bearCooldown;
    if (pursued || nearby || r.mode==="fleeing" && distance(r,bear)<11) flee(r,bear,dt,outdoor);
    else if (r.mode==="fleeing") resumeResidentRoaming(r,outdoor);
  }
  const person=personFor(target);
  const position=target?.kind==="fox" ? fox : person ? {...person,y:0} : null;
  // Acquisition happens before the person moves, so running during the wake-up
  // warning does not erase the encounter that they just triggered.
  if (target && (bear.mode==="sleeping" || bear.mode==="returning")) bear={...bear,mode:"waking",wakeTime:0};
  const result=stepBear(bear,position ?? NO_TARGET,dt,outdoor,BEAR_DEN);
  let caughtResident: number | null=null;
  const foxCaught=result.caught && target?.kind==="fox";
  if (result.caught && person) {
    caughtResident=person.id;
    shelterResident(person,cabin);
    person.bearCooldown=20;
  }
  if (result.bear.mode==="returning" || result.bear.mode==="sleeping") target=null;
  return { bear:result.bear,target,residents,foxCaught,caughtResident };
}

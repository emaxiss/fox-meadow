import { mulberry32, type Biome, type Level, type Point, type PlayerState } from "./world";

export interface Solid extends Point { w: number; d: number; h: number }
// Only the outdoor model and footprint shrink; the interior is a separate area.
export const CABIN_EXTERIOR_SCALE = 0.65;
export const CABIN = { x: -14, z: -10, w: 12 * CABIN_EXTERIOR_SCALE, d: 10 * CABIN_EXTERIOR_SCALE, h: 8 * CABIN_EXTERIOR_SCALE };
// Reserve the original yard so scenery cannot crowd the smaller doorway.
export const CABIN_CLEARING = { ...CABIN, w: 12, d: 10 };
export const CABIN_DOOR = { x: CABIN.x, z: CABIN.z - CABIN.d / 2 - 1 };
export const CABIN_EXIT = { x: 0, z: -14 };
const REST = { heading: 0, speed: 0, y: 0, vy: 0, ground: 0 };
export const CABIN_SPAWN: PlayerState = { ...REST, x: 0, z: -10.5 };
export const CABIN_RETURN: PlayerState = { ...REST, x: CABIN_DOOR.x, z: CABIN_DOOR.z - 2, heading: Math.PI };
export const CABIN_BOUNDS = { minX: -13.2, maxX: 13.2, minZ: -14, maxZ: 16.2 };
export const CABIN_FURNITURE = [
  { kind: "hearth", x: 0, z: 14, w: 6, d: 3.4, h: 5 },
  { kind: "table", x: -7, z: 3, w: 4.2, d: 5.4, h: 2.3 },
  { kind: "bed", x: 9, z: 11, w: 4.5, d: 6.2, h: 1.5 },
  { kind: "bed", x: 9, z: 2, w: 4.5, d: 6.2, h: 1.5 },
  { kind: "pantry", x: -11, z: 12, w: 2.7, d: 6, h: 4.5 },
  { kind: "books", x: 10.5, z: -10, w: 3, d: 2.2, h: 3.8 },
  { kind: "chair", x: 8, z: -6, w: 2.4, d: 2.4, h: 2.5 },
  { kind: "chest", x: -10, z: -10, w: 4.6, d: 2.8, h: 2.4 },
  { kind: "stool", x: -7, z: -1.1, w: 1.3, d: 1.3, h: 1.05 },
  { kind: "stool", x: -7, z: 7.1, w: 1.3, d: 1.3, h: 1.05 },
  { kind: "stool", x: -10.4, z: 3, w: 1.3, d: 1.3, h: 1.05 },
] as const;

export function nearDoor(p: Point & { y: number }, indoor: boolean): boolean {
  const door = indoor ? CABIN_EXIT : CABIN_DOOR;
  return p.y < 0.5 && Math.hypot(p.x-door.x, p.z-door.z) < 2.6;
}

export function outsideSolid(p: Point, solid: Solid, padding = 0): boolean {
  return Math.abs(p.x-solid.x) > solid.w/2+padding || Math.abs(p.z-solid.z) > solid.d/2+padding;
}

/** Spacious floor, with finds placed in open aisles rather than on furniture. */
export function generateCabin(seed: number, biome: Biome): Level {
  const rng = mulberry32(seed ^ 0xcab1);
  const acorns: Level["acorns"] = [];
  const candidates: Point[] = [];
  for (let z = -10; z <= 13; z += 3) for (let x = -10.5; x <= 11; x += 3) {
    const p = { x: x+(rng()-.5)*.4, z: z+(rng()-.5)*.4 };
    if (CABIN_FURNITURE.every(s => outsideSolid(p,s,1.2)) && Math.hypot(p.x,p.z-CABIN_SPAWN.z)>3) candidates.push(p);
  }
  for (let i=candidates.length-1;i>0;i--) { const j=Math.floor(rng()*(i+1)); [candidates[i],candidates[j]]=[candidates[j],candidates[i]]; }
  candidates.slice(0,24).forEach((p,id)=>acorns.push({...p,id,kind:id%2 ? "acorn" : "fish"}));
  return { seed, biome, interior: true, bounds: CABIN_BOUNDS, solids: [...CABIN_FURNITURE],
    trees: [], rocks: [], bushes: [], flowers: [], acorns, path: [], landmark: {x:100,z:100}, den: {x:100,z:100} };
}

/** Player collision follows the visible surfaces; residents still route around
 * the complete furniture footprints. An open chest has walls and a real bottom. */
export function cabinPlayerSolids(chestOpen: boolean): Solid[] {
  return CABIN_FURNITURE.flatMap((item): Solid[] => {
    const { x, z, w, d } = item;
    switch (item.kind) {
      case "table": return [{ ...item, h: 2.15 }];
      case "bed": return [
        { ...item, h: 1.49 },
        { x, z: z + d / 2 - 1, w: w - 1, d: 1.3, h: 1.655 },
        { x, z: z + d / 2, w, d: .22, h: 1.55 },
      ];
      case "pantry": case "books": return [{ ...item, h: 3.725 }];
      case "chair": return [
        { ...item, h: 1.55 },
        { x, z: z + d / 2 - .2, w, d: .5, h: 2.7 },
      ];
      case "hearth": return [{ ...item, h: 3.75 }];
      case "chest": return chestOpen ? [
        { x, z, w: w - .3, d: d - .3, h: .36 },
        ...[-1, 1].flatMap(side => [
          { x: x + side * (w / 2 - .13), z, w: .26, d, h: 1.95 },
          { x, z: z + side * (d / 2 - .13), w, d: .26, h: 1.95 },
        ]),
      ] : [{ ...item, h: 2.27 }];
      default: return [item];
    }
  });
}
export const CABIN_CLOSED_SOLIDS = cabinPlayerSolids(false);
export const CABIN_OPEN_SOLIDS = cabinPlayerSolids(true);

import { outsideSolid, type Solid } from "./cabin";
import type { PlayerState, Level } from "./world";

/** A slightly higher indoor hop clears the dining table from the floor. */
export const CABIN_JUMP_VELOCITY = 14;
const GRAVITY = 30;
const EPSILON = 1e-6;

/** Land on actual tops, block sides, and drop naturally after walking off an edge.
 * Kept separate from outdoor rock physics so the existing worlds stay unchanged. */
export function stepCabinPlatforms(
  previous: PlayerState,
  position: { x: number; z: number },
  jump: boolean,
  dt: number,
  solids: Solid[],
  bounds: Level["bounds"],
) {
  let { x, z } = position;
  let { y, vy } = previous;
  if (jump && previous.y <= previous.ground + EPSILON) vy = CABIN_JUMP_VELOCITY;
  if (y > 0 || vy > 0) {
    vy -= GRAVITY * dt;
    y = Math.max(0, y + vy * dt);
  }
  if (y === 0) vy = 0;
  if (bounds) {
    x = Math.max(bounds.minX, Math.min(bounds.maxX, x));
    z = Math.max(bounds.minZ, Math.min(bounds.maxZ, z));
  }
  // Resolve all landing candidates before padded side collisions. This keeps
  // fast falls onto a low surface from being pushed away by nearby upholstery.
  let landing = 0;
  for (const solid of solids) {
    if (outsideSolid({ x, z }, solid)) continue;
    const descending = previous.y >= solid.h - EPSILON && y <= solid.h && vy <= 0;
    const smallStep = !jump && previous.y <= previous.ground + EPSILON && solid.h > previous.y && solid.h - previous.y <= .18;
    if (descending || smallStep) landing = Math.max(landing, solid.h);
  }
  if (landing > 0) { y = landing; vy = 0; }
  for (const solid of solids) {
    // Small upholstery changes (pillows and trim) should not shove the fox.
    if (outsideSolid({ x, z }, solid) && y >= solid.h - .18) continue;
    if (y >= solid.h - EPSILON || outsideSolid({ x, z }, solid, .6)) continue;
    const rx = solid.w / 2 + .6, rz = solid.d / 2 + .6;
    const dx = x - solid.x, dz = z - solid.z;
    if (rx - Math.abs(dx) < rz - Math.abs(dz)) x = solid.x + (dx < 0 ? -rx : rx);
    else z = solid.z + (dz < 0 ? -rz : rz);
  }
  if (bounds) {
    x = Math.max(bounds.minX, Math.min(bounds.maxX, x));
    z = Math.max(bounds.minZ, Math.min(bounds.maxZ, z));
  }
  // Recompute after side collisions so a pushed-off fox never stands on air.
  let ground = 0;
  for (const solid of solids) {
    if (!outsideSolid({ x, z }, solid) && y >= solid.h - EPSILON) ground = Math.max(ground, solid.h);
  }
  return { x, z, y, vy, ground };
}

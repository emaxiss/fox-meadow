import { BEAR_WAKE_RADIUS, DOG_DEN, stepBear, type BearMode, type BearState, type Level, type Point } from "./world";

export type DogMode = BearMode | "wandering";
export interface DogState extends Omit<BearState, "mode"> {
  mode: DogMode;
  idleTime: number;
  waypoint: number;
  alertFromSleep: boolean;
}
export const DOG_SLEEP_SECONDS = 12;
export const DOG_WANDER_SECONDS = 18;
export const DOG_WALK_SPEED = 1.3;
export const START_DOG: DogState = {
  ...DOG_DEN, heading: -0.8, mode: "sleeping", speed: 0, chaseTime: 0,
  wakeTime: 0, idleTime: 0, waypoint: 0, alertFromSleep: true,
};
const patrol: Point[] = [{ x: 2, z: 1 }, { x: 1, z: -2 }, { x: -2, z: -1 }, { x: -1, z: 2 }];

/** Peaceful sleep/patrol loop wrapped around the bear's exact warning, chase,
 * rock refuge, catch and return-home mechanics. Proximity alone starts an alert. */
export function stepDog(dog: DogState, fox: Point & { y: number }, dt: number, level: Pick<Level, "trees" | "rocks">): { dog: DogState; caught: boolean } {
  if (dog.mode === "sleeping" || dog.mode === "wandering") {
    if (Math.hypot(fox.x - dog.x, fox.z - dog.z) < BEAR_WAKE_RADIUS) {
      return { dog: { ...dog, mode: "waking", speed: 0, wakeTime: 0, chaseTime: 0, idleTime: 0, alertFromSleep: dog.mode === "sleeping" }, caught: false };
    }
    const idleTime = dog.idleTime + dt;
    if (dog.mode === "sleeping") {
      return { dog: { ...dog, speed: 0, idleTime: idleTime >= DOG_SLEEP_SECONDS ? 0 : idleTime, mode: idleTime >= DOG_SLEEP_SECONDS ? "wandering" : "sleeping" }, caught: false };
    }
    if (idleTime >= DOG_WANDER_SECONDS) return { dog: { ...dog, mode: "returning", idleTime: 0 }, caught: false };
    const target = patrol[dog.waypoint % patrol.length];
    const dx = DOG_DEN.x + target.x - dog.x, dz = DOG_DEN.z + target.z - dog.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.2) return { dog: { ...dog, waypoint: (dog.waypoint + 1) % patrol.length, idleTime, speed: 0 }, caught: false };
    const turn = Math.atan2(Math.sin(Math.atan2(dx, dz) - dog.heading), Math.cos(Math.atan2(dx, dz) - dog.heading));
    const heading = dog.heading + Math.max(-3.2 * dt, Math.min(3.2 * dt, turn));
    // Turn on the spot first: the patrol stays within the reserved clearing.
    const speed = Math.abs(turn) < 0.5 ? DOG_WALK_SPEED : 0;
    return { dog: { ...dog, x: dog.x + Math.sin(heading) * speed * dt, z: dog.z + Math.cos(heading) * speed * dt, heading, speed, idleTime }, caught: false };
  }
  const result = stepBear({ ...dog, mode: dog.mode }, fox, dt, level, DOG_DEN, 0.85);
  return { dog: { ...dog, ...result.bear, navigation: result.bear.navigation, idleTime: 0 }, caught: result.caught };
}

/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DOG_SLEEP_SECONDS, DOG_WANDER_SECONDS, START_DOG, stepDog, type DogState } from "./dog";
import { BEAR_CHASE_SECONDS, BEAR_WAKE_RADIUS, BEAR_WAKE_SECONDS, DOG_DEN, generateLevel } from "./world";

const empty = { trees: [], rocks: [] };
const far = { x: 0, z: 0, y: 0 };
const near = { x: DOG_DEN.x + 1, z: DOG_DEN.z, y: 0 };
const tick = (dog: DogState, fox = far) => stepDog(dog, fox, 1 / 60, empty);

describe("meadow dog", () => {
  it("sleeps, walks around peacefully, returns home, and sleeps again without approaching the fox", () => {
    let dog = { ...START_DOG };
    const modes = new Set<string>();
    let moved = false;
    for (let i = 0; i < (DOG_SLEEP_SECONDS + DOG_WANDER_SECONDS + 10) * 60; i++) {
      const r = tick(dog); dog = r.dog; modes.add(dog.mode);
      expect(r.caught).toBe(false);
      if (dog.mode === "wandering" && dog.speed > 0) moved = true;
      expect(Math.hypot(dog.x - DOG_DEN.x, dog.z - DOG_DEN.z)).toBeLessThan(3);
    }
    expect(moved).toBe(true);
    expect(modes).toEqual(new Set(["sleeping", "wandering", "returning"]));
    expect(dog.mode).toBe("sleeping");
  });

  it("only reacts inside the proximity radius, whether asleep or walking", () => {
    for (const mode of ["sleeping", "wandering"] as const) {
      const dog = { ...START_DOG, mode };
      expect(tick(dog, { ...near, x: DOG_DEN.x + BEAR_WAKE_RADIUS + 0.01 }).dog.mode).toBe(mode);
      const r = tick(dog, near);
      expect(r.dog.mode).toBe("waking"); expect(r.caught).toBe(false);
      expect(r.dog.alertFromSleep).toBe(mode === "sleeping");
    }
  });

  it("gives the same warning delay as the bear before moving or catching", () => {
    let dog = tick(START_DOG, near).dog;
    for (let i = 0; i < Math.floor(BEAR_WAKE_SECONDS * 60) - 1; i++) {
      const r = tick(dog, near); dog = r.dog;
      expect(r.caught).toBe(false); expect(dog.mode).toBe("waking");
      expect([dog.x, dog.z]).toEqual([DOG_DEN.x, DOG_DEN.z]);
    }
    for (let i = 0; i < 3 && dog.mode === "waking"; i++) dog = tick(dog, near).dog;
    expect(dog.mode).toBe("chasing");
  });

  it("catches a nearby grounded fox and then heads home", () => {
    let dog: DogState = { ...START_DOG, mode: "chasing" };
    let caught = false;
    for (let i = 0; i < 240 && !caught; i++) {
      const r = tick(dog, { ...near, x: DOG_DEN.x + 5 }); dog = r.dog; caught = r.caught;
    }
    expect(caught).toBe(true); expect(dog.mode).toBe("returning");
  });

  it("cannot catch a fox on a rock and gives up after the bear's chase limit", () => {
    let dog: DogState = { ...START_DOG, mode: "chasing" };
    for (let i = 0; i < (BEAR_CHASE_SECONDS + 0.1) * 60 && dog.mode === "chasing"; i++) {
      const r = tick(dog, { x: dog.x + 2, z: dog.z, y: 1.1 }); dog = r.dog;
      expect(r.caught).toBe(false);
    }
    expect(dog.mode).toBe("returning");
  });

  it("returns to the dog clearing, not the bear den, when the fox escapes", () => {
    let dog: DogState = { ...START_DOG, mode: "chasing", x: DOG_DEN.x + 8 };
    dog = tick(dog, { x: -25, z: -20, y: 0 }).dog;
    expect(dog.mode).toBe("returning");
    for (let i = 0; i < 1800 && dog.mode !== "sleeping"; i++) dog = tick(dog).dog;
    expect(dog.mode).toBe("sleeping");
    expect(Math.hypot(dog.x - DOG_DEN.x, dog.z - DOG_DEN.z)).toBeLessThan(0.6);
  });

  it("reserves room for the peaceful patrol in generated levels", () => {
    for (const seed of [1, 7, 32]) {
      const level = generateLevel(seed);
      for (const prop of [...level.trees, ...level.rocks, ...level.bushes]) {
        expect(Math.hypot(prop.x - DOG_DEN.x, prop.z - DOG_DEN.z)).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it("ships all dog meshes required by the shared animal renderer", () => {
    const bytes = readFileSync("public/models/meadow_kit.glb");
    const glb = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
    for (const name of ["Body", "Ears", "Snout", "Nose", "Eye", "Brow", "Mouth", "Leg", "Collar", "Tag", "Tail"]) {
      const node = glb.nodes.find((n: { name: string }) => n.name === `Dog_${name}`);
      expect(node, name).toBeDefined();
      expect(glb.meshes[node.mesh].primitives.length).toBeGreaterThan(0);
    }
  });
});

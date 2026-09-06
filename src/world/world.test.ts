import { describe, it, expect } from "vitest";
import {
  ACORN_COUNT,
  WORLD_RADIUS,
  RUN_SPEED,
  WALK_SPEED,
  collectNearby,
  formatTime,
  generateLevel,
  stepPlayer,
  START_PLAYER,
} from "./world";

describe("generateLevel", () => {
  it("is deterministic and places every acorn inside the meadow, clear of trees", () => {
    const a = generateLevel(3);
    const b = generateLevel(3);
    expect(a.acorns).toEqual(b.acorns);
    expect(a.acorns).toHaveLength(ACORN_COUNT);
    for (const acorn of a.acorns) {
      expect(Math.hypot(acorn.x, acorn.z)).toBeLessThan(WORLD_RADIUS);
      for (const t of a.trees) expect(Math.hypot(t.x - acorn.x, t.z - acorn.z)).toBeGreaterThan(2.5);
    }
  });
});

describe("stepPlayer", () => {
  const empty = { trees: [], rocks: [] };
  it("walks and runs at the configured speeds", () => {
    const walked = stepPlayer(START_PLAYER, { dx: 0, dz: 1, run: false }, 1, empty);
    expect(walked.z).toBeCloseTo(WALK_SPEED);
    const ran = stepPlayer(START_PLAYER, { dx: 0, dz: 1, run: true }, 1, empty);
    expect(ran.z).toBeCloseTo(RUN_SPEED);
  });
  it("stands still and keeps heading without input", () => {
    const s = stepPlayer(START_PLAYER, { dx: 0, dz: 0, run: false }, 0.1, empty);
    expect(s).toEqual({ ...START_PLAYER, speed: 0 });
  });
  it("is pushed out of trees and kept inside the world", () => {
    const level = { trees: [{ x: 0, z: 3, h: 8, kind: 0, r: 1 }], rocks: [] };
    const s = stepPlayer({ x: 0, z: 2.5, heading: 0, speed: 0 }, { dx: 0, dz: 1, run: false }, 0.1, level);
    expect(Math.hypot(s.x, s.z - 3)).toBeGreaterThanOrEqual(1.9);
    const far = stepPlayer({ x: WORLD_RADIUS, z: 0, heading: 0, speed: 0 }, { dx: 1, dz: 0, run: true }, 1, empty);
    expect(Math.hypot(far.x, far.z)).toBeLessThanOrEqual(WORLD_RADIUS - 1 + 1e-9);
  });
});

it("collectNearby only returns uncollected acorns in range", () => {
  const acorns = [
    { id: 0, x: 0, z: 1 },
    { id: 1, x: 0, z: 1.2 },
    { id: 2, x: 10, z: 0 },
  ];
  expect(collectNearby(acorns, new Set([1]), 0, 0)).toEqual([0]);
});

it("formatTime pads seconds", () => {
  expect(formatTime(65.9)).toBe("1:05");
  expect(formatTime(0)).toBe("0:00");
});

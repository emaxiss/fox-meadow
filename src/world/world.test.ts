import { describe, it, expect } from "vitest";
import {
  ACORN_COUNT,
  LANDMARK,
  LANDMARK_RADIUS,
  PATH_CONTROL,
  PATH_HALF_WIDTH,
  TRAIL_ACORNS,
  WORLD_RADIUS,
  RUN_SPEED,
  WALK_SPEED,
  collectNearby,
  distanceToPath,
  formatTime,
  generateLevel,
  grounded,
  samplePath,
  stepPlayer,
  toWorldMove,
  START_PLAYER,
} from "./world";
import { ZOOM_MAX, ZOOM_MIN, createControls, readControls, zoomBy } from "./input";

describe("samplePath", () => {
  it("runs from the first control point to the last, about a unit apart", () => {
    const path = samplePath(1);
    const first = PATH_CONTROL[0];
    const last = PATH_CONTROL[PATH_CONTROL.length - 1];
    expect(path[0]).toEqual(first);
    expect(path[path.length - 1]).toEqual(last);
    for (let i = 1; i < path.length; i++) {
      const d = Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
      expect(d).toBeLessThan(1.6);
    }
  });
});

describe("generateLevel", () => {
  const level = generateLevel(3);

  it("is deterministic and places every acorn inside the meadow, clear of trees", () => {
    const again = generateLevel(3);
    expect(again.acorns).toEqual(level.acorns);
    expect(level.acorns).toHaveLength(ACORN_COUNT);
    for (const acorn of level.acorns) {
      expect(Math.hypot(acorn.x, acorn.z)).toBeLessThan(WORLD_RADIUS);
      for (const t of level.trees) expect(Math.hypot(t.x - acorn.x, t.z - acorn.z)).toBeGreaterThan(2.5);
    }
  });

  it("lines the trail with acorns and keeps the rest off it", () => {
    const onTrail = level.acorns.filter((a) => distanceToPath(a.x, a.z, level.path) <= PATH_HALF_WIDTH);
    expect(onTrail.length).toBeGreaterThanOrEqual(TRAIL_ACORNS - 2);
    const side = level.acorns.slice(TRAIL_ACORNS);
    for (const a of side) expect(distanceToPath(a.x, a.z, level.path)).toBeGreaterThan(4);
  });

  it("keeps trees, rocks and bushes off the trail and away from the oak", () => {
    const inner = level.trees.filter((t) => Math.hypot(t.x, t.z) < WORLD_RADIUS);
    for (const t of inner) {
      expect(distanceToPath(t.x, t.z, level.path)).toBeGreaterThan(4);
      expect(Math.hypot(t.x - LANDMARK.x, t.z - LANDMARK.z)).toBeGreaterThan(8);
    }
    for (const r of level.rocks) expect(distanceToPath(r.x, r.z, level.path)).toBeGreaterThan(3);
    for (const b of level.bushes) expect(distanceToPath(b.x, b.z, level.path)).toBeGreaterThan(PATH_HALF_WIDTH + 1);
    expect(level.bushes.length).toBeGreaterThan(20);
    expect(level.landmark).toEqual(LANDMARK);
  });
});

describe("toWorldMove", () => {
  it("maps the stick relative to the camera yaw", () => {
    expect(toWorldMove(0, 1, 0).dz).toBeCloseTo(1);
    // looking down +z with y up, screen-right is world -x
    expect(toWorldMove(1, 0, 0).dx).toBeCloseTo(-1);
    expect(toWorldMove(1, 0, 0).dz).toBeCloseTo(0);
    expect(toWorldMove(1, 0, Math.PI).dx).toBeCloseTo(1);
    const turned = toWorldMove(0, 1, Math.PI / 2);
    expect(turned.dx).toBeCloseTo(1);
    expect(turned.dz).toBeCloseTo(0);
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
    const s = stepPlayer({ ...START_PLAYER, z: 2.5 }, { dx: 0, dz: 1, run: false }, 0.1, level);
    expect(Math.hypot(s.x, s.z - 3)).toBeGreaterThanOrEqual(1.9);
    const far = stepPlayer({ ...START_PLAYER, x: WORLD_RADIUS }, { dx: 1, dz: 0, run: true }, 1, empty);
    expect(Math.hypot(far.x, far.z)).toBeLessThanOrEqual(WORLD_RADIUS - 1 + 1e-9);
  });
  it("jumps once from the ground and lands again", () => {
    let s = stepPlayer(START_PLAYER, { dx: 0, dz: 0, run: false, jump: true }, 1 / 60, empty);
    expect(s.y).toBeGreaterThan(0);
    const peakStart = s.vy;
    // a second press mid-air does nothing
    s = stepPlayer(s, { dx: 0, dz: 0, run: false, jump: true }, 1 / 60, empty);
    expect(s.vy).toBeLessThan(peakStart);
    let top = 0;
    for (let i = 0; i < 120 && !grounded(s); i++) {
      s = stepPlayer(s, { dx: 0, dz: 1, run: true }, 1 / 60, empty);
      top = Math.max(top, s.y);
    }
    expect(grounded(s)).toBe(true);
    expect(s.vy).toBe(0);
    expect(top).toBeGreaterThan(1.5);
    expect(s.z).toBeGreaterThan(3); // steered while airborne
  });
  it("cannot walk into the oak", () => {
    const level = { ...empty, landmark: LANDMARK };
    const s = stepPlayer(
      { ...START_PLAYER, x: LANDMARK.x, z: LANDMARK.z - 3 },
      { dx: 0, dz: 1, run: true },
      0.1,
      level,
    );
    expect(Math.hypot(s.x - LANDMARK.x, s.z - LANDMARK.z)).toBeGreaterThanOrEqual(LANDMARK_RADIUS - 1e-9);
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

describe("controls", () => {
  it("zoom scales with the wheel and stays clamped", () => {
    const c = createControls();
    expect(zoomBy(c, 300)).toBeGreaterThan(1);
    for (let i = 0; i < 50; i++) zoomBy(c, 1000);
    expect(c.zoom).toBe(ZOOM_MAX);
    for (let i = 0; i < 50; i++) zoomBy(c, -1000);
    expect(c.zoom).toBe(ZOOM_MIN);
  });
  it("a queued tap jumps once", () => {
    const c = createControls();
    c.jumpQueued = true;
    expect(readControls(c).jump).toBe(true);
    expect(readControls(c).jump).toBe(false);
  });
});

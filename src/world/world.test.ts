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
  rockTop,
  samplePath,
  stepPlayer,
  toWorldMove,
  START_PLAYER,
  BEAR_CHASE_SECONDS,
  BEAR_DEN,
  BEAR_WAKE_RADIUS,
  BEAR_WAKE_SECONDS,
  START_BEAR,
  stepBear,
  type BearState,
} from "./world";
import { PITCH_DEFAULT, PITCH_MAX, PITCH_MIN, ZOOM_MAX, ZOOM_MIN, createControls, orbitBy, readControls, takeOrbitTurn, zoomBy } from "./input";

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

  it("keeps the bear's den clear", () => {
    expect(level.den).toEqual(BEAR_DEN);
    for (const t of level.trees) expect(Math.hypot(t.x - BEAR_DEN.x, t.z - BEAR_DEN.z)).toBeGreaterThan(6);
    for (const r of level.rocks) expect(Math.hypot(r.x - BEAR_DEN.x, r.z - BEAR_DEN.z)).toBeGreaterThan(4);
    for (const a of level.acorns) expect(Math.hypot(a.x - BEAR_DEN.x, a.z - BEAR_DEN.z)).toBeGreaterThan(3);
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
  it("lands on a rock, stands on it, and falls off its edge", () => {
    const rock = { x: 0, z: 3, s: 1.2, rot: 0, kind: 0 };
    const level = { trees: [], rocks: [rock] };
    const tick = (st: typeof START_PLAYER, dz: number, run: boolean, jump = false) =>
      stepPlayer(st, { dx: 0, dz, run, jump }, 1 / 60, level);
    // running into it from the ground is blocked
    let s = { ...START_PLAYER, z: 1.5 };
    for (let i = 0; i < 30; i++) s = tick(s, 1, true);
    expect(s.z).toBeLessThan(rock.z - 1.5);
    expect(s.ground).toBe(0);
    // jump, drift over it, then drop: the fox comes down on top
    s = tick({ ...START_PLAYER, z: 1.0 }, 1, false, true);
    for (let i = 0; i < 20; i++) s = tick(s, 1, false);
    for (let i = 0; i < 60 && !grounded(s); i++) s = tick(s, 0, false);
    expect(s.ground).toBeCloseTo(rockTop(rock), 1);
    expect(s.y).toBeCloseTo(s.ground, 5);
    expect(Math.hypot(s.x, s.z - rock.z)).toBeLessThan(rock.s);
    // keep walking: off the far edge and down to the ground
    for (let i = 0; i < 90; i++) s = tick(s, 1, false);
    expect(s.ground).toBe(0);
    expect(s.y).toBe(0);
    expect(s.z).toBeGreaterThan(rock.z + 1.5);
  });
  it("hops over a bush it cannot walk through", () => {
    const bush = { x: 0, z: 2, s: 0.8 };
    const level = { trees: [], rocks: [], bushes: [bush] };
    let walked = { ...START_PLAYER, z: 0.8 };
    for (let i = 0; i < 30; i++) walked = stepPlayer(walked, { dx: 0, dz: 1, run: true }, 1 / 60, level);
    expect(walked.z).toBeLessThan(bush.z - 1);
    let s = stepPlayer({ ...START_PLAYER, z: 0.6 }, { dx: 0, dz: 1, run: true, jump: true }, 1 / 60, level);
    for (let i = 0; i < 60; i++) s = stepPlayer(s, { dx: 0, dz: 1, run: true }, 1 / 60, level);
    expect(s.z).toBeGreaterThan(bush.z + 1);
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
  it("dragging turns the camera and keeps its elevation within limits", () => {
    const c = createControls();
    expect(c.orbit.pitch).toBe(PITCH_DEFAULT);
    orbitBy(c, 100, 0);
    orbitBy(c, 100, 0);
    // drag right turns the view right, which is clockwise from above (yaw down)
    expect(takeOrbitTurn(c)).toBeCloseTo(-0.9);
    expect(takeOrbitTurn(c)).toBe(0);
    for (let i = 0; i < 40; i++) orbitBy(c, 0, 100);
    expect(c.orbit.pitch).toBe(PITCH_MAX);
    for (let i = 0; i < 40; i++) orbitBy(c, 0, -100);
    expect(c.orbit.pitch).toBe(PITCH_MIN);
  });
  it("a queued tap jumps once", () => {
    const c = createControls();
    c.jumpQueued = true;
    expect(readControls(c).jump).toBe(true);
    expect(readControls(c).jump).toBe(false);
  });
});

describe("stepBear", () => {
  const empty = { trees: [], rocks: [] };
  const far = { x: 0, z: 0, y: 0 };
  const tick = (b: typeof START_BEAR, fox: { x: number; z: number; y: number }) => stepBear(b, fox, 1 / 60, empty);

  it("sleeps until the fox touches it", () => {
    let r = tick(START_BEAR, far);
    expect(r.bear.mode).toBe("sleeping");
    expect(r.bear).toEqual({ ...START_BEAR });
    const touching = { x: BEAR_DEN.x + BEAR_WAKE_RADIUS * 0.8, z: BEAR_DEN.z, y: 0 };
    r = tick(START_BEAR, touching);
    expect(r.bear.mode).toBe("waking");
    expect(r.caught).toBe(false);
  });

  it("takes a moment to get up and face the fox before it chases", () => {
    let b: BearState = { ...START_BEAR, mode: "waking" };
    // the fox is behind it; it must not move or catch anyone while getting up
    const fox = { x: BEAR_DEN.x, z: BEAR_DEN.z - 1.2, y: 0 };
    let ticks = 0;
    while (b.mode === "waking" && ticks < 600) {
      const r = tick(b, fox);
      expect(r.caught).toBe(false);
      expect(r.bear.x).toBe(BEAR_DEN.x);
      expect(r.bear.z).toBe(BEAR_DEN.z);
      b = r.bear;
      ticks++;
    }
    expect(b.mode).toBe("chasing");
    expect(ticks / 60).toBeCloseTo(BEAR_WAKE_SECONDS, 1);
    // it turned round to look at the fox (heading π points to -z)
    expect(Math.abs(Math.atan2(Math.sin(b.heading - Math.PI), Math.cos(b.heading - Math.PI)))).toBeLessThan(0.3);
  });

  it("chases the fox and catches it on the ground", () => {
    let b: BearState = { ...START_BEAR, mode: "chasing" };
    const fox = { x: BEAR_DEN.x + 6, z: BEAR_DEN.z, y: 0 };
    const start = Math.hypot(fox.x - b.x, fox.z - b.z);
    let caught = false;
    for (let i = 0; i < 240 && !caught; i++) {
      const r = tick(b, fox);
      b = r.bear;
      caught = r.caught;
    }
    expect(caught).toBe(true);
    expect(Math.hypot(fox.x - b.x, fox.z - b.z)).toBeLessThan(start);
    expect(b.mode).toBe("returning");
  });

  it("cannot reach a fox standing on a rock", () => {
    let b: BearState = { ...START_BEAR, mode: "chasing" };
    const fox = { x: BEAR_DEN.x + 3, z: BEAR_DEN.z, y: 1.1 };
    let caught = false;
    for (let i = 0; i < 120; i++) {
      const r = tick(b, fox);
      b = r.bear;
      caught ||= r.caught;
    }
    expect(caught).toBe(false);
    // it waits at the rock rather than orbiting it
    expect(Math.hypot(fox.x - b.x, fox.z - b.z)).toBeLessThan(2.6);
    expect(b.speed).toBe(0);
  });

  it("gives up on a long chase and goes home to sleep", () => {
    let b: BearState = { ...START_BEAR, mode: "chasing", x: BEAR_DEN.x + 4, z: BEAR_DEN.z + 4 };
    // a fox it can never reach, hovering just outside the catch radius on a rock
    for (let i = 0; i < Math.ceil(BEAR_CHASE_SECONDS * 60) + 5; i++) {
      b = tick(b, { x: b.x + 2, z: b.z, y: 1.1 }).bear;
    }
    expect(b.mode).toBe("returning");
    for (let i = 0; i < 60 * 25 && b.mode !== "sleeping"; i++) b = tick(b, far).bear;
    expect(b.mode).toBe("sleeping");
    expect(Math.hypot(b.x - BEAR_DEN.x, b.z - BEAR_DEN.z)).toBeLessThan(0.6);
  });

  it("gives up when the fox gets far away", () => {
    let b: BearState = { ...START_BEAR, mode: "chasing" };
    b = tick(b, { x: BEAR_DEN.x + 30, z: BEAR_DEN.z, y: 0 }).bear;
    expect(b.mode).toBe("returning");
  });
});

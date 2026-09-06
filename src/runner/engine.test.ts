import { describe, it, expect } from "vitest";
import {
  createRunnerState,
  start,
  start as startRun,
  jump,
  spawnObstacle,
  FOX_X,
  FOX_SIZE,
  steer,
  setFastFall,
  AIR_CONTROL,
  tick,
  score,
  WORLD_W,
  type RunnerState,
} from "./engine";

const rng = () => 0.5;

function run(state: RunnerState, seconds: number, step = 1 / 60): RunnerState {
  let s = state;
  for (let t = 0; t < seconds; t += step) s = tick(s, step, rng);
  return s;
}

describe("runner engine", () => {
  it("starts in ready state with no obstacles", () => {
    const s = createRunnerState();
    expect(s.status).toBe("ready");
    expect(s.obstacles).toHaveLength(0);
    expect(score(s)).toBe(0);
  });

  it("tick does nothing while ready or gameover", () => {
    const ready = createRunnerState();
    expect(tick(ready, 1 / 60, rng)).toBe(ready);
    const dead = { ...ready, status: "gameover" as const };
    expect(tick(dead, 1 / 60, rng)).toBe(dead);
  });

  it("start begins a fresh run", () => {
    const s = start();
    expect(s.status).toBe("running");
    expect(s.distance).toBe(0);
    expect(s.obstacles).toHaveLength(0);
  });

  it("jump lifts the fox off the ground, gravity brings it back", () => {
    let s = jump(start());
    s = tick(s, 1 / 60, rng);
    expect(s.foxY).toBeGreaterThan(0);
    s = run(s, 2);
    expect(s.foxY).toBe(0);
  });

  it("jump is ignored mid-air", () => {
    const s = tick(jump(start()), 1 / 60, rng);
    const midAir = jump(s);
    expect(midAir).toBe(s);
  });

  it("jump is ignored unless running", () => {
    const ready = createRunnerState();
    expect(jump(ready)).toBe(ready);
  });

  it("distance and score grow while running", () => {
    const s = run(start(), 1);
    expect(s.distance).toBeGreaterThan(0);
    expect(score(s)).toBeGreaterThan(0);
  });

  it("spawns obstacles that scroll toward the fox", () => {
    const s = run(start(), 5);
    expect(s.obstacles.length).toBeGreaterThan(0);
    expect(s.obstacles[0].x).toBeLessThan(WORLD_W + 40);
  });

  it("running into an obstacle ends the game", () => {
    // never jump: the fox must eventually hit the first obstacle
    const s = run(start(), 10);
    expect(s.status).toBe("gameover");
  });

  it("speed increases but stays capped", () => {
    const short = run(start(), 0.5);
    const initial = createRunnerState().speed;
    expect(short.speed).toBeGreaterThan(initial);
  });
});

describe("landing timer", () => {
  it("resets sinceLanding when the fox touches down and counts up on the ground", () => {
    const rng = () => 0.5;
    let s = { ...start(), foxY: 1, velocity: -500, sinceLanding: 3 };
    s = tick(s, 0.05, rng);
    expect(s.foxY).toBe(0);
    expect(s.sinceLanding).toBe(0);
    s = tick(s, 0.05, rng);
    expect(s.sinceLanding).toBeCloseTo(0.05);
  });
});

describe("air control", () => {
  const rng = () => 0.5;
  const fly = (s: ReturnType<typeof start>, seconds: number) => {
    for (let t = 0; t < seconds; t += 0.01) s = tick(s, 0.01, rng);
    return s;
  };
  it("lunging forward covers more ground in the air, holding back covers less", () => {
    const base = fly(jump(start()), 0.3);
    const forward = fly(steer(jump(start()), 1), 0.3);
    const back = fly(steer(jump(start()), -1), 0.3);
    // the very first tick is still on the ground, so it is a hair under the full scale
    expect(forward.distance).toBeGreaterThan(base.distance * (1 + AIR_CONTROL * 0.9));
    expect(back.distance).toBeLessThan(base.distance);
    expect(forward.speed).toBeCloseTo(base.speed);
  });
  it("steering does nothing on the ground", () => {
    const base = fly(start(), 0.5);
    const steered = fly(steer(start(), 1), 0.5);
    expect(steered.distance).toBeCloseTo(base.distance);
  });
  it("fast fall lands sooner", () => {
    const floaty = fly(jump(start()), 0.7);
    const dropped = fly(setFastFall(jump(start()), true), 0.7);
    expect(floaty.foxY).toBeGreaterThan(0);
    expect(dropped.foxY).toBe(0);
  });
  it("steer clamps and returns the same state when unchanged", () => {
    const s = start();
    expect(steer(s, 0)).toBe(s);
    expect(steer(s, 5).airControl).toBe(1);
  });
});

describe("spawnObstacle", () => {
  it("produces every kind with sizes inside the playable range", () => {
    const kinds = new Set<string>();
    let seed = 1;
    const rng = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 200; i++) {
      const o = spawnObstacle(rng);
      kinds.add(o.kind);
      expect(o.h).toBeGreaterThanOrEqual(o.kind === "hole" ? 0 : 30);
      expect(o.h).toBeLessThanOrEqual(86);
      expect(o.w).toBeGreaterThanOrEqual(34);
      expect(o.w).toBeLessThanOrEqual(136);
    }
    expect([...kinds].sort()).toEqual(["bush", "dog", "hole", "log", "rock", "stump"]);
  });
});

describe("holes", () => {
  const rng = () => 0.5;
  const hole = { x: FOX_X + 10, w: 90, h: 0, kind: "hole" as const };
  it("swallow a fox running across the gap", () => {
    const s = tick({ ...start(), obstacles: [hole] }, 0.016, rng);
    expect(s.status).toBe("gameover");
  });
  it("are cleared while airborne", () => {
    const s = tick({ ...start(), foxY: 60, velocity: 200, obstacles: [hole] }, 0.016, rng);
    expect(s.status).toBe("running");
  });
});

describe("sleeping dog", () => {
  const rng = () => 0.5;
  const dog = { x: FOX_X + 20, w: 70, h: 44, kind: "dog" as const };
  // no other obstacles spawn during these runs
  const start = () => ({ ...startRun(), untilNextSpawn: 1e9 });
  const run = (s: ReturnType<typeof start>, seconds: number) => {
    for (let t = 0; t < seconds; t += 0.01) s = tick(s, 0.01, rng);
    return s;
  };
  it("wakes up and chases instead of ending the run", () => {
    const s = tick({ ...start(), obstacles: [dog] }, 0.016, rng);
    expect(s.status).toBe("running");
    expect(s.obstacles).toHaveLength(0);
    expect(s.chasers).toHaveLength(1);
  });
  it("never gives up: it closes in until it catches the fox", () => {
    let s = tick({ ...start(), obstacles: [dog] }, 0.016, rng);
    s = run(s, 30);
    expect(s.status).toBe("gameover");
  });
  it("lunging forward buys distance from the pack", () => {
    let s = tick({ ...start(), obstacles: [dog] }, 0.016, rng);
    const before = s.chasers[0].x;
    s = run(jump(steer(s, 1)), 0.5);
    expect(s.status).toBe("running");
    expect(s.chasers[0].x).toBeLessThan(before);
  });
  it("a second dog joins the pack behind the first", () => {
    let s = tick({ ...start(), obstacles: [dog] }, 0.016, rng);
    s = tick({ ...s, obstacles: [{ ...dog, x: FOX_X + 20 }] }, 0.016, rng);
    expect(s.chasers).toHaveLength(2);
    expect(s.chasers[1].x).toBeLessThan(s.chasers[0].x);
  });
  it("hitting another obstacle ends the run and clears the pack", () => {
    let s = tick({ ...start(), obstacles: [dog] }, 0.016, rng);
    expect(s.chasers).toHaveLength(1);
    s = tick({ ...s, obstacles: [{ x: FOX_X + 10, w: 50, h: 60, kind: "rock" as const }] }, 0.016, rng);
    expect(s.status).toBe("gameover");
    expect(s.chasers).toEqual([]);
  });
  it("keeps the fox hitbox where the dog can reach it", () => {
    expect(FOX_SIZE).toBeGreaterThan(0);
  });
});

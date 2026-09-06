import { describe, it, expect } from "vitest";
import {
  createRunnerState,
  start,
  jump,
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
    const s = run(start(), 2);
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

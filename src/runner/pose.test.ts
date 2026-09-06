import { describe, it, expect } from "vitest";
import { createRunnerState, start } from "./engine";
import { foxPose, STRIDE } from "./pose";

describe("foxPose", () => {
  it("idles with a gentle breath and no bounce or tilt", () => {
    const pose = foxPose(createRunnerState(), 1.2);
    expect(pose.bounce).toBe(0);
    expect(pose.rotation).toBe(0);
    expect(pose.scaleX).toBeCloseTo(1, 1);
    expect(pose.scaleY).toBeCloseTo(1, 1);
  });

  it("gallop is periodic over one stride", () => {
    const s = { ...start(), distance: 40 };
    const again = { ...s, distance: 40 + STRIDE };
    expect(foxPose(s, 0)).toEqual(foxPose(again, 0));
  });

  it("gallop roughly preserves volume through squash and stretch", () => {
    for (let d = 0; d < STRIDE; d += 10) {
      const pose = foxPose({ ...start(), distance: d }, 0);
      expect(pose.scaleX * pose.scaleY).toBeGreaterThan(0.93);
      expect(pose.scaleX * pose.scaleY).toBeLessThan(1.07);
    }
  });

  it("hops within a small range while grounded", () => {
    for (let d = 0; d < STRIDE; d += 10) {
      const pose = foxPose({ ...start(), distance: d }, 0);
      expect(pose.bounce).toBeGreaterThanOrEqual(0);
      expect(pose.bounce).toBeLessThanOrEqual(7);
    }
  });

  it("stretches and tilts nose-up while rising", () => {
    const pose = foxPose({ ...start(), foxY: 50, velocity: 900 }, 0);
    expect(pose.scaleY).toBeGreaterThan(1);
    expect(pose.rotation).toBeLessThan(0);
  });

  it("tilts nose-down while falling", () => {
    const pose = foxPose({ ...start(), foxY: 50, velocity: -700 }, 0);
    expect(pose.rotation).toBeGreaterThan(0);
  });
});

describe("foxPose limbs", () => {
  it("front and back legs swing in opposition on the ground", () => {
    for (let d = 0; d < STRIDE; d += 15) {
      const pose = foxPose({ ...start(), distance: d }, 0);
      expect(pose.legs.fl * pose.legs.bl).toBeLessThanOrEqual(0);
      expect(Math.abs(pose.legs.fl)).toBeLessThanOrEqual(0.8);
    }
  });

  it("tucks on takeoff and gathers its feet while falling", () => {
    const up = foxPose({ ...start(), foxY: 20, velocity: 900 }, 0);
    const down = foxPose({ ...start(), foxY: 20, velocity: -900 }, 0);
    expect(up.legs.fl).toBeGreaterThan(down.legs.fl);
    expect(up.legs.bl).toBeLessThan(0);
    expect(down.legs.bl).toBeGreaterThan(0);
    expect(up.tail).toBeGreaterThan(down.tail);
  });

  it("squashes right after landing and recovers", () => {
    const landed = foxPose({ ...start(), sinceLanding: 0 }, 0);
    const later = foxPose({ ...start(), sinceLanding: 1 }, 0);
    expect(landed.scaleY).toBeLessThan(later.scaleY);
    expect(landed.scaleX).toBeGreaterThan(later.scaleX);
    expect(landed.bounce).toBe(0);
  });

  it("stands still with straight legs when idle", () => {
    const pose = foxPose(createRunnerState(), 0.3);
    expect(pose.legs).toEqual({ fl: 0, fr: 0, bl: 0, br: 0 });
    expect(pose.knees).toEqual({ fl: 0, fr: 0, bl: 0, br: 0 });
  });
});

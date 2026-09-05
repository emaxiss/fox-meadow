// Procedural animation for the single-sprite fox: a squash-and-stretch
// gallop on the ground, tilt in the air, gentle breathing when idle.
// Pure math so it can be unit-tested; rendering applies the result.

import type { RunnerState } from "./engine";

/** World-pixels of ground covered per gallop stride. */
export const STRIDE = 150;

export interface FoxPose {
  /** Extra upward offset (px) — the little hop of the gallop. */
  bounce: number;
  /** Visual tilt in radians; positive = nose down (for a right-facing fox). */
  rotation: number;
  scaleX: number;
  scaleY: number;
}

export function foxPose(state: RunnerState, time: number): FoxPose {
  if (state.status !== "running") {
    // idle breathing on the ready / game-over screens
    const breath = Math.sin(time * 2.4) * 0.015;
    return { bounce: 0, rotation: 0, scaleX: 1 - breath, scaleY: 1 + breath };
  }

  if (state.foxY > 0) {
    // airborne: stretch while rising, tilt nose-down as the fall speeds up
    const rising = Math.max(0, Math.min(1, state.velocity / 900));
    const rotation = Math.max(-0.22, Math.min(0.26, -state.velocity * 0.0003));
    return {
      bounce: 0,
      rotation,
      scaleX: 1 - 0.06 * rising,
      scaleY: 1 + 0.09 * rising,
    };
  }

  // grounded gallop, driven by distance so it tracks game speed
  const phase = ((state.distance % STRIDE) / STRIDE) * Math.PI * 2;
  const k = Math.abs(Math.sin(phase)); // 0 = foot contact, 1 = top of hop
  return {
    bounce: k * 7,
    rotation: Math.sin(phase) * 0.05 - 0.03,
    scaleX: 1.07 - 0.1 * k,
    scaleY: 0.92 + 0.11 * k,
  };
}

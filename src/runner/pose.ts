// Procedural animation for the side-view fox: a rotary gallop with four
// articulated legs on the ground, a tuck-and-reach in the air, and a squash
// on landing. Pure math so it can be unit-tested; foxSprite draws the result.

import { JUMP_VELOCITY, type RunnerState } from "./engine";

/** World-pixels of ground covered per gallop stride. */
export const STRIDE = 150;
/** How long the landing squash lasts, in seconds. */
export const LANDING_SQUASH = 0.16;

export interface LegAngles {
  fl: number;
  fr: number;
  bl: number;
  br: number;
}

export interface FoxPose {
  /** Extra upward offset (px) — the little hop of the gallop. */
  bounce: number;
  /** Visual tilt in radians; positive = nose down (for a right-facing fox). */
  rotation: number;
  scaleX: number;
  scaleY: number;
  /** Hip swing per leg in radians; positive = forward. */
  legs: LegAngles;
  /** Knee fold per leg, 0 straight .. 1 folded under. */
  knees: LegAngles;
  /** Head pitch in radians; positive = nose down. */
  head: number;
  /** Tail lift in radians above its resting angle. */
  tail: number;
  /** Ear lag in radians; positive = pinned back. */
  ears: number;
}

const STILL: LegAngles = { fl: 0, fr: 0, bl: 0, br: 0 };
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpLegs = (a: LegAngles, b: LegAngles, t: number): LegAngles => ({
  fl: lerp(a.fl, b.fl, t),
  fr: lerp(a.fr, b.fr, t),
  bl: lerp(a.bl, b.bl, t),
  br: lerp(a.br, b.br, t),
});

// airborne key poses
const TUCK: LegAngles = { fl: 1.05, fr: 0.85, bl: -1.0, br: -0.8 }; // takeoff: reach + push
const GATHER: LegAngles = { fl: 0.5, fr: 0.35, bl: 0.4, br: 0.25 }; // falling: feet under

export function foxPose(state: RunnerState, time: number): FoxPose {
  if (state.status !== "running") {
    // idle breathing on the ready / game-over screens
    const breath = Math.sin(time * 2.4) * 0.015;
    return {
      bounce: 0,
      rotation: 0,
      scaleX: 1 - breath,
      scaleY: 1 + breath,
      legs: STILL,
      knees: STILL,
      head: Math.sin(time * 2.4) * 0.02,
      tail: Math.sin(time * 1.6) * 0.12,
      ears: 0,
    };
  }

  if (state.foxY > 0) {
    // airborne: stretch while rising, tilt nose-down as the fall speeds up.
    // k runs 0 at takeoff → 0.5 at the apex → 1 at full falling speed.
    const rising = clamp01(state.velocity / JUMP_VELOCITY);
    const k = clamp01((JUMP_VELOCITY - state.velocity) / (2 * JUMP_VELOCITY));
    // lunging forward dips the nose, holding back rears up, dropping tips down
    const steer = -0.12 * state.airControl + (state.fastFall ? 0.12 : 0);
    const rotation = Math.max(-0.3, Math.min(0.34, -state.velocity * 0.0003 + steer));
    return {
      bounce: 0,
      rotation,
      scaleX: 1 - 0.06 * rising,
      scaleY: 1 + 0.09 * rising,
      legs: lerpLegs(TUCK, GATHER, state.fastFall ? Math.max(k, 0.8) : k),
      knees: { fl: lerp(0.15, 0.55, k), fr: lerp(0.15, 0.55, k), bl: lerp(0.1, 0.5, k), br: lerp(0.1, 0.5, k) },
      head: lerp(-0.12, 0.16, k),
      tail: lerp(0.65, 0.15, k),
      ears: lerp(0.55, 0.1, k),
    };
  }

  // grounded gallop, driven by distance so it tracks game speed
  const phase = ((state.distance % STRIDE) / STRIDE) * Math.PI * 2;
  const k = Math.abs(Math.sin(phase)); // 0 = foot contact, 1 = top of hop
  const swing = (offset: number) => 0.8 * Math.sin(phase + offset);
  // a leg folds while it swings forward (recovery), straightens as it plants
  const fold = (offset: number) => 0.9 * Math.max(0, Math.cos(phase + offset));

  // landing squash right after touching down
  const land = clamp01(1 - state.sinceLanding / LANDING_SQUASH);

  return {
    bounce: k * 7 * (1 - land),
    rotation: Math.sin(phase) * 0.05 - 0.03,
    scaleX: (1.07 - 0.1 * k) * (1 + 0.14 * land),
    scaleY: (0.92 + 0.11 * k) * (1 - 0.16 * land),
    legs: {
      fl: swing(0),
      fr: swing(-0.7),
      bl: swing(Math.PI),
      br: swing(Math.PI - 0.7),
    },
    knees: {
      fl: fold(0) + 0.4 * land,
      fr: fold(-0.7) + 0.4 * land,
      bl: fold(Math.PI) + 0.4 * land,
      br: fold(Math.PI - 0.7) + 0.4 * land,
    },
    head: -Math.sin(phase) * 0.06 + 0.1 * land,
    tail: 0.15 + Math.sin(phase + 1) * 0.25,
    ears: 0.15 + 0.15 * Math.sin(phase),
  };
}

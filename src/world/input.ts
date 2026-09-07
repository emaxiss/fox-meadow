import { useEffect, type RefObject } from "react";

/** Screen-space stick: x right, y forward, both in [-1, 1]. */
export interface Stick {
  x: number;
  y: number;
  active: boolean;
}

export interface Controls {
  keys: Set<string>;
  stick: Stick;
  runHeld: boolean;
  /** A tap on touch; consumed by the sim on the next frame. */
  jumpQueued: boolean;
  /** Follow-camera distance multiplier, ZOOM_MIN..ZOOM_MAX (1 = default). */
  zoom: number;
}

export const ZOOM_MIN = 0.45;
export const ZOOM_MAX = 2.2;

export function createControls(): Controls {
  return { keys: new Set(), stick: { x: 0, y: 0, active: false }, runHeld: false, jumpQueued: false, zoom: 1 };
}

/** Apply a wheel delta (pixels, positive = away) to the zoom, clamped. */
export function zoomBy(c: Controls, deltaY: number): number {
  c.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, c.zoom * Math.exp(deltaY * 0.0012)));
  return c.zoom;
}

const MOVE_KEYS = new Set([
  "KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space",
]);

/** Tracks held keys on window into the caller's controls ref. */
export function useControls(ref: RefObject<Controls>): void {
  useEffect(() => {
    const c = ref.current;
    const down = (e: KeyboardEvent) => {
      if (MOVE_KEYS.has(e.code)) e.preventDefault();
      c.keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => c.keys.delete(e.code);
    const blur = () => c.keys.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [ref]);
}

/** Combine keyboard + touch stick into one screen-space move request. */
export function readControls(c: Controls): { x: number; y: number; run: boolean; jump: boolean } {
  const k = c.keys;
  let x = 0;
  let y = 0;
  if (k.has("KeyW") || k.has("ArrowUp")) y += 1;
  if (k.has("KeyS") || k.has("ArrowDown")) y -= 1;
  if (k.has("KeyD") || k.has("ArrowRight")) x += 1;
  if (k.has("KeyA") || k.has("ArrowLeft")) x -= 1;
  let run = k.has("ShiftLeft") || k.has("ShiftRight") || c.runHeld;
  if (c.stick.active) {
    x = c.stick.x;
    y = c.stick.y;
    if (Math.hypot(x, y) > 0.9) run = true;
  }
  const jump = k.has("Space") || c.jumpQueued;
  c.jumpQueued = false;
  return { x, y, run, jump };
}

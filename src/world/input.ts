import { useEffect, useRef, type RefObject } from "react";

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
}

export function createControls(): Controls {
  return { keys: new Set(), stick: { x: 0, y: 0, active: false }, runHeld: false };
}

const MOVE_KEYS = new Set([
  "KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space",
]);

/** Tracks held keys on window; returns a stable controls ref. */
export function useControls(): RefObject<Controls> {
  const ref = useRef<Controls>(createControls());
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
  }, []);
  return ref;
}

/** Combine keyboard + touch stick into one screen-space move request. */
export function readControls(c: Controls): { x: number; y: number; run: boolean } {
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
  return { x, y, run };
}

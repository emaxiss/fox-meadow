// Tiny synthesized sounds so the meadow has feedback without any asset files.

import { isSfxOn } from "../runner/sound";

let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function note(freq: number, at: number, dur: number, gain = 0.12, type: OscillatorType = "triangle") {
  const c = context();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + dur + 0.02);
}

/** Rising two-tone pickup blip; pitch climbs with the running tally. */
export function playPickup(count: number) {
  if (!isSfxOn()) return;
  const c = context();
  if (!c) return;
  const base = 660 * Math.pow(2, Math.min(count, 12) / 24);
  note(base, c.currentTime, 0.12);
  note(base * 1.5, c.currentTime + 0.07, 0.16);
}

export function playFanfare() {
  if (!isSfxOn()) return;
  const c = context();
  if (!c) return;
  const t = c.currentTime;
  [523, 659, 784, 1047].forEach((f, i) => note(f, t + i * 0.12, 0.3, 0.14, "square"));
  note(1319, t + 0.5, 0.6, 0.12);
}

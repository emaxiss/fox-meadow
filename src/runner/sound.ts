// Synthesized music and effects for the runner: no audio files, everything is
// generated with WebAudio. A tiny lookahead scheduler loops a chiptune tune;
// effects are short envelopes on oscillators and filtered noise.

export const MUTE_KEY = "create-your-own-fox:muted";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let muted = loadMuted();

function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

/** Create (or resume) the audio graph. Must be called from a user gesture. */
export function ensureAudio(): AudioContext | null {
  if (typeof AudioContext === "undefined") return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);
      const len = ctx.sampleRate;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? "1" : "0");
  } catch {
    // storage unavailable: ignore
  }
  if (ctx && master) {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(value ? 0 : 1, ctx.currentTime, 0.02);
  }
}

function tone(
  freq: number,
  at: number,
  dur: number,
  gain: number,
  type: OscillatorType,
  glideTo?: number,
) {
  if (!ctx || !master) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(master);
  o.start(at);
  o.stop(at + dur + 0.03);
}

function noise(at: number, dur: number, gain: number, cutoff: number, type: BiquadFilterType = "lowpass") {
  if (!ctx || !master || !noiseBuffer) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = cutoff;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(master);
  src.start(at, Math.random() * 0.5);
  src.stop(at + dur + 0.02);
}

/* ---------------- effects ---------------- */

export const sfx = {
  /** Soft paw pat on each footfall. */
  step() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, 0.05, 0.06, 900);
    tone(160 + Math.random() * 30, t, 0.05, 0.03, "sine");
  },
  /** Springy rising boing. */
  jump() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(320, t, 0.22, 0.09, "triangle", 760);
    tone(640, t + 0.02, 0.18, 0.04, "square", 1280);
  },
  /** Landing thud with a little dust. */
  land() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(150, t, 0.14, 0.12, "sine", 55);
    noise(t, 0.12, 0.12, 700);
  },
  /** Bonk into a rock: a falling wah. */
  hit() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, 0.2, 0.18, 1200, "bandpass");
    tone(440, t, 0.22, 0.1, "square", 220);
    tone(330, t + 0.22, 0.32, 0.09, "square", 140);
  },
};

/* ---------------- music ---------------- */

const BPM = 150;
const STEP = 60 / BPM / 2; // eighth note
const N = {
  C3: 130.81, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0,
  C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0, C6: 1046.5,
};
// two-bar loop of eighths; "." is a rest
const LEAD = [
  N.C5, N.E5, N.G5, N.E5, N.A5, N.G5, N.E5, N.D5,
  N.C5, N.E5, N.G5, N.A5, N.C6, N.A5, N.G5, N.E5,
  N.D5, N.E5, N.G5, 0, N.E5, N.D5, N.C5, 0,
  N.A5, N.G5, N.E5, N.G5, N.C6, 0, N.G5, 0,
];
const BASS = [
  N.C3, 0, N.G3, 0, N.A3, 0, N.E3, 0,
  N.F3, 0, N.C3, 0, N.G3, 0, N.G3, 0,
  N.C3, 0, N.G3, 0, N.A3, 0, N.E3, 0,
  N.F3, 0, N.G3, 0, N.C3, 0, N.C3, 0,
];

let musicTimer: number | null = null;
let nextStep = 0;
let stepIndex = 0;

function scheduleStep(at: number, i: number) {
  const lead = LEAD[i % LEAD.length];
  const bass = BASS[i % BASS.length];
  if (lead) tone(lead, at, STEP * 0.9, 0.05, "square");
  if (bass) tone(bass, at, STEP * 1.8, 0.07, "triangle");
  // hat every eighth, kick on the beat, snare on 2 and 4
  noise(at, 0.03, 0.02, 6000, "highpass");
  if (i % 4 === 0) tone(150, at, 0.1, 0.1, "sine", 50);
  if (i % 8 === 4) noise(at, 0.09, 0.07, 1800, "bandpass");
}

export const music = {
  start() {
    if (!ensureAudio() || !ctx || musicTimer !== null) return;
    nextStep = ctx.currentTime + 0.05;
    stepIndex = 0;
    const tickScheduler = () => {
      if (!ctx) return;
      while (nextStep < ctx.currentTime + 0.25) {
        scheduleStep(nextStep, stepIndex);
        nextStep += STEP;
        stepIndex++;
      }
    };
    tickScheduler();
    musicTimer = window.setInterval(tickScheduler, 80);
  },
  stop() {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  },
  playing() {
    return musicTimer !== null;
  },
};

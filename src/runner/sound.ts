// Synthesized music and effects for the runner: no audio files, everything is
// generated with WebAudio. A tiny lookahead scheduler loops a chiptune tune;
// effects are short envelopes on oscillators and filtered noise. Effects are
// always on; music is opt-in and remembered.

export const MUSIC_KEY = "create-your-own-fox:music";

let ctx: AudioContext | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let musicOn = loadMusicOn();

function loadMusicOn(): boolean {
  try {
    return localStorage.getItem(MUSIC_KEY) === "1";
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
      sfxBus = ctx.createGain();
      sfxBus.gain.value = 1;
      sfxBus.connect(ctx.destination);
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.7;
      musicBus.connect(ctx.destination);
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

export function isMusicOn(): boolean {
  return musicOn;
}

/** Remember the music preference; the caller starts/stops the loop. */
export function setMusicOn(value: boolean) {
  musicOn = value;
  try {
    localStorage.setItem(MUSIC_KEY, value ? "1" : "0");
  } catch {
    // storage unavailable: ignore
  }
}

function tone(
  freq: number,
  at: number,
  dur: number,
  gain: number,
  type: OscillatorType,
  glideTo?: number,
  bus: GainNode | null = sfxBus,
) {
  if (!ctx || !bus) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(bus);
  o.start(at);
  o.stop(at + dur + 0.03);
}

function noise(
  at: number,
  dur: number,
  gain: number,
  cutoff: number,
  type: BiquadFilterType = "lowpass",
  bus: GainNode | null = sfxBus,
) {
  if (!ctx || !bus || !noiseBuffer) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = cutoff;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(bus);
  src.start(at, Math.random() * 0.5);
  src.stop(at + dur + 0.02);
}

/* ---------------- effects ---------------- */

export const sfx = {
  /** Soft paw pat on each footfall. */
  /** Very quiet, low paw pat on each footfall. */
  step() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(t, 0.045, 0.028, 500);
    tone(95 + Math.random() * 20, t, 0.06, 0.02, "sine", 60);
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
  /** A small dog's yap: two quick bursts. */
  bark() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const at of [t, t + 0.14]) {
      noise(at, 0.08, 0.1, 1400, "bandpass");
      tone(520, at, 0.09, 0.08, "square", 300);
    }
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
  if (lead) tone(lead, at, STEP * 0.9, 0.05, "square", undefined, musicBus);
  if (bass) tone(bass, at, STEP * 1.8, 0.07, "triangle", undefined, musicBus);
  // hat every eighth, kick on the beat, snare on 2 and 4
  noise(at, 0.03, 0.02, 6000, "highpass", musicBus);
  if (i % 4 === 0) tone(150, at, 0.1, 0.1, "sine", 50, musicBus);
  if (i % 8 === 4) noise(at, 0.09, 0.07, 1800, "bandpass", musicBus);
}

export const music = {
  /** Start the loop if music is enabled (no-op otherwise or if already playing). */
  start() {
    if (!musicOn || !ensureAudio() || !ctx || musicTimer !== null) return;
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

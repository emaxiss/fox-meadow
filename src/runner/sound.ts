// Synthesized music and effects for the runner: no audio files, everything is
// generated with WebAudio. A tiny lookahead scheduler loops a chiptune tune;
// effects are short envelopes on oscillators and filtered noise. Effects are
// always on; music is opt-in and remembered.

export const MUSIC_KEY = "create-your-own-fox:music";
export const MEADOW_MUSIC_KEY = "create-your-own-fox:meadow-music";
export const SFX_KEY = "create-your-own-fox:sfx";
export const LOBBY_MUSIC_KEY = "create-your-own-fox:lobby-music";

let ctx: AudioContext | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let musicOn = loadFlag(MUSIC_KEY, false);
let meadowMusicOn = loadFlag(MEADOW_MUSIC_KEY, true);
let sfxOn = loadFlag(SFX_KEY, true);
let lobbyMusicOn = loadFlag(LOBBY_MUSIC_KEY, true);

function loadFlag(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === "1";
  } catch {
    return fallback;
  }
}

function saveFlag(key: string, value: boolean) {
  try {
    localStorage.setItem(key, value ? "1" : "0");
  } catch {
    // storage unavailable: ignore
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

/** Remember the runner music preference; the caller starts/stops the loop. */
export function setMusicOn(value: boolean) {
  musicOn = value;
  saveFlag(MUSIC_KEY, value);
}

/** Sound effects (footsteps, jumps, barks, pickups) in both games. */
export function isSfxOn(): boolean {
  return sfxOn;
}
export function setSfxOn(value: boolean) {
  sfxOn = value;
  saveFlag(SFX_KEY, value);
}

/** The lobby's tune: on by default, soft. */
export function isLobbyMusicOn(): boolean {
  return lobbyMusicOn;
}
export function setLobbyMusicOn(value: boolean) {
  lobbyMusicOn = value;
  saveFlag(LOBBY_MUSIC_KEY, value);
}

/** The meadow's own preference: on by default, it is quiet. */
export function isMeadowMusicOn(): boolean {
  return meadowMusicOn;
}
export function setMeadowMusicOn(value: boolean) {
  meadowMusicOn = value;
  saveFlag(MEADOW_MUSIC_KEY, value);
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
    if (!ctx || !sfxOn) return;
    const t = ctx.currentTime;
    noise(t, 0.045, 0.028, 500);
    tone(95 + Math.random() * 20, t, 0.06, 0.02, "sine", 60);
  },
  /** Springy rising boing. */
  jump() {
    if (!ctx || !sfxOn) return;
    const t = ctx.currentTime;
    tone(320, t, 0.22, 0.09, "triangle", 760);
    tone(640, t + 0.02, 0.18, 0.04, "square", 1280);
  },
  /** Landing thud with a little dust. */
  land() {
    if (!ctx || !sfxOn) return;
    const t = ctx.currentTime;
    tone(150, t, 0.14, 0.12, "sine", 55);
    noise(t, 0.12, 0.12, 700);
  },
  /** A small dog's yap: two quick bursts. */
  bark() {
    if (!ctx || !sfxOn) return;
    const t = ctx.currentTime;
    for (const at of [t, t + 0.14]) {
      noise(at, 0.08, 0.1, 1400, "bandpass");
      tone(520, at, 0.09, 0.08, "square", 300);
    }
  },
  /** A startled "huh?": two rising grunts. */
  grunt() {
    if (!ctx || !sfxOn) return;
    const t = ctx.currentTime;
    tone(110, t, 0.16, 0.12, "sawtooth", 150);
    tone(150, t + 0.24, 0.2, 0.12, "sawtooth", 230);
    noise(t + 0.24, 0.12, 0.05, 700, "bandpass");
  },
  /** A bear's growl: low rumble with a rasp, longer than a bark. */
  growl() {
    if (!ctx || !sfxOn) return;
    const t = ctx.currentTime;
    noise(t, 0.55, 0.16, 260, "bandpass");
    tone(88, t, 0.5, 0.14, "sawtooth", 62);
    tone(132, t + 0.05, 0.4, 0.05, "square", 90);
  },
  /** Bonk into a rock: a falling wah. */
  hit() {
    if (!ctx || !sfxOn) return;
    const t = ctx.currentTime;
    noise(t, 0.2, 0.18, 1200, "bandpass");
    tone(440, t, 0.22, 0.1, "square", 220);
    tone(330, t + 0.22, 0.32, 0.09, "square", 140);
  },
};

/* ---------------- music ---------------- */

/** A looping tune: eighth-note steps of lead and bass frequencies (0 = rest). */
export interface Tune {
  bpm: number;
  lead: number[];
  bass: number[];
  leadType: OscillatorType;
  bassType: OscillatorType;
  leadGain: number;
  bassGain: number;
  /** note lengths in steps */
  leadLen: number;
  bassLen: number;
  drums: boolean;
  /** music bus level for this tune */
  level: number;
}

const N = {
  C3: 130.81, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0,
  C4: 261.63, E4: 329.63, G4: 392.0, A4: 440.0,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, C6: 1046.5,
};

/** The runner's chiptune: bright, fast, drums. */
export const RUNNER_TUNE: Tune = {
  bpm: 150,
  // two-bar loop of eighths; 0 is a rest
  lead: [
    N.C5, N.E5, N.G5, N.E5, N.A5, N.G5, N.E5, N.D5,
    N.C5, N.E5, N.G5, N.A5, N.C6, N.A5, N.G5, N.E5,
    N.D5, N.E5, N.G5, 0, N.E5, N.D5, N.C5, 0,
    N.A5, N.G5, N.E5, N.G5, N.C6, 0, N.G5, 0,
  ],
  bass: [
    N.C3, 0, N.G3, 0, N.A3, 0, N.E3, 0,
    N.F3, 0, N.C3, 0, N.G3, 0, N.G3, 0,
    N.C3, 0, N.G3, 0, N.A3, 0, N.E3, 0,
    N.F3, 0, N.G3, 0, N.C3, 0, N.C3, 0,
  ],
  leadType: "square",
  bassType: "triangle",
  leadGain: 0.05,
  bassGain: 0.07,
  leadLen: 0.9,
  bassLen: 1.8,
  drums: true,
  level: 0.7,
};

/** The meadow's lullaby: slow pentatonic lead, soft bass, no drums, quiet. */
export const MEADOW_TUNE: Tune = {
  bpm: 96,
  lead: [
    N.E5, 0, N.G5, 0, N.A5, 0, N.G5, 0,
    N.E5, 0, N.D5, 0, N.C5, 0, 0, 0,
    N.D5, 0, N.E5, 0, N.G5, 0, N.E5, 0,
    N.D5, 0, N.C5, 0, 0, 0, 0, 0,
    N.G5, 0, N.A5, 0, N.C6, 0, N.A5, 0,
    N.G5, 0, N.E5, 0, N.D5, 0, 0, 0,
    N.E5, 0, N.D5, 0, N.C5, 0, N.D5, 0,
    N.E5, 0, 0, 0, 0, 0, 0, 0,
  ],
  bass: [
    N.C3, 0, 0, 0, N.G3, 0, 0, 0,
    N.A3, 0, 0, 0, N.E3, 0, 0, 0,
    N.F3, 0, 0, 0, N.C3, 0, 0, 0,
    N.G3, 0, 0, 0, N.G3, 0, 0, 0,
    N.C3, 0, 0, 0, N.G3, 0, 0, 0,
    N.A3, 0, 0, 0, N.E3, 0, 0, 0,
    N.F3, 0, 0, 0, N.G3, 0, 0, 0,
    N.C3, 0, 0, 0, N.C3, 0, 0, 0,
  ],
  leadType: "triangle",
  bassType: "sine",
  leadGain: 0.045,
  bassGain: 0.06,
  leadLen: 1.7,
  bassLen: 3.6,
  drums: false,
  level: 0.28,
};

/** The lobby's welcome: a skipping little tune, warm and unhurried. */
export const LOBBY_TUNE: Tune = {
  bpm: 112,
  lead: [
    N.G4, 0, N.C5, 0, N.E5, 0, N.G5, 0,
    N.E5, 0, N.C5, 0, N.D5, 0, 0, 0,
    N.A4, 0, N.D5, 0, N.F5, 0, N.A5, 0,
    N.G5, 0, N.E5, 0, N.C5, 0, 0, 0,
    N.E5, 0, N.G5, 0, N.A5, 0, N.C6, 0,
    N.A5, 0, N.G5, 0, N.E5, 0, 0, 0,
    N.D5, 0, N.E5, 0, N.D5, 0, N.C5, 0,
    N.C5, 0, 0, 0, N.G4, 0, 0, 0,
  ],
  bass: [
    N.C3, 0, 0, 0, N.G3, 0, 0, 0,
    N.F3, 0, 0, 0, N.G3, 0, 0, 0,
    N.F3, 0, 0, 0, N.A3, 0, 0, 0,
    N.C3, 0, 0, 0, N.G3, 0, 0, 0,
    N.C3, 0, 0, 0, N.E3, 0, 0, 0,
    N.F3, 0, 0, 0, N.G3, 0, 0, 0,
    N.F3, 0, 0, 0, N.G3, 0, 0, 0,
    N.C3, 0, 0, 0, N.C3, 0, 0, 0,
  ],
  leadType: "triangle",
  bassType: "sine",
  leadGain: 0.05,
  bassGain: 0.06,
  leadLen: 1.4,
  bassLen: 3.2,
  drums: false,
  level: 0.32,
};

let musicTimer: number | null = null;
let nextStep = 0;
let stepIndex = 0;
let tune: Tune = RUNNER_TUNE;

function scheduleStep(at: number, i: number) {
  const step = 60 / tune.bpm / 2;
  const lead = tune.lead[i % tune.lead.length];
  const bass = tune.bass[i % tune.bass.length];
  if (lead) tone(lead, at, step * tune.leadLen, tune.leadGain, tune.leadType, undefined, musicBus);
  if (bass) tone(bass, at, step * tune.bassLen, tune.bassGain, tune.bassType, undefined, musicBus);
  if (!tune.drums) return;
  // hat every eighth, kick on the beat, snare on 2 and 4
  noise(at, 0.03, 0.02, 6000, "highpass", musicBus);
  if (i % 4 === 0) tone(150, at, 0.1, 0.1, "sine", 50, musicBus);
  if (i % 8 === 4) noise(at, 0.09, 0.07, 1800, "bandpass", musicBus);
}

export const music = {
  /** Start a loop if `enabled` (no-op otherwise or if already playing). The
   *  runner's tune and preference are the defaults. */
  start(which: Tune = RUNNER_TUNE, enabled: boolean = musicOn) {
    if (!enabled || !ensureAudio() || !ctx || !musicBus || musicTimer !== null) return;
    tune = which;
    musicBus.gain.setTargetAtTime(tune.level, ctx.currentTime, 0.05);
    nextStep = ctx.currentTime + 0.05;
    stepIndex = 0;
    const tickScheduler = () => {
      if (!ctx) return;
      while (nextStep < ctx.currentTime + 0.25) {
        scheduleStep(nextStep, stepIndex);
        nextStep += 60 / tune.bpm / 2;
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

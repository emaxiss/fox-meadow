import { useEffect, useRef, useState } from "react";
import {
  createRunnerState,
  start,
  jump,
  steer,
  setFastFall,
  tick,
  score,
  WORLD_W,
  WORLD_H,
  GROUND_H,
  FOX_X,
  FOX_SIZE,
  type RunnerState,
  type RunnerStatus,
} from "./engine";
import { foxPose } from "./pose";
import { drawFox } from "./foxSprite";
import { ensureAudio, isMuted, music, setMuted, sfx } from "./sound";
import { findScene } from "../foxes/foxes";
import type { FoxParts } from "../parts/parts";

export const BEST_KEY = "create-your-own-fox:best";

const STEER_KEYS = new Set(["ArrowRight", "KeyD", "ArrowLeft", "KeyA", "ArrowDown", "KeyS"]);

interface Dust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

function spawnDust(dust: Dust[], x: number, y: number, count: number) {
  for (let i = 0; i < count; i++) {
    dust.push({
      x: x + (Math.random() - 0.5) * 18,
      y: y + (Math.random() - 0.5) * 6,
      vx: -40 - Math.random() * 60,
      vy: -20 - Math.random() * 40,
      r: 3 + Math.random() * 4,
      life: 0,
      maxLife: 0.35 + Math.random() * 0.2,
    });
  }
}

function updateDust(dust: Dust[], dt: number) {
  for (const p of dust) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 60 * dt;
    p.r += 8 * dt;
  }
  for (let i = dust.length - 1; i >= 0; i--) {
    if (dust[i].life >= dust[i].maxLife) dust.splice(i, 1);
  }
}

function loadBest(): number {
  try {
    const n = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function saveBest(value: number) {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // storage unavailable: ignore
  }
}

function drawScene(
  ctx: CanvasRenderingContext2D,
  state: RunnerState,
  parts: FoxParts,
  time: number,
  dust: Dust[],
) {
  const scene = findScene("meadow") ?? {
    sky: ["#BEE3F7", "#E9F6E3"] as [string, string],
    ground: "#8FC96A",
  };

  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, scene.sky[0]);
  sky.addColorStop(1, scene.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // drifting clouds
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (let i = 0; i < 3; i++) {
    const cx = ((i * 320 + 200 - time * 18) % (WORLD_W + 160)) - 80;
    const cy = 52 + i * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 46, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30, cy + 6, 34, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // rolling hill behind the ground
  ctx.fillStyle = scene.ground;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.ellipse(WORLD_W * 0.3, WORLD_H - GROUND_H + 24, 260, 70, 0, Math.PI, 0);
  ctx.ellipse(WORLD_W * 0.8, WORLD_H - GROUND_H + 30, 300, 90, 0, Math.PI, 0);
  ctx.fill();
  ctx.globalAlpha = 1;

  // ground
  ctx.fillStyle = scene.ground;
  ctx.fillRect(0, WORLD_H - GROUND_H, WORLD_W, GROUND_H);
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.fillRect(0, WORLD_H - GROUND_H, WORLD_W, 5);

  // obstacles: rounded rocks
  for (const o of state.obstacles) {
    const y = WORLD_H - GROUND_H - o.h;
    ctx.fillStyle = "#7A6455";
    ctx.beginPath();
    ctx.roundRect(o.x, y, o.w, o.h + 10, [o.w * 0.45, o.w * 0.45, 4, 4]);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.ellipse(o.x + o.w * 0.32, y + o.h * 0.3, o.w * 0.16, o.h * 0.18, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // dust puffs kicked up by the run (drawn behind the fox)
  for (const p of dust) {
    const fade = 1 - p.life / p.maxLife;
    ctx.fillStyle = `rgba(255, 250, 240, ${0.5 * fade})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // the fox: drawn from its parts, posed by the gallop / jump cycle, with
  // squash-and-stretch anchored at the feet
  const pose = foxPose(state, time);
  const feetY = WORLD_H - GROUND_H - state.foxY - pose.bounce + 2;
  ctx.save();
  ctx.translate(FOX_X + FOX_SIZE / 2, feetY);
  drawFox(ctx, parts, pose);
  ctx.restore();

  // score (white halo keeps it readable on every scene)
  ctx.font = "800 26px Figtree, system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.strokeText(`${score(state)} m`, WORLD_W - 20, 40);
  ctx.fillStyle = "rgba(58,39,24,0.95)";
  ctx.fillText(`${score(state)} m`, WORLD_W - 20, 40);
}

export function RunnerGame({ parts, onExit }: { parts: FoxParts; onExit: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<RunnerState>(createRunnerState());
  const [status, setStatus] = useState<RunnerStatus>("ready");
  const [finalScore, setFinalScore] = useState(0);
  const [best, setBest] = useState(loadBest);
  const statusRef = useRef(status);

  const foxName = parts.name.trim() || "Your fox";

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let raf = 0;
    let last = performance.now();
    const dust: Dust[] = [];
    let sinceLastPuff = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 20);
      last = now;
      const prev = stateRef.current;
      const next = tick(prev, dt, Math.random);
      stateRef.current = next;

      const feetX = FOX_X + FOX_SIZE * 0.4;
      const groundY = WORLD_H - GROUND_H - 4;
      if (next.status === "running" && next.foxY === 0) {
        if (prev.foxY > 0) {
          // landing burst
          spawnDust(dust, feetX, groundY, 6);
          sfx.land();
          sinceLastPuff = 0;
        } else {
          sinceLastPuff += next.distance - prev.distance;
          if (sinceLastPuff >= 75) {
            // one puff per footfall (half a stride)
            spawnDust(dust, feetX, groundY, 2);
            sfx.step();
            sinceLastPuff = 0;
          }
        }
      }
      updateDust(dust, dt);
      if (prev.status !== next.status && next.status === "gameover") {
        sfx.hit();
        music.stop();
        const s = score(next);
        setFinalScore(s);
        setBest((b) => {
          const nb = Math.max(b, s);
          if (nb !== b) saveBest(nb);
          return nb;
        });
        setStatus("gameover");
        statusRef.current = "gameover";
      }
      drawScene(ctx, next, parts, now / 1000, dust);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      music.stop();
    };
  }, [parts]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const [mute, setMute] = useState(isMuted);
  function toggleMute() {
    ensureAudio();
    setMuted(!mute);
    setMute(!mute);
  }

  function press() {
    ensureAudio();
    const current = statusRef.current;
    if (current === "running") {
      const before = stateRef.current;
      stateRef.current = jump(before);
      if (stateRef.current !== before) sfx.jump();
    } else {
      stateRef.current = start();
      music.start();
      setStatus("running");
      statusRef.current = "running";
    }
  }

  useEffect(() => {
    const held = new Set<string>();
    const applyHeld = () => {
      const right = held.has("ArrowRight") || held.has("KeyD");
      const left = held.has("ArrowLeft") || held.has("KeyA");
      const down = held.has("ArrowDown") || held.has("KeyS");
      stateRef.current = setFastFall(
        steer(stateRef.current, (right ? 1 : 0) - (left ? 1 : 0)),
        down,
      );
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        if (!e.repeat) press();
        return;
      }
      if (STEER_KEYS.has(e.code)) {
        e.preventDefault();
        held.add(e.code);
        applyHeld();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (held.delete(e.code)) applyHeld();
    };
    const onBlur = () => {
      held.clear();
      applyHeld();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  return (
    <main className="runner">
      <header className="runner-header">
        <button type="button" className="back-btn" onClick={onExit}>
          ← Back
        </button>
        <h1>{foxName} runs!</h1>
        <span className="runner-best" aria-label="Best score">
          Best: {best} m
        </span>
        <button
          type="button"
          className="back-btn mute-btn"
          onClick={toggleMute}
          aria-pressed={mute}
          aria-label={mute ? "Unmute sound" : "Mute sound"}
        >
          {mute ? "🔇" : "🔊"}
        </button>
      </header>

      <div className="runner-frame">
        <canvas
          ref={canvasRef}
          width={WORLD_W}
          height={WORLD_H}
          className="runner-canvas"
          onPointerDown={press}
          aria-label="Fox runner game. Press space or tap to jump."
        />
        {status !== "running" && (
          <div className="runner-overlay">
            {status === "gameover" && (
              <p className="runner-result" role="status">
                {finalScore} m{finalScore >= best && finalScore > 0 ? " — new best!" : ""}
              </p>
            )}
            <button type="button" className="save-btn" onClick={press}>
              {status === "ready" ? "Start running!" : "Try again"}
            </button>
            <p className="runner-hint">Tap, or press Space / W / ↑ to jump over the rocks</p>
            <p className="runner-hint">In the air: → lunge forward · ← hold back · ↓ drop</p>
          </div>
        )}
      </div>
    </main>
  );
}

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
  type Obstacle,
  type RunnerState,
  type RunnerStatus,
} from "./engine";
import { foxPose } from "./pose";
import { drawFox } from "./foxSprite";
import { ensureAudio, isMusicOn, music, setMusicOn, sfx } from "./sound";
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

const TREELINE = [0, 130, 210, 360, 470, 600, 690, 820, 930];

function drawTreeline(ctx: CanvasRenderingContext2D, distance: number, ground: string) {
  const span = 1040;
  const baseY = WORLD_H - GROUND_H + 2;
  const scroll = (distance * 0.35) % span;
  ctx.save();
  ctx.globalAlpha = 0.55;
  TREELINE.forEach((tx, i) => {
    const x = ((tx - scroll) % span + span) % span - 60;
    const h = 74 + ((i * 37) % 40);
    const r = 24 + ((i * 13) % 12);
    ctx.fillStyle = "#8B6A4B";
    ctx.fillRect(x - 5, baseY - h * 0.55, 10, h * 0.55);
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.arc(x, baseY - h * 0.55, r, 0, Math.PI * 2);
    ctx.arc(x - r * 0.6, baseY - h * 0.45, r * 0.75, 0, Math.PI * 2);
    ctx.arc(x + r * 0.6, baseY - h * 0.48, r * 0.7, 0, Math.PI * 2);
    ctx.arc(x, baseY - h * 0.55 - r * 0.7, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawObstacle(ctx: CanvasRenderingContext2D, o: Obstacle) {
  const y = WORLD_H - GROUND_H - o.h;
  const bottom = WORLD_H - GROUND_H + 8;
  switch (o.kind) {
    case "stump": {
      // trunk with a pale ringed top and a sprouting leaf
      ctx.fillStyle = "#8B5E3C";
      ctx.beginPath();
      ctx.roundRect(o.x, y + 6, o.w, o.h + 4, [4, 4, 6, 6]);
      ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.fillRect(o.x + o.w * 0.15, y + 14, o.w * 0.12, o.h - 12);
      ctx.fillRect(o.x + o.w * 0.65, y + 18, o.w * 0.1, o.h - 18);
      ctx.fillStyle = "#D9B98F";
      ctx.beginPath();
      ctx.ellipse(o.x + o.w / 2, y + 6, o.w / 2, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(139,94,60,0.6)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(o.x + o.w / 2, y + 6, o.w * 0.3, 4, 0, 0, Math.PI * 2);
      ctx.ellipse(o.x + o.w / 2, y + 6, o.w * 0.14, 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#6FBF5A";
      ctx.beginPath();
      ctx.ellipse(o.x + o.w * 0.78, y - 2, 7, 4, -0.7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "bush": {
      // a cluster of leafy blobs with berries
      const cx = o.x + o.w / 2;
      ctx.fillStyle = "#5FA84E";
      ctx.beginPath();
      ctx.ellipse(cx, bottom - o.h * 0.45, o.w * 0.5, o.h * 0.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - o.w * 0.28, bottom - o.h * 0.35, o.w * 0.28, o.h * 0.4, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + o.w * 0.28, bottom - o.h * 0.38, o.w * 0.28, o.h * 0.42, 0, 0, Math.PI * 2);
      ctx.ellipse(cx, bottom - o.h * 0.75, o.w * 0.3, o.h * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#7CC46B";
      ctx.beginPath();
      ctx.ellipse(cx - o.w * 0.1, bottom - o.h * 0.7, o.w * 0.2, o.h * 0.18, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#E4485A";
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(cx - o.w * 0.3 + i * o.w * 0.2, bottom - o.h * (0.35 + (i % 2) * 0.3), 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "log": {
      // a fallen log lying across the path, end rings facing the fox
      const r = o.h / 2;
      const cy = bottom - r - 2;
      ctx.fillStyle = "#9A6B45";
      ctx.beginPath();
      ctx.roundRect(o.x, cy - r, o.w, o.h, r);
      ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.1)";
      ctx.beginPath();
      ctx.roundRect(o.x + r, cy + r * 0.25, o.w - r * 2, r * 0.6, r * 0.3);
      ctx.fill();
      ctx.fillStyle = "#D9B98F";
      ctx.beginPath();
      ctx.ellipse(o.x + r, cy, r * 0.62, r * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(139,94,60,0.7)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(o.x + r, cy, r * 0.38, r * 0.58, 0, 0, Math.PI * 2);
      ctx.ellipse(o.x + r, cy, r * 0.16, r * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#6FBF5A";
      ctx.beginPath();
      ctx.ellipse(o.x + o.w * 0.7, cy - r - 2, 6, 3.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      ctx.fillStyle = "#7A6455";
      ctx.beginPath();
      ctx.roundRect(o.x, y, o.w, o.h + 10, [o.w * 0.45, o.w * 0.45, 4, 4]);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.ellipse(o.x + o.w * 0.32, y + o.h * 0.3, o.w * 0.16, o.h * 0.18, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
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

  // parallax treeline behind the ground (scrolls at a third of the speed)
  drawTreeline(ctx, state.distance, scene.ground);

  // obstacles
  for (const o of state.obstacles) drawObstacle(ctx, o);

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

  const [musicOn, setMusic] = useState(isMusicOn);
  function toggleMusic() {
    ensureAudio();
    const next = !musicOn;
    setMusicOn(next);
    setMusic(next);
    if (next && statusRef.current === "running") music.start();
    else music.stop();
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
          className={`back-btn mute-btn${musicOn ? "" : " off"}`}
          onClick={toggleMusic}
          aria-pressed={musicOn}
          aria-label={musicOn ? "Turn music off" : "Turn music on"}
          title={musicOn ? "Music on" : "Music off"}
        >
          🎵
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

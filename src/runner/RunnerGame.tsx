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
  type Chaser,
  type Obstacle,
  type RunnerState,
  type RunnerStatus,
} from "./engine";
import { foxPose } from "./pose";
import { drawFox } from "./foxSprite";
import { ensureAudio, isMusicOn, music, setMusicOn, sfx } from "./sound";
import { RUN_SCENES, findRunScene, loadSceneId, saveSceneId, type RunScene } from "./scenes";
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

const TREELINE = [0, 130, 210, 360, 470, 600, 690, 820, 930, 1060, 1160, 1290, 1400];

function drawTreeline(ctx: CanvasRenderingContext2D, distance: number, scene: RunScene) {
  if (scene.treeline === "none") return;
  const span = 1520;
  const baseY = WORLD_H - GROUND_H + 2;
  const scroll = (distance * 0.35) % span;
  ctx.save();
  ctx.globalAlpha = 0.55;
  TREELINE.forEach((tx, i) => {
    const x = ((tx - scroll) % span + span) % span - 60;
    const h = 74 + ((i * 37) % 40);
    const r = 24 + ((i * 13) % 12);
    if (scene.treeline === "cactus") {
      // saguaro: a tall trunk with two raised arms
      ctx.fillStyle = scene.treeColor;
      const w = 14 + (i % 3) * 2;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, baseY - h * 0.9, w, h * 0.9, w / 2);
      ctx.roundRect(x - w * 1.6, baseY - h * 0.55, w * 0.75, h * 0.35, w / 2);
      ctx.roundRect(x - w * 1.6, baseY - h * 0.55, w * 1.3, w * 0.75, w / 3);
      ctx.roundRect(x + w * 0.85, baseY - h * 0.7, w * 0.75, h * 0.4, w / 2);
      ctx.roundRect(x + w * 0.3, baseY - h * 0.45, w * 1.3, w * 0.75, w / 3);
      ctx.fill();
      return;
    }
    ctx.fillStyle = scene.trunkColor;
    ctx.fillRect(x - 5, baseY - h * 0.55, 10, h * 0.55);
    ctx.fillStyle = scene.treeColor;
    ctx.beginPath();
    if (scene.treeline === "pine") {
      // three stacked tiers, snow-dusted
      for (let t = 0; t < 3; t++) {
        const ty = baseY - h * 0.35 - t * h * 0.22;
        const tw = r * (1.4 - t * 0.35);
        ctx.moveTo(x - tw, ty);
        ctx.lineTo(x, ty - h * 0.36);
        ctx.lineTo(x + tw, ty);
        ctx.closePath();
      }
      ctx.fill();
      if (scene.weather === "snow") {
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        for (let t = 0; t < 3; t++) {
          const ty = baseY - h * 0.35 - t * h * 0.22;
          const tw = r * (1.4 - t * 0.35);
          ctx.beginPath();
          ctx.moveTo(x - tw * 0.5, ty - h * 0.18);
          ctx.lineTo(x, ty - h * 0.36);
          ctx.lineTo(x + tw * 0.5, ty - h * 0.18);
          ctx.closePath();
          ctx.fill();
        }
      }
      return;
    }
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
    case "hole": {
      // a freshly dug pit: dark opening with dirt heaped along both rims
      const cx = o.x + o.w / 2;
      const gy = WORLD_H - GROUND_H;
      const pit = ctx.createRadialGradient(cx, gy + 6, 4, cx, gy + 6, o.w * 0.55);
      pit.addColorStop(0, "#2E1C10");
      pit.addColorStop(0.7, "#4A3120");
      pit.addColorStop(1, "#6B4A31");
      ctx.fillStyle = pit;
      ctx.beginPath();
      ctx.ellipse(cx, gy + 7, o.w / 2, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8C6A48";
      for (const side of [-1, 1]) {
        const mx = cx + side * (o.w / 2 - 2);
        ctx.beginPath();
        ctx.ellipse(mx, gy - 3, 16, 9, 0, Math.PI, Math.PI * 2);
        ctx.ellipse(mx + side * 10, gy - 1, 10, 6, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#A8865F";
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(o.x + 6 + ((i * 37) % Math.max(o.w - 12, 1)), gy - 6 - (i % 2) * 4, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "dog": {
      // a puppy curled up asleep across the path
      const gy = WORLD_H - GROUND_H + 6;
      const cx = o.x + o.w / 2;
      const h = o.h;
      ctx.fillStyle = "#B98A5C";
      ctx.beginPath();
      ctx.ellipse(cx, gy - h * 0.45, o.w * 0.48, h * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      // tail curled over the back
      ctx.strokeStyle = "#B98A5C";
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(o.x + o.w * 0.12, gy - h * 0.5);
      ctx.quadraticCurveTo(o.x - 4, gy - h * 0.95, o.x + o.w * 0.2, gy - h * 0.92);
      ctx.stroke();
      // head at the front, ear flopped down
      const hx = o.x + o.w * 0.72;
      const hy = gy - h * 0.62;
      ctx.fillStyle = "#C79A6B";
      ctx.beginPath();
      ctx.arc(hx, hy, h * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8F6238";
      ctx.beginPath();
      ctx.ellipse(hx - h * 0.2, hy + h * 0.05, h * 0.13, h * 0.26, 0.25, 0, Math.PI * 2);
      ctx.fill();
      // muzzle, nose, closed eye
      ctx.fillStyle = "#E9CBA5";
      ctx.beginPath();
      ctx.ellipse(hx + h * 0.16, hy + h * 0.1, h * 0.17, h * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3A2718";
      ctx.beginPath();
      ctx.arc(hx + h * 0.3, hy + h * 0.06, h * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3A2718";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx + h * 0.05, hy - h * 0.06, h * 0.08, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
      // snoring
      ctx.fillStyle = "rgba(58,39,24,0.55)";
      ctx.font = "700 11px Figtree, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("z", hx + h * 0.3, hy - h * 0.5);
      ctx.font = "700 8px Figtree, system-ui, sans-serif";
      ctx.fillText("z", hx + h * 0.42, hy - h * 0.72);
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

function drawSun(ctx: CanvasRenderingContext2D, sun: NonNullable<RunScene["sun"]>) {
  const cx = WORLD_W - 200;
  const glow = ctx.createRadialGradient(cx, 74, 10, cx, 74, 96);
  glow.addColorStop(0, `rgba(${sun.glow},0.95)`);
  glow.addColorStop(0.35, `rgba(${sun.glow},0.55)`);
  glow.addColorStop(1, `rgba(${sun.glow},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 110, -20, 220, 190);
  ctx.fillStyle = sun.color;
  ctx.beginPath();
  ctx.arc(cx, 74, 28, 0, Math.PI * 2);
  ctx.fill();
}

// peak x-offsets and heights for one repeating range; the range tiles by span
const FAR_PEAKS = [
  [0, 120], [70, 168], [150, 132], [230, 190], [310, 150], [380, 176], [450, 128], [530, 196],
  [610, 146], [690, 184], [770, 138], [850, 162], [930, 130], [1010, 188], [1090, 144],
  [1170, 172], [1250, 126], [1330, 194], [1410, 150],
] as const;
const NEAR_HILLS = [
  [0, 70], [110, 104], [230, 82], [340, 118], [470, 90], [580, 112], [700, 78], [820, 108],
  [930, 84], [1050, 114], [1170, 88], [1290, 110], [1400, 80],
] as const;

function drawMountains(ctx: CanvasRenderingContext2D, distance: number, scene: RunScene) {
  const horizon = WORLD_H - GROUND_H + 4;
  const span = 1480;
  // far range: cool, hazy, snow-capped
  const farScroll = (distance * 0.06) % span;
  ctx.fillStyle = scene.farMountain;
  ctx.beginPath();
  ctx.moveTo(-100, horizon);
  for (let rep = -1; rep <= 1; rep++) {
    for (const [px, ph] of FAR_PEAKS) {
      ctx.lineTo(px + rep * span - farScroll, horizon - ph);
    }
  }
  ctx.lineTo(WORLD_W + 100, horizon);
  ctx.closePath();
  ctx.fill();
  // snow caps on the taller peaks
  ctx.fillStyle = scene.snowcap ?? "transparent";
  for (let rep = -1; rep <= (scene.snowcap ? 1 : -2); rep++) {
    FAR_PEAKS.forEach(([px, ph], i) => {
      if (ph < 160) return;
      const prev = FAR_PEAKS[(i + FAR_PEAKS.length - 1) % FAR_PEAKS.length];
      const next = FAR_PEAKS[(i + 1) % FAR_PEAKS.length];
      const x = px + rep * span - farScroll;
      const top = horizon - ph;
      const capH = 30;
      // slope of each side, so the cap follows the mountain's silhouette
      const lx = (capH / (ph - prev[1])) * (px - prev[0]) || 30;
      const rx = (capH / (ph - next[1])) * (next[0] - px) || 30;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + Math.min(rx, 46), top + capH);
      ctx.lineTo(x + Math.min(rx, 46) * 0.55, top + capH - 8);
      ctx.lineTo(x, top + capH - 2);
      ctx.lineTo(x - Math.min(lx, 46) * 0.5, top + capH - 9);
      ctx.lineTo(x - Math.min(lx, 46), top + capH);
      ctx.closePath();
      ctx.fill();
    });
  }
  // near hills: deeper, greener, no snow
  const nearScroll = (distance * 0.14) % span;
  ctx.fillStyle = scene.nearHill;
  ctx.beginPath();
  ctx.moveTo(-100, horizon + 10);
  for (let rep = -1; rep <= 1; rep++) {
    NEAR_HILLS.forEach(([px, ph], i) => {
      const x = px + rep * span - nearScroll;
      const y = horizon - ph;
      const [nx, nh] = NEAR_HILLS[(i + 1) % NEAR_HILLS.length];
      const x2 = (i + 1 === NEAR_HILLS.length ? span : nx) + rep * span - nearScroll;
      ctx.quadraticCurveTo(x + (x2 - x) * 0.5, y - 26, x2, horizon - nh);
    });
  }
  ctx.lineTo(WORLD_W + 100, horizon + 10);
  ctx.closePath();
  ctx.fill();
  // soft haze where the hills meet the horizon
  const haze = ctx.createLinearGradient(0, horizon - 40, 0, horizon + 4);
  haze.addColorStop(0, `rgba(${scene.haze},0)`);
  haze.addColorStop(1, `rgba(${scene.haze},0.85)`);
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon - 40, WORLD_W, 44);
}

function puff(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, 34 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 20 * s, y + 4 * s, 22 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 22 * s, y + 3 * s, 24 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 4 * s, y - 10 * s, 20 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 8 * s, y - 6 * s, 16 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawClouds(ctx: CanvasRenderingContext2D, time: number, cloud: NonNullable<RunScene["clouds"]>) {
  // back layer: small, slow, faint; front layer: bigger, quicker, brighter
  const layers = [
    { speed: 9, alpha: 0.55, scale: 0.7, ys: [48, 96, 70, 118, 58], count: 6, span: 1620 },
    { speed: 20, alpha: 0.85, scale: 1, ys: [62, 132, 40, 104], count: 5, span: 1700 },
  ];
  for (const l of layers) {
    ctx.fillStyle = `rgba(${cloud.color},${l.alpha * cloud.alpha})`;
    for (let i = 0; i < l.count; i++) {
      const x = ((i * (l.span / l.count) + 120 - time * l.speed) % l.span + l.span) % l.span - 100;
      puff(ctx, x, l.ys[i % l.ys.length], l.scale * (0.85 + (i % 2) * 0.3));
    }
  }
}

function drawBirds(ctx: CanvasRenderingContext2D, time: number) {
  ctx.strokeStyle = "rgba(58,39,24,0.7)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  // a loose V of four birds gliding left, each flapping on its own beat
  const flock = [
    [0, 0], [-26, 14], [-52, 26], [28, 16],
  ];
  const span = 1820;
  const lead = ((520 - time * 42) % span + span) % span - 200;
  flock.forEach(([dx, dy], i) => {
    const x = lead + dx;
    const y = 88 + dy + Math.sin(time * 1.3 + i) * 5;
    const flap = Math.sin(time * 9 + i * 1.7) * 5;
    const w = 9;
    ctx.beginPath();
    ctx.moveTo(x - w, y + flap);
    ctx.quadraticCurveTo(x - w * 0.5, y - 3, x, y);
    ctx.quadraticCurveTo(x + w * 0.5, y - 3, x + w, y + flap);
    ctx.stroke();
  });
}

/** Falling snow, slanting rain or wind-blown sand, deterministic per index. */
function drawWeather(ctx: CanvasRenderingContext2D, time: number, scene: RunScene) {
  if (scene.weather === "none") return;
  const wrap = (v: number, m: number) => ((v % m) + m) % m;
  if (scene.weather === "snow") {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 110; i++) {
      const speed = 28 + (i % 5) * 9;
      const x = wrap(i * 137 + Math.sin(time * 0.8 + i) * 18 - time * 12, WORLD_W + 20) - 10;
      const y = wrap(i * 91 + time * speed, WORLD_H + 10) - 5;
      ctx.beginPath();
      ctx.arc(x, y, 1.6 + (i % 3) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (scene.weather === "rain") {
    ctx.strokeStyle = "rgba(225,238,248,0.55)";
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 145; i++) {
      const x = wrap(i * 53 - time * 240, WORLD_W + 40) - 20;
      const y = wrap(i * 97 + time * 620, WORLD_H + 40) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 16);
    }
    ctx.stroke();
    // splashes at the ground line
    ctx.fillStyle = "rgba(225,238,248,0.45)";
    for (let i = 0; i < 19; i++) {
      const x = wrap(i * 71 - time * 300, WORLD_W);
      const p = wrap(time * 3 + i * 0.37, 1);
      ctx.beginPath();
      ctx.ellipse(x, WORLD_H - GROUND_H + 4, 3 + p * 6, 1.5 + p * 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  // sand: quick low streaks blown along the ground
  ctx.fillStyle = "rgba(255,236,190,0.55)";
  for (let i = 0; i < 64; i++) {
    const x = wrap(i * 113 - time * (220 + (i % 4) * 60), WORLD_W + 40) - 20;
    const y = WORLD_H - GROUND_H - 6 - ((i * 29) % 110) + Math.sin(time * 4 + i) * 4;
    ctx.beginPath();
    ctx.ellipse(x, y, 5 + (i % 3) * 2, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The woken dog: a startled hop first, then a full gallop with tongue out. */
function drawChaser(ctx: CanvasRenderingContext2D, dog: Chaser, time: number) {
  const gy = WORLD_H - GROUND_H + 6;
  const h = dog.h;
  const startled = dog.age < 0.45;
  const hop = startled ? Math.sin((dog.age / 0.45) * Math.PI) * 26 : 0;
  const gait = time * 14;
  const bob = startled ? 0 : Math.abs(Math.sin(gait)) * 4;
  const cx = dog.x + dog.w / 2;
  const base = gy - hop - bob;
  ctx.save();
  // legs: two pairs scissoring
  ctx.strokeStyle = "#A87A4E";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  const legs = startled ? [0.4, 0.4, -0.4, -0.4] : [Math.sin(gait), Math.sin(gait + Math.PI), Math.sin(gait + Math.PI), Math.sin(gait)];
  const hips = [dog.x + dog.w * 0.22, dog.x + dog.w * 0.32, dog.x + dog.w * 0.66, dog.x + dog.w * 0.76];
  legs.forEach((a, i) => {
    const hx = hips[i];
    const hy = base - h * 0.4;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.sin(a * 0.9) * h * 0.4, hy + Math.cos(a * 0.9) * h * 0.42);
    ctx.stroke();
  });
  // body and curled tail
  ctx.fillStyle = "#B98A5C";
  ctx.beginPath();
  ctx.ellipse(cx, base - h * 0.55, dog.w * 0.42, h * 0.32, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#B98A5C";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(dog.x + dog.w * 0.1, base - h * 0.6);
  ctx.quadraticCurveTo(dog.x - 6, base - h * 1.05 + Math.sin(gait * 0.5) * 4, dog.x + dog.w * 0.16, base - h * 1.0);
  ctx.stroke();
  // head up front, ear flying back, tongue out
  const hx = dog.x + dog.w * 0.82;
  const hy = base - h * 0.8;
  ctx.fillStyle = "#C79A6B";
  ctx.beginPath();
  ctx.arc(hx, hy, h * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#8F6238";
  ctx.beginPath();
  ctx.ellipse(hx - h * 0.28, hy - h * 0.1, h * 0.24, h * 0.12, startled ? -0.9 : -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#E9CBA5";
  ctx.beginPath();
  ctx.ellipse(hx + h * 0.2, hy + h * 0.08, h * 0.17, h * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3A2718";
  ctx.beginPath();
  ctx.arc(hx + h * 0.34, hy + h * 0.02, h * 0.06, 0, Math.PI * 2);
  ctx.fill();
  // wide-awake eye
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(hx + h * 0.08, hy - h * 0.08, h * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3A2718";
  ctx.beginPath();
  ctx.arc(hx + h * 0.1, hy - h * 0.08, h * 0.05, 0, Math.PI * 2);
  ctx.fill();
  if (!startled) {
    ctx.fillStyle = "#F07C8A";
    ctx.beginPath();
    ctx.ellipse(hx + h * 0.28, hy + h * 0.24 + Math.sin(gait) * 1.5, h * 0.06, h * 0.11, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // startled "!" then puffs of dust behind a sprinting dog
  if (startled) {
    ctx.fillStyle = "#D9503B";
    ctx.font = "800 22px Figtree, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("!", hx, hy - h * 0.6);
  } else {
    ctx.fillStyle = "rgba(255,250,240,0.45)";
    for (let i = 0; i < 3; i++) {
      const p = ((time * 3 + i * 0.33) % 1);
      ctx.beginPath();
      ctx.ellipse(dog.x - p * 26, gy - 4 - p * 6, 4 + p * 6, 3 + p * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawScene(
  ctx: CanvasRenderingContext2D,
  state: RunnerState,
  parts: FoxParts,
  scene: RunScene,
  time: number,
  dust: Dust[],
) {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, scene.sky[0]);
  sky.addColorStop(1, scene.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // sun, far and near mountain ranges, cloud layers and (some days) birds
  if (scene.sun) drawSun(ctx, scene.sun);
  drawMountains(ctx, state.distance, scene);
  if (scene.clouds) drawClouds(ctx, time, scene.clouds);
  if (scene.birds) drawBirds(ctx, time);

  // rolling hill behind the ground
  ctx.fillStyle = scene.rollingHill;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.ellipse(WORLD_W * 0.28, WORLD_H - GROUND_H + 24, 340, 74, 0, Math.PI, 0);
  ctx.ellipse(WORLD_W * 0.72, WORLD_H - GROUND_H + 30, 400, 94, 0, Math.PI, 0);
  ctx.fill();
  ctx.globalAlpha = 1;

  // ground
  ctx.fillStyle = scene.ground;
  ctx.fillRect(0, WORLD_H - GROUND_H, WORLD_W, GROUND_H);
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.fillRect(0, WORLD_H - GROUND_H, WORLD_W, 5);

  // parallax treeline behind the ground (scrolls at a third of the speed)
  drawTreeline(ctx, state.distance, scene);

  // obstacles
  for (const o of state.obstacles) drawObstacle(ctx, o);
  for (const dog of state.chasers) drawChaser(ctx, dog, time);

  // dust puffs kicked up by the run (drawn behind the fox)
  for (const p of dust) {
    const fade = 1 - p.life / p.maxLife;
    ctx.fillStyle = `rgba(${scene.dust}, ${0.5 * fade})`;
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

  drawWeather(ctx, time, scene);

  // score (white halo keeps it readable on every scene)
  ctx.font = "800 26px Figtree, system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.strokeText(`${score(state)} m`, WORLD_W - 20, 40);
  ctx.fillStyle = "rgba(58,39,24,0.95)";
  ctx.fillText(`${score(state)} m`, WORLD_W - 20, 40);
}

export function RunnerGame({
  parts,
  record,
  onExit,
  onScore,
}: {
  parts: FoxParts;
  /** This fox's own best run; when given, it replaces the global best. */
  record?: number;
  onExit: () => void;
  onScore?: (score: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<RunnerState>(createRunnerState());
  const [status, setStatus] = useState<RunnerStatus>("ready");
  const [finalScore, setFinalScore] = useState(0);
  const [best, setBest] = useState(() => record ?? loadBest());
  const statusRef = useRef(status);
  const perFox = record !== undefined;
  const [sceneId, setSceneId] = useState(loadSceneId);
  const sceneRef = useRef(findRunScene(sceneId));
  useEffect(() => {
    sceneRef.current = findRunScene(sceneId);
    saveSceneId(sceneId);
  }, [sceneId]);
  const onScoreRef = useRef(onScore);
  useEffect(() => {
    onScoreRef.current = onScore;
  }, [onScore]);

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
      if (next.chasers.length > prev.chasers.length) sfx.bark();
      else if (next.chasers.some((c, i) => Math.floor(c.age / 1.4) !== Math.floor((prev.chasers[i]?.age ?? c.age) / 1.4))) {
        sfx.bark();
      }
      if (prev.status !== next.status && next.status === "gameover") {
        sfx.hit();
        music.stop();
        const s = score(next);
        setFinalScore(s);
        onScoreRef.current?.(s);
        setBest((b) => {
          const nb = Math.max(b, s);
          if (nb !== b && !perFox) saveBest(nb);
          return nb;
        });
        setStatus("gameover");
        statusRef.current = "gameover";
      }
      drawScene(ctx, next, parts, sceneRef.current, now / 1000, dust);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      music.stop();
    };
  }, [parts, perFox]);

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

  /** Leaving mid-run still counts the distance toward the fox's record. */
  function exit() {
    if (statusRef.current === "running") {
      const s = score(stateRef.current);
      onScoreRef.current?.(s);
      if (!perFox) saveBest(Math.max(best, s));
    }
    onExit();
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
        <button type="button" className="back-btn" onClick={exit}>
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
            <div className="scene-picker" role="radiogroup" aria-label="Where to run">
              {RUN_SCENES.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  role="radio"
                  aria-checked={sc.id === sceneId}
                  className={`scene-chip${sc.id === sceneId ? " selected" : ""}`}
                  onClick={() => setSceneId(sc.id)}
                >
                  <span aria-hidden>{sc.emoji}</span> {sc.label}
                </button>
              ))}
            </div>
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

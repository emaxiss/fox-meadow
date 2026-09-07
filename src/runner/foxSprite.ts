// Side-view canvas fox for the runner, drawn from the builder's parts config
// and posed by foxPose. Faces +x with its feet on the origin.

import {
  type FoxParts,
  findFurColor,
  findBellyColor,
  findEyeColor,
  findTailColor,
  findEarColor,
  findPawColor,
  findBlushColor,
} from "../parts/parts";
import { ACCESSORY_ART } from "../parts/accessoryArt";
import type { FoxPose } from "./pose";

const INK = "#3A2718";

interface Palette {
  main: string;
  shade: string;
  belly: string;
  eye: string;
  tail: string;
  ear: string;
  earShade: string;
  paw: string;
  blush: string;
  /** main/paw pushed into shadow for the far-side legs */
  farMain: string;
  farPaw: string;
}

function darken(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * (1 - amount));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `rgb(${r},${g},${b})`;
}

export function paletteFor(parts: FoxParts): Palette {
  const fur = findFurColor(parts.furColor);
  const ear = findEarColor(parts);
  const paw = findPawColor(parts);
  return {
    main: fur.main,
    shade: fur.shade,
    belly: findBellyColor(parts.bellyColor).color,
    eye: findEyeColor(parts.eyeColor).color,
    tail: findTailColor(parts).main,
    ear: ear.main,
    earShade: ear.shade,
    paw,
    blush: findBlushColor(parts.blushColor),
    farMain: darken(fur.main, 0.22),
    farPaw: darken(paw, 0.2),
  };
}

interface Leg {
  hipX: number;
  hipY: number;
  thigh: number;
  shin: number;
  width: number;
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  leg: Leg,
  angle: number,
  fold: number,
  fur: string,
  paw: string,
  socks: boolean,
) {
  const kneeX = leg.hipX + Math.sin(angle) * leg.thigh;
  const kneeY = leg.hipY + Math.cos(angle) * leg.thigh;
  // the lower leg folds back under the body as the leg lifts
  const shinAngle = angle - fold * 1.2;
  const pawX = kneeX + Math.sin(shinAngle) * leg.shin;
  const pawY = kneeY + Math.cos(shinAngle) * leg.shin;

  ctx.strokeStyle = fur;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = leg.width;
  ctx.beginPath();
  ctx.moveTo(leg.hipX, leg.hipY);
  ctx.lineTo(kneeX, kneeY);
  ctx.lineWidth = leg.width * 0.85;
  ctx.lineTo(pawX, pawY);
  ctx.stroke();

  // sock + paw
  ctx.strokeStyle = paw;
  ctx.lineWidth = leg.width * 0.85;
  ctx.beginPath();
  ctx.moveTo(kneeX + (pawX - kneeX) * (socks ? 0.35 : 0.6), kneeY + (pawY - kneeY) * (socks ? 0.35 : 0.6));
  ctx.lineTo(pawX, pawY);
  ctx.stroke();
  ctx.fillStyle = paw;
  ctx.beginPath();
  ctx.ellipse(pawX + 2.5, pawY - 2, socks ? 9 : 7.5, socks ? 6.5 : 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTail(ctx: CanvasRenderingContext2D, p: Palette, style: string, rootX: number, rootY: number, lift: number) {
  const a = 0.45 + lift; // angle above the backward horizontal
  const len = style === "stub" ? 18 : style === "thin" ? 40 : 46;
  const width = style === "stub" ? 20 : style === "thin" ? 10 : style === "curl" ? 16 : 22;
  const tipX = rootX - Math.cos(a) * len;
  const tipY = rootY - Math.sin(a) * len;
  // sag in the middle, or curl up at the end
  const cx = style === "curl" ? rootX - len * 0.9 : rootX - Math.cos(a) * len * 0.5;
  const cy = style === "curl" ? rootY + 14 : rootY - Math.sin(a) * len * 0.5 + 10;
  const endX = style === "curl" ? tipX + 12 : tipX;
  const endY = style === "curl" ? tipY - 22 : tipY;

  const stroke = (color: string, w: number, from: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = "round";
    ctx.beginPath();
    // point on the quadratic at t=from
    const t = from;
    const sx = (1 - t) * (1 - t) * rootX + 2 * (1 - t) * t * cx + t * t * endX;
    const sy = (1 - t) * (1 - t) * rootY + 2 * (1 - t) * t * cy + t * t * endY;
    ctx.moveTo(sx, sy);
    // remaining curve, re-parameterised: split the quadratic at t
    const mx = (1 - t) * cx + t * endX;
    const my = (1 - t) * cy + t * endY;
    ctx.quadraticCurveTo(mx, my, endX, endY);
    ctx.stroke();
  };
  stroke(p.tail, width, 0);
  if (style !== "stub") stroke(p.belly, width * 0.82, 0.62);
}

function drawEar(ctx: CanvasRenderingContext2D, p: Palette, style: string, x: number, y: number, lag: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.35 + lag);
  const h = style === "big" ? 30 : style === "folded" ? 14 : style === "round" ? 18 : 23;
  const w = style === "big" ? 15 : 12;
  ctx.fillStyle = p.ear;
  ctx.beginPath();
  if (style === "round") {
    ctx.ellipse(0, -h * 0.5, w * 0.8, h * 0.55, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(-w * 0.55, 0);
    ctx.quadraticCurveTo(-w * 0.4, -h * 0.8, 0, -h);
    ctx.quadraticCurveTo(w * 0.4, -h * 0.8, w * 0.55, 0);
    ctx.closePath();
  }
  ctx.fill();
  // dark tip + cream inner
  if (style !== "round" && style !== "folded") {
    ctx.fillStyle = p.earShade;
    ctx.beginPath();
    ctx.moveTo(-w * 0.22, -h * 0.68);
    ctx.quadraticCurveTo(0, -h * 1.02, w * 0.22, -h * 0.68);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = p.belly;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  if (style === "round") ctx.ellipse(0, -h * 0.5, w * 0.4, h * 0.3, 0, 0, Math.PI * 2);
  else {
    ctx.moveTo(-w * 0.25, -h * 0.12);
    ctx.quadraticCurveTo(0, -h * 0.72, w * 0.25, -h * 0.12);
    ctx.closePath();
  }
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawEye(ctx: CanvasRenderingContext2D, p: Palette, style: string, x: number, y: number) {
  if (style === "happy" || style === "wink") {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(x, y + 2, 6.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    return;
  }
  const r = style === "surprised" ? 1.25 : 1;
  const shineR = style === "sparkle" ? 1.6 : 1;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.ellipse(x, y, 7.5 * r, 8.5 * r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.eye;
  ctx.beginPath();
  ctx.arc(x + 1, y + 0.5, 5.2 * r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x + 1.5, y + 1, (style === "surprised" ? 2 : 3) * r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(x - 0.5, y - 2, 1.7 * r * shineR, 0, Math.PI * 2);
  if (style === "sparkle") ctx.arc(x + 3, y + 3, 1.3, 0, Math.PI * 2);
  ctx.fill();
  if (style === "sleepy") {
    ctx.fillStyle = p.main;
    ctx.beginPath();
    ctx.ellipse(x, y - 6.5 * r, 8.5 * r, 6 * r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (style === "angry" || style === "sad") {
    // slanted upper lid: angry drops the inner (forward) corner, sad the outer
    const slant = style === "angry" ? 1 : -1;
    ctx.fillStyle = p.main;
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 12);
    ctx.lineTo(x + 10, y - 12);
    ctx.lineTo(x + 10, y - 3 - slant * 3);
    ctx.lineTo(x - 10, y - 3 + slant * 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 3 + slant * 3);
    ctx.lineTo(x + 10, y - 3 - slant * 3);
    ctx.stroke();
  }
}

function drawNose(ctx: CanvasRenderingContext2D, style: string, x: number, y: number) {
  ctx.fillStyle = INK;
  ctx.beginPath();
  if (style === "triangle") {
    ctx.moveTo(x - 5, y - 4);
    ctx.lineTo(x + 5, y - 3);
    ctx.lineTo(x + 1, y + 4);
    ctx.closePath();
  } else if (style === "heart") {
    ctx.arc(x - 2.5, y - 1.5, 3.2, 0, Math.PI * 2);
    ctx.arc(x + 2.5, y - 1.5, 3.2, 0, Math.PI * 2);
    ctx.moveTo(x - 5.4, y - 0.5);
    ctx.lineTo(x + 5.4, y - 0.5);
    ctx.lineTo(x, y + 5);
    ctx.closePath();
  } else {
    const r = style === "big" ? 6.5 : 4.5;
    ctx.ellipse(x, y, r, r * 0.85, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.arc(x - 1.5, y - 1.5, 1.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawAccessory(ctx: CanvasRenderingContext2D, id: string, color: string, x: number, y: number, width: number, height = width) {
  const art = ACCESSORY_ART[id];
  if (!art) return;
  const palette = { ...findFurColor(color), trim: "#FFF0CB" };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 100, height / 100);
  for (const path of art) {
    ctx.fillStyle = palette[path.fill];
    ctx.fill(new Path2D(path.d));
  }
  ctx.restore();
}

/** Draw the fox with its feet at (0,0), facing +x. ~100px tall. */
export function drawFox(ctx: CanvasRenderingContext2D, parts: FoxParts, pose: FoxPose) {
  const p = paletteFor(parts);
  const long = parts.legs === "long";
  const socks = parts.legs === "socks";
  const thigh = long ? 23 : 17;
  const shin = long ? 19 : 15;
  const hipY = -(thigh + shin) + 4;
  const bodyY = hipY - 14;
  const bodyRx = parts.body === "chunky" ? 44 : parts.body === "tall" ? 34 : parts.body === "bean" ? 37 : 39;
  const bodyRy = parts.body === "chunky" ? 27 : parts.body === "tall" ? 29 : parts.body === "bean" ? 20 : 23;

  ctx.save();
  ctx.rotate(pose.rotation);
  ctx.scale(pose.scaleX, pose.scaleY);

  const back = { hipX: -22, hipY, thigh, shin, width: 13 };
  const front = { hipX: 22, hipY: hipY - 1, thigh, shin, width: 12 };

  drawTail(ctx, p, parts.tail, -bodyRx + 10, bodyY - 2, pose.tail);
  // far legs first, in shadow
  drawLeg(ctx, { ...back, hipX: back.hipX - 6, width: 11 }, pose.legs.br, pose.knees.br, p.farMain, p.farPaw, socks);
  drawLeg(ctx, { ...front, hipX: front.hipX - 6, width: 10.5 }, pose.legs.fr, pose.knees.fr, p.farMain, p.farPaw, socks);

  // body
  ctx.fillStyle = p.main;
  ctx.beginPath();
  ctx.ellipse(0, bodyY, bodyRx, bodyRy, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.belly;
  ctx.beginPath();
  ctx.ellipse(8, bodyY + bodyRy * 0.42, bodyRx * 0.62, bodyRy * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // near legs
  drawLeg(ctx, back, pose.legs.bl, pose.knees.bl, p.main, p.paw, socks);
  drawLeg(ctx, front, pose.legs.fl, pose.knees.fl, p.main, p.paw, socks);

  // chest floof
  if (parts.fur === "fluffy") {
    ctx.fillStyle = p.belly;
    ctx.beginPath();
    ctx.moveTo(bodyRx * 0.55, bodyY - bodyRy * 0.55);
    ctx.quadraticCurveTo(bodyRx * 1.05, bodyY - 2, bodyRx * 0.9, bodyY + bodyRy * 0.45);
    ctx.lineTo(bodyRx * 0.72, bodyY + bodyRy * 0.7);
    ctx.lineTo(bodyRx * 0.5, bodyY + bodyRy * 0.35);
    ctx.closePath();
    ctx.fill();
  }

  drawAccessory(ctx, parts.bodyAccessory, parts.accessoryColor, -23, bodyY - bodyRy - 19, 32, 35);
  drawAccessory(ctx, parts.neckwear, parts.accessoryColor, bodyRx * 0.52, bodyY - bodyRy * 0.5, 23);

  // head group pivots at the neck
  ctx.save();
  ctx.translate(bodyRx * 0.75, bodyY - bodyRy * 0.55);
  ctx.rotate(pose.head);
  const headRx = parts.head === "chubby" ? 25 : parts.head === "wedge" ? 24 : 22;
  const headRy = parts.head === "heart" ? 24 : parts.head === "wedge" ? 20 : 22;
  drawEar(ctx, p, parts.ears, 2, -headRy - 4, pose.ears);
  drawEar(ctx, p, parts.ears, 13, -headRy - 6, pose.ears * 0.8);
  ctx.fillStyle = p.main;
  ctx.beginPath();
  ctx.ellipse(10, -14, headRx, headRy, 0, 0, Math.PI * 2);
  ctx.fill();
  // cheek tuft
  if (parts.fur === "fluffy") {
    ctx.fillStyle = p.belly;
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.lineTo(-14, 2);
    ctx.lineTo(4, 4);
    ctx.closePath();
    ctx.fill();
  }
  // muzzle
  ctx.fillStyle = p.belly;
  ctx.beginPath();
  ctx.ellipse(26, -8, 17, 10.5, 0.1, 0, Math.PI * 2);
  ctx.fill();
  drawNose(ctx, parts.nose, 40, -12);
  // Every mouth option remains visible in the runner's side view.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (parts.mouth === "open") {
    ctx.fillStyle = "#3B1418";
    ctx.ellipse(31, -3, 6.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FF8E7E";
    ctx.beginPath(); ctx.ellipse(31, -0.5, 4, 1.8, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    if (parts.mouth === "cat") {
      ctx.moveTo(24, -4); ctx.quadraticCurveTo(27, 3, 31, -3); ctx.quadraticCurveTo(34, 3, 38, -5);
    } else if (parts.mouth === "frown") ctx.arc(31, 1, 6, Math.PI * 1.2, Math.PI * 1.8);
    else ctx.arc(31, -7, 6, Math.PI * 0.1, Math.PI * 0.7);
    ctx.stroke();
    if (parts.mouth === "tongue") {
      ctx.fillStyle = "#FF8E7E";
      ctx.beginPath(); ctx.ellipse(31, 0, 3.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // blush
  if (p.blush) {
    ctx.fillStyle = p.blush;
    ctx.strokeStyle = p.blush;
    ctx.globalAlpha = 0.7;
    const bx = 16;
    const by = -6;
    ctx.beginPath();
    switch (parts.blush) {
      case "oval":
        ctx.ellipse(bx, by, 3.4, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "wide":
        ctx.ellipse(bx, by, 6.4, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "heart":
        ctx.moveTo(bx, by + 4);
        ctx.bezierCurveTo(bx - 6, by - 1, bx - 4, by - 6, bx - 1.8, by - 3.6);
        ctx.lineTo(bx, by - 2);
        ctx.lineTo(bx + 1.8, by - 3.6);
        ctx.bezierCurveTo(bx + 4, by - 6, bx + 6, by - 1, bx, by + 4);
        ctx.fill();
        break;
      case "star":
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
          const r = i % 2 === 0 ? 5.4 : 2.4;
          const px = bx + Math.cos(a) * r;
          const py = by + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        break;
      case "stripes":
        ctx.lineWidth = 1.6;
        ctx.lineCap = "round";
        for (let i = 0; i < 3; i++) {
          ctx.moveTo(bx - 4, by + 2.6 - i * 2.6);
          ctx.lineTo(bx + 2.5, by - 0.4 - i * 2.6);
        }
        ctx.stroke();
        break;
      default:
        ctx.arc(bx, by, 4.4, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  drawEye(ctx, p, parts.eyes, 20, -21);
  // brow
  ctx.strokeStyle = p.shade;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(20, -27, 8, Math.PI * 1.2, Math.PI * 1.75);
  ctx.stroke();
  drawAccessory(ctx, parts.hat, parts.accessoryColor, -10, -14 - headRy - 29, 32);
  ctx.restore();

  ctx.restore();
}

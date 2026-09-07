import { AccessoryGraphic } from "./AccessoryIcon";
import type { JSX } from "react";
import {
  type FoxParts,
  findFurColor,
  findBellyColor,
  findEyeColor,
  findTailColor,
  findEarColor,
  findPawColor,
  findBlushColor,
} from "./parts";

/**
 * Procedural fox: every part is drawn SVG, composed from the parts config.
 * Shared coordinate system, viewBox 0 0 320 340; head centered at (160,118),
 * torso at (160,~245). Right-side shapes mirror left via scale(-1,1).
 */

const INK = "#3A2718";

interface Palette {
  main: string;
  shade: string;
  belly: string;
  eye: string;
  tail: string;
  tailShade: string;
  ear: string;
  earShade: string;
  paw: string;
}

function Mirror({ children }: { children: JSX.Element }) {
  return <g transform="translate(320,0) scale(-1,1)">{children}</g>;
}

/* ---------------- body ---------------- */

function Body({ shape, p }: { shape: string; p: Palette }) {
  switch (shape) {
    case "bean":
      return (
        <g>
          <path
            d="M160,172 C118,172 96,222 100,262 C104,298 216,298 220,262 C224,222 202,172 160,172 Z"
            fill={p.main}
          />
          <ellipse cx="160" cy="254" rx="38" ry="38" fill={p.belly} />
        </g>
      );
    case "chunky":
      return (
        <g>
          <ellipse cx="160" cy="244" rx="90" ry="62" fill={p.main} />
          <ellipse cx="160" cy="256" rx="48" ry="40" fill={p.belly} />
        </g>
      );
    case "tall":
      return (
        <g>
          <ellipse cx="160" cy="236" rx="56" ry="80" fill={p.main} />
          <ellipse cx="160" cy="254" rx="32" ry="48" fill={p.belly} />
        </g>
      );
    default: // round
      return (
        <g>
          <ellipse cx="160" cy="238" rx="74" ry="68" fill={p.main} />
          <ellipse cx="160" cy="252" rx="42" ry="44" fill={p.belly} />
        </g>
      );
  }
}

/* ---------------- tail ---------------- */

function Tail({ style, p }: { style: string; p: Palette }) {
  switch (style) {
    case "curl":
      return (
        <g>
          <path
            d="M214,286 C280,280 300,222 262,204 C236,192 228,224 252,228"
            fill="none"
            stroke={p.tail}
            strokeWidth="27"
            strokeLinecap="round"
          />
          <circle cx="252" cy="228" r="13" fill={p.belly} />
        </g>
      );
    case "thin":
      return (
        <g>
          <path
            d="M214,288 C272,278 292,232 274,190"
            fill="none"
            stroke={p.tail}
            strokeWidth="15"
            strokeLinecap="round"
          />
          <circle cx="274" cy="190" r="10" fill={p.belly} />
        </g>
      );
    case "stub":
      return (
        <g>
          <circle cx="222" cy="278" r="25" fill={p.tail} />
          <circle cx="228" cy="272" r="11" fill={p.belly} />
        </g>
      );
    default: // bushy
      return (
        <g>
          <path
            d="M204,304 C272,302 308,252 288,176 C296,164 296,164 288,158 C244,148 218,196 238,240 C230,268 214,284 198,288 Z"
            fill={p.tail}
          />
          <path
            d="M288,158 C304,214 300,262 268,290 C310,266 312,204 296,166 Z"
            fill={p.tailShade}
          />
          <ellipse cx="272" cy="178" rx="20" ry="22" fill={p.belly} />
        </g>
      );
  }
}

/* ---------------- legs ---------------- */

function Legs({ style, p }: { style: string; p: Palette }) {
  const paw = (x: number, y: number, w: number, h: number, r: number) => (
    <rect x={x} y={y} width={w} height={h} rx={r} fill={p.main} />
  );
  switch (style) {
    case "long":
      return (
        <g>
          {paw(122, 250, 26, 70, 13)}
          {paw(172, 250, 26, 70, 13)}
          <ellipse cx="135" cy="313" rx="9" ry="5" fill={p.paw} />
          <ellipse cx="185" cy="313" rx="9" ry="5" fill={p.paw} />
        </g>
      );
    case "socks":
      return (
        <g>
          {paw(116, 268, 34, 48, 16)}
          {paw(170, 268, 34, 48, 16)}
          <rect x="116" y="294" width="34" height="22" rx="11" fill={p.paw} />
          <rect x="170" y="294" width="34" height="22" rx="11" fill={p.paw} />
        </g>
      );
    default: // stubby
      return (
        <g>
          {paw(116, 270, 34, 46, 16)}
          {paw(170, 270, 34, 46, 16)}
          <ellipse cx="133" cy="309" rx="10" ry="5.5" fill={p.paw} />
          <ellipse cx="187" cy="309" rx="10" ry="5.5" fill={p.paw} />
        </g>
      );
  }
}

/* ---------------- head + ears ---------------- */

function Ears({ style, p }: { style: string; p: Palette }) {
  const left = (() => {
    switch (style) {
      case "big":
        return (
          <g>
            <path d="M88,94 L112,8 L154,62 Z" fill={p.ear} />
            <path d="M100,82 L113,30 L140,64 Z" fill={p.earShade} />
          </g>
        );
      case "round":
        return (
          <g>
            <circle cx="114" cy="52" r="27" fill={p.ear} />
            <circle cx="116" cy="55" r="14" fill={p.earShade} />
          </g>
        );
      case "folded":
        return (
          <g>
            <path d="M92,86 L122,28 L150,64 Z" fill={p.ear} />
            <path d="M122,28 L146,46 L122,56 Z" fill={p.earShade} />
          </g>
        );
      default: // pointy
        return (
          <g>
            <path d="M92,88 L116,24 L152,64 Z" fill={p.ear} />
            <path d="M103,78 L117,42 L138,64 Z" fill={p.earShade} />
          </g>
        );
    }
  })();
  return (
    <g>
      {left}
      <Mirror>{left}</Mirror>
    </g>
  );
}

function CheekTufts({ p }: { p: Palette }) {
  const left = (
    <g fill={p.main} stroke={p.main} strokeWidth="6" strokeLinejoin="round">
      <path d="M102,110 L78,120 L100,130 Z" />
      <path d="M100,128 L82,142 L104,144 Z" />
    </g>
  );
  return (
    <g>
      {left}
      <Mirror>{left}</Mirror>
    </g>
  );
}

function Head({ shape, p }: { shape: string; p: Palette }) {
  switch (shape) {
    case "wedge":
      return (
        <g>
          <ellipse cx="160" cy="114" rx="64" ry="56" fill={p.main} />
          <path d="M116,148 L160,184 L204,148 C190,166 130,166 116,148 Z" fill={p.main} />
        </g>
      );
    case "chubby":
      return <ellipse cx="160" cy="120" rx="73" ry="55" fill={p.main} />;
    case "heart":
      return (
        <g>
          <ellipse cx="160" cy="110" rx="68" ry="52" fill={p.main} />
          <path d="M112,142 L160,186 L208,142 C192,162 128,162 112,142 Z" fill={p.main} />
        </g>
      );
    default: // round
      return <circle cx="160" cy="118" r="62" fill={p.main} />;
  }
}

/* ---------------- face ---------------- */

function Eyes({ style, p }: { style: string; p: Palette }) {
  const cxL = 134;
  const cxR = 186;
  const cy = 110;
  // open eye with a fur-coloured lid across the top; `slant` > 0 lowers the
  // inner corner (angry), < 0 lowers the outer corner (sad)
  const lidded = (cx: number, mirror: number, slant: number, cover: number) => {
    const inner = cx + mirror * 11;
    const outer = cx - mirror * 11;
    const yInner = cy - 10 + cover + slant * 6;
    const yOuter = cy - 10 + cover - slant * 6;
    return (
      <g>
        <circle cx={cx} cy={cy} r="9" fill={p.eye} />
        <circle cx={cx - 3} cy={cy - 3} r="3" fill="#FFF" />
        <path d={`M${outer},${cy - 14} L${inner},${cy - 14} L${inner},${yInner} L${outer},${yOuter} Z`} fill={p.main} />
        <line x1={outer} y1={yOuter} x2={inner} y2={yInner} stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        <line
          x1={outer - mirror * 1}
          y1={yOuter - 9 + slant * 3}
          x2={inner}
          y2={yInner - 9 - slant * 5}
          stroke={p.shade}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </g>
    );
  };
  switch (style) {
    case "angry":
      return (
        <g>
          {lidded(cxL, 1, 1, 4)}
          {lidded(cxR, -1, 1, 4)}
        </g>
      );
    case "sad":
      return (
        <g>
          {lidded(cxL, 1, -1, 3)}
          {lidded(cxR, -1, -1, 3)}
        </g>
      );
    case "surprised":
      return (
        <g>
          <circle cx={cxL} cy={cy} r="12" fill="#FFF" />
          <circle cx={cxR} cy={cy} r="12" fill="#FFF" />
          <circle cx={cxL} cy={cy} r="7.5" fill={p.eye} />
          <circle cx={cxR} cy={cy} r="7.5" fill={p.eye} />
          <circle cx={cxL} cy={cy} r="3.2" fill={INK} />
          <circle cx={cxR} cy={cy} r="3.2" fill={INK} />
          <circle cx={cxL - 3} cy={cy - 3.5} r="2.2" fill="#FFF" />
          <circle cx={cxR - 3} cy={cy - 3.5} r="2.2" fill="#FFF" />
        </g>
      );
    case "wink":
      return (
        <g>
          <path
            d={`M${cxL - 10},${cy + 3} Q${cxL},${cy - 8} ${cxL + 10},${cy + 3}`}
            stroke={p.eye}
            strokeWidth="5.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx={cxR} cy={cy} r="9" fill={p.eye} />
          <circle cx={cxR - 3} cy={cy - 3} r="3" fill="#FFF" />
        </g>
      );
    case "happy":
      return (
        <g
          stroke={p.eye}
          strokeWidth="5.5"
          strokeLinecap="round"
          fill="none"
        >
          <path d={`M${cxL - 10},${cy + 3} Q${cxL},${cy - 8} ${cxL + 10},${cy + 3}`} />
          <path d={`M${cxR - 10},${cy + 3} Q${cxR},${cy - 8} ${cxR + 10},${cy + 3}`} />
        </g>
      );
    case "sparkle":
      return (
        <g>
          <circle cx={cxL} cy={cy} r="9" fill={p.eye} />
          <circle cx={cxR} cy={cy} r="9" fill={p.eye} />
          <circle cx={cxL - 3} cy={cy - 3} r="3.8" fill="#FFF" />
          <circle cx={cxR - 3} cy={cy - 3} r="3.8" fill="#FFF" />
          <circle cx={cxL + 3.5} cy={cy + 3.5} r="1.9" fill="#FFF" />
          <circle cx={cxR + 3.5} cy={cy + 3.5} r="1.9" fill="#FFF" />
        </g>
      );
    case "sleepy":
      return (
        <g>
          <path
            d={`M${cxL - 9},${cy} A9,9 0 0 0 ${cxL + 9},${cy} Z`}
            fill={p.eye}
          />
          <path
            d={`M${cxR - 9},${cy} A9,9 0 0 0 ${cxR + 9},${cy} Z`}
            fill={p.eye}
          />
          <g stroke={p.eye} strokeWidth="3.5" strokeLinecap="round">
            <line x1={cxL - 9} y1={cy - 1.5} x2={cxL + 9} y2={cy - 1.5} />
            <line x1={cxR - 9} y1={cy - 1.5} x2={cxR + 9} y2={cy - 1.5} />
          </g>
        </g>
      );
    default: // round
      return (
        <g>
          <circle cx={cxL} cy={cy} r="9" fill={p.eye} />
          <circle cx={cxR} cy={cy} r="9" fill={p.eye} />
          <circle cx={cxL - 3} cy={cy - 3} r="3" fill="#FFF" />
          <circle cx={cxR - 3} cy={cy - 3} r="3" fill="#FFF" />
        </g>
      );
  }
}

function Nose({ style }: { style: string }) {
  switch (style) {
    case "triangle":
      return (
        <path
          d="M151,131 L169,131 L160,143 Z"
          fill={INK}
          stroke={INK}
          strokeWidth="4"
          strokeLinejoin="round"
        />
      );
    case "heart":
      return (
        <g fill={INK}>
          <circle cx="155.5" cy="133" r="4.8" />
          <circle cx="164.5" cy="133" r="4.8" />
          <path d="M151,135 L169,135 L160,146 Z" />
        </g>
      );
    case "big":
      return <ellipse cx="160" cy="136" rx="10.5" ry="8" fill={INK} />;
    default: // button
      return <ellipse cx="160" cy="135" rx="7" ry="5.5" fill={INK} />;
  }
}

function Mouth({ style }: { style: string }) {
  switch (style) {
    case "open":
      return (
        <g>
          <path d="M144,149 Q160,175 176,149 Z" fill="#7C3A2D" />
          <path d="M152,160 Q160,168 168,160 L168,163 Q160,171 152,163 Z" fill="#FF8E7E" />
        </g>
      );
    case "tongue":
      return (
        <g>
          <path
            d="M148,149 Q160,161 172,149"
            fill="none"
            stroke={INK}
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path d="M154,155 Q160,169 166,155 Q160,159 154,155 Z" fill="#FF8E7E" />
          <ellipse cx="160" cy="160" rx="6.5" ry="6" fill="#FF8E7E" />
        </g>
      );
    case "cat":
      return (
        <path
          d="M146,150 Q153,158 160,150 Q167,158 174,150"
          fill="none"
          stroke={INK}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      );
    case "frown":
      return (
        <path
          d="M148,159 Q160,146 172,159"
          fill="none"
          stroke={INK}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      );
    default: // smile
      return (
        <path
          d="M148,149 Q160,162 172,149"
          fill="none"
          stroke={INK}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      );
  }
}

/* ---------------- chest floof ---------------- */

function ChestFloof({ p }: { p: Palette }) {
  return (
    <path
      d="M122,196 L136,178 L148,196 L160,176 L172,196 L184,178 L198,196 L198,216 Q160,232 122,216 Z"
      fill={p.belly}
    />
  );
}

/* ---------------- avatar ---------------- */

/** Zoomed viewBox focused on the head, used by face-module thumbnails. */
function Blush({ x, shape, color }: { x: number; shape: string; color: string }) {
  const y = 132;
  const common = { fill: color, opacity: 0.5 };
  switch (shape) {
    case "oval":
      return <ellipse cx={x} cy={y} rx={6.5} ry={10} {...common} />;
    case "wide":
      return <ellipse cx={x} cy={y} rx={13} ry={5} {...common} />;
    case "heart":
      return (
        <path
          d={`M${x},${y + 8} C${x - 11},${y - 1} ${x - 8},${y - 10} ${x - 3.5},${y - 7} L${x},${y - 4} L${x + 3.5},${y - 7} C${x + 8},${y - 10} ${x + 11},${y - 1} ${x},${y + 8} Z`}
          {...common}
        />
      );
    case "star": {
      const pts = Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 10 : 4.4;
        return `${(x + Math.cos(a) * r).toFixed(1)},${(y + Math.sin(a) * r).toFixed(1)}`;
      }).join(" ");
      return <polygon points={pts} {...common} />;
    }
    case "stripes":
      return (
        <g {...common} stroke={color} strokeWidth="3" strokeLinecap="round" opacity={0.5}>
          <line x1={x - 8} y1={y + 4} x2={x + 4} y2={y - 2} />
          <line x1={x - 7} y1={y + 9} x2={x + 5} y2={y + 3} />
          <line x1={x - 6} y1={y - 1} x2={x + 3} y2={y - 6} />
        </g>
      );
    default:
      return <circle cx={x} cy={y} r={9} {...common} />;
  }
}

export const FACE_VIEWBOX = "76 0 168 184";
export const FULL_VIEWBOX = "0 0 320 340";

export interface FoxAvatarProps {
  parts: FoxParts;
  viewBox?: string;
  /** Pop-animate parts when they change (main stage only). */
  animate?: boolean;
  className?: string;
}

export function FoxAvatar({
  parts,
  viewBox = FULL_VIEWBOX,
  animate = false,
  className,
}: FoxAvatarProps) {
  const fur = findFurColor(parts.furColor);
  const tail = findTailColor(parts);
  const ear = findEarColor(parts);
  const p: Palette = {
    main: fur.main,
    shade: fur.shade,
    belly: findBellyColor(parts.bellyColor).color,
    eye: findEyeColor(parts.eyeColor).color,
    tail: tail.main,
    tailShade: tail.shade,
    ear: ear.main,
    earShade: ear.shade,
    paw: findPawColor(parts),
  };
  const blush = findBlushColor(parts.blushColor);
  const fluffy = parts.fur === "fluffy";
  const pop = animate ? "part-pop" : undefined;

  return (
    <svg
      viewBox={viewBox}
      className={className}
      role="img"
      aria-label={parts.name ? `${parts.name} the fox` : "Your fox"}
    >
      <g key={`tail-${parts.tail}-${parts.tailColor}`} className={pop}>
        <Tail style={parts.tail} p={p} />
      </g>
      <g key={`body-${parts.body}`} className={pop}>
        <Body shape={parts.body} p={p} />
      </g>
      <g transform="translate(205 185) scale(.65)"><AccessoryGraphic id={parts.bodyAccessory} color={parts.accessoryColor} /></g>
      {fluffy && (
        <g key="floof" className={pop}>
          <ChestFloof p={p} />
        </g>
      )}
      <g key={`legs-${parts.legs}-${parts.pawColor}`} className={pop}>
        <Legs style={parts.legs} p={p} />
      </g>
      <g key={`ears-${parts.ears}-${parts.earColor}`} className={pop}>
        <Ears style={parts.ears} p={p} />
      </g>
      {fluffy && <CheekTufts p={p} />}
      <g key={`head-${parts.head}`} className={pop}>
        <Head shape={parts.head} p={p} />
      </g>
      <g transform="translate(124 -3) scale(.72 .6)"><AccessoryGraphic id={parts.hat} color={parts.accessoryColor} /></g>
      <g transform="translate(130 169) scale(.6)"><AccessoryGraphic id={parts.neckwear} color={parts.accessoryColor} /></g>
      {/* muzzle + blush sit on every head */}
      <ellipse cx="160" cy="143" rx="29" ry="19" fill={p.belly} />
      {blush && (
        <>
          <Blush x={118} shape={parts.blush} color={blush} />
          <Blush x={202} shape={parts.blush} color={blush} />
        </>
      )}
      <g key={`eyes-${parts.eyes}-${parts.eyeColor}`} className={pop}>
        <Eyes style={parts.eyes} p={p} />
      </g>
      <g key={`nose-${parts.nose}`} className={pop}>
        <Nose style={parts.nose} />
      </g>
      <g key={`mouth-${parts.mouth}`} className={pop}>
        <Mouth style={parts.mouth} />
      </g>
    </svg>
  );
}

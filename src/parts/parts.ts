/** Parts-based fox: every option is procedural SVG, no image assets. */

export interface PartOption {
  id: string;
  label: string;
}

export const BODY_SHAPES: PartOption[] = [
  { id: "round", label: "Round" },
  { id: "bean", label: "Bean" },
  { id: "chunky", label: "Chunky" },
  { id: "tall", label: "Tall" },
];

export const HEAD_SHAPES: PartOption[] = [
  { id: "round", label: "Round" },
  { id: "wedge", label: "Wedge" },
  { id: "chubby", label: "Chubby" },
  { id: "heart", label: "Heart" },
];

export const LEG_STYLES: PartOption[] = [
  { id: "stubby", label: "Stubby" },
  { id: "long", label: "Long" },
  { id: "socks", label: "Socks" },
];

export const TAIL_STYLES: PartOption[] = [
  { id: "bushy", label: "Bushy" },
  { id: "curl", label: "Curly" },
  { id: "thin", label: "Wispy" },
  { id: "stub", label: "Puff" },
];

export const FUR_STYLES: PartOption[] = [
  { id: "fluffy", label: "Fluffy" },
  { id: "smooth", label: "Smooth" },
];

export const EYE_STYLES: PartOption[] = [
  { id: "round", label: "Round" },
  { id: "happy", label: "Happy" },
  { id: "sparkle", label: "Sparkle" },
  { id: "sleepy", label: "Sleepy" },
  { id: "angry", label: "Angry" },
  { id: "sad", label: "Sad" },
  { id: "surprised", label: "Surprised" },
  { id: "wink", label: "Wink" },
];

export const EAR_STYLES: PartOption[] = [
  { id: "pointy", label: "Pointy" },
  { id: "big", label: "Big" },
  { id: "round", label: "Round" },
  { id: "folded", label: "Folded" },
];

export const MOUTH_STYLES: PartOption[] = [
  { id: "smile", label: "Smile" },
  { id: "open", label: "Laugh" },
  { id: "tongue", label: "Tongue" },
  { id: "cat", label: "Kitty" },
  { id: "frown", label: "Grumpy" },
];

export const NOSE_STYLES: PartOption[] = [
  { id: "button", label: "Button" },
  { id: "triangle", label: "Triangle" },
  { id: "heart", label: "Heart" },
  { id: "big", label: "Boop" },
];

export interface FurColor {
  id: string;
  label: string;
  /** main coat */
  main: string;
  /** darker shade: ear tips, paws, tail base accents */
  shade: string;
}

export const FUR_COLORS: FurColor[] = [
  { id: "classic", label: "Classic", main: "#F5781C", shade: "#5A3320" },
  { id: "rust", label: "Rust", main: "#C4511A", shade: "#4A1F0E" },
  { id: "golden", label: "Golden", main: "#F2B441", shade: "#7A4A14" },
  { id: "sunshine", label: "Sunshine", main: "#FFD23F", shade: "#9A6B00" },
  { id: "cherry", label: "Cherry", main: "#E25A48", shade: "#6E241C" },
  { id: "coral", label: "Coral", main: "#FF7F66", shade: "#8A2F22" },
  { id: "rose", label: "Rose", main: "#F27DA8", shade: "#7A2E4E" },
  { id: "berry", label: "Berry", main: "#9D6BD1", shade: "#4A2C6E" },
  { id: "midnight", label: "Midnight", main: "#3B4A8A", shade: "#1A2247" },
  { id: "ocean", label: "Ocean", main: "#4E9AD6", shade: "#1F4A70" },
  { id: "mint", label: "Mint", main: "#6FCDA8", shade: "#22664C" },
  { id: "lime", label: "Lime", main: "#A8D64A", shade: "#4E6E14" },
  { id: "slate", label: "Slate", main: "#8C93A8", shade: "#3E4457" },
  { id: "arctic", label: "Arctic", main: "#E7E1D6", shade: "#8E8274" },
];

/** "match" follows the main fur colour; anything else is a FUR_COLORS id. */
export const MATCH = "match";
export const ACCENT_COLORS: PartOption[] = [
  { id: MATCH, label: "Match fur" },
  ...FUR_COLORS.map((f) => ({ id: f.id, label: f.label })),
];

export const BLUSH_SHAPES: PartOption[] = [
  { id: "round", label: "Round" },
  { id: "oval", label: "Oval" },
  { id: "wide", label: "Wide" },
  { id: "heart", label: "Heart" },
  { id: "star", label: "Star" },
  { id: "stripes", label: "Stripes" },
];

export interface BlushColor {
  id: string;
  label: string;
  color: string;
}

export const BLUSH_COLORS: BlushColor[] = [
  { id: "peach", label: "Peach", color: "#F5806A" },
  { id: "rose", label: "Rose", color: "#F2789F" },
  { id: "berry", label: "Berry", color: "#D4508A" },
  { id: "coral", label: "Coral", color: "#FF9472" },
  { id: "plum", label: "Plum", color: "#B569C4" },
  { id: "sky", label: "Sky", color: "#7FB6E8" },
  { id: "mint", label: "Mint", color: "#79CBA8" },
  { id: "none", label: "None", color: "" },
];

export interface PawColor {
  id: string;
  label: string;
  color: string;
}

export const PAW_COLORS: PawColor[] = [
  { id: MATCH, label: "Match fur", color: "" },
  { id: "cocoa", label: "Cocoa", color: "#5A3320" },
  { id: "ink", label: "Ink", color: "#2A211C" },
  { id: "snow", label: "Snow", color: "#FFFFFF" },
  { id: "cream", label: "Cream", color: "#FBE8C8" },
  { id: "rust", label: "Rust", color: "#C4511A" },
  { id: "rose", label: "Rose", color: "#F27DA8" },
  { id: "midnight", label: "Midnight", color: "#1A2247" },
  { id: "mint", label: "Mint", color: "#22664C" },
  { id: "sunshine", label: "Sunshine", color: "#FFD23F" },
];

export interface BellyColor {
  id: string;
  label: string;
  color: string;
}

export const BELLY_COLORS: BellyColor[] = [
  { id: "cream", label: "Cream", color: "#FBE8C8" },
  { id: "snow", label: "Snow", color: "#FFFFFF" },
  { id: "peach", label: "Peach", color: "#FFD9BE" },
  { id: "smoke", label: "Smoke", color: "#E9E4EA" },
];

export interface EyeColor {
  id: string;
  label: string;
  color: string;
}

export const EYE_COLORS: EyeColor[] = [
  { id: "cocoa", label: "Cocoa", color: "#4A2E1A" },
  { id: "amber", label: "Amber", color: "#B4681B" },
  { id: "forest", label: "Forest", color: "#3E7A4A" },
  { id: "sky", label: "Sky", color: "#3D7FBF" },
  { id: "violet", label: "Violet", color: "#7B55B5" },
];

export interface FoxParts {
  hat: string;
  neckwear: string;
  bodyAccessory: string;
  accessoryColor: string;
  body: string;
  head: string;
  legs: string;
  tail: string;
  fur: string;
  eyes: string;
  ears: string;
  mouth: string;
  nose: string;
  furColor: string;
  bellyColor: string;
  eyeColor: string;
  tailColor: string;
  earColor: string;
  pawColor: string;
  blushColor: string;
  blush: string;
  name: string;
}

export type PartSlot = Exclude<keyof FoxParts, "name">;

/** Option list per slot — the single source of truth for validation + random. */
export const SLOT_OPTIONS: Record<PartSlot, PartOption[]> = {
  hat: [
    { id: "none", label: "None" },
    { id: "party", label: "Party hat" },
    { id: "tophat", label: "Top hat" },
    { id: "bow", label: "Head bow" },
  ],
  neckwear: [
    { id: "none", label: "None" },
    { id: "bowtie", label: "Bow tie" },
    { id: "bandana", label: "Bandana" },
  ],
  bodyAccessory: [
    { id: "none", label: "None" },
    { id: "backpack", label: "Backpack" },
  ],
  accessoryColor: FUR_COLORS,
  body: BODY_SHAPES,
  head: HEAD_SHAPES,
  legs: LEG_STYLES,
  tail: TAIL_STYLES,
  fur: FUR_STYLES,
  eyes: EYE_STYLES,
  ears: EAR_STYLES,
  mouth: MOUTH_STYLES,
  nose: NOSE_STYLES,
  furColor: FUR_COLORS,
  bellyColor: BELLY_COLORS,
  eyeColor: EYE_COLORS,
  tailColor: ACCENT_COLORS,
  earColor: ACCENT_COLORS,
  pawColor: PAW_COLORS,
  blushColor: BLUSH_COLORS,
  blush: BLUSH_SHAPES,
};

export const DEFAULT_PARTS: FoxParts = {
  hat: "none",
  neckwear: "none",
  bodyAccessory: "none",
  accessoryColor: "rose",
  body: "round",
  head: "wedge",
  legs: "stubby",
  tail: "bushy",
  fur: "fluffy",
  eyes: "round",
  ears: "pointy",
  mouth: "smile",
  nose: "button",
  furColor: "classic",
  bellyColor: "cream",
  eyeColor: "cocoa",
  tailColor: MATCH,
  earColor: MATCH,
  pawColor: MATCH,
  blushColor: "peach",
  blush: "round",
  name: "",
};

export function isValidOption(slot: PartSlot, id: string): boolean {
  return SLOT_OPTIONS[slot].some((o) => o.id === id);
}

export function sanitizeParts(raw: unknown): FoxParts {
  const p: FoxParts = { ...DEFAULT_PARTS };
  if (typeof raw !== "object" || raw === null) return p;
  const r = raw as Record<string, unknown>;
  for (const slot of Object.keys(SLOT_OPTIONS) as PartSlot[]) {
    const v = r[slot];
    if (typeof v === "string" && isValidOption(slot, v)) p[slot] = v;
  }
  if (typeof r.name === "string") p.name = r.name;
  return p;
}

export function randomParts(name: string): FoxParts {
  const p = { ...DEFAULT_PARTS, name };
  for (const slot of Object.keys(SLOT_OPTIONS) as PartSlot[]) {
    const opts = SLOT_OPTIONS[slot];
    p[slot] = opts[Math.floor(Math.random() * opts.length)].id;
  }
  return p;
}

export function findFurColor(id: string): FurColor {
  return FUR_COLORS.find((f) => f.id === id) ?? FUR_COLORS[0];
}

export function findBellyColor(id: string): BellyColor {
  return BELLY_COLORS.find((b) => b.id === id) ?? BELLY_COLORS[0];
}

export function findEyeColor(id: string): EyeColor {
  return EYE_COLORS.find((e) => e.id === id) ?? EYE_COLORS[0];
}

/** Tail fur: its own colour, or the main fur when set to "match". */
export function findTailColor(parts: Pick<FoxParts, "furColor" | "tailColor">): FurColor {
  return parts.tailColor === MATCH ? findFurColor(parts.furColor) : findFurColor(parts.tailColor);
}

/** Ear fur: its own colour, or the main fur when set to "match". */
export function findEarColor(parts: Pick<FoxParts, "furColor" | "earColor">): FurColor {
  return parts.earColor === MATCH ? findFurColor(parts.furColor) : findFurColor(parts.earColor);
}

/** Blush colour, or "" when the cheeks are bare. */
export function findBlushColor(id: string): string {
  return (BLUSH_COLORS.find((c) => c.id === id) ?? BLUSH_COLORS[0]).color;
}

/** Paw / sock colour: its own colour, or the fur's dark shade when set to "match". */
export function findPawColor(parts: Pick<FoxParts, "furColor" | "pawColor">): string {
  if (parts.pawColor === MATCH) return findFurColor(parts.furColor).shade;
  return (PAW_COLORS.find((c) => c.id === parts.pawColor) ?? PAW_COLORS[1]).color;
}

/** Builder page modules: shown as tabs, each lists its slots in order. */
export interface BuilderModule {
  id: string;
  label: string;
  slots: { slot: PartSlot; label: string }[];
}

export const MODULES: BuilderModule[] = [
  // Wearables use independent slots so a hat, neckwear and backpack can mix.
  {
    id: "body",
    label: "Body",
    slots: [
      { slot: "body", label: "Body shape" },
      { slot: "head", label: "Head shape" },
      { slot: "legs", label: "Legs" },
      { slot: "tail", label: "Tail" },
      { slot: "fur", label: "Fur" },
    ],
  },
  {
    id: "face",
    label: "Face",
    slots: [
      { slot: "eyes", label: "Eyes" },
      { slot: "ears", label: "Ears" },
      { slot: "mouth", label: "Mouth" },
      { slot: "nose", label: "Nose" },
      { slot: "blush", label: "Blush" },
    ],
  },
  {
    id: "accessories",
    label: "Accessories",
    slots: [
      { slot: "hat", label: "Hats & bows" },
      { slot: "neckwear", label: "Around the neck" },
      { slot: "bodyAccessory", label: "On the body" },
      { slot: "accessoryColor", label: "Accessory color" },
    ],
  },
  {
    id: "colors",
    label: "Colors",
    slots: [
      { slot: "furColor", label: "Fur color" },
      { slot: "bellyColor", label: "Belly color" },
      { slot: "eyeColor", label: "Eye color" },
      { slot: "tailColor", label: "Tail color" },
      { slot: "earColor", label: "Ear color" },
      { slot: "pawColor", label: "Paw color" },
      { slot: "blushColor", label: "Blush color" },
    ],
  },
];

export interface PartChip {
  label: string;
  value: string;
  /** css colour for a swatch dot, when the chip is a colour */
  swatch?: string;
}

function optionLabel(slot: PartSlot, id: string): string {
  return SLOT_OPTIONS[slot].find((o) => o.id === id)?.label ?? id;
}

/** Human-readable summary of a fox, grouped for the gallery cards. */
export function describeParts(parts: FoxParts): { body: PartChip[]; face: PartChip[]; colors: PartChip[]; accessories: PartChip[] } {
  const chip = (slot: PartSlot, label: string): PartChip => ({ label, value: optionLabel(slot, parts[slot]) });
  const fur = findFurColor(parts.furColor);
  const tail = findTailColor(parts);
  const ear = findEarColor(parts);
  const pawColor = findPawColor(parts);
  const accent = (id: string, resolved: FurColor): string =>
    id === MATCH ? `Match (${resolved.label})` : resolved.label;
  return {
    accessories: [chip("hat", "Hat"), chip("neckwear", "Neckwear"), chip("bodyAccessory", "Body accessory"),
      { label: "Accessory color", value: findFurColor(parts.accessoryColor).label, swatch: findFurColor(parts.accessoryColor).main }],
    body: [
      chip("body", "Body"),
      chip("head", "Head"),
      chip("legs", "Legs"),
      chip("tail", "Tail"),
      chip("fur", "Fur"),
    ],
    face: [chip("eyes", "Eyes"), chip("ears", "Ears"), chip("mouth", "Mouth"), chip("nose", "Nose"), chip("blush", "Blush")],
    colors: [
      { label: "Fur", value: fur.label, swatch: fur.main },
      { label: "Belly", value: findBellyColor(parts.bellyColor).label, swatch: findBellyColor(parts.bellyColor).color },
      { label: "Eyes", value: findEyeColor(parts.eyeColor).label, swatch: findEyeColor(parts.eyeColor).color },
      { label: "Tail", value: accent(parts.tailColor, tail), swatch: tail.main },
      { label: "Ears", value: accent(parts.earColor, ear), swatch: ear.main },
      {
        label: "Blush",
        value: optionLabel("blushColor", parts.blushColor),
        swatch: findBlushColor(parts.blushColor) || "transparent",
      },
      {
        label: "Paws",
        value: parts.pawColor === MATCH ? "Match (shade)" : optionLabel("pawColor", parts.pawColor),
        swatch: pawColor,
      },
    ],
  };
}

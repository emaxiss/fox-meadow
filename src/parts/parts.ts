export type SlotKind = "required" | "toggle" | "optional";

export interface Slot {
  id: SlotId;
  z: number;
  label: string;
  kind: SlotKind;
}

export type SlotId =
  | "tail"
  | "body"
  | "head"
  | "ears"
  | "eyes"
  | "blush"
  | "neckAccessory"
  | "bodyAccessory";

export interface Variant {
  id: string;
  label: string;
  src: string;
}

export const SLOTS: Slot[] = [
  { id: "tail", z: 0, label: "Tail", kind: "required" },
  { id: "body", z: 1, label: "Body", kind: "required" },
  // z:2 reserved for a future separate "legs" slot
  { id: "head", z: 3, label: "Head", kind: "required" },
  { id: "ears", z: 4, label: "Ears", kind: "required" },
  { id: "eyes", z: 5, label: "Eyes", kind: "required" },
  { id: "blush", z: 6, label: "Cheeks", kind: "toggle" },
  { id: "neckAccessory", z: 7, label: "Neck", kind: "optional" },
  { id: "bodyAccessory", z: 8, label: "Bag", kind: "optional" },
];

export const VARIANTS: Record<SlotId, Variant[]> = {
  tail: [{ id: "classic", label: "Classic", src: "/parts/tail/classic.png" }],
  body: [{ id: "classic", label: "Classic", src: "/parts/body/classic.png" }],
  head: [{ id: "classic", label: "Classic", src: "/parts/head/classic.png" }],
  ears: [{ id: "classic", label: "Classic", src: "/parts/ears/classic.png" }],
  eyes: [{ id: "classic", label: "Classic", src: "/parts/eyes/classic.png" }],
  blush: [{ id: "classic", label: "Blush", src: "/parts/blush/classic.png" }],
  neckAccessory: [{ id: "bandana", label: "Bandana", src: "/parts/neckAccessory/bandana.png" }],
  bodyAccessory: [{ id: "satchel", label: "Satchel", src: "/parts/bodyAccessory/satchel.png" }],
};

export interface FoxConfig {
  tail: string;
  body: string;
  head: string;
  ears: string;
  eyes: string;
  blush: boolean;
  neckAccessory: string | null;
  bodyAccessory: string | null;
  name: string;
}

export const DEFAULT_CONFIG: FoxConfig = {
  tail: "classic",
  body: "classic",
  head: "classic",
  ears: "classic",
  eyes: "classic",
  blush: true,
  neckAccessory: null,
  bodyAccessory: null,
  name: "",
};

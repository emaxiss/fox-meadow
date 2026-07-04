export interface Fox {
  id: string;
  label: string;
  src: string;
}

export const FOXES: Fox[] = [
  { id: "sunny", label: "Sunny", src: "/foxes/sunny.png" },
  { id: "scout", label: "Scout", src: "/foxes/scout.png" },
  { id: "blossom", label: "Blossom", src: "/foxes/blossom.png" },
  { id: "dreamer", label: "Dreamer", src: "/foxes/dreamer.png" },
  { id: "ranger", label: "Ranger", src: "/foxes/ranger.png" },
  { id: "blaze", label: "Blaze", src: "/foxes/blaze.png" },
];

export interface Fur {
  id: string;
  label: string;
  /** CSS filter applied to the fox image (palette swap). */
  filter: string;
  /** Swatch color shown in the fur picker. */
  swatch: string;
}

export const FURS: Fur[] = [
  { id: "classic", label: "Classic", filter: "none", swatch: "#E8772E" },
  { id: "golden", label: "Golden", filter: "hue-rotate(18deg) saturate(1.15) brightness(1.08)", swatch: "#E8A72E" },
  { id: "cherry", label: "Cherry", filter: "hue-rotate(-22deg) saturate(1.25)", swatch: "#D94A3D" },
  { id: "berry", label: "Berry", filter: "hue-rotate(230deg) saturate(0.9) brightness(1.02)", swatch: "#8A5AC2" },
  { id: "ocean", label: "Ocean", filter: "hue-rotate(175deg) saturate(0.85) brightness(1.04)", swatch: "#3D8FC2" },
  { id: "arctic", label: "Arctic", filter: "saturate(0.12) brightness(1.22)", swatch: "#D9D4CC" },
];

export interface Scene {
  id: string;
  label: string;
  /** Sky gradient stops, top to bottom. */
  sky: [string, string];
  /** Ground / hill color used by the stage and the runner. */
  ground: string;
}

export const SCENES: Scene[] = [
  { id: "meadow", label: "Meadow", sky: ["#BEE3F7", "#E9F6E3"], ground: "#8FC96A" },
  { id: "sunset", label: "Sunset", sky: ["#FFC875", "#FF9E7A"], ground: "#C97B54" },
  { id: "night", label: "Night", sky: ["#2B3163", "#5A4E8C"], ground: "#3E4A6B" },
  { id: "snow", label: "Snow", sky: ["#CFE6F5", "#F2F7FB"], ground: "#EAF2F8" },
];

export interface FoxConfig {
  foxId: string;
  furId: string;
  sceneId: string;
  name: string;
}

export const DEFAULT_CONFIG: FoxConfig = {
  foxId: FOXES[0].id,
  furId: FURS[0].id,
  sceneId: SCENES[0].id,
  name: "",
};

export function findFox(id: string): Fox | undefined {
  return FOXES.find((f) => f.id === id);
}

export function findFur(id: string): Fur | undefined {
  return FURS.find((f) => f.id === id);
}

export function findScene(id: string): Scene | undefined {
  return SCENES.find((s) => s.id === id);
}

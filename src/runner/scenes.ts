// Places to run. Each scene parametrises the painted backdrop and weather in
// RunnerGame; the choice is remembered between visits.

export type Treeline = "round" | "pine" | "cactus" | "none";
export type Weather = "none" | "snow" | "rain" | "sand";

export interface RunScene {
  id: string;
  label: string;
  emoji: string;
  sky: [string, string];
  sun: { color: string; glow: string } | null;
  farMountain: string;
  /** snow cap colour on the tall peaks, or null for bare peaks */
  snowcap: string | null;
  nearHill: string;
  haze: string;
  ground: string;
  rollingHill: string;
  treeline: Treeline;
  treeColor: string;
  trunkColor: string;
  clouds: { color: string; alpha: number } | null;
  birds: boolean;
  weather: Weather;
  /** "r,g,b" of the dust the paws kick up */
  dust: string;
}

export const RUN_SCENES: RunScene[] = [
  {
    id: "meadow",
    label: "Sunny mountains",
    emoji: "⛰️",
    sky: ["#BEE3F7", "#E9F6E3"],
    sun: { color: "#FFF1B8", glow: "255,236,170" },
    farMountain: "#A9B7D6",
    snowcap: "rgba(255,255,255,0.9)",
    nearHill: "#7FA07A",
    haze: "233,246,227",
    ground: "#8FC96A",
    rollingHill: "#8FC96A",
    treeline: "round",
    treeColor: "#8FC96A",
    trunkColor: "#8B6A4B",
    clouds: { color: "255,255,255", alpha: 1 },
    birds: true,
    weather: "none",
    dust: "255,250,240",
  },
  {
    id: "snow",
    label: "Snowy peaks",
    emoji: "❄️",
    sky: ["#C9DEF0", "#F1F6FB"],
    sun: { color: "#FFF9E6", glow: "255,250,230" },
    farMountain: "#B9C8DC",
    snowcap: "rgba(255,255,255,0.95)",
    nearHill: "#DCE7EE",
    haze: "240,245,250",
    ground: "#EEF3F7",
    rollingHill: "#E3ECF2",
    treeline: "pine",
    treeColor: "#4F7A5E",
    trunkColor: "#6B4E3A",
    clouds: { color: "255,255,255", alpha: 0.75 },
    birds: false,
    weather: "snow",
    dust: "255,255,255",
  },
  {
    id: "desert",
    label: "Desert",
    emoji: "🌵",
    sky: ["#FFC978", "#FFF0CC"],
    sun: { color: "#FFF6C2", glow: "255,214,120" },
    farMountain: "#C97B54",
    snowcap: null,
    nearHill: "#E4A86A",
    haze: "250,222,170",
    ground: "#EFC784",
    rollingHill: "#E3B36F",
    treeline: "cactus",
    treeColor: "#5FA65A",
    trunkColor: "#4C8A48",
    clouds: { color: "255,255,255", alpha: 0.35 },
    birds: true,
    weather: "sand",
    dust: "241,217,166",
  },
  {
    id: "rain",
    label: "Rainy valley",
    emoji: "🌧️",
    sky: ["#7C8FA6", "#B9C6D1"],
    sun: null,
    farMountain: "#6E7C90",
    snowcap: null,
    nearHill: "#5F7F6A",
    haze: "176,188,196",
    ground: "#6FA35C",
    rollingHill: "#628F53",
    treeline: "round",
    treeColor: "#4F7A4A",
    trunkColor: "#5A4636",
    clouds: { color: "214,221,227", alpha: 0.95 },
    birds: false,
    weather: "rain",
    dust: "200,211,218",
  },
];

export const SCENE_KEY = "create-your-own-fox:scene";

export function findRunScene(id: string): RunScene {
  return RUN_SCENES.find((s) => s.id === id) ?? RUN_SCENES[0];
}

export function loadSceneId(): string {
  try {
    const id = localStorage.getItem(SCENE_KEY);
    return id && RUN_SCENES.some((s) => s.id === id) ? id : RUN_SCENES[0].id;
  } catch {
    return RUN_SCENES[0].id;
  }
}

export function saveSceneId(id: string) {
  try {
    localStorage.setItem(SCENE_KEY, id);
  } catch {
    // storage unavailable: ignore
  }
}

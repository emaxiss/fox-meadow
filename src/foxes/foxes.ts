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

export interface FoxConfig {
  foxId: string;
  name: string;
}

export const DEFAULT_CONFIG: FoxConfig = {
  foxId: FOXES[0].id,
  name: "",
};

export function findFox(id: string): Fox | undefined {
  return FOXES.find((f) => f.id === id);
}

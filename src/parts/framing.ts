import { headOffset } from "./bodyFit";
import type { FoxParts } from "./parts";

/** Conservative silhouette bounds include ears, hats and long legs. All stages
 * share these dimensions so a saved fox fits just as it does in the builder. */
export function foxFraming(parts: Pick<FoxParts, "body" | "head" | "legs" | "ears" | "hat">, view: "full" | "head", aspect = 1, fov = 36) {
  const unit = 2.9 / 0.99025;
  const offset = headOffset(parts).z;
  const headY = parts.head === "heart" ? 1.2 : 1;
  const earTop = parts.ears === "big" ? 1.09 : parts.ears === "round" ? 0.90 : parts.ears === "folded" ? 0.88 : 0.99;
  const hatTop = parts.hat === "party" ? 1.10 : parts.hat === "tophat" ? 1.02 : parts.hat === "bow" ? 0.89 : 0;
  const top = (0.654 + (Math.max(earTop, hatTop) - 0.654) * headY + offset) * unit;
  // the close-up keeps the chin and both ear tips in view with air around them
  const bottom = view === "head" ? (0.36 + offset) * unit : 0;
  const height = top - bottom;
  const width = view === "head" ? (parts.head === "chubby" || parts.head === "heart" ? 2.7 : 2.3) : 3.6;
  // The muzzle/ears sit in front of the target plane. Include their depth so
  // perspective does not consume the silhouette margin, especially in cards.
  const distance = Math.max(height, width / Math.max(aspect, 0.5)) / (2 * Math.tan(fov * Math.PI / 360)) * 1.12 + 0.9;
  const y = (top + bottom) / 2 - 1.45;
  return { position: [0, y + distance * 0.1, distance] as [number, number, number], target: [0, y, 0] as [number, number, number] };
}

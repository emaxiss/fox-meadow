/** Shared silhouettes for picker icons, SVG thumbnails and the canvas runner.
 * Coordinates are 0..100; the bottom centre is the attachment point. */
export interface AccessoryPath { d: string; fill: "main" | "shade" | "trim" }
const bow: AccessoryPath[] = [
  { d: "M48 48 Q12 20 10 38 L10 76 Q16 90 48 65 M52 48 Q88 20 90 38 L90 76 Q84 90 52 65", fill: "main" },
  { d: "M43 43 Q50 39 57 43 L59 70 Q50 77 41 70 Z", fill: "shade" },
];
export const ACCESSORY_ART: Record<string, AccessoryPath[]> = {
  party: [
    { d: "M18 92 L50 12 L82 92 Q50 100 18 92", fill: "main" },
    { d: "M29 65 L35 50 L69 61 L75 77 Z", fill: "trim" },
    { d: "M58 12 A8 8 0 1 1 42 12 A8 8 0 1 1 58 12", fill: "trim" },
  ],
  tophat: [
    { d: "M25 82 L22 20 Q50 12 78 20 L75 82 Z M7 82 Q50 71 93 82 L93 92 Q50 103 7 92 Z", fill: "main" },
    { d: "M24 62 Q50 68 76 62 L75 78 Q50 85 25 78 Z", fill: "trim" },
  ],
  bow,
  bowtie: bow,
  bandana: [
    { d: "M8 22 Q50 34 92 22 L50 95 Z", fill: "main" },
    { d: "M8 22 Q50 34 92 22 L86 36 Q50 47 14 36 Z", fill: "shade" },
    { d: "M50 55 L54 63 L63 64 L56 70 L58 79 L50 74 L42 79 L44 70 L37 64 L46 63 Z", fill: "trim" },
  ],
  backpack: [
    { d: "M34 24 L34 15 Q50 1 66 15 L66 24 L58 24 L58 19 Q50 11 42 19 L42 24 Z", fill: "shade" },
    { d: "M18 40 Q18 20 38 20 L62 20 Q82 20 82 40 L82 88 Q82 97 72 97 L28 97 Q18 97 18 88 Z", fill: "main" },
    { d: "M18 40 L82 40 L77 57 Q50 68 23 57 Z M30 73 L70 73 L70 89 L30 89 Z", fill: "shade" },
    { d: "M45 49 L55 49 L55 63 L45 63 Z", fill: "trim" },
  ],
};

import { useState } from "react";
import type { FoxParts } from "../parts/parts";
import { MeadowGame } from "./MeadowGame";
import { type Biome, WORLD_NAMES } from "./world";

export function ExploreWorlds({ parts, onExit }: { parts: FoxParts; onExit: () => void }) {
  const [biome, setBiome] = useState<Biome | null>(null);
  if (biome) return <MeadowGame parts={parts} biome={biome} onExit={() => setBiome(null)} />;
  return <main className="world-picker">
    <button className="back-btn" onClick={onExit}>← Home</button>
    <p className="world-eyebrow">A little farther from home</p>
    <h1>Where shall we wander?</h1>
    <p className="world-intro">Two outdoor worlds and a cozy cabin to step inside. Treasures around every corner.</p>
    <div className="world-options">
      <button className="world-option world-meadow" onClick={() => setBiome("meadow")}>
        <span className="world-illustration" aria-hidden>🌳 🍄 🐻</span>
        <span className="world-number">01 · Woodland ramble</span>
        <strong>{WORLD_NAMES.meadow}</strong>
        <span>Follow the winding trail, wander the groves, and meet a sleepy bear and a roaming dog.</span>
        <span className="world-finds">Acorns · Berries · Mushrooms · Log cabin</span>
        <span className="world-enter">Explore the meadow →</span>
      </button>
      <button className="world-option world-snow" onClick={() => setBiome("snow")}>
        <span className="world-illustration" aria-hidden>🌲 ❄️ 🐻‍❄️</span>
        <span className="world-number">02 · A winter wander</span>
        <strong>{WORLD_NAMES.snow}</strong>
        <span>Discover snowy pines, sparkling crystals, and a polar bear napping beside the trail.</span>
        <span className="world-finds">Crystals · Berries · Acorns · Log cabin</span>
        <span className="world-enter">Explore the snow →</span>
      </button>
    </div>
    <p className="world-footnote">Give sleeping animals a little space. Run or jump onto a rock if they wake!</p>
  </main>;
}

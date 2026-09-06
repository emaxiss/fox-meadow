import { useState } from "react";
import { PartsBuilder } from "./builder/PartsBuilder";
import { FoxGallery } from "./builder/FoxGallery";
import { RunnerGame } from "./runner/RunnerGame";
import { MeadowGame } from "./world/MeadowGame";
import { usePartsStore } from "./state/partsStore";
import "./ui/styles.css";

/** Two games share one fox: the 2D runner and the 3D meadow to explore. */
type Screen = "builder" | "gallery" | "runner" | "meadow";

export default function App() {
  const [screen, setScreen] = useState<Screen>("builder");
  const parts = usePartsStore((s) => s.parts);
  const loadFox = usePartsStore((s) => s.loadFox);
  const newFox = usePartsStore((s) => s.newFox);
  const currentId = usePartsStore((s) => s.currentId);
  const current = usePartsStore((s) => s.saved.find((f) => f.id === s.currentId));
  const recordBest = usePartsStore((s) => s.recordBest);

  if (screen === "runner") {
    return (
      <RunnerGame
        parts={parts}
        record={current?.best}
        onScore={(score) => {
          if (currentId) recordBest(currentId, score);
        }}
        onExit={() => setScreen("builder")}
      />
    );
  }
  if (screen === "meadow") {
    return <MeadowGame parts={parts} onExit={() => setScreen("builder")} />;
  }
  if (screen === "gallery") {
    return (
      <FoxGallery
        onEdit={(id) => {
          loadFox(id);
          setScreen("builder");
        }}
        onPlay={(id) => {
          loadFox(id);
          setScreen("runner");
        }}
        onExplore={(id) => {
          loadFox(id);
          setScreen("meadow");
        }}
        onNew={() => {
          newFox();
          setScreen("builder");
        }}
        onBack={() => setScreen("builder")}
      />
    );
  }
  return (
    <PartsBuilder
      onPlay={() => setScreen("runner")}
      onExplore={() => setScreen("meadow")}
      onGallery={() => setScreen("gallery")}
    />
  );
}

import { useState } from "react";
import { PartsBuilder } from "./builder/PartsBuilder";
import { FoxGallery } from "./builder/FoxGallery";
import { RunnerGame } from "./runner/RunnerGame";
import { usePartsStore } from "./state/partsStore";
import "./ui/styles.css";

type Screen = "builder" | "gallery" | "runner";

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
        onNew={() => {
          newFox();
          setScreen("builder");
        }}
        onBack={() => setScreen("builder")}
      />
    );
  }
  return <PartsBuilder onPlay={() => setScreen("runner")} onGallery={() => setScreen("gallery")} />;
}

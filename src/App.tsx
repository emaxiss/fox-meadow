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

  if (screen === "runner") {
    return <RunnerGame parts={parts} onExit={() => setScreen("builder")} />;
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

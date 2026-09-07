import { useState } from "react";
import { Lobby } from "./lobby/Lobby";
import { Settings } from "./lobby/Settings";
import { PartsBuilder } from "./builder/PartsBuilder";
import { FoxGallery } from "./builder/FoxGallery";
import { RunnerGame } from "./runner/RunnerGame";
import { ExploreWorlds } from "./world/ExploreWorlds";
import { usePartsStore } from "./state/partsStore";
import "./ui/styles.css";

/** The lobby is home; two games, the builder, the collection and settings all return to it. */
type Screen = "lobby" | "builder" | "gallery" | "runner" | "meadow" | "settings";

export default function App() {
  const [screen, setScreen] = useState<Screen>("lobby");
  const parts = usePartsStore((s) => s.parts);
  const loadFox = usePartsStore((s) => s.loadFox);
  const newFox = usePartsStore((s) => s.newFox);
  const currentId = usePartsStore((s) => s.currentId);
  const current = usePartsStore((s) => s.saved.find((f) => f.id === s.currentId));
  const recordBest = usePartsStore((s) => s.recordBest);
  const saveDraft = usePartsStore((s) => s.saveDraft);

  const home = () => setScreen("lobby");

  if (screen === "runner") {
    return (
      <RunnerGame
        parts={parts}
        record={current?.best}
        onScore={(score) => {
          if (currentId) recordBest(currentId, score);
        }}
        onExit={home}
      />
    );
  }
  if (screen === "meadow") {
    return <ExploreWorlds parts={parts} onExit={home} />;
  }
  if (screen === "settings") {
    return <Settings onBack={home} />;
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
        onBack={home}
      />
    );
  }
  if (screen === "builder") {
    return (
      <PartsBuilder
        onPlay={() => setScreen("runner")}
        onExplore={() => setScreen("meadow")}
        onGallery={() => setScreen("gallery")}
        onHome={home}
      />
    );
  }
  return (
    <Lobby
      onPlay={() => {
        saveDraft();
        setScreen("runner");
      }}
      onExplore={() => {
        saveDraft();
        setScreen("meadow");
      }}
      onCustomize={() => setScreen("builder")}
      onGallery={() => setScreen("gallery")}
      onSettings={() => setScreen("settings")}
    />
  );
}

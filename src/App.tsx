import { useState } from "react";
import { PartsBuilder } from "./builder/PartsBuilder";
import { RunnerGame } from "./runner/RunnerGame";
import { usePartsStore } from "./state/partsStore";
import "./ui/styles.css";

export default function App() {
  const [screen, setScreen] = useState<"builder" | "runner">("builder");
  const parts = usePartsStore((s) => s.parts);
  if (screen === "runner") {
    return <RunnerGame parts={parts} onExit={() => setScreen("builder")} />;
  }
  return <PartsBuilder onPlay={() => setScreen("runner")} />;
}

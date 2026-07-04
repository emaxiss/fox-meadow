import { useState } from "react";
import { Builder } from "./builder/Builder";
import { RunnerGame } from "./runner/RunnerGame";
import { useFoxStore } from "./state/foxStore";
import "./ui/styles.css";

export default function App() {
  const [screen, setScreen] = useState<"builder" | "runner">("builder");
  const config = useFoxStore((s) => s.config);

  if (screen === "runner") {
    return <RunnerGame config={config} onExit={() => setScreen("builder")} />;
  }
  return <Builder onPlay={() => setScreen("runner")} />;
}

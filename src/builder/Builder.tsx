import { useEffect, useState } from "react";
import { useFoxStore } from "../state/foxStore";
import { FoxStage } from "./FoxStage";
import { FoxPicker } from "./FoxPicker";
import { FurPicker } from "./FurPicker";
import { ScenePicker } from "./ScenePicker";
import { NameField } from "./NameField";
import { SurpriseButton } from "./SurpriseButton";

export function Builder({ onPlay }: { onPlay?: () => void }) {
  const config = useFoxStore((s) => s.config);
  const selectFox = useFoxStore((s) => s.selectFox);
  const selectFur = useFoxStore((s) => s.selectFur);
  const selectScene = useFoxStore((s) => s.selectScene);
  const setName = useFoxStore((s) => s.setName);
  const randomize = useFoxStore((s) => s.randomize);
  const save = useFoxStore((s) => s.save);
  const hydrate = useFoxStore((s) => s.hydrate);

  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  function handleSave() {
    save();
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1400);
  }

  return (
    <main className="builder">
      <header className="builder-header">
        <h1>Create Your Own Fox</h1>
      </header>

      <section className="builder-stage">
        <FoxStage config={config} />
      </section>

      <section className="builder-controls">
        <div className="control-group">
          <h2 className="control-label">Pick a fox</h2>
          <FoxPicker selectedId={config.foxId} onSelect={selectFox} />
        </div>

        <div className="builder-row">
          <div className="control-group">
            <h2 className="control-label">Fur color</h2>
            <FurPicker selectedId={config.furId} onSelect={selectFur} />
          </div>
          <div className="control-group">
            <h2 className="control-label">Scene</h2>
            <ScenePicker selectedId={config.sceneId} onSelect={selectScene} />
          </div>
        </div>

        <div className="builder-row">
          <NameField value={config.name} onChange={setName} />
          <SurpriseButton onClick={randomize} />
        </div>

        <div className="builder-actions">
          <button type="button" className="save-btn" onClick={handleSave}>
            Save my fox
          </button>
          {onPlay && (
            <button type="button" className="play-btn" onClick={() => { save(); onPlay(); }}>
              Play! 🏃
            </button>
          )}
          {savedFlash && <span className="save-flash" role="status">Saved!</span>}
        </div>
      </section>
    </main>
  );
}

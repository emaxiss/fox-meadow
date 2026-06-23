import { useEffect, useState } from "react";
import { useFoxStore } from "../state/foxStore";
import { FoxStage } from "./FoxStage";
import { FoxPicker } from "./FoxPicker";
import { NameField } from "./NameField";
import { SurpriseButton } from "./SurpriseButton";

export function Builder() {
  const config = useFoxStore((s) => s.config);
  const selectFox = useFoxStore((s) => s.selectFox);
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
        <FoxPicker selectedId={config.foxId} onSelect={selectFox} />
        <div className="builder-row">
          <NameField value={config.name} onChange={setName} />
          <SurpriseButton onClick={randomize} />
        </div>
        <div className="builder-actions">
          <button type="button" className="save-btn" onClick={handleSave}>
            Save my fox
          </button>
          {savedFlash && <span className="save-flash" role="status">Saved!</span>}
        </div>
      </section>
    </main>
  );
}

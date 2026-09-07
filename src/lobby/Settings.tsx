import { useState } from "react";
import { ConfirmDialog } from "../builder/ConfirmDialog";
import { usePartsStore } from "../state/partsStore";
import {
  isLobbyMusicOn,
  isMeadowMusicOn,
  isMusicOn,
  isSfxOn,
  music,
  setLobbyMusicOn,
  setMeadowMusicOn,
  setMusicOn,
  setSfxOn,
} from "../runner/sound";

/** Sound switches and a way to start over. Everything lives in this browser. */

function Switch({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="setting-row">
      <div className="setting-text">
        <label className="setting-label" htmlFor={id}>
          {label}
        </label>
        <p className="setting-hint">{hint}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        className={`switch${checked ? " on" : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span className="switch-knob" aria-hidden />
      </button>
    </div>
  );
}

export function Settings({ onBack }: { onBack: () => void }) {
  const [sfx, setSfx] = useState(isSfxOn);
  const [runnerMusic, setRunnerMusic] = useState(isMusicOn);
  const [meadowMusic, setMeadowMusic] = useState(isMeadowMusicOn);
  const [lobbyMusic, setLobbyMusic] = useState(isLobbyMusicOn);
  const savedCount = usePartsStore((s) => s.saved.length);
  const resetAll = usePartsStore((s) => s.resetAll);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <main className="settings">
      <header className="runner-header">
        <button type="button" className="back-btn" onClick={onBack}>
          ← Lobby
        </button>
        <h1>Settings</h1>
        <span className="runner-header-spacer" aria-hidden />
      </header>

      <section className="settings-group" aria-labelledby="settings-sound">
        <h2 id="settings-sound">Sound</h2>
        <Switch
          id="sfx"
          label="Sound effects"
          hint="Footsteps, jumps, barks and acorn pickups"
          checked={sfx}
          onChange={(v) => {
            setSfx(v);
            setSfxOn(v);
          }}
        />
        <Switch
          id="lobby-music"
          label="Lobby music"
          hint="A little welcome tune on the home screen"
          checked={lobbyMusic}
          onChange={(v) => {
            setLobbyMusic(v);
            setLobbyMusicOn(v);
          }}
        />
        <Switch
          id="runner-music"
          label="Runner music"
          hint="Upbeat chiptune while you run"
          checked={runnerMusic}
          onChange={(v) => {
            setRunnerMusic(v);
            setMusicOn(v);
          }}
        />
        <Switch
          id="meadow-music"
          label="Meadow music"
          hint="A quiet lullaby while you explore"
          checked={meadowMusic}
          onChange={(v) => {
            setMeadowMusic(v);
            setMeadowMusicOn(v);
            if (!v) music.stop();
          }}
        />
      </section>

      <section className="settings-group" aria-labelledby="settings-foxes">
        <h2 id="settings-foxes">Your foxes</h2>
        <div className="setting-row">
          <div className="setting-text">
            <span className="setting-label">Start fresh</span>
            <p className="setting-hint">
              {savedCount === 0
                ? "Nothing saved yet."
                : `Removes ${savedCount === 1 ? "your saved fox" : `all ${savedCount} saved foxes`} and every best run.`}
            </p>
          </div>
          <button
            type="button"
            className="gallery-delete"
            disabled={savedCount === 0}
            onClick={() => setConfirmReset(true)}
          >
            Start fresh
          </button>
        </div>
      </section>

      <section className="settings-group settings-about" aria-labelledby="settings-about">
        <h2 id="settings-about">About</h2>
        <p className="setting-hint">
          This is my daughter's game. She is still making it and improving it, and she really likes doing that, so
          expect new things to appear: more places to explore, more parts for the foxes, more surprises.
        </p>
        <p className="setting-hint">
          Everything is kept in this browser: your foxes, records and these settings. Nothing is uploaded and
          there is no account. Clearing the browser's site data clears the foxes too.
        </p>
      </section>

      <ConfirmDialog
        open={confirmReset}
        title="Start fresh?"
        body="Every saved fox and best run will be gone for good. The fox you are building now goes back to the default."
        confirmLabel="Yes, start fresh"
        onConfirm={() => {
          resetAll();
          setConfirmReset(false);
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </main>
  );
}

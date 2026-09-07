import { useEffect, useState } from "react";
import { Stage3D } from "../builder/Stage3D";
import { usePartsStore } from "../state/partsStore";
import { LOBBY_TUNE, ensureAudio, isLobbyMusicOn, music, setLobbyMusicOn } from "../runner/sound";

/**
 * The lobby: the fox you are playing as, and where to take it. Two big game
 * tiles (runner, meadow) and three smaller ones (customise, collection,
 * settings). Everything else in the app comes back here.
 */

interface Props {
  onPlay: () => void;
  onExplore: () => void;
  onCustomize: () => void;
  onGallery: () => void;
  onSettings: () => void;
}

export function Lobby({ onPlay, onExplore, onCustomize, onGallery, onSettings }: Props) {
  const parts = usePartsStore((s) => s.parts);
  const hydrate = usePartsStore((s) => s.hydrate);
  const savedCount = usePartsStore((s) => s.saved.length);
  const current = usePartsStore((s) => s.saved.find((f) => f.id === s.currentId));

  const [musicOn, setMusic] = useState(isLobbyMusicOn);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // the tune needs a gesture on a cold load; coming back from another screen
  // usually already has one, so try at once and again on the first tap or key
  useEffect(() => {
    const start = () => {
      ensureAudio();
      music.start(LOBBY_TUNE, isLobbyMusicOn());
    };
    start();
    window.addEventListener("pointerdown", start);
    window.addEventListener("keydown", start);
    return () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
      music.stop();
    };
  }, []);

  function toggleMusic() {
    ensureAudio();
    const next = !musicOn;
    setLobbyMusicOn(next);
    setMusic(next);
    if (next) music.start(LOBBY_TUNE, true);
    else music.stop();
  }

  const name = parts.name.trim() || "Your fox";
  const status = current
    ? current.best > 0
      ? `Best run ${current.best} m`
      : "Saved · no runs yet"
    : savedCount > 0
      ? "Draft fox · not saved"
      : "Your first fox";

  return (
    <main className="lobby">
      <div className="lobby-bg" aria-hidden />
      <header className="lobby-top">
        <span className="lobby-brand">
          <span aria-hidden>🦊</span> Create Your Own Fox
        </span>
        <button
          type="button"
          className={`back-btn mute-btn lobby-music${musicOn ? "" : " off"}`}
          onClick={toggleMusic}
          aria-pressed={musicOn}
          aria-label={musicOn ? "Turn lobby music off" : "Turn lobby music on"}
          title={musicOn ? "Music on" : "Music off"}
        >
          🎵
        </button>
      </header>

      <section className="lobby-hero">
        <div className="lobby-fox">
          <div className="lobby-stage" aria-label={`${name} in 3D, drag to spin`}>
            <Stage3D parts={parts} />
          </div>
          <div className="lobby-fox-meta">
            <h1 className="lobby-fox-name">{name}</h1>
            <p className="lobby-fox-status">{status}</p>
          </div>
        </div>

        <nav className="lobby-tiles" aria-label="Main menu">
          <button type="button" className="tile tile-play" onClick={onPlay} style={{ animationDelay: "60ms" }}>
            <span className="tile-icon" aria-hidden>
              🏃
            </span>
            <span className="tile-text">
              <span className="tile-title">Play</span>
              <span className="tile-sub">Run, jump the rocks, outpace the dogs</span>
            </span>
          </button>
          <button type="button" className="tile tile-explore" onClick={onExplore} style={{ animationDelay: "120ms" }}>
            <span className="tile-icon" aria-hidden>
              🌳
            </span>
            <span className="tile-text">
              <span className="tile-title">Explore</span>
              <span className="tile-sub">Meadow or snow? Discover two worlds</span>
            </span>
          </button>
          <button type="button" className="tile tile-small tile-customize" onClick={onCustomize} style={{ animationDelay: "180ms" }}>
            <span className="tile-icon" aria-hidden>
              🎨
            </span>
            <span className="tile-title">Customize</span>
          </button>
          <button type="button" className="tile tile-small tile-foxes" onClick={onGallery} style={{ animationDelay: "230ms" }}>
            <span className="tile-icon" aria-hidden>
              🦊
            </span>
            <span className="tile-title">
              My foxes{savedCount > 0 && <span className="tile-count">{savedCount}</span>}
            </span>
          </button>
          <button type="button" className="tile tile-small tile-settings" onClick={onSettings} style={{ animationDelay: "280ms" }}>
            <span className="tile-icon" aria-hidden>
              ⚙️
            </span>
            <span className="tile-title">Settings</span>
          </button>
        </nav>
      </section>

      <footer className="lobby-foot">
        My daughter's game, still growing <span aria-hidden>🌱</span>
      </footer>
    </main>
  );
}

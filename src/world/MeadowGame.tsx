import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FoxParts } from "../parts/parts";
import { MEADOW_TUNE, ensureAudio, isMeadowMusicOn, music, setMeadowMusicOn } from "../runner/sound";
import { WorldScene } from "./WorldScene";
import { createControls, useControls, zoomBy } from "./input";
import { ACORN_COUNT, formatTime, generateLevel, type BearMode } from "./world";

/**
 * The explore game: wander the meadow with the saved fox and collect every
 * acorn. Keyboard (WASD / arrows, Shift to run) or drag anywhere on the view
 * to steer on touch. The 2D runner is a separate game and untouched.
 */

const STICK_RADIUS = 64;

interface StickView {
  ox: number;
  oy: number;
  dx: number;
  dy: number;
}

export function MeadowGame({ parts, onExit }: { parts: FoxParts; onExit: () => void }) {
  const level = useMemo(() => generateLevel(7), []);
  const controls = useRef(createControls());
  useControls(controls);
  const collected = useRef(new Set<number>());
  const [count, setCount] = useState(0);
  const [done, setDone] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [stick, setStick] = useState<StickView | null>(null);
  const [musicOn, setMusic] = useState(isMeadowMusicOn);
  const [bearMode, setBearMode] = useState<BearMode>("sleeping");
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef(0);
  const startAt = useRef(0);
  const frame = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const pressedAt = useRef(0);
  const dragged = useRef(false);

  const foxName = parts.name.trim() || "Your fox";

  useEffect(() => {
    startAt.current = performance.now();
  }, []);

  useEffect(() => {
    if (done) return;
    const id = window.setInterval(() => setElapsed((performance.now() - startAt.current) / 1000), 250);
    return () => window.clearInterval(id);
  }, [done]);

  // wheel zooms the follow camera; native listener so the page doesn't scroll
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(controls.current, e.deltaY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // audio needs a gesture: the Explore click usually counts, else the first
  // key or tap unlocks both graphs and starts the lullaby
  useEffect(() => {
    const unlock = () => {
      ensureAudio();
      music.start(MEADOW_TUNE, isMeadowMusicOn());
    };
    unlock();
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("keydown", unlock);
      music.stop();
    };
  }, []);

  function toggleMusic() {
    ensureAudio();
    const next = !musicOn;
    setMeadowMusicOn(next);
    setMusic(next);
    if (next) music.start(MEADOW_TUNE, true);
    else music.stop();
  }

  const onPickup = useCallback((n: number) => setCount(n), []);
  const onBear = useCallback((mode: BearMode) => setBearMode(mode), []);
  const onCaught = useCallback(() => {
    setToast("🐻 The bear got you! Back to the start");
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);
  const onComplete = useCallback(() => {
    setElapsed((performance.now() - startAt.current) / 1000);
    setDone(true);
  }, []);

  function restart() {
    collected.current = new Set();
    setCount(0);
    setDone(false);
    startAt.current = performance.now();
    setElapsed(0);
  }

  // touch / drag stick
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (done || e.button !== 0) return;
    ensureAudio();
    music.start(MEADOW_TUNE, isMeadowMusicOn());
    const el = frame.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    pointerId.current = e.pointerId;
    const r = el.getBoundingClientRect();
    setStick({ ox: e.clientX - r.left, oy: e.clientY - r.top, dx: 0, dy: 0 });
    controls.current.stick = { x: 0, y: 0, active: true };
    pressedAt.current = performance.now();
    dragged.current = false;
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (pointerId.current !== e.pointerId || !stick) return;
    const el = frame.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let dx = e.clientX - r.left - stick.ox;
    let dy = e.clientY - r.top - stick.oy;
    const len = Math.hypot(dx, dy);
    if (len > 10) dragged.current = true;
    if (len > STICK_RADIUS) {
      dx *= STICK_RADIUS / len;
      dy *= STICK_RADIUS / len;
    }
    controls.current.stick = { x: dx / STICK_RADIUS, y: -dy / STICK_RADIUS, active: true };
    setStick({ ...stick, dx, dy });
  }
  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (pointerId.current !== e.pointerId) return;
    pointerId.current = null;
    controls.current.stick = { x: 0, y: 0, active: false };
    // a quick tap without a drag is a jump
    if (!dragged.current && performance.now() - pressedAt.current < 250) controls.current.jumpQueued = true;
    setStick(null);
  }

  const pct = Math.round((count / ACORN_COUNT) * 100);

  return (
    <main className="meadow">
      <header className="runner-header">
        <button type="button" className="back-btn" onClick={onExit}>
          ← Back
        </button>
        <h1>{foxName} explores</h1>
        <span className="runner-best" aria-label="Time">
          ⏱ {formatTime(elapsed)}
        </span>
        <button
          type="button"
          className={`back-btn mute-btn${musicOn ? "" : " off"}`}
          onClick={toggleMusic}
          aria-pressed={musicOn}
          aria-label={musicOn ? "Turn music off" : "Turn music on"}
          title={musicOn ? "Music on" : "Music off"}
        >
          🎵
        </button>
      </header>

      <div
        ref={frame}
        className="meadow-frame"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <WorldScene
          parts={parts}
          level={level}
          controls={controls}
          collected={collected}
          paused={done}
          onPickup={onPickup}
          onComplete={onComplete}
          onBear={onBear}
          onCaught={onCaught}
        />

        <div className="meadow-hud" aria-live="polite">
          <div className="meadow-card">
            <span className="meadow-card-label">Meadow discoveries</span>
            <span className="meadow-card-value">
              Acorns <b>{count}</b> / {ACORN_COUNT}
            </span>
            <div className="meadow-progress" role="progressbar" aria-valuenow={count} aria-valuemin={0} aria-valuemax={ACORN_COUNT}>
              <div className="meadow-progress-fill" style={{ transform: `scaleX(${pct / 100})` }} />
            </div>
          </div>
          <span className="meadow-chip meadow-title">The Meadow · Morning</span>
          {bearMode === "waking" && (
            <span className="meadow-chip meadow-alert" role="status">
              🐻 Uh oh... it is waking up!
            </span>
          )}
          {bearMode === "chasing" && (
            <span className="meadow-chip meadow-alert" role="status">
              🐻 Run! Get on a rock!
            </span>
          )}
          {toast && (
            <span className="meadow-chip meadow-toast" role="status">
              {toast}
            </span>
          )}
          <div className="meadow-keys">
            <span className="meadow-chip">
              <kbd>W A S D</kbd> wander
            </span>
            <span className="meadow-chip">
              <kbd>Shift</kbd> run
            </span>
            <span className="meadow-chip">
              <kbd>Space</kbd> jump
            </span>
            <span className="meadow-chip">drag to steer · tap to jump · scroll to zoom</span>
          </div>
        </div>

        {stick && (
          <div className="meadow-stick" style={{ left: stick.ox, top: stick.oy }} aria-hidden>
            <div className="meadow-stick-nub" style={{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }} />
          </div>
        )}

        {done && (
          <div className="runner-overlay">
            <p className="runner-result" role="status">
              All {ACORN_COUNT} acorns found!
            </p>
            <p className="runner-hint">in {formatTime(elapsed)}</p>
            <div className="meadow-overlay-actions">
              <button type="button" className="save-btn" onClick={restart}>
                Explore again
              </button>
              <button type="button" className="back-btn" onClick={onExit}>
                Back to builder
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

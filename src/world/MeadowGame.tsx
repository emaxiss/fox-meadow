import { createCabinStory, type CabinStatus, type CabinEvent } from "./cabinResidents";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FoxParts } from "../parts/parts";
import { MEADOW_TUNE, ensureAudio, isMeadowMusicOn, music, setMeadowMusicOn } from "../runner/sound";
import type { DogMode } from "./dog";
import { CABIN_SPAWN, CABIN_RETURN, generateCabin } from "./cabin";
import { START_DOG } from "./dog";
import { WorldScene, type WorldSnapshot } from "./WorldScene";
import { createControls, orbitBy, useControls, zoomBy } from "./input";
import { START_PLAYER, START_BEAR, COLLECTIBLE_NAMES, WORLD_NAMES, formatTime, generateLevel, type BearMode, type Biome, type CollectibleKind } from "./world";

/**
 * The explore game: wander either biome with the saved fox and collect every
 * treasure. Keyboard (WASD / arrows, Shift to run) or drag anywhere on the view
 * to steer on touch. The 2D runner is a separate game and untouched.
 */

const STICK_RADIUS = 64;

interface StickView {
  ox: number;
  oy: number;
  dx: number;
  dy: number;
}

export function MeadowGame({ parts, biome = "meadow", onExit }: { parts: FoxParts; biome?: Biome; onExit: () => void }) {
  const [seed, setSeed] = useState(() => crypto.getRandomValues(new Uint32Array(1))[0]);
  const story = useRef(createCabinStory(seed));
  const [cabinState,setCabinState] = useState<CabinStatus>({keyFound:false,chestOpen:false,valuablesTaken:false,nearChest:false,petting:false,insideCount:2,outsideCount:1});
  const [indoor, setIndoor] = useState(false);
  const [nearPortal, setNearPortal] = useState(false);
  const outdoor = useMemo(() => generateLevel(seed, biome), [seed, biome]);
  const cabin = useMemo(() => generateCabin(seed, biome), [seed, biome]);
  const residentWorlds = useMemo(() => ({ cabin, outdoor }), [cabin, outdoor]);
  const level = indoor ? cabin : outdoor;
  const outdoorSnapshot = useRef<WorldSnapshot>({player:{...START_PLAYER},bear:{...START_BEAR},dog:{...START_DOG}});
  const cabinSnapshot = useRef<WorldSnapshot>({player:{...CABIN_SPAWN},bear:{...START_BEAR},dog:{...START_DOG}});
  const areaFinds = useRef({outdoor:new Set<number>(),cabin:new Set<number>()});
  const total = level.acorns.length;
  const kinds = [...new Set(level.acorns.map(a => a.kind!))].sort() as CollectibleKind[];
  const bearIcon = biome === "snow" ? "🐻‍❄️" : "🐻";
  const controls = useRef(createControls());
  useControls(controls);
  const collected = useRef(new Set<number>());
  const [count, setCount] = useState(0);
  const [foundIds, setFoundIds] = useState<ReadonlySet<number>>(() => new Set());
  const [done, setDone] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [stick, setStick] = useState<StickView | null>(null);
  const [looking, setLooking] = useState(false);
  const [musicOn, setMusic] = useState(isMeadowMusicOn);
  const [bearFollowingPerson, setBearFollowingPerson] = useState(false);
  const [bearMode, setBearMode] = useState<BearMode>("sleeping");
  const [dogMode, setDogMode] = useState<DogMode>("sleeping");
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef(0);
  const startAt = useRef(0);
  const frame = useRef<HTMLDivElement>(null);
  /** The pointer driving the stick (touch, left half) and the one orbiting the camera. */
  const movePointer = useRef<number | null>(null);
  const lookPointer = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const pressedAt = useRef(0);
  const dragged = useRef(false);

  const foxName = parts.name.trim() || "Your fox";
  const animalAlert = indoor ? null : bearMode === "chasing" ? (bearFollowingPerson ? `${bearIcon} The bear is chasing a visitor!` : `${bearIcon} Run! Get on a rock!`)
    : dogMode === "chasing" ? "🐶 The dog is chasing! Run or climb a rock!"
    : bearMode === "waking" ? (bearFollowingPerson ? `${bearIcon} A visitor woke the bear!` : `${bearIcon} Uh oh... it is waking up!`)
    : dogMode === "waking" ? "🐶 Too close! Give the dog some space!" : null;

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

  const onPickup = useCallback((n: number) => { setCount(n); setFoundIds(new Set(collected.current)); }, []);
  const onBear = useCallback((mode: BearMode, followingPerson = false) => { setBearMode(mode); setBearFollowingPerson(followingPerson); }, []);
  const onDog = useCallback((mode: DogMode) => setDogMode(mode), []);
  const onCaught = useCallback((animal: "bear" | "dog") => {
    setToast(animal === "dog" ? "🐶 The dog caught you! Back to the start" : `${bearIcon} The ${biome === "snow" ? "polar bear" : "bear"} got you! Back to the start`);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, [bearIcon, biome]);
  const onComplete = useCallback(() => {
    setElapsed((performance.now() - startAt.current) / 1000);
    setDone(true);
  }, [setDone]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const changeArea = useCallback(() => {
    areaFinds.current[indoor ? "cabin" : "outdoor"] = collected.current;
    collected.current = areaFinds.current[indoor ? "outdoor" : "cabin"];
    if (indoor) outdoorSnapshot.current.player = {...CABIN_RETURN};
    else { cabinSnapshot.current.player = {...CABIN_SPAWN}; story.current.grace=2; }
    setCabinState({keyFound:story.current.keyFound,chestOpen:story.current.chestOpen,valuablesTaken:story.current.valuablesTaken,nearChest:false,petting:false,insideCount:story.current.residents.filter(r=>r.area==="cabin").length,outsideCount:story.current.residents.filter(r=>r.area==="outdoor").length});
    Object.assign(controls.current,createControls());
    setCount(collected.current.size);
    setFoundIds(new Set(collected.current));
    setNearPortal(false);
    setDone(false);
    setToast(null);
    setStick(null);
    setLooking(false);
    movePointer.current=null; lookPointer.current=null;
    setIndoor(!indoor);
  }, [indoor,setDone]);
  const onCabinEvent = useCallback((event:CabinEvent) => {
    if(event==="caught") changeArea();
    setToast({key:"🗝 Key found! It opens the big chest.",locked:"🔒 Locked! Search the cabin for a small golden key.",opened:"The chest is open! Grab the valuables, then run!",pet:"♥ A gentle pat for a curious fox.",caught:"The residents showed you outside. Your finds are safe.",valuables:"💎 Gold coins, a ruby, and a sapphire collected!","bear-caught":"A visitor fled back to the cabin after the bear caught them."}[event]);
    window.clearTimeout(toastTimer.current);
    toastTimer.current=window.setTimeout(()=>setToast(null),3200);
  },[changeArea]);
  useEffect(() => {
    const enter = (e: KeyboardEvent) => {
      if(e.code!=="KeyE" || e.repeat || done) return;
      if(nearPortal){e.preventDefault();changeArea();}
      else if(indoor && cabinState.nearChest && !cabinState.valuablesTaken){e.preventDefault();controls.current.interactQueued=true;}
    };
    window.addEventListener("keydown",enter);
    return () => window.removeEventListener("keydown",enter);
  }, [changeArea, nearPortal, done, indoor, cabinState.nearChest, cabinState.valuablesTaken]);

  function restart() {
    setIndoor(false);
    setNearPortal(false);
    areaFinds.current = {outdoor:new Set(),cabin:new Set()};
    outdoorSnapshot.current = {player:{...START_PLAYER},bear:{...START_BEAR},dog:{...START_DOG}};
    cabinSnapshot.current = {player:{...CABIN_SPAWN},bear:{...START_BEAR},dog:{...START_DOG}};
    story.current=createCabinStory((seed+1)>>>0);
    setCabinState({keyFound:false,chestOpen:false,valuablesTaken:false,nearChest:false,petting:false,insideCount:2,outsideCount:1});
    setSeed(s => (s + 1) >>> 0);
    Object.assign(controls.current, createControls());
    setBearMode("sleeping");
    setBearFollowingPerson(false);
    setDogMode("sleeping");
    window.clearTimeout(toastTimer.current);
    setToast(null);
    setStick(null);
    setLooking(false);
    movePointer.current = null;
    lookPointer.current = null;
    collected.current = new Set();
    setCount(0);
    setFoundIds(new Set());
    setDone(false);
    startAt.current = performance.now();
    setElapsed(0);
  }

  // the mouse only looks: dragging orbits the camera, the keys move the fox.
  // on touch the left half is a stick and the right half orbits, so both
  // thumbs have a job; a quick tap on either side is a jump
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (done || e.button !== 0) return;
    ensureAudio();
    music.start(MEADOW_TUNE, isMeadowMusicOn());
    const el = frame.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const isStick = e.pointerType !== "mouse" && x < r.width / 2;
    if (isStick ? movePointer.current !== null : lookPointer.current !== null) return;
    el.setPointerCapture(e.pointerId);
    pressedAt.current = performance.now();
    dragged.current = false;
    if (isStick) {
      movePointer.current = e.pointerId;
      setStick({ ox: x, oy: y, dx: 0, dy: 0 });
      controls.current.stick = { x: 0, y: 0, active: true };
    } else {
      lookPointer.current = e.pointerId;
      lookLast.current = { x, y };
      setLooking(true);
    }
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = frame.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (e.pointerId === lookPointer.current) {
      const dx = x - lookLast.current.x;
      const dy = y - lookLast.current.y;
      lookLast.current = { x, y };
      if (Math.hypot(dx, dy) > 2) dragged.current = true;
      orbitBy(controls.current, dx, dy);
      return;
    }
    if (e.pointerId !== movePointer.current || !stick) return;
    let dx = x - stick.ox;
    let dy = y - stick.oy;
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
    if (e.pointerId === lookPointer.current) {
      lookPointer.current = null;
      setLooking(false);
    } else if (e.pointerId === movePointer.current) {
      movePointer.current = null;
      controls.current.stick = { x: 0, y: 0, active: false };
      setStick(null);
    } else return;
    // a quick tap without a drag is a jump
    if (!dragged.current && performance.now() - pressedAt.current < 250) controls.current.jumpQueued = true;
  }

  const pct = Math.round((count / total) * 100);

  return (
    <main className={`meadow biome-${indoor ? "cabin" : biome}`}>
      <header className="runner-header">
        <button type="button" className="back-btn" onClick={onExit}>
          ← Worlds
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
        className={`meadow-frame${looking ? " looking" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <WorldScene
          key={`${seed}-${indoor}`}
          snapshot={indoor ? cabinSnapshot : outdoorSnapshot}
          onDoor={setNearPortal}
          cabinStory={story}
          residentWorlds={residentWorlds}
          outdoorSnapshot={outdoorSnapshot}
          onCabinStatus={setCabinState}
          onCabinEvent={onCabinEvent}
          parts={parts}
          level={level}
          controls={controls}
          collected={collected}
          paused={done}
          onPickup={onPickup}
          onComplete={onComplete}
          onBear={onBear}
          onDog={onDog}
          onCaught={onCaught}
        />

        <div className="meadow-hud" aria-live="polite">
          <div className="meadow-card">
            <span className="meadow-card-label">{indoor ? "Cabin discoveries" : biome === "snow" ? "Winter discoveries" : "Meadow discoveries"}</span>
            <span className="meadow-card-value">
              Finds <b>{count}</b> / {total}
            </span>
            <div className="meadow-progress" role="progressbar" aria-valuenow={count} aria-valuemin={0} aria-valuemax={total}>
              <div className="meadow-progress-fill" style={{ transform: `scaleX(${pct / 100})` }} />
            </div>
            <div className="meadow-find-types">{kinds.map(kind => <span key={kind}>
              {COLLECTIBLE_NAMES[kind]} {level.acorns.filter(a => a.kind === kind && foundIds.has(a.id)).length}/{level.acorns.filter(a => a.kind === kind).length}
            </span>)}</div>
            <div className="meadow-find-types resident-count">People · {cabinState.insideCount} inside · {cabinState.outsideCount} outside</div>
            {(indoor || cabinState.valuablesTaken) && <div className="meadow-find-types chest-valuables">💎 Valuables {cabinState.valuablesTaken ? 3 : 0}/3</div>}
          </div>
          <span className="meadow-chip meadow-title">{indoor ? "The Log Cabin · Fireside finds" : `${WORLD_NAMES[biome]} · ${biome === "snow" ? "Soft snowfall" : "Morning"}`}</span>
          {!animalAlert && <span className="meadow-chip cabin-hint">{indoor ? (cabinState.chestOpen ? (cabinState.valuablesTaken ? "Valuables secured! Run for the doorway!" : "Grab the chest valuables · E or jump inside") : cabinState.keyFound ? "🗝 Key found · Use it at the big chest" : (cabinState.insideCount === 0 ? "Everyone is outside · Search for the hidden key" : "Friendly visitors come and go · Search for a hidden key")) : "Log cabin southwest of the start · E at the door"}</span>}
          {animalAlert && (
            <span className="meadow-chip meadow-alert" role="status">{animalAlert}</span>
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
            <span className="meadow-chip">
              <kbd>Mouse</kbd> drag to look around · scroll to zoom
            </span>
            <span className="meadow-chip meadow-chip-touch">touch: left side moves · right side looks · tap to jump</span>
          </div>
        </div>

        {nearPortal && !done && <button type="button" className="cabin-portal" onPointerDown={e=>e.stopPropagation()} onClick={changeArea}>
          <kbd>E</kbd> {indoor ? `Go outside · ${WORLD_NAMES[biome]}` : "Enter the log cabin"} →
        </button>}

        {indoor && cabinState.nearChest && !cabinState.valuablesTaken && !nearPortal && !done && <button type="button" className="cabin-portal" onPointerDown={e=>e.stopPropagation()} onClick={()=>{controls.current.interactQueued=true;}}>
          <kbd>E</kbd> {cabinState.chestOpen ? "Grab valuables" : cabinState.keyFound ? "Unlock the big chest" : "Locked chest · Find the key"}
        </button>}

        {stick && (
          <div className="meadow-stick" style={{ left: stick.ox, top: stick.oy }} aria-hidden>
            <div className="meadow-stick-nub" style={{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }} />
          </div>
        )}

        {done && (
          <div className="runner-overlay">
            <p className="runner-result" role="status">
              All {total} treasures found!
            </p>
            <p className="runner-hint">in {formatTime(elapsed)}</p>
            <div className="meadow-overlay-actions">
              <button type="button" className="back-btn" onClick={()=>setDone(false)}>Keep exploring</button>
              {indoor && <button type="button" className="back-btn" onClick={changeArea}>Go outside · {WORLD_NAMES[biome]}</button>}
              <button type="button" className="save-btn" onClick={restart}>
                Explore a new layout
              </button>
              <button type="button" className="back-btn" onClick={onExit}>
                Choose another world
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

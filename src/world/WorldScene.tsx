import { stepBearEncounter, type BearTarget } from "./bearEncounter";
import type { ResidentWorlds } from "./residentRoaming";
import { CabinResidentsScene } from "./CabinResidentsScene";
import { cabinStatus, stepCabinStory, type CabinStory, type CabinStatus, type CabinEvent } from "./cabinResidents";
import { CabinExterior, CabinInterior, FishFinds } from "./CabinScene";
import { nearDoor, CABIN_CLOSED_SOLIDS, CABIN_OPEN_SOLIDS } from "./cabin";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { FoxModel, type FoxMotion } from "../parts/FoxModel";
import type { FoxParts } from "../parts/parts";
import {
  PATH_HALF_WIDTH,
  RUN_SPEED,
  STRIDE,
  WORLD_RADIUS,
  collectNearby,
  distanceToPath,
  grounded,
  groundHeight,
  stepPlayer,
  toWorldMove,
  type BearMode,
  type BearState,
  type Level,
  type CollectibleKind,
  mulberry32,
  type PlayerState,
  START_BEAR,
  START_PLAYER,
  stepBear,
} from "./world";
import { START_DOG, stepDog, type DogMode, type DogState } from "./dog";
import { readControls, takeOrbitTurn, type Controls } from "./input";
import { playFanfare, playPickup } from "./audio";
import { sfx } from "../runner/sound";

/**
 * The meadow, rendered. Scenery comes from the Blender kit
 * (art/blender/build_meadow_kit.py) and is drawn as one InstancedMesh per
 * prop material; the fox is the same GLB the builder shows, scaled down and
 * driven by a procedural trot. The sim runs inside useFrame and reports
 * pickups and completion back to the screen through callbacks.
 */

const KIT_URL = "/models/meadow_kit.glb";
const FOX_SCALE = 0.42;
/** Follow-camera distance from the fox at zoom 1. */
const CAM_DIST = 9.4;
/** After a drag the camera stays put this long before it follows again. */
const CAM_FREE_SECONDS = 2.5;
const SKY = "#D7EAF2";
/** Nominal heights the kit trees were modelled at, per Tree.kind. */
const TREE_BASE_H = [9, 11, 8];
const TREE_NAMES = ["TreeRound", "TreePine", "TreeBroad"];

interface Placement {
  x: number;
  y: number;
  z: number;
  rot: number;
  s: number;
}

type KitNodes = Record<string, THREE.Mesh>;

/** Deterministic pseudo-random yaw from a position so props don't all face the same way. */
function yawAt(x: number, z: number) {
  return ((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1) * Math.PI * 2;
}

function Instances({
  mesh,
  items,
  castShadow = false,
  receiveShadow = false,
}: {
  mesh: THREE.Mesh;
  items: Placement[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const M = new THREE.Matrix4();
    const P = new THREE.Vector3();
    const Q = new THREE.Quaternion();
    const S = new THREE.Vector3();
    const E = new THREE.Euler();
    items.forEach((t, i) => {
      P.set(t.x, t.y, t.z);
      E.set(0, t.rot, 0);
      Q.setFromEuler(E);
      S.setScalar(t.s);
      M.compose(P, Q, S);
      m.setMatrixAt(i, M);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  if (items.length === 0) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[mesh.geometry, mesh.material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}

function Scenery({ level }: { level: Level }) {
  const { nodes: original } = useGLTF(KIT_URL) as unknown as { nodes: KitNodes };
  const nodes = useMemo(() => {
    if (level.biome !== "snow") return original;
    const snowy = { ...original };
    for (const [name, mesh] of Object.entries(original)) {
      const color = name.endsWith("_Crown") || name === "Bush" ? "#E6F0F4"
        : name.startsWith("Rock_") ? "#ABC4D6" : name.endsWith("_Trunk") ? "#7E8D92" : null;
      if (color) snowy[name] = new THREE.Mesh(mesh.geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
    }
    return snowy;
  }, [original, level.biome]);
  useEffect(() => () => {
    if (nodes !== original) for (const [name, mesh] of Object.entries(nodes)) {
      if (mesh !== original[name]) (mesh.material as THREE.Material).dispose();
    }
  }, [nodes, original]);

  const placed = useMemo(() => {
    const at = (x: number, z: number, s = 1, sink = 0.12): Placement => ({
      x,
      y: groundHeight(x, z) - sink,
      z,
      rot: yawAt(x, z),
      s,
    });
    const trees: Placement[][] = [[], [], []];
    for (const t of level.trees) trees[t.kind].push(at(t.x, t.z, t.h / TREE_BASE_H[t.kind], 0.3));
    const rocksA: Placement[] = [];
    const rocksB: Placement[] = [];
    for (const r of level.rocks) (r.kind ? rocksB : rocksA).push({ ...at(r.x, r.z, r.s, 0.15), rot: r.rot });
    const bushes = level.bushes.map((b) => at(b.x, b.z, b.s * 0.7, 0.1));
    const flowers: Placement[] = [];
    const clover: Placement[] = [];
    for (const f of level.flowers) (f.c === 2 ? clover : flowers).push(at(f.x, f.z, 1.1 + (f.c % 2) * 0.3, 0.02));
    const oak = [at(level.landmark.x, level.landmark.z, level.biome === "snow" ? 1.45 : 1, 0.3)];
    // a few kit bushes, scaled up and lifted, make clouds
    const clouds: Placement[] = [
      { x: -40, y: 34, z: 60, rot: 0.4, s: 9 },
      { x: 30, y: 38, z: 75, rot: 2.1, s: 12 },
      { x: 70, y: 32, z: -10, rot: 1.2, s: 8 },
      { x: -65, y: 36, z: -30, rot: 2.8, s: 10 },
    ];
    return { trees, rocksA, rocksB, bushes, flowers, clover, oak, clouds };
  }, [level]);

  const cloudMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 1, fog: false }),
    [],
  );
  const cloudMesh = useMemo(() => {
    const m = new THREE.Mesh(nodes.Bush.geometry, cloudMat);
    return m;
  }, [nodes, cloudMat]);

  return (
    <group>
      {TREE_NAMES.map((name, kind) => (
        <group key={name}>
          <Instances mesh={nodes[`${name}_Trunk`]} items={placed.trees[kind]} castShadow />
          <Instances mesh={nodes[`${name}_Crown`]} items={placed.trees[kind]} castShadow />
        </group>
      ))}
      <Instances mesh={nodes[level.biome === "snow" ? "TreePine_Trunk" : "Oak_Trunk"]} items={placed.oak} castShadow />
      <Instances mesh={nodes[level.biome === "snow" ? "TreePine_Crown" : "Oak_Crown"]} items={placed.oak} castShadow />
      <Instances mesh={nodes.Rock_A} items={placed.rocksA} castShadow receiveShadow />
      <Instances mesh={nodes.Rock_B} items={placed.rocksB} castShadow receiveShadow />
      <Instances mesh={nodes.Bush} items={placed.bushes} castShadow />
      {level.biome !== "snow" && <>
      <Instances mesh={nodes.Flower_Stem} items={placed.flowers} />
      <Instances mesh={nodes.Flower_Petal} items={placed.flowers} />
      <Instances mesh={nodes.Flower_Center} items={placed.flowers} />
      <Instances mesh={nodes.Clover} items={placed.clover} />
      </>}
      <Instances mesh={cloudMesh} items={placed.clouds} />
    </group>
  );
}

/** Ground: displaced plane, vertex-coloured sage grass with the sandy trail painted in. */
function Terrain({ level }: { level: Level }) {
  const geo = useMemo(() => {
    const size = 160;
    const seg = 200;
    const g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const snow = level.biome === "snow";
    const grass = new THREE.Color(snow ? "#F2F7FC" : "#8CBB6C");
    const grassDark = new THREE.Color(snow ? "#CBDEEC" : "#669E52");
    const forest = new THREE.Color(snow ? "#9CBBCB" : "#4E8540");
    const sand = new THREE.Color(snow ? "#B0CDDF" : "#E6D3A6");
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundHeight(x, z));
      const n = 0.5 + 0.5 * Math.sin(x * 0.37 + z * 0.21) * Math.cos(z * 0.43 - x * 0.11);
      c.copy(grassDark).lerp(grass, n);
      const edge = Math.hypot(x, z);
      if (edge > WORLD_RADIUS) c.lerp(forest, Math.min(1, (edge - WORLD_RADIUS) / 8));
      const d = distanceToPath(x, z, level.path);
      const t = THREE.MathUtils.smoothstep(d, PATH_HALF_WIDTH - 0.2, PATH_HALF_WIDTH + 0.6);
      c.lerp(sand, 1 - t);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [level]);
  return (
    <group>
      <mesh geometry={geo} receiveShadow>
        <meshStandardMaterial vertexColors roughness={1} />
      </mesh>
      {/* the world beyond the plane, fading into the fog */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.2, 0]}>
        <circleGeometry args={[420, 48]} />
        <meshStandardMaterial color={level.biome === "snow" ? "#9CBBCB" : "#4E8540"} roughness={1} />
      </mesh>
    </group>
  );
}

/** Distant hills: soft blue-green silhouettes, lower contrast than the play space. */
function Hills({ snow }: { snow: boolean }) {
  const hills = useMemo(() => {
    const out: { x: number; z: number; sx: number; sy: number; sz: number }[] = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3;
      const r = 84 + (i % 3) * 9;
      out.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, sx: 30 + (i % 4) * 7, sy: 12 + (i % 3) * 5, sz: 22 });
    }
    return out;
  }, []);
  return (
    <group>
      {hills.map((h, i) => (
        <mesh key={i} position={[h.x, -2, h.z]} scale={[h.sx, h.sy, h.sz]}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshStandardMaterial color={snow ? "#C2D6E7" : "#A6C6B3"} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function Acorns({ level, collected }: { level: Level; collected: RefObject<Set<number>> }) {
  return <>{(["acorn", "berry", "mushroom", "crystal"] as Exclude<CollectibleKind,"fish">[]).map(kind =>
    <Collectibles key={kind} level={level} collected={collected} kind={kind} />)}</>;
}
function Collectibles({ level, collected, kind }: { level: Level; collected: RefObject<Set<number>>; kind: Exclude<CollectibleKind,"fish"> }) {
  const height = level.interior ? () => 0 : groundHeight;
  const finds = useMemo(() => level.acorns.filter(a => (a.kind ?? "acorn") === kind), [level, kind]);
  const name = { acorn: "Acorn", berry: "Berry", mushroom: "Mushroom", crystal: "Crystal" }[kind];
  const { nodes } = useGLTF(KIT_URL) as unknown as { nodes: KitNodes };
  const nut = useRef<THREE.InstancedMesh>(null);
  const cap = useRef<THREE.InstancedMesh>(null);
  const M = useMemo(() => new THREE.Matrix4(), []);
  const P = useMemo(() => new THREE.Vector3(), []);
  const Q = useMemo(() => new THREE.Quaternion(), []);
  const S = useMemo(() => new THREE.Vector3(), []);
  const E = useMemo(() => new THREE.Euler(), []);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const a = nut.current;
    const b = cap.current;
    if (!a || !b) return;
    finds.forEach((ac, i) => {
      const gone = collected.current.has(ac.id);
      const y = height(ac.x, ac.z) + 0.22 + 0.1 * Math.sin(t * 2.4 + i);
      P.set(ac.x, y, ac.z);
      E.set(0, t * 1.3 + i, 0.18);
      Q.setFromEuler(E);
      S.setScalar(gone ? 0 : 1.05);
      M.compose(P, Q, S);
      a.setMatrixAt(i, M);
      b.setMatrixAt(i, M);
    });
    a.instanceMatrix.needsUpdate = true;
    b.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <instancedMesh ref={nut} args={[nodes[`${name}_Nut`].geometry, nodes[`${name}_Nut`].material, finds.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={cap} args={[nodes[`${name}_Cap`].geometry, nodes[`${name}_Cap`].material, finds.length]} castShadow frustumCulled={false} />
    </group>
  );
}

/** A small pool of expanding rings for pickup feedback. */
function Puffs({ queue }: { queue: RefObject<THREE.Vector3[]> }) {
  const POOL = 6;
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const life = useRef<number[]>(Array(POOL).fill(2));
  useFrame((_, delta) => {
    const q = queue.current;
    while (q.length) {
      const p = q.shift()!;
      const i = life.current.findIndex((l) => l >= 1);
      const slot = i === -1 ? 0 : i;
      life.current[slot] = 0;
      refs.current[slot]?.position.copy(p);
    }
    refs.current.forEach((m, i) => {
      if (!m) return;
      const l = life.current[i];
      if (l >= 1) {
        m.visible = false;
        return;
      }
      life.current[i] = Math.min(1, l + delta * 2.2);
      m.visible = true;
      m.scale.setScalar(0.5 + l * 2.2);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - l);
    });
  });
  return (
    <group>
      {Array.from({ length: POOL }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.7, 0.9, 32]} />
          <meshBasicMaterial color="#FFE08A" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/** A word drawn once to a canvas, for the "Zz" and "!" over the bear's head. */
function makeTextTexture(text: string, fill: string) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    g.font = "800 72px 'Baloo 2', 'Figtree', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 9;
    g.strokeStyle = "rgba(255,255,255,0.92)";
    g.strokeText(text, 64, 68);
    g.fillStyle = fill;
    g.fillText(text, 64, 68);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const BEAR_LEGS: [number, number][] = [
  [-0.5, 0.7],
  [0.5, 0.7],
  [-0.52, -0.72],
  [0.52, -0.72],
];
const BEAR_HIP = 0.95;
/** How far the body sinks when it lies down, and how far the legs sprawl. */
const LIE_DROP = 0.6;
const LIE_SPRAWL = 1.25;
const LIE_TUCK = 1.5;
const EYE_X = 0.22;
const EYE_POS: [number, number, number] = [EYE_X, 1.74, 1.6];
const BROW_POS: [number, number, number] = [0.24, 1.9, 1.6];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** Smoothstep over [from, from + span] seconds. */
const ease = (t: number, from: number, span: number) => {
  const u = clamp01((t - from) / span);
  return u * u * (3 - 2 * u);
};

/**
 * The bear: kit meshes with legs swung from the hip while it moves. It lies
 * down with its eyes shut while it sleeps; when woken it opens its eyes wide,
 * gets up, looks about, and only then lowers its brows and opens its mouth.
 */
export function MeadowAnimal({ animal, kind }: { animal: RefObject<BearState | DogState>; kind: "Bear" | "Dog" | "Polar" }) {
  const size = kind === "Dog" ? 0.7 : 1;
  const { nodes } = useGLTF(KIT_URL) as unknown as { nodes: KitNodes };
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const eyes = useRef<(THREE.Mesh | null)[]>([]);
  const brows = useRef<(THREE.Mesh | null)[]>([]);
  const mouth = useRef<THREE.Mesh>(null);
  const snore = useRef<THREE.Sprite>(null);
  const shout = useRef<THREE.Sprite>(null);
  const tail = useRef<THREE.Mesh>(null);
  const phase = useRef(0);
  const lie = useRef(1);
  const snoreTex = useMemo(() => makeTextTexture("Zz", "#3A2718"), []);
  const shoutTex = useMemo(() => makeTextTexture("!", "#E0453A"), []);

  useFrame(({ clock }, delta) => {
    const b = animal.current;
    const g = root.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const w = b.wakeTime;
    const waking = b.mode === "waking";
    const asleep = b.mode === "sleeping";

    // lying down <-> standing, eased so going back to sleep is not a snap
    const startledWhileWalking = kind === "Dog" && !(b as DogState).alertFromSleep;
    const lieGoal = asleep ? 1 : waking && !startledWhileWalking ? 1 - ease(w, 0.3, 0.6) : 0;
    lie.current += (lieGoal - lie.current) * (1 - Math.exp(-7 * dt));
    const L = lie.current;

    g.position.set(b.x, groundHeight(b.x, b.z) - (0.05 + LIE_DROP * L) * size, b.z);
    g.rotation.y = b.heading;
    if (tail.current) tail.current.rotation.set(-0.65 * L, 0, asleep ? 0 : Math.sin(t * (b.mode === "chasing" ? 10 : 4)) * 0.3);
    const moving = b.speed > 0.1;
    if (moving) phase.current += (b.speed / 2.6) * Math.PI * 2 * dt;
    legs.current.forEach((leg, i) => {
      if (!leg) return;
      const dir = i === 0 || i === 3 ? 1 : -1;
      const swing = moving ? dir * Math.sin(phase.current) * 0.55 : 0;
      // lying: front paws stretch out ahead, hind legs fold up under the belly
      const front = i < 2;
      leg.rotation.x = swing * (1 - L) + (front ? -LIE_SPRAWL : -LIE_TUCK) * L;
    });

    const bd = body.current;
    if (bd) {
      const breathe = asleep ? 1 + 0.03 * Math.sin(t * 1.6) : 1;
      const bob = moving ? 0.06 * Math.abs(Math.sin(phase.current)) : 0;
      bd.scale.set(1, breathe, 1);
      bd.position.y = bob;
      // head dips to the ground while lying; a lumbering roll while it runs
      bd.rotation.x = 0.2 * L;
      bd.rotation.z = moving ? 0.06 * Math.sin(phase.current) : 0;
      // "what was that?": glances left and right while getting up
      const look = waking ? ease(w, 0.45, 0.2) * (1 - ease(w, 1.05, 0.25)) : 0;
      bd.rotation.y = look * 0.4 * Math.sin((w - 0.45) * 10);
    }

    // face: shut while asleep, wide when startled, narrowed under angry brows
    let eyeW = 1;
    let eyeH = 1;
    let angry = 0;
    if (asleep) {
      eyeW = 1.1;
      eyeH = 0.16;
    } else if (waking) {
      const open = ease(w, 0, 0.18);
      const startled = 1.55 * (1 - ease(w, 1.0, 0.45));
      eyeW = 1.1 + (Math.max(1, startled) - 1.1) * open;
      eyeH = 0.16 + (Math.max(1, startled) - 0.16) * open;
      angry = ease(w, 1.15, 0.4);
    } else if (b.mode === "chasing") {
      angry = 1;
    } else {
      // trudging home: tired half-closed eyes
      eyeH = b.mode === "wandering" ? 1 : 0.6;
    }
    if (angry > 0) eyeH *= 1 - 0.25 * angry;
    eyes.current.forEach((eye) => eye?.scale.set(eyeW, eyeH, 1));
    brows.current.forEach((brow, i) => {
      if (!brow) return;
      const side = i === 0 ? -1 : 1;
      brow.visible = angry > 0.01;
      brow.scale.setScalar(angry);
      brow.position.set(side * BROW_POS[0], BROW_POS[1] - 0.05 * angry, BROW_POS[2]);
      // inner ends down: from the front, +z rotation lifts the outer end of the right brow
      brow.rotation.z = side * 0.55 * angry;
    });
    const m = mouth.current;
    if (m) {
      const startled = waking ? ease(w, 0.05, 0.15) * (1 - ease(w, 1.0, 0.3)) : 0;
      const roar = angry * (1 + 0.2 * Math.sin(t * 7));
      const open = Math.max(startled * 0.55, roar);
      m.visible = open > 0.02;
      m.scale.set(startled > roar ? 0.6 : 1, open, 1);
    }

    const z = snore.current;
    if (z) {
      z.visible = asleep;
      z.position.set(0.55, 2.15 + 0.15 * Math.sin(t * 1.6), 0.7);
      const k = 0.55 + 0.08 * Math.sin(t * 1.6 + 1);
      z.scale.set(k, k, 1);
    }
    const s = shout.current;
    if (s) {
      const pop = waking ? ease(w, 0.05, 0.15) * (1 - ease(w, 1.0, 0.2)) : 0;
      s.visible = pop > 0.02;
      const k = 0.75 * pop;
      s.scale.set(k, k, 1);
      s.position.set(0.85, 2.3 + 0.08 * Math.sin(t * 5), 1.15);
    }
  });

  return (
    <group ref={root} scale={size}>
      <group ref={body}>
        <mesh geometry={nodes[`${kind}_Body`].geometry} material={nodes[`${kind}_Body`].material} castShadow />
        <mesh geometry={nodes[`${kind}_Snout`].geometry} material={nodes[`${kind}_Snout`].material} castShadow />
        <mesh geometry={nodes[`${kind}_Nose`].geometry} material={nodes[`${kind}_Nose`].material} />
        {kind === "Dog" && <>
          {["Ears", "Collar", "Tag"].map(name => <mesh key={name} geometry={nodes[`Dog_${name}`].geometry} material={nodes[`Dog_${name}`].material} castShadow />)}
          <mesh ref={tail} position={[0, 1.4, -0.95]} geometry={nodes.Dog_Tail.geometry} material={nodes.Dog_Tail.material} castShadow />
        </>}
        {[-1, 1].map((side, i) => (
          <mesh
            key={`eye${side}`}
            ref={(el) => {
              eyes.current[i] = el;
            }}
            geometry={nodes[`${kind}_Eye`].geometry}
            material={nodes[`${kind}_Eye`].material}
            position={[side * EYE_POS[0], EYE_POS[1], EYE_POS[2]]}
          />
        ))}
        {[-1, 1].map((side, i) => (
          <mesh
            key={`brow${side}`}
            ref={(el) => {
              brows.current[i] = el;
            }}
            geometry={nodes[`${kind}_Brow`].geometry}
            material={nodes[`${kind}_Brow`].material}
            position={[side * BROW_POS[0], BROW_POS[1], BROW_POS[2]]}
            visible={false}
          />
        ))}
        <mesh
          ref={mouth}
          geometry={nodes[`${kind}_Mouth`].geometry}
          material={nodes[`${kind}_Mouth`].material}
          position={[0, 1.29, 1.8]}
          rotation={[0.5, 0, 0]}
          visible={false}
        />
      </group>
      {BEAR_LEGS.map(([x, z], i) => (
        <group
          key={i}
          position={[x, BEAR_HIP, z]}
          ref={(el) => {
            legs.current[i] = el;
          }}
        >
          <mesh geometry={nodes[`${kind}_Leg`].geometry} material={nodes[`${kind}_Leg`].material} castShadow />
        </group>
      ))}
      <sprite ref={snore} scale={[0.6, 0.6, 1]}>
        <spriteMaterial map={snoreTex} transparent depthWrite={false} />
      </sprite>
      <sprite ref={shout} scale={[0.75, 0.75, 1]} visible={false}>
        <spriteMaterial map={shoutTex} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}

export interface WorldSnapshot { player: PlayerState; bear: BearState; dog: DogState; bearTarget?: BearTarget | null }

export interface WorldSceneProps {
  cabinStory?: RefObject<CabinStory>;
  residentWorlds?: ResidentWorlds;
  outdoorSnapshot?: RefObject<WorldSnapshot>;
  onCabinStatus?: (status: CabinStatus) => void;
  onCabinEvent?: (event: CabinEvent) => void;
  snapshot?: RefObject<WorldSnapshot>;
  onDoor?: (near: boolean) => void;
  parts: FoxParts;
  level: Level;
  controls: RefObject<Controls>;
  collected: RefObject<Set<number>>;
  /** Freeze the sim (completion overlay). */
  paused: boolean;
  onPickup: (count: number) => void;
  onComplete: () => void;
  /** The bear woke, gave up, or went back to sleep. */
  onBear?: (mode: BearMode, followingPerson?: boolean) => void;
  onDog?: (mode: DogMode) => void;
  /** An animal caught the fox: it is back at the start. */
  onCaught?: (animal: "bear" | "dog") => void;
}

function Sim({ parts, level, controls: controlsRef, collected, paused, onPickup, onComplete, onBear, onDog, onCaught, snapshot, onDoor, cabinStory: cabinStoryRef, onCabinStatus, onCabinEvent, residentWorlds, outdoorSnapshot: outdoorSnapshotRef }: WorldSceneProps) {
  const height = level.interior ? () => 0 : groundHeight;
  const lastDoor = useRef(false);
  const lastCabinStatus = useRef("");
  const ready = useRef(!snapshot);
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const foxGroup = useRef<THREE.Group>(null);
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  const player = useRef<PlayerState>({ ...START_PLAYER });
  const motion = useRef<FoxMotion>({ phase: 0, stride: 0, bob: 0, wag: 0, air: 0 });
  const jumpHeld = useRef(false);
  const airAmt = useRef(0);
  const cameraFloor = useRef(0);
  const camYaw = useRef(START_PLAYER.heading);
  const camFreeUntil = useRef(0);
  const strideAmt = useRef(0);
  const lastStep = useRef(0);
  const shadowed = useRef(false);
  const puffs = useRef<THREE.Vector3[]>([]);
  const camGoal = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const started = useRef(false);

  const bear = useRef<BearState>({ ...START_BEAR });
  const bearTarget = useRef<BearTarget | null>(null);
  const lastGrowl = useRef(0);
  const bearReported = useRef(false);
  const dog = useRef<DogState>({ ...START_DOG });
  const lastBark = useRef(0);
  useEffect(() => {
    if (!snapshot) return;
    const initial = snapshot.current;
    player.current = { ...snapshot.current.player };
    bear.current = { ...snapshot.current.bear };
    bearTarget.current = snapshot.current.bearTarget ?? null;
    dog.current = { ...snapshot.current.dog };
    camYaw.current = player.current.heading;
    ready.current = true;
    return () => { if (snapshot.current !== initial) return; snapshot.current = { player: {...player.current}, bear: {...bear.current}, bearTarget: bearTarget.current, dog: {...dog.current} }; };
  }, [snapshot]);
  const callbacks = useRef({ onPickup, onComplete, onBear, onDog, onCaught, onDoor, onCabinStatus, onCabinEvent });
  useEffect(() => {
    callbacks.current = { onPickup, onComplete, onBear, onDog, onCaught, onDoor, onCabinStatus, onCabinEvent };
  }, [onPickup, onComplete, onBear, onDog, onCaught, onDoor, onCabinStatus, onCabinEvent]);

  // dev-only: lets a script drop the fox somewhere (screenshots, bug repros)
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as {
      __meadow?: { teleport: (x: number, z: number, heading?: number) => void; bear: () => BearState; dog: () => DogState; player: () => PlayerState; level: () => Level; story: () => CabinStory | undefined; visibleResidents: () => number[]; bearTarget: () => BearTarget | null };
    };
    w.__meadow = {
      teleport: (x, z, heading = player.current.heading) => {
        player.current = { ...player.current, x, z, heading, y: 0, vy: 0, ground: 0 };
        camYaw.current = heading;
      },
      bear: () => level.interior && outdoorSnapshotRef ? outdoorSnapshotRef.current.bear : bear.current,
      bearTarget: () => level.interior && outdoorSnapshotRef ? outdoorSnapshotRef.current.bearTarget ?? null : bearTarget.current,
      dog: () => dog.current,
      player: () => player.current,
      level: () => level,
      story: () => cabinStoryRef?.current,
      visibleResidents: () => [0,1,2].filter(id=>scene.getObjectByName(`resident-${id}`)?.visible),
    };
    return () => {
      delete w.__meadow;
    };
  }, [level, cabinStoryRef, scene, outdoorSnapshotRef]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    if (!ready.current) return;
    let p = player.current;

    if (!paused) {
      const c = readControls(controlsRef.current);
      const mv = toWorldMove(c.x, c.y, camYaw.current);
      // a held key jumps once; release and press again for the next
      const jump = c.jump && !jumpHeld.current;
      jumpHeld.current = c.jump;
      const wasGrounded = grounded(p);
      p = stepPlayer(p, { dx: mv.dx, dz: mv.dz, run: c.run, jump }, dt, level.interior ? { ...level, solids: cabinStoryRef?.current.chestOpen ? CABIN_OPEN_SOLIDS : CABIN_CLOSED_SOLIDS } : level);
      player.current = p;
      if (wasGrounded && !grounded(p)) sfx.jump();
      else if (!wasGrounded && grounded(p)) sfx.land();

      if (cabinStoryRef) {
        const result = stepCabinStory(cabinStoryRef.current,p,dt,level,controlsRef.current.interactQueued,residentWorlds);
        controlsRef.current.interactQueued=false;
        cabinStoryRef.current=result.story;
        const status=cabinStatus(result.story,p,!!level.interior), signature=JSON.stringify(status);
        if(signature!==lastCabinStatus.current){lastCabinStatus.current=signature;callbacks.current.onCabinStatus?.(status);}
        result.events.forEach(event=>callbacks.current.onCabinEvent?.(event));
        if(result.events.includes("caught")) return;
      }
      let encounter: ReturnType<typeof stepBearEncounter> | undefined;
      let bearTargetChanged = false;
      if (cabinStoryRef && residentWorlds && (!level.interior || outdoorSnapshotRef)) {
        const outdoorState = level.interior ? outdoorSnapshotRef!.current : undefined;
        const previousTarget = outdoorState ? outdoorState.bearTarget ?? null : bearTarget.current;
        encounter = stepBearEncounter(outdoorState?.bear ?? bear.current, previousTarget, cabinStoryRef.current.residents,
          level.interior ? null : p, dt, residentWorlds.outdoor, residentWorlds.cabin);
        cabinStoryRef.current = { ...cabinStoryRef.current, residents: encounter.residents };
        if (outdoorState && outdoorSnapshotRef) { outdoorSnapshotRef.current={...outdoorState,bear:encounter.bear,bearTarget:encounter.target}; }
        else { bearTargetChanged=JSON.stringify(previousTarget)!==JSON.stringify(encounter.target); bearTarget.current=encounter.target; }
        if (encounter.caughtResident !== null) callbacks.current.onCabinEvent?.("bear-caught");
      }
      if (!level.interior) {
        // the bear
        const before = bear.current.mode;
        const r = encounter ? { bear: encounter.bear, caught: encounter.foxCaught } : stepBear(bear.current, { x: p.x, z: p.z, y: p.y }, dt, level);
        bear.current = r.bear;
        if (r.bear.mode !== before || bearTargetChanged || !bearReported.current) {
          bearReported.current=true;
          callbacks.current.onBear?.(r.bear.mode, encounter?.target?.kind === "resident");
          if (r.bear.mode === "waking") sfx.grunt();
          if (r.bear.mode === "chasing") {
            sfx.growl();
            lastGrowl.current = t;
          }
        } else if (r.bear.mode === "chasing" && t - lastGrowl.current > 2.6) {
          sfx.growl();
          lastGrowl.current = t;
        }
        if (r.caught) {
          sfx.hit();
          p = { ...START_PLAYER };
          player.current = p;
          callbacks.current.onCaught?.("bear");
        }
        if (level.biome === "meadow") {
          const dogBefore = dog.current.mode;
          const d = stepDog(dog.current, { x: p.x, z: p.z, y: p.y }, dt, level);
          dog.current = d.dog;
          if (d.dog.mode !== dogBefore) {
            callbacks.current.onDog?.(d.dog.mode);
            if (d.dog.mode === "waking" || d.dog.mode === "chasing") {
              sfx.bark();
              lastBark.current = t;
            }
          } else if (d.dog.mode === "chasing" && t - lastBark.current > 2.6) {
            sfx.bark();
            lastBark.current = t;
          }
          if (d.caught) {
            sfx.hit();
            p = { ...START_PLAYER };
            player.current = p;
            callbacks.current.onCaught?.("dog");
          }
        }
      }
    } else {
      p = { ...p, speed: 0 };
      player.current = p;
    }

    const atDoor = nearDoor(p, !!level.interior);
    if (atDoor !== lastDoor.current) { lastDoor.current = atDoor; callbacks.current.onDoor?.(atDoor); }

    // gait
    const m = motion.current;
    const moving = p.speed > 0.1;
    const inAir = !grounded(p);
    const goal = moving ? 0.6 + 0.4 * (p.speed / RUN_SPEED) : 0;
    strideAmt.current += (goal - strideAmt.current) * (1 - Math.exp(-10 * dt));
    airAmt.current += ((inAir ? 1 : 0) - airAmt.current) * (1 - Math.exp(-14 * dt));
    if (!inAir) m.phase += (p.speed / STRIDE) * Math.PI * 2 * dt;
    m.stride = strideAmt.current;
    m.air = airAmt.current;
    m.bob = 0.14 * strideAmt.current * Math.abs(Math.sin(m.phase)) * (1 - m.air);
    m.wag = 0.16 * Math.sin(t * 5.2) + (moving ? 0.1 * Math.sin(m.phase) : 0);
    const half = Math.floor(m.phase / Math.PI);
    if (moving && !inAir && half !== lastStep.current) {
      lastStep.current = half;
      if (p.speed > 1) sfx.step();
    }

    // fox
    const fox = foxGroup.current;
    if (fox) {
      fox.position.set(p.x, height(p.x, p.z) + p.y, p.z);
      // nose up on the rise, down on the fall
      const pitch = THREE.MathUtils.clamp(-p.vy * 0.035, -0.4, 0.4) * m.air;
      fox.rotation.set(pitch, p.heading, 0, "YXZ");
      if (!shadowed.current && fox.children.length > 0) {
        fox.traverse((o) => {
          if (o instanceof THREE.Mesh) o.castShadow = true;
        });
        shadowed.current = true;
      }
    }

    // camera: the mouse (or a right-half touch) orbits it round the fox; left
    // alone it eases back behind the fox's heading while the fox moves
    const orbit = controlsRef.current.orbit;
    const turn = takeOrbitTurn(controlsRef.current);
    if (turn !== 0) {
      camYaw.current += turn;
      camFreeUntil.current = t + CAM_FREE_SECONDS;
    } else if (t > camFreeUntil.current) {
      const diff = Math.atan2(Math.sin(p.heading - camYaw.current), Math.cos(p.heading - camYaw.current));
      camYaw.current += diff * (1 - Math.exp(-(moving ? 1.2 : 0.25) * dt));
    }
    // pull in when a crown would swallow the camera; two passes, since
    // shortening for one tree can land the camera in the next
    let dist = (level.interior ? 20 : CAM_DIST) * controlsRef.current.zoom;
    const pitch = level.interior ? Math.max(.72,orbit.pitch) : orbit.pitch;
    const sy = Math.sin(camYaw.current) * Math.cos(pitch);
    const cy = Math.cos(camYaw.current) * Math.cos(pitch);
    for (let pass = 0; pass < 2; pass++) {
      for (const tr of level.trees) {
        if (Math.hypot(tr.x - p.x, tr.z - p.z) > dist + 6) continue;
        const d = Math.hypot(tr.x - (p.x - sy * dist), tr.z - (p.z - cy * dist));
        const r = 4.4 * (tr.h / 9);
        if (d < r) dist = Math.max(3.4, dist - (r - d) - 0.4);
      }
    }
    let cx = p.x - sy * dist;
    let cz = p.z - cy * dist;
    if (level.bounds) {
      cx = THREE.MathUtils.clamp(cx,level.bounds.minX-12,level.bounds.maxX+12);
      cz = THREE.MathUtils.clamp(cz,level.bounds.minZ-12,level.bounds.maxZ+12);
    }
    // never below the grass, however low the player drags it
    cameraFloor.current = THREE.MathUtils.damp(cameraFloor.current, level.interior ? p.ground : 0, 6, dt);
    const cyGoal = Math.max(cameraFloor.current + height(p.x, p.z) + Math.sin(pitch) * dist + 0.6, height(cx, cz) + 0.7);
    camGoal.set(cx, cyGoal, cz);
    if (!started.current) {
      camera.position.copy(camGoal);
      started.current = true;
    } else {
      camera.position.lerp(camGoal, 1 - Math.exp(-6 * dt));
    }
    look.set(p.x, height(p.x, p.z) + cameraFloor.current + 1.0, p.z);
    camera.lookAt(look);

    // shadow light rides along so the map stays sharp around the fox
    const l = light.current;
    if (l) {
      l.position.set(p.x + 16, 30, p.z + 10);
      target.position.set(p.x, 0, p.z);
      target.updateMatrixWorld();
    }

    // pickups
    if (!paused) {
      const ids = level.interior && p.y > .9 ? [] : collectNearby(level.acorns, collected.current, p.x, p.z);
      if (ids.length) {
        for (const id of ids) {
          collected.current.add(id);
          const a = level.acorns[id];
          puffs.current.push(new THREE.Vector3(a.x, height(a.x, a.z) + 0.15, a.z));
        }
        const n = collected.current.size;
        playPickup(n);
        callbacks.current.onPickup(n);
        if (n >= level.acorns.length) {
          playFanfare();
          callbacks.current.onComplete();
        }
      }
    }
  });

  return (
    <group>
      <directionalLight
        ref={light}
        color={level.biome === "snow" ? "#EAF4FF" : "#FFECC8"}
        intensity={2.1}
        position={[16, 30, 10]}
        target={target}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-near={1}
        shadow-camera-far={80}
        shadow-bias={-0.0006}
        shadow-normalBias={0.02}
      />
      <primitive object={target} />
      <group ref={foxGroup} scale={FOX_SCALE}>
        <FoxModel parts={parts} motion={motion} />
      </group>
      <Acorns level={level} collected={collected} />
      {cabinStoryRef && <CabinResidentsScene story={cabinStoryRef} paused={paused} indoor={!!level.interior} />}
      {level.interior && <FishFinds level={level} collected={collected} />}
      {!level.interior && <MeadowAnimal animal={bear} kind={level.biome === "snow" ? "Polar" : "Bear"} />}
      {!level.interior && level.biome === "meadow" && <MeadowAnimal animal={dog} kind="Dog" />}
      <Puffs queue={puffs} />
    </group>
  );
}

function Snowfall() {
  const points = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const rng = mulberry32(1234);
    return Float32Array.from({ length: 900 * 3 }, (_, i) => i % 3 === 1 ? rng() * 22 : (rng() - 0.5) * 130);
  }, []);
  useFrame((_, delta) => {
    if (!points.current) return;
    const p = points.current.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, (p.getY(i) - Math.min(delta, .05) * 1.1 + 22) % 22);
    p.needsUpdate = true;
  });
  return <points ref={points} frustumCulled={false}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
    <pointsMaterial color="#FFFFFF" size={0.1} transparent opacity={0.8} depthWrite={false} />
  </points>;
}

export function WorldScene(props: WorldSceneProps) {
  const snow = props.level.biome === "snow";
  const sky = props.level.interior ? "#544332" : snow ? "#C5DCEB" : SKY;
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ fov: 42, near: 0.3, far: 400, position: [0, 6, -10] }}
      gl={{ antialias: true }}
      style={{ touchAction: "none" }}
    >
      <color attach="background" args={[sky]} />
      <fogExp2 attach="fog" args={[sky, snow ? 0.010 : 0.013]} />
      <hemisphereLight args={[sky, snow ? "#92B4CB" : "#6E9B4E", 0.9]} />
      <directionalLight position={[-20, 12, -16]} intensity={0.35} color="#BFD8E8" />
      <Suspense fallback={null}>
        {props.level.interior ? <CabinInterior snow={snow} story={props.cabinStory} /> : <>
          <Terrain level={props.level} />
          <Hills snow={snow} />
          {snow && <Snowfall />}
          <Scenery level={props.level} />
          <CabinExterior snow={snow} />
        </>}
        <Sim {...props} />
      </Suspense>
    </Canvas>
  );
}

useGLTF.preload(KIT_URL);

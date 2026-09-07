import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { FoxModel, type FoxMotion } from "../parts/FoxModel";
import type { FoxParts } from "../parts/parts";
import {
  ACORN_COUNT,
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
  type PlayerState,
  START_BEAR,
  START_PLAYER,
  stepBear,
} from "./world";
import { readControls, type Controls } from "./input";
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
const CAM_BACK = 8.4;
const CAM_UP = 4.3;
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
  const { nodes } = useGLTF(KIT_URL) as unknown as { nodes: KitNodes };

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
    const oak = [at(level.landmark.x, level.landmark.z, 1, 0.3)];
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
      <Instances mesh={nodes.Oak_Trunk} items={placed.oak} castShadow />
      <Instances mesh={nodes.Oak_Crown} items={placed.oak} castShadow />
      <Instances mesh={nodes.Rock_A} items={placed.rocksA} castShadow receiveShadow />
      <Instances mesh={nodes.Rock_B} items={placed.rocksB} castShadow receiveShadow />
      <Instances mesh={nodes.Bush} items={placed.bushes} castShadow />
      <Instances mesh={nodes.Flower_Stem} items={placed.flowers} />
      <Instances mesh={nodes.Flower_Petal} items={placed.flowers} />
      <Instances mesh={nodes.Flower_Center} items={placed.flowers} />
      <Instances mesh={nodes.Clover} items={placed.clover} />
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
    const grass = new THREE.Color("#8CBB6C");
    const grassDark = new THREE.Color("#669E52");
    const forest = new THREE.Color("#4E8540");
    const sand = new THREE.Color("#E6D3A6");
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
        <meshStandardMaterial color="#4E8540" roughness={1} />
      </mesh>
    </group>
  );
}

/** Distant hills: soft blue-green silhouettes, lower contrast than the play space. */
function Hills() {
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
          <meshStandardMaterial color="#A6C6B3" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function Acorns({ level, collected }: { level: Level; collected: RefObject<Set<number>> }) {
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
    level.acorns.forEach((ac, i) => {
      const gone = collected.current.has(ac.id);
      const y = groundHeight(ac.x, ac.z) + 0.22 + 0.1 * Math.sin(t * 2.4 + i);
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
      <instancedMesh ref={nut} args={[nodes.Acorn_Nut.geometry, nodes.Acorn_Nut.material, ACORN_COUNT]} castShadow frustumCulled={false} />
      <instancedMesh ref={cap} args={[nodes.Acorn_Cap.geometry, nodes.Acorn_Cap.material, ACORN_COUNT]} castShadow frustumCulled={false} />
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

/** "Zz" that floats over the sleeping bear, drawn once to a canvas. */
function makeSnoreTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    g.font = "800 64px 'Baloo 2', 'Figtree', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 8;
    g.strokeStyle = "rgba(255,255,255,0.9)";
    g.strokeText("Zz", 64, 68);
    g.fillStyle = "#3A2718";
    g.fillText("Zz", 64, 68);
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

/** The bear: kit meshes, legs swung from the hip while it moves, Zz while asleep. */
function Bear({ bear }: { bear: RefObject<BearState> }) {
  const { nodes } = useGLTF(KIT_URL) as unknown as { nodes: KitNodes };
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const snore = useRef<THREE.Sprite>(null);
  const phase = useRef(0);
  const snoreTex = useMemo(() => makeSnoreTexture(), []);

  useFrame(({ clock }, delta) => {
    const b = bear.current;
    const g = root.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    g.position.set(b.x, groundHeight(b.x, b.z) - 0.05, b.z);
    g.rotation.y = b.heading;
    const moving = b.speed > 0.1;
    if (moving) phase.current += (b.speed / 2.6) * Math.PI * 2 * Math.min(delta, 0.05);
    legs.current.forEach((leg, i) => {
      if (!leg) return;
      const dir = i === 0 || i === 3 ? 1 : -1;
      leg.rotation.x = moving ? dir * Math.sin(phase.current) * 0.55 : 0;
    });
    const bd = body.current;
    if (bd) {
      const breathe = b.mode === "sleeping" ? 1 + 0.03 * Math.sin(t * 1.6) : 1;
      const bob = moving ? 0.06 * Math.abs(Math.sin(phase.current)) : 0;
      bd.scale.set(1, breathe, 1);
      bd.position.y = bob;
      // a lumbering roll while it runs
      bd.rotation.z = moving ? 0.06 * Math.sin(phase.current) : 0;
    }
    const z = snore.current;
    if (z) {
      z.visible = b.mode === "sleeping";
      z.position.set(0.4, 2.5 + 0.15 * Math.sin(t * 1.6), -0.6);
      const k = 0.55 + 0.08 * Math.sin(t * 1.6 + 1);
      z.scale.set(k, k, 1);
    }
  });

  return (
    <group ref={root}>
      <group ref={body}>
        <mesh geometry={nodes.Bear_Body.geometry} material={nodes.Bear_Body.material} castShadow />
        <mesh geometry={nodes.Bear_Snout.geometry} material={nodes.Bear_Snout.material} castShadow />
        <mesh geometry={nodes.Bear_Dark.geometry} material={nodes.Bear_Dark.material} />
      </group>
      {BEAR_LEGS.map(([x, z], i) => (
        <group
          key={i}
          position={[x, BEAR_HIP, z]}
          ref={(el) => {
            legs.current[i] = el;
          }}
        >
          <mesh geometry={nodes.Bear_Leg.geometry} material={nodes.Bear_Leg.material} castShadow />
        </group>
      ))}
      <sprite ref={snore} scale={[0.6, 0.6, 1]}>
        <spriteMaterial map={snoreTex} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}

export interface WorldSceneProps {
  parts: FoxParts;
  level: Level;
  controls: RefObject<Controls>;
  collected: RefObject<Set<number>>;
  /** Freeze the sim (completion overlay). */
  paused: boolean;
  onPickup: (count: number) => void;
  onComplete: () => void;
  /** The bear woke, gave up, or went back to sleep. */
  onBear?: (mode: BearMode) => void;
  /** The bear got the fox: it is back at the start. */
  onCaught?: () => void;
}

function Sim({ parts, level, controls, collected, paused, onPickup, onComplete, onBear, onCaught }: WorldSceneProps) {
  const camera = useThree((s) => s.camera);
  const foxGroup = useRef<THREE.Group>(null);
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  const player = useRef<PlayerState>({ ...START_PLAYER });
  const motion = useRef<FoxMotion>({ phase: 0, stride: 0, bob: 0, wag: 0, air: 0 });
  const jumpHeld = useRef(false);
  const airAmt = useRef(0);
  const camYaw = useRef(START_PLAYER.heading);
  const strideAmt = useRef(0);
  const lastStep = useRef(0);
  const shadowed = useRef(false);
  const puffs = useRef<THREE.Vector3[]>([]);
  const camGoal = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const started = useRef(false);

  const bear = useRef<BearState>({ ...START_BEAR });
  const lastGrowl = useRef(0);
  const callbacks = useRef({ onPickup, onComplete, onBear, onCaught });
  useEffect(() => {
    callbacks.current = { onPickup, onComplete, onBear, onCaught };
  }, [onPickup, onComplete, onBear, onCaught]);

  // dev-only: lets a script drop the fox somewhere (screenshots, bug repros)
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as { __meadow?: { teleport: (x: number, z: number) => void } };
    w.__meadow = {
      teleport: (x, z) => {
        player.current = { ...player.current, x, z, y: 0, vy: 0, ground: 0 };
      },
    };
    return () => {
      delete w.__meadow;
    };
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    let p = player.current;

    if (!paused) {
      const c = readControls(controls.current);
      const mv = toWorldMove(c.x, c.y, camYaw.current);
      // a held key jumps once; release and press again for the next
      const jump = c.jump && !jumpHeld.current;
      jumpHeld.current = c.jump;
      const wasGrounded = grounded(p);
      p = stepPlayer(p, { dx: mv.dx, dz: mv.dz, run: c.run, jump }, dt, level);
      player.current = p;
      if (wasGrounded && !grounded(p)) sfx.jump();
      else if (!wasGrounded && grounded(p)) sfx.land();

      // the bear
      const before = bear.current.mode;
      const r = stepBear(bear.current, { x: p.x, z: p.z, y: p.y }, dt, level);
      bear.current = r.bear;
      if (r.bear.mode !== before) {
        callbacks.current.onBear?.(r.bear.mode);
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
        callbacks.current.onCaught?.();
      }
    } else {
      p = { ...p, speed: 0 };
      player.current = p;
    }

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
      fox.position.set(p.x, groundHeight(p.x, p.z) + p.y, p.z);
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

    // camera: elevated, following behind, yaw eases toward the fox's heading
    const diff = Math.atan2(Math.sin(p.heading - camYaw.current), Math.cos(p.heading - camYaw.current));
    camYaw.current += diff * (1 - Math.exp(-(moving ? 1.8 : 0.4) * dt));
    // pull in when a crown would swallow the camera; two passes, since
    // shortening for one tree can land the camera in the next
    let back = CAM_BACK * controls.current.zoom;
    const sy = Math.sin(camYaw.current);
    const cy = Math.cos(camYaw.current);
    for (let pass = 0; pass < 2; pass++) {
      for (const tr of level.trees) {
        if (Math.hypot(tr.x - p.x, tr.z - p.z) > back + 6) continue;
        const d = Math.hypot(tr.x - (p.x - sy * back), tr.z - (p.z - cy * back));
        const r = 4.4 * (tr.h / 9);
        if (d < r) back = Math.max(3.2, back - (r - d) - 0.4);
      }
    }
    camGoal.set(p.x - sy * back, groundHeight(p.x, p.z) + CAM_UP * (back / CAM_BACK) + 0.6, p.z - cy * back);
    if (!started.current) {
      camera.position.copy(camGoal);
      started.current = true;
    } else {
      camera.position.lerp(camGoal, 1 - Math.exp(-6 * dt));
    }
    look.set(p.x, groundHeight(p.x, p.z) + 1.0, p.z);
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
      const ids = collectNearby(level.acorns, collected.current, p.x, p.z);
      if (ids.length) {
        for (const id of ids) {
          collected.current.add(id);
          const a = level.acorns[id];
          puffs.current.push(new THREE.Vector3(a.x, groundHeight(a.x, a.z) + 0.15, a.z));
        }
        const n = collected.current.size;
        playPickup(n);
        callbacks.current.onPickup(n);
        if (n >= ACORN_COUNT) {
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
        color="#FFECC8"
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
      <Bear bear={bear} />
      <Puffs queue={puffs} />
    </group>
  );
}

export function WorldScene(props: WorldSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ fov: 42, near: 0.3, far: 400, position: [0, 6, -10] }}
      gl={{ antialias: true }}
      style={{ touchAction: "none" }}
    >
      <color attach="background" args={[SKY]} />
      <fogExp2 attach="fog" args={[SKY, 0.013]} />
      <hemisphereLight args={[SKY, "#6E9B4E", 0.9]} />
      <directionalLight position={[-20, 12, -16]} intensity={0.35} color="#BFD8E8" />
      <Suspense fallback={null}>
        <Terrain level={props.level} />
        <Hills />
        <Scenery level={props.level} />
        <Sim {...props} />
      </Suspense>
    </Canvas>
  );
}

useGLTF.preload(KIT_URL);

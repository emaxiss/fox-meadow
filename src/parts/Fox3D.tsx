import { useMemo, useRef } from "react";
import { useFrame, type ThreeElements } from "@react-three/fiber";
import * as THREE from "three";
import {
  type FoxParts,
  findFurColor,
  findBellyColor,
  findEyeColor,
} from "./parts";

/**
 * Procedural 3D fox: soft primitives + toon shading, driven by the same
 * parts config as the SVG avatar. Fox faces +z, stands on y=0, ~2.8 tall.
 */

const INK = "#3A2718";
const BLUSH = "#FF9E7A";
const MOUTH_DARK = "#7C3A2D";
const TONGUE = "#FF8E7E";

/** 3-step gradient map shared by all toon materials. */
const gradientMap = new THREE.DataTexture(
  new Uint8Array([110, 190, 255]),
  3,
  1,
  THREE.RedFormat,
);
gradientMap.minFilter = THREE.NearestFilter;
gradientMap.magFilter = THREE.NearestFilter;
gradientMap.needsUpdate = true;

const WHITE = new THREE.MeshBasicMaterial({ color: "#FFFFFF" });

function useToon(color: string) {
  return useMemo(
    () => new THREE.MeshToonMaterial({ color, gradientMap }),
    [color],
  );
}

interface Mats {
  fur: THREE.Material;
  shade: THREE.Material;
  belly: THREE.Material;
  eye: THREE.Material;
  ink: THREE.Material;
  blush: THREE.Material;
  mouth: THREE.Material;
  tongue: THREE.Material;
}

/** Springy pop when `trigger` changes (scales the group). */
function PopGroup({
  trigger,
  children,
  ...props
}: { trigger: string; children: React.ReactNode } & ThreeElements["group"]) {
  const ref = useRef<THREE.Group>(null);
  const prev = useRef(trigger);
  const t = useRef(1);

  useFrame((_, delta) => {
    if (prev.current !== trigger) {
      prev.current = trigger;
      t.current = 0;
    }
    if (!ref.current) return;
    if (t.current < 1.2) {
      t.current += delta * 2.2;
      const x = Math.max(t.current, 0);
      const s =
        1 - 0.3 * Math.exp(-9 * x) + 0.22 * Math.exp(-6 * x) * Math.sin(14 * x);
      ref.current.scale.setScalar(s);
    } else {
      ref.current.scale.setScalar(1);
    }
  });

  return (
    <group ref={ref} {...props}>
      {children}
    </group>
  );
}

function Sphere({
  pos,
  r,
  scale,
  mat,
}: {
  pos: [number, number, number];
  r: number;
  scale?: [number, number, number];
  mat: THREE.Material;
}) {
  return (
    <mesh position={pos} scale={scale} material={mat}>
      <sphereGeometry args={[r, 32, 24]} />
    </mesh>
  );
}

/* ---------------- body ---------------- */

function Body({ shape, m }: { shape: string; m: Mats }) {
  const blobs: { pos: [number, number, number]; r: number; scale?: [number, number, number] }[] =
    (() => {
      switch (shape) {
        case "bean":
          return [
            { pos: [0, 0.85, 0], r: 0.95, scale: [0.95, 0.9, 0.9] },
            { pos: [0, 1.35, 0], r: 0.66, scale: [1, 1, 0.95] },
          ];
        case "chunky":
          return [{ pos: [0, 0.92, 0], r: 0.95, scale: [1.32, 0.92, 1.05] }];
        case "tall":
          return [{ pos: [0, 1.05, 0], r: 0.85, scale: [0.88, 1.32, 0.88] }];
        default: // round
          return [{ pos: [0, 0.95, 0], r: 0.95, scale: [1.02, 1, 0.94] }];
      }
    })();

  const bellyZ = shape === "chunky" ? 0.62 : 0.52;
  return (
    <group>
      {blobs.map((b, i) => (
        <Sphere key={i} pos={b.pos} r={b.r} scale={b.scale} mat={m.fur} />
      ))}
      {/* haunches */}
      <Sphere pos={[-0.62, 0.52, -0.1]} r={0.42} mat={m.fur} />
      <Sphere pos={[0.62, 0.52, -0.1]} r={0.42} mat={m.fur} />
      {/* belly patch */}
      <Sphere
        pos={[0, 0.88, bellyZ]}
        r={0.55}
        scale={[0.85, 1.05, 0.55]}
        mat={m.belly}
      />
    </group>
  );
}

/* ---------------- legs ---------------- */

function Legs({ style, m }: { style: string; m: Mats }) {
  const sides = [-0.42, 0.42];
  return (
    <group>
      {sides.map((x) => {
        switch (style) {
          case "long":
            return (
              <group key={x}>
                <mesh position={[x, 0.5, 0.38]} material={m.fur}>
                  <capsuleGeometry args={[0.19, 0.62, 8, 16]} />
                </mesh>
                <Sphere pos={[x, 0.16, 0.5]} r={0.15} scale={[1.1, 0.7, 1.3]} mat={m.belly} />
              </group>
            );
          case "socks":
            return (
              <group key={x}>
                <mesh position={[x, 0.42, 0.38]} material={m.fur}>
                  <capsuleGeometry args={[0.22, 0.34, 8, 16]} />
                </mesh>
                <mesh position={[x, 0.22, 0.38]} material={m.belly}>
                  <capsuleGeometry args={[0.23, 0.08, 8, 16]} />
                </mesh>
              </group>
            );
          default: // stubby
            return (
              <group key={x}>
                <mesh position={[x, 0.38, 0.38]} material={m.fur}>
                  <capsuleGeometry args={[0.23, 0.28, 8, 16]} />
                </mesh>
                <Sphere pos={[x, 0.16, 0.52]} r={0.16} scale={[1.1, 0.65, 1.25]} mat={m.belly} />
              </group>
            );
        }
      })}
    </group>
  );
}

/* ---------------- tail ---------------- */

function Tail({ style, m }: { style: string; m: Mats }) {
  switch (style) {
    case "curl": {
      const beads: [number, number, number][] = [];
      for (let i = 0; i < 7; i++) {
        const a = -0.6 + i * 0.55;
        beads.push([
          0.75 + 0.35 * Math.cos(a),
          0.6 + 0.35 * Math.sin(a) + i * 0.05,
          -0.75,
        ]);
      }
      return (
        <group>
          {beads.map((p, i) => (
            <Sphere key={i} pos={p} r={0.2} mat={i === beads.length - 1 ? m.belly : m.fur} />
          ))}
        </group>
      );
    }
    case "thin":
      return (
        <group>
          <Sphere pos={[0.55, 0.32, -0.55]} r={0.16} mat={m.fur} />
          <Sphere pos={[0.95, 0.3, -0.25]} r={0.15} mat={m.fur} />
          <Sphere pos={[1.22, 0.32, 0.08]} r={0.14} mat={m.fur} />
          <Sphere pos={[1.4, 0.36, 0.35]} r={0.13} mat={m.belly} />
        </group>
      );
    case "stub":
      return (
        <group>
          <Sphere pos={[0, 0.62, -0.88]} r={0.3} mat={m.fur} />
          <Sphere pos={[0, 0.75, -1.02]} r={0.16} mat={m.belly} />
        </group>
      );
    default: // bushy
      return (
        <group>
          <Sphere pos={[0.6, 0.45, -0.55]} r={0.46} mat={m.fur} />
          <Sphere pos={[1.08, 0.45, -0.2]} r={0.38} mat={m.fur} />
          <Sphere pos={[1.34, 0.48, 0.18]} r={0.32} mat={m.fur} />
          <Sphere pos={[1.47, 0.52, 0.48]} r={0.26} mat={m.belly} />
        </group>
      );
  }
}

/* ---------------- head ---------------- */

function HeadShape({ shape, m }: { shape: string; m: Mats }) {
  switch (shape) {
    case "wedge":
      return (
        <group>
          <Sphere pos={[0, 0, 0]} r={0.72} scale={[1.02, 0.94, 0.98]} mat={m.fur} />
          {/* cheek wedges */}
          <mesh position={[-0.6, -0.18, 0.1]} rotation={[0, 0, Math.PI / 2.2]} material={m.fur}>
            <coneGeometry args={[0.2, 0.5, 16]} />
          </mesh>
          <mesh position={[0.6, -0.18, 0.1]} rotation={[0, 0, -Math.PI / 2.2]} material={m.fur}>
            <coneGeometry args={[0.2, 0.5, 16]} />
          </mesh>
        </group>
      );
    case "chubby":
      return <Sphere pos={[0, 0, 0]} r={0.72} scale={[1.22, 0.9, 1]} mat={m.fur} />;
    case "heart":
      return (
        <group>
          <Sphere pos={[0, 0.05, 0]} r={0.72} scale={[1.15, 0.95, 0.95]} mat={m.fur} />
          <Sphere pos={[0, -0.42, 0.12]} r={0.34} scale={[1, 0.9, 0.9]} mat={m.fur} />
        </group>
      );
    default: // round
      return <Sphere pos={[0, 0, 0]} r={0.72} mat={m.fur} />;
  }
}

function Ears({ style, m }: { style: string; m: Mats }) {
  const ear = (side: 1 | -1) => {
    switch (style) {
      case "big":
        return (
          <group position={[side * 0.42, 0.52, -0.02]} rotation={[0, 0, -side * 0.32]}>
            <mesh material={m.fur}>
              <coneGeometry args={[0.3, 0.85, 20]} />
            </mesh>
            <mesh position={[0, -0.08, 0.12]} material={m.shade}>
              <coneGeometry args={[0.17, 0.5, 16]} />
            </mesh>
          </group>
        );
      case "round":
        return (
          <group position={[side * 0.46, 0.55, 0]}>
            <Sphere pos={[0, 0, 0]} r={0.27} scale={[1, 1, 0.6]} mat={m.fur} />
            <Sphere pos={[0, 0, 0.12]} r={0.15} scale={[1, 1, 0.5]} mat={m.shade} />
          </group>
        );
      case "folded":
        return (
          <group position={[side * 0.5, 0.42, -0.02]} rotation={[0, 0, -side * 1.05]}>
            <mesh material={m.fur}>
              <coneGeometry args={[0.26, 0.55, 20]} />
            </mesh>
            <mesh position={[0, -0.05, 0.1]} material={m.shade}>
              <coneGeometry args={[0.14, 0.32, 16]} />
            </mesh>
          </group>
        );
      default: // pointy
        return (
          <group position={[side * 0.44, 0.62, -0.02]} rotation={[0, 0, -side * 0.3]}>
            <mesh material={m.fur}>
              <coneGeometry args={[0.3, 0.75, 20]} />
            </mesh>
            <mesh position={[0, -0.02, 0.13]} material={m.shade}>
              <coneGeometry args={[0.17, 0.45, 16]} />
            </mesh>
          </group>
        );
    }
  };
  return (
    <group>
      {ear(-1)}
      {ear(1)}
    </group>
  );
}

function Eyes({ style, m }: { style: string; m: Mats }) {
  const eye = (side: 1 | -1) => {
    const pos: [number, number, number] = [side * 0.28, 0.08, 0.58];
    switch (style) {
      case "happy":
        return (
          <mesh
            position={pos}
            rotation={[0.25, 0, 0]}
            material={m.eye}
          >
            <torusGeometry args={[0.1, 0.03, 10, 20, Math.PI]} />
          </mesh>
        );
      case "sparkle":
        return (
          <group position={pos}>
            <Sphere pos={[0, 0, 0]} r={0.13} mat={m.eye} />
            <Sphere pos={[-0.04, 0.04, 0.1]} r={0.045} mat={m.ink} />
            <Sphere pos={[-0.04, 0.04, 0.11]} r={0.04} scale={[1, 1, 0.5]} mat={WHITE} />
            <Sphere pos={[0.05, -0.03, 0.11]} r={0.025} scale={[1, 1, 0.5]} mat={WHITE} />
          </group>
        );
      case "sleepy":
        return (
          <group position={pos} rotation={[0.15, 0, 0]}>
            <Sphere pos={[0, 0, 0]} r={0.11} scale={[1, 0.4, 0.8]} mat={m.eye} />
          </group>
        );
      default: // round
        return (
          <group position={pos}>
            <Sphere pos={[0, 0, 0]} r={0.11} mat={m.eye} />
            <Sphere pos={[-0.035, 0.035, 0.09]} r={0.035} mat={WHITE} />
          </group>
        );
    }
  };
  return (
    <group>
      {eye(-1)}
      {eye(1)}
    </group>
  );
}

function Nose({ style, m }: { style: string; m: Mats }) {
  switch (style) {
    case "triangle":
      return (
        <mesh position={[0, -0.13, 0.92]} rotation={[Math.PI, 0, 0]} material={m.ink}>
          <coneGeometry args={[0.09, 0.12, 4]} />
        </mesh>
      );
    case "heart":
      return (
        <group position={[0, -0.11, 0.9]}>
          <Sphere pos={[-0.05, 0.02, 0]} r={0.055} mat={m.ink} />
          <Sphere pos={[0.05, 0.02, 0]} r={0.055} mat={m.ink} />
          <Sphere pos={[0, -0.045, 0]} r={0.055} scale={[1.15, 1, 1]} mat={m.ink} />
        </group>
      );
    case "big":
      return <Sphere pos={[0, -0.12, 0.9]} r={0.13} scale={[1.15, 0.95, 0.8]} mat={m.ink} />;
    default: // button
      return <Sphere pos={[0, -0.12, 0.9]} r={0.085} scale={[1.2, 0.9, 0.8]} mat={m.ink} />;
  }
}

function Mouth({ style, m }: { style: string; m: Mats }) {
  switch (style) {
    case "open":
      return (
        <group position={[0, -0.33, 0.72]}>
          <Sphere pos={[0, 0, 0]} r={0.13} scale={[1.1, 0.85, 0.5]} mat={m.mouth} />
          <Sphere pos={[0, -0.05, 0.05]} r={0.07} scale={[1, 0.6, 0.6]} mat={m.tongue} />
        </group>
      );
    case "tongue":
      return (
        <group>
          <mesh position={[0, -0.28, 0.74]} rotation={[0.35, 0, Math.PI]} material={m.ink}>
            <torusGeometry args={[0.1, 0.024, 10, 20, Math.PI]} />
          </mesh>
          <Sphere pos={[0, -0.42, 0.74]} r={0.075} scale={[1, 1.25, 0.55]} mat={m.tongue} />
        </group>
      );
    case "cat":
      return (
        <group position={[0, -0.28, 0.76]} rotation={[0.35, 0, Math.PI]}>
          <mesh position={[-0.07, 0, 0]} material={m.ink}>
            <torusGeometry args={[0.06, 0.022, 10, 16, Math.PI]} />
          </mesh>
          <mesh position={[0.07, 0, 0]} material={m.ink}>
            <torusGeometry args={[0.06, 0.022, 10, 16, Math.PI]} />
          </mesh>
        </group>
      );
    default: // smile
      return (
        <mesh position={[0, -0.3, 0.82]} rotation={[0.35, 0, Math.PI]} material={m.ink}>
          <torusGeometry args={[0.11, 0.026, 10, 20, Math.PI]} />
        </mesh>
      );
  }
}

/* ---------------- fluff ---------------- */

function ChestFloof({ m }: { m: Mats }) {
  // flattened fan of tufts hugging the chest, not floating in front
  return (
    <group>
      <Sphere pos={[0, 1.42, 0.7]} r={0.24} scale={[1.1, 1, 0.55]} mat={m.belly} />
      <Sphere pos={[-0.26, 1.34, 0.66]} r={0.19} scale={[1, 1.15, 0.5]} mat={m.belly} />
      <Sphere pos={[0.26, 1.34, 0.66]} r={0.19} scale={[1, 1.15, 0.5]} mat={m.belly} />
      <Sphere pos={[-0.13, 1.18, 0.74]} r={0.16} scale={[1, 1.2, 0.5]} mat={m.belly} />
      <Sphere pos={[0.13, 1.18, 0.74]} r={0.16} scale={[1, 1.2, 0.5]} mat={m.belly} />
    </group>
  );
}

function CheekTufts({ m }: { m: Mats }) {
  const tuft = (side: 1 | -1) => (
    <group position={[side * 0.62, -0.28, 0.1]} rotation={[0, 0, -side * 2.2]}>
      <mesh material={m.fur}>
        <coneGeometry args={[0.14, 0.3, 12]} />
      </mesh>
      <mesh position={[side * 0.1, 0.08, 0]} rotation={[0, 0, side * 0.5]} material={m.fur}>
        <coneGeometry args={[0.11, 0.26, 12]} />
      </mesh>
    </group>
  );
  return (
    <group>
      {tuft(-1)}
      {tuft(1)}
    </group>
  );
}

/* ---------------- fox ---------------- */

export function Fox3D({ parts }: { parts: FoxParts }) {
  const furC = findFurColor(parts.furColor);
  const fur = useToon(furC.main);
  const shade = useToon(furC.shade);
  const belly = useToon(findBellyColor(parts.bellyColor).color);
  const eye = useToon(findEyeColor(parts.eyeColor).color);
  const ink = useToon(INK);
  const blush = useToon(BLUSH);
  const mouth = useToon(MOUTH_DARK);
  const tongue = useToon(TONGUE);
  const m: Mats = { fur, shade, belly, eye, ink, blush, mouth, tongue };

  const whole = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (whole.current) {
      // idle breathing
      whole.current.scale.y = 1 + 0.015 * Math.sin(t * 2.1);
      whole.current.scale.x = 1 - 0.008 * Math.sin(t * 2.1);
    }
    if (headRef.current) {
      // gentle curious head tilt
      headRef.current.rotation.z = 0.05 * Math.sin(t * 0.7);
      headRef.current.rotation.x = 0.03 * Math.sin(t * 1.3 + 1);
    }
  });

  const fluffy = parts.fur === "fluffy";

  return (
    <group ref={whole}>
      <PopGroup trigger={parts.tail}>
        <Tail style={parts.tail} m={m} />
      </PopGroup>
      <PopGroup trigger={parts.body}>
        <Body shape={parts.body} m={m} />
      </PopGroup>
      {fluffy && (
        <PopGroup trigger="floof">
          <ChestFloof m={m} />
        </PopGroup>
      )}
      <PopGroup trigger={parts.legs}>
        <Legs style={parts.legs} m={m} />
      </PopGroup>

      <group ref={headRef} position={[0, 2.24, 0.1]}>
        <PopGroup trigger={parts.ears}>
          <Ears style={parts.ears} m={m} />
        </PopGroup>
        <PopGroup trigger={parts.head}>
          <HeadShape shape={parts.head} m={m} />
        </PopGroup>
        {fluffy && <CheekTufts m={m} />}
        {/* muzzle */}
        <Sphere pos={[0, -0.16, 0.5]} r={0.3} scale={[1.15, 0.72, 0.85]} mat={m.belly} />
        {/* blush */}
        <Sphere pos={[-0.45, -0.1, 0.5]} r={0.1} scale={[1.2, 0.65, 0.5]} mat={m.blush} />
        <Sphere pos={[0.45, -0.1, 0.5]} r={0.1} scale={[1.2, 0.65, 0.5]} mat={m.blush} />
        <PopGroup trigger={`${parts.eyes}-${parts.eyeColor}`}>
          <Eyes style={parts.eyes} m={m} />
        </PopGroup>
        <PopGroup trigger={parts.nose}>
          <Nose style={parts.nose} m={m} />
        </PopGroup>
        <PopGroup trigger={parts.mouth}>
          <Mouth style={parts.mouth} m={m} />
        </PopGroup>
      </group>
    </group>
  );
}

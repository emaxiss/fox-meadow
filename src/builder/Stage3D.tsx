import { Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { FoxModel } from "../parts/FoxModel";
import type { FoxParts } from "../parts/parts";

export type StageView = "full" | "head";

/** Camera framings: whole fox, or a close-up on the face for the Face tab. */
const FRAMING: Record<StageView, { position: [number, number, number]; target: [number, number, number] }> = {
  full: { position: [0, 1.9, 5.4], target: [0, 0.05, 0] },
  head: { position: [0, 1.02, 4.6], target: [0, 0.6, 0] },
};

/** Glides the camera between framings when the view changes; hands off to the
 *  user's drag once it has settled. */
function CameraRig({ view, extraHeight, controls }: { view: StageView; extraHeight: number; controls: React.RefObject<OrbitControlsImpl | null> }) {
  const camera = useThree((s) => s.camera);
  const goal = useRef<{ position: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  useEffect(() => {
    const f = FRAMING[view];
    const lift = view === "full" ? extraHeight : 0;
    goal.current = {
      position: new THREE.Vector3(f.position[0], f.position[1] + lift * 0.5, f.position[2] + lift * 1.8),
      target: new THREE.Vector3(f.target[0], f.target[1] + lift * 0.5, f.target[2]),
    };
  }, [view, extraHeight]);

  useFrame((_, delta) => {
    const g = goal.current;
    const c = controls.current;
    if (!g || !c) return;
    const k = 1 - Math.exp(-7 * Math.min(delta, 0.05));
    camera.position.lerp(g.position, k);
    c.target.lerp(g.target, k);
    c.update();
    if (camera.position.distanceTo(g.position) < 0.01 && c.target.distanceTo(g.target) < 0.01) {
      camera.position.copy(g.position);
      c.target.copy(g.target);
      c.update();
      goal.current = null;
    }
  });
  return null;
}

export function Stage3D({ parts, view = "full" }: { parts: FoxParts; view?: StageView }) {
  const controls = useRef<OrbitControlsImpl | null>(null);
  const extraHeight = (parts.body === "tall" ? 0.75 : parts.body === "bean" ? 0.44 : parts.body === "chunky" ? 0.38 : 0)
    + (parts.head === "heart" ? 0.12 : 0) + (parts.ears === "big" ? 0.25 : 0);
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: FRAMING.full.position, fov: 36 }}
      gl={{ antialias: true, alpha: true }}
      style={{ borderRadius: "inherit", touchAction: "none" }}
    >
      <ambientLight intensity={0.85} />
      <directionalLight position={[3.5, 6, 4]} intensity={1.35} />
      <directionalLight position={[-4, 3, -3]} intensity={0.5} color="#FFD9B0" />
      <Suspense fallback={null}>
        <group position={[0, -1.45, 0]}>
          <FoxModel parts={parts} />
          <ContactShadows
            position={[0, 0.01, 0]}
            opacity={0.32}
            scale={8}
            blur={2.8}
            far={3.2}
            color="#4E2706"
          />
        </group>
      </Suspense>
      <OrbitControls
        ref={controls}
        enablePan={false}
        enableZoom={false}
        minPolarAngle={1.15}
        maxPolarAngle={1.65}
        target={FRAMING.full.target}
      />
      <CameraRig view={view} extraHeight={extraHeight} controls={controls} />
    </Canvas>
  );
}

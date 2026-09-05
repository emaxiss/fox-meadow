import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { FoxModel } from "../parts/FoxModel";
import type { FoxParts } from "../parts/parts";

export function Stage3D({ parts }: { parts: FoxParts }) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 1.9, 5.4], fov: 36 }}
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
        enablePan={false}
        enableZoom={false}
        minPolarAngle={1.15}
        maxPolarAngle={1.65}
        autoRotate
        autoRotateSpeed={0.7}
        target={[0, 0.05, 0]}
      />
    </Canvas>
  );
}

import { Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useThree } from "@react-three/fiber";
import { FoxModel, type FoxMotion } from "../../src/parts/FoxModel";
import { FoxAvatar } from "../../src/parts/FoxAvatar";
import { DEFAULT_PARTS, SLOT_OPTIONS, type FoxParts } from "../../src/parts/parts";
import { drawFox } from "../../src/runner/foxSprite";
import { foxPose } from "../../src/runner/pose";
import { createRunnerState } from "../../src/runner/engine";

declare global { interface Window { foxAudit: { options: typeof SLOT_OPTIONS; set: (p: Partial<FoxParts>, label?: string, motion?: FoxMotion | null) => void } } }
function Camera() { const { camera } = useThree(); useEffect(() => { camera.lookAt(0, 1.4, 0); }, [camera]); return null; }
export function Review() {
  const [parts, setParts] = useState(DEFAULT_PARTS);
  const [label, setLabel] = useState("Default fox");
  const motion = useRef<FoxMotion | null>(null);
  const sprite = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    window.foxAudit = { options: SLOT_OPTIONS, set(p, label = "Fox", m = null) { motion.current = m; setParts({ ...DEFAULT_PARTS, ...p }); setLabel(label); } };
  }, []);
  useEffect(() => {
    const ctx = sprite.current?.getContext("2d"); if (!ctx) return;
    ctx.clearRect(0, 0, 600, 160); ctx.save(); ctx.translate(190, 148); ctx.scale(1.2, 1.2);
    drawFox(ctx, parts, foxPose(createRunnerState(), 0)); ctx.restore();
  }, [parts]);
  return <><h1>{label}</h1><div id="stage"><Canvas orthographic camera={{ position: [0, 3.8, 14], zoom: 87 }} dpr={1} gl={{ preserveDrawingBuffer: true }}>
    <Camera /><ambientLight intensity={0.9} /><directionalLight position={[3,6,5]} intensity={1.3} /><directionalLight position={[-4,3,-3]} intensity={0.6} />
    <Suspense fallback={null}>{[0, -0.65, -Math.PI / 2, Math.PI].map((a, i) => <group key={i} position={[(i - 1.5) * 3.35, 0, 0]} rotation={[0,a,0]} scale={0.78}><FoxModel parts={parts} motion={motion} /></group>)}</Suspense>
  </Canvas></div><div className="labels"><span>Front</span><span>Three-quarter</span><span>Side</span><span>Rear</span></div><div id="thumbs"><FoxAvatar parts={parts}/><span>Picker thumbnail</span><canvas ref={sprite} width={600} height={160}/><span>Runner</span></div></>;
}
createRoot(document.getElementById("root")!).render(<Review />);

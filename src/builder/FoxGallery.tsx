import { Suspense, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, OrbitControls, PerspectiveCamera, View } from "@react-three/drei";
import { usePartsStore, type SavedFox } from "../state/partsStore";
import { FoxModel } from "../parts/FoxModel";
import { foxFraming } from "../parts/framing";
import { ConfirmDialog } from "./ConfirmDialog";

interface Props {
  onEdit: (id: string) => void;
  onPlay: (id: string) => void;
  onExplore: (id: string) => void;
  onNew: () => void;
  onBack: () => void;
}

function FoxCard({
  fox,
  index,
  current,
  onEdit,
  onPlay,
  onExplore,
  onDelete,
}: {
  fox: SavedFox;
  index: number;
  current: boolean;
  onEdit: () => void;
  onPlay: () => void;
  onExplore: () => void;
  onDelete: () => void;
}) {
  const name = fox.parts.name.trim() || "Unnamed fox";
  const framing = foxFraming(fox.parts, "full", 1, 34);
  return (
    <li className={`gallery-card${current ? " current" : ""}`} style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}>
      <View className="gallery-card-view" aria-label={`${name} in 3D, drag to spin`}>
        <PerspectiveCamera makeDefault position={framing.position} fov={34} />
        <ambientLight intensity={0.85} />
        <directionalLight position={[3.5, 6, 4]} intensity={1.35} />
        <directionalLight position={[-4, 3, -3]} intensity={0.5} color="#FFD9B0" />
        <Suspense fallback={null}>
          <group position={[0, -1.45, 0]}>
            <FoxModel parts={fox.parts} />
            <ContactShadows position={[0, 0.01, 0]} opacity={0.32} scale={8} blur={2.8} far={3.2} color="#4E2706" />
          </group>
        </Suspense>
        <OrbitControls
          makeDefault
          enablePan={false}
          enableZoom={false}
          minPolarAngle={1.15}
          maxPolarAngle={1.65}
          target={framing.target}
        />
      </View>

      <div className="gallery-card-body">
        <h2 className="gallery-card-name">{name}</h2>
        <div className="fox-record" aria-label={`Best run ${fox.best} metres`}>
          <span className="fox-record-label">🏆 Best run</span>
          <strong className="fox-record-value">{fox.best} m</strong>
        </div>
        <div className="gallery-card-actions">
          <button type="button" className="play-btn" onClick={onPlay}>
            Play 🏃
          </button>
          <button type="button" className="explore-btn" onClick={onExplore}>
            Explore 🌳
          </button>
          <button type="button" className="surprise-btn" onClick={onEdit}>
            Edit
          </button>
          <button type="button" className="gallery-delete" onClick={onDelete}>
            Delete
          </button>
        </div>
      </div>
    </li>
  );
}

/** Every saved fox as a wide card with a live 3D view, its record and its actions. */
export function FoxGallery({ onEdit, onPlay, onExplore, onNew, onBack }: Props) {
  const saved = usePartsStore((s) => s.saved);
  const currentId = usePartsStore((s) => s.currentId);
  const removeFox = usePartsStore((s) => s.removeFox);
  const [pendingDelete, setPendingDelete] = useState<SavedFox | null>(null);
  const root = useRef<HTMLElement>(null);

  return (
    <main className="gallery" ref={root}>
      <header className="runner-header">
        <button type="button" className="back-btn" onClick={onBack}>
          ← Lobby
        </button>
        <h1>My foxes</h1>
        <button type="button" className="save-btn" onClick={onNew}>
          + New fox
        </button>
      </header>

      {saved.length === 0 ? (
        <p className="gallery-empty">
          No foxes yet. Build one and hit <strong>Save my fox</strong> to keep it here.
        </p>
      ) : (
        <ul className="fox-list" aria-label="Saved foxes">
          {saved.map((fox, i) => (
            <FoxCard
              key={fox.id}
              fox={fox}
              index={i}
              current={fox.id === currentId}
              onEdit={() => onEdit(fox.id)}
              onPlay={() => onPlay(fox.id)}
              onExplore={() => onExplore(fox.id)}
              onDelete={() => setPendingDelete(fox)}
            />
          ))}
        </ul>
      )}

      {/* one shared WebGL canvas renders every card's View */}
      <Canvas
        eventSource={root as React.RefObject<HTMLElement>}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        className="gallery-canvas"
        style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", pointerEvents: "none" }}
      >
        <View.Port />
      </Canvas>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={`Say goodbye to ${pendingDelete?.parts.name.trim() || "this fox"}?`}
        body="This fox and its best run will be gone for good."
        confirmLabel="Delete fox"
        onConfirm={() => {
          if (pendingDelete) removeFox(pendingDelete.id);
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </main>
  );
}

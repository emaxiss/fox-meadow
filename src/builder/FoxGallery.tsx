import { Suspense, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, OrbitControls, PerspectiveCamera, View } from "@react-three/drei";
import { usePartsStore, type SavedFox } from "../state/partsStore";
import { FoxModel } from "../parts/FoxModel";
import { describeParts, type PartChip } from "../parts/parts";
import { ConfirmDialog } from "./ConfirmDialog";

interface Props {
  onEdit: (id: string) => void;
  onPlay: (id: string) => void;
  onExplore: (id: string) => void;
  onNew: () => void;
  onBack: () => void;
}

function Chips({ title, chips }: { title: string; chips: PartChip[] }) {
  return (
    <div className="fox-attr-group">
      <span className="fox-attr-title">{title}</span>
      <ul className="fox-chips">
        {chips.map((c) => (
          <li key={c.label} className="chip">
            {c.swatch && <span className="chip-swatch" style={{ background: c.swatch }} aria-hidden />}
            <span className="chip-label">{c.label}</span>
            <span className="chip-value">{c.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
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
  const d = describeParts(fox.parts);
  return (
    <li className={`fox-card${current ? " current" : ""}`} style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}>
      <View className="fox-card-view" aria-label={`${name} in 3D, drag to spin`}>
        <PerspectiveCamera makeDefault position={[0, 1.9, 5.4]} fov={36} />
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
          target={[0, 0.05, 0]}
        />
      </View>

      <div className="fox-card-body">
        <h2 className="fox-card-name">{name}</h2>
        <Chips title="Body" chips={d.body} />
        <Chips title="Face" chips={d.face} />
        <Chips title="Colors" chips={d.colors} />
      </div>

      <div className="fox-card-side">
        <div className="fox-record" aria-label={`Best run ${fox.best} metres`}>
          <span className="fox-record-label">🏆 Best run</span>
          <strong className="fox-record-value">{fox.best} m</strong>
        </div>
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
    </li>
  );
}

/** Every saved fox as a wide card with a live 3D view, its attributes and its record. */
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
          ← Builder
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

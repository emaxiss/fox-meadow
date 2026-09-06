import { usePartsStore } from "../state/partsStore";
import { FoxAvatar } from "../parts/FoxAvatar";

interface Props {
  onEdit: (id: string) => void;
  onPlay: (id: string) => void;
  onNew: () => void;
  onBack: () => void;
}

/** Every saved fox as a card: edit it, run with it, or let it go. */
export function FoxGallery({ onEdit, onPlay, onNew, onBack }: Props) {
  const saved = usePartsStore((s) => s.saved);
  const currentId = usePartsStore((s) => s.currentId);
  const removeFox = usePartsStore((s) => s.removeFox);

  return (
    <main className="gallery">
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
        <ul className="gallery-grid" aria-label="Saved foxes">
          {saved.map((fox, i) => {
            const name = fox.parts.name.trim() || "Unnamed fox";
            return (
              <li
                key={fox.id}
                className={`gallery-card${fox.id === currentId ? " current" : ""}`}
                style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
              >
                <div className="gallery-avatar">
                  <FoxAvatar parts={fox.parts} />
                </div>
                <h2 className="gallery-name">{name}</h2>
                <div className="gallery-actions">
                  <button type="button" className="play-btn" onClick={() => onPlay(fox.id)}>
                    Play 🏃
                  </button>
                  <button type="button" className="surprise-btn" onClick={() => onEdit(fox.id)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="gallery-delete"
                    onClick={() => {
                      if (window.confirm(`Say goodbye to ${name}?`)) removeFox(fox.id);
                    }}
                    aria-label={`Delete ${name}`}
                  >
                    ✕
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

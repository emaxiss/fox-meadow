import { SCENES } from "../foxes/foxes";

interface Props {
  selectedId: string;
  onSelect: (id: string) => void;
}

export function ScenePicker({ selectedId, onSelect }: Props) {
  return (
    <div className="scene-picker" role="radiogroup" aria-label="Choose a scene">
      {SCENES.map((scene) => {
        const selected = scene.id === selectedId;
        return (
          <button
            key={scene.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={scene.label}
            className={selected ? "scene-card scene-card-selected" : "scene-card"}
            onClick={() => onSelect(scene.id)}
          >
            <span
              className="scene-card-preview"
              style={{
                background: `linear-gradient(180deg, ${scene.sky[0]} 0%, ${scene.sky[1]} 62%, ${scene.ground} 62%)`,
              }}
            />
            <span className="scene-card-label">{scene.label}</span>
          </button>
        );
      })}
    </div>
  );
}

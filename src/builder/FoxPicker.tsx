import { FOXES } from "../foxes/foxes";

interface Props {
  selectedId: string;
  onSelect: (id: string) => void;
}

export function FoxPicker({ selectedId, onSelect }: Props) {
  return (
    <div className="fox-picker" role="radiogroup" aria-label="Choose a fox">
      {FOXES.map((fox) => {
        const selected = fox.id === selectedId;
        return (
          <button
            key={fox.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={fox.label}
            className={selected ? "fox-card fox-card-selected" : "fox-card"}
            onClick={() => onSelect(fox.id)}
          >
            <img src={fox.src} alt="" />
            <span className="fox-card-label">{fox.label}</span>
          </button>
        );
      })}
    </div>
  );
}

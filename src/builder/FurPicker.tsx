import { FURS } from "../foxes/foxes";

interface Props {
  selectedId: string;
  onSelect: (id: string) => void;
}

export function FurPicker({ selectedId, onSelect }: Props) {
  return (
    <div className="fur-picker" role="radiogroup" aria-label="Choose a fur color">
      {FURS.map((fur) => {
        const selected = fur.id === selectedId;
        return (
          <button
            key={fur.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={fur.label}
            title={fur.label}
            className={selected ? "fur-swatch fur-swatch-selected" : "fur-swatch"}
            style={{ background: fur.swatch }}
            onClick={() => onSelect(fur.id)}
          />
        );
      })}
    </div>
  );
}

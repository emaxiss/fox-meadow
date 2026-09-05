interface Props {
  value: string;
  onChange: (value: string) => void;
}

export function NameField({ value, onChange }: Props) {
  return (
    <label className="name-field">
      <span className="name-field-label">Name your fox</span>
      <input
        className="name-field-input"
        type="text"
        value={value}
        placeholder="e.g. Rusty"
        maxLength={24}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

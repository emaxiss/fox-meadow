interface Props {
  onClick: () => void;
}

export function SurpriseButton({ onClick }: Props) {
  return (
    <button type="button" className="surprise-btn" onClick={onClick}>
      Surprise me!
    </button>
  );
}

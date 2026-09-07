import { ACCESSORY_ART } from "./accessoryArt";
import { findFurColor } from "./parts";

export function AccessoryGraphic({ id, color }: { id: string; color: string }) {
  const palette = { ...findFurColor(color), trim: "#FFF0CB" };
  return <g>{ACCESSORY_ART[id]?.map((p, i) => <path key={i} d={p.d} fill={palette[p.fill]} />)}</g>;
}

export function AccessoryIcon({ id, color }: { id: string; color: string }) {
  return (
    <svg viewBox="0 0 100 110" className="option-thumb" aria-hidden="true">
      {id === "none" ? <g fill="none" stroke="#B8A58F" strokeWidth="5"><circle cx="50" cy="55" r="27" /><path d="M31 74 L69 36" /></g>
        : <AccessoryGraphic id={id} color={color} />}
    </svg>
  );
}

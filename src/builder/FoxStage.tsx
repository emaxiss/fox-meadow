import { SLOTS, VARIANTS, type FoxConfig, type Slot } from "../parts/parts";

interface Layer {
  z: number;
  src: string;
  alt: string;
}

function resolveLayers(config: FoxConfig): Layer[] {
  const layers: Layer[] = [];
  for (const slot of SLOTS) {
    const layer = resolveSlot(slot, config);
    if (layer) layers.push(layer);
  }
  return layers.sort((a, b) => a.z - b.z);
}

function resolveSlot(slot: Slot, config: FoxConfig): Layer | null {
  if (slot.kind === "toggle") {
    if (!config[slot.id]) return null;
    const v = VARIANTS[slot.id][0];
    return v ? { z: slot.z, src: v.src, alt: slot.label } : null;
  }
  const selected = config[slot.id] as string | null;
  if (!selected) return null;
  const v = VARIANTS[slot.id].find((x) => x.id === selected);
  return v ? { z: slot.z, src: v.src, alt: slot.label } : null;
}

export function FoxStage({ config }: { config: FoxConfig }) {
  const layers = resolveLayers(config);
  return (
    <div
      className="fox-stage"
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: "1 / 1",
        maxWidth: 512,
        margin: "0 auto",
      }}
    >
      {layers.map((layer) => (
        <img
          key={layer.z}
          src={layer.src}
          alt={layer.alt}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
          }}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "contain",
            zIndex: layer.z,
          }}
        />
      ))}
    </div>
  );
}

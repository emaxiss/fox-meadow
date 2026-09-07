import { useEffect, useState } from "react";
import { usePartsStore } from "../state/partsStore";
import {
  MODULES,
  SLOT_OPTIONS,
  FUR_COLORS,
  BELLY_COLORS,
  EYE_COLORS,
  PAW_COLORS,
  BLUSH_COLORS,
  MATCH,
  type FoxParts,
  type PartSlot,
} from "../parts/parts";
import { FoxAvatar, FACE_VIEWBOX, FULL_VIEWBOX } from "../parts/FoxAvatar";
import { AccessoryIcon } from "../parts/AccessoryIcon";
import { Stage3D } from "./Stage3D";
import { NameField } from "./NameField";
import { SurpriseButton } from "./SurpriseButton";

const FACE_SLOTS: PartSlot[] = ["eyes", "ears", "mouth", "nose"];

/** "Match fur" swatch: a soft two-tone so it reads as "same as the coat". */
const MATCH_SWATCH =
  "repeating-linear-gradient(135deg, #F5781C 0 6px, #FBE8C8 6px 12px)";

const FUR_SWATCHES = Object.fromEntries(FUR_COLORS.map((f) => [f.id, f.main]));
const SWATCHES: Partial<Record<PartSlot, Record<string, string>>> = {
  furColor: FUR_SWATCHES,
  accessoryColor: FUR_SWATCHES,
  bellyColor: Object.fromEntries(BELLY_COLORS.map((b) => [b.id, b.color])),
  eyeColor: Object.fromEntries(EYE_COLORS.map((e) => [e.id, e.color])),
  tailColor: { [MATCH]: MATCH_SWATCH, ...FUR_SWATCHES },
  earColor: { [MATCH]: MATCH_SWATCH, ...FUR_SWATCHES },
  pawColor: Object.fromEntries(PAW_COLORS.map((c) => [c.id, c.id === MATCH ? MATCH_SWATCH : c.color])),
  blushColor: Object.fromEntries(
    BLUSH_COLORS.map((c) => [
      c.id,
      // "none" reads as an empty swatch with a diagonal strike
      c.color || "linear-gradient(135deg, #F6F1EA 45%, #C9BCAC 47%, #C9BCAC 53%, #F6F1EA 55%)",
    ]),
  ),
};

function OptionGrid({
  slot,
  label,
  parts,
  onSelect,
}: {
  slot: PartSlot;
  label: string;
  parts: FoxParts;
  onSelect: (slot: PartSlot, id: string) => void;
}) {
  const options = SLOT_OPTIONS[slot];
  const swatches = SWATCHES[slot];
  const isFace = FACE_SLOTS.includes(slot);
  const viewBox = isFace ? FACE_VIEWBOX : FULL_VIEWBOX;

  return (
    <fieldset className="part-group">
      <legend className="part-label">{label}</legend>
      <div className={swatches ? "swatch-grid" : "option-grid"} role="radiogroup" aria-label={label}>
        {options.map((opt) => {
          const selected = parts[slot] === opt.id;
          return swatches ? (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              title={opt.label}
              className={`swatch${selected ? " selected" : ""}`}
              style={{ background: swatches[opt.id] }}
              onClick={() => onSelect(slot, opt.id)}
            >
              <span className="sr-only">{opt.label}</span>
            </button>
          ) : (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              className={`option-card${selected ? " selected" : ""}`}
              onClick={() => onSelect(slot, opt.id)}
            >
              {["hat", "neckwear", "bodyAccessory"].includes(slot) ? (
                <AccessoryIcon id={opt.id} color={parts.accessoryColor} />
              ) : <FoxAvatar
                parts={
                  // face thumbs zoom to the head; park the tail so it can't
                  // poke into the cropped frame
                  isFace
                    ? { ...parts, [slot]: opt.id, tail: "stub" }
                    : { ...parts, [slot]: opt.id }
                }
                viewBox={viewBox}
                className="option-thumb"
              />}
              <span className="option-name">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function PartsBuilder({
  onPlay,
  onExplore,
  onGallery,
  onHome,
}: {
  onPlay?: () => void;
  onExplore?: () => void;
  onGallery?: () => void;
  onHome?: () => void;
}) {
  const parts = usePartsStore((s) => s.parts);
  const setPart = usePartsStore((s) => s.setPart);
  const setName = usePartsStore((s) => s.setName);
  const randomize = usePartsStore((s) => s.randomize);
  const save = usePartsStore((s) => s.save);
  const saveDraft = usePartsStore((s) => s.saveDraft);
  const hydrate = usePartsStore((s) => s.hydrate);
  const savedCount = usePartsStore((s) => s.saved.length);

  const [moduleId, setModuleId] = useState(MODULES[0].id);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const module = MODULES.find((m) => m.id === moduleId) ?? MODULES[0];

  function handleSave() {
    save();
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1400);
  }

  return (
    <main className="pbuilder">
      <header className="builder-header">
        {onHome && (
          <button type="button" className="back-btn home-link" onClick={onHome}>
            ← Lobby
          </button>
        )}
        <h1>Create Your Own Fox</h1>
        <p className="builder-sub">Pick the parts. Make it yours.</p>
        {onGallery && (
          <button type="button" className="back-btn gallery-link" onClick={onGallery}>
            🦊 My foxes{savedCount > 0 ? ` (${savedCount})` : ""}
          </button>
        )}
      </header>

      <div className="pbuilder-layout">
        <section className="pbuilder-stage-col">
          <div className="pbuilder-stage">
            <Stage3D parts={parts} view={module.id === "face" ? "head" : "full"} />
            {parts.name && <p className="fox-stage-name">{parts.name}</p>}
          </div>

          <div className="pbuilder-side-controls">
            <NameField value={parts.name} onChange={setName} />
            <div className="builder-actions">
              <SurpriseButton onClick={randomize} />
              <button type="button" className="save-btn" onClick={handleSave}>
                Save my fox
              </button>
              {onPlay && (
                <button
                  type="button"
                  className="play-btn"
                  onClick={() => {
                    saveDraft();
                    onPlay();
                  }}
                >
                  Play! 🏃
                </button>
              )}
              {onExplore && (
                <button
                  type="button"
                  className="explore-btn"
                  onClick={() => {
                    saveDraft();
                    onExplore();
                  }}
                >
                  Explore 🌳
                </button>
              )}
              {savedFlash && (
                <span className="save-flash" role="status">
                  Saved!
                </span>
              )}
            </div>
          </div>
        </section>

        <section className="pbuilder-modules">
          <div className="module-tabs" role="tablist" aria-label="Builder sections">
            {MODULES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={m.id === module.id}
                className={`module-tab${m.id === module.id ? " active" : ""}`}
                onClick={() => setModuleId(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div key={module.id} className="module-panel" role="tabpanel">
            {module.id === "accessories" && <p className="accessory-hint">Dress up for your next adventure! Mix a hat, neckwear and a backpack. Pick None to take one off.</p>}
            {module.slots.map(({ slot, label }, i) => (
              <div
                key={slot}
                className="module-section"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <OptionGrid
                  slot={slot}
                  label={label}
                  parts={parts}
                  onSelect={setPart}
                />
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

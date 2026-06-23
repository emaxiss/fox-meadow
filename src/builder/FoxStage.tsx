import { findFox, type FoxConfig } from "../foxes/foxes";

export function FoxStage({ config }: { config: FoxConfig }) {
  const fox = findFox(config.foxId);
  return (
    <div className="fox-stage">
      {fox && <img className="fox-stage-img" src={fox.src} alt={fox.label} />}
      {config.name.trim() && (
        <p className="fox-stage-name">{config.name.trim()}</p>
      )}
    </div>
  );
}

import { findFox, findFur, findScene, type FoxConfig } from "../foxes/foxes";

export function FoxStage({ config }: { config: FoxConfig }) {
  const fox = findFox(config.foxId);
  const fur = findFur(config.furId);
  const scene = findScene(config.sceneId);
  return (
    <div
      className="fox-stage"
      style={
        scene
          ? {
              background: `linear-gradient(180deg, ${scene.sky[0]} 0%, ${scene.sky[1]} 68%, ${scene.ground} 68%)`,
            }
          : undefined
      }
    >
      {fox && (
        <img
          className="fox-stage-img"
          src={fox.src}
          alt={fox.label}
          style={fur && fur.filter !== "none" ? { filter: fur.filter } : undefined}
        />
      )}
      {config.name.trim() && (
        <p className="fox-stage-name">{config.name.trim()}</p>
      )}
    </div>
  );
}

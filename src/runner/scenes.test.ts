import { beforeEach, describe, expect, it } from "vitest";
import { RUN_SCENES, SCENE_KEY, findRunScene, loadSceneId, saveSceneId } from "./scenes";

beforeEach(() => localStorage.clear());

describe("run scenes", () => {
  it("has unique ids and the sunny mountains first", () => {
    const ids = RUN_SCENES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe("meadow");
    expect(ids).toEqual(expect.arrayContaining(["snow", "desert", "rain"]));
  });

  it("falls back to the first scene for unknown ids", () => {
    expect(findRunScene("moon").id).toBe("meadow");
    localStorage.setItem(SCENE_KEY, "moon");
    expect(loadSceneId()).toBe("meadow");
  });

  it("remembers the chosen scene", () => {
    saveSceneId("desert");
    expect(loadSceneId()).toBe("desert");
  });
});

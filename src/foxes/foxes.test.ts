import { describe, it, expect } from "vitest";
import {
  FOXES,
  FURS,
  SCENES,
  DEFAULT_CONFIG,
  findFox,
  findFur,
  findScene,
} from "./foxes";

describe("foxes manifest", () => {
  it("has at least one fox", () => {
    expect(FOXES.length).toBeGreaterThan(0);
  });

  it("all fox ids are unique", () => {
    const ids = FOXES.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("all fox srcs are unique", () => {
    const srcs = FOXES.map((f) => f.src);
    expect(new Set(srcs).size).toBe(srcs.length);
  });

  it("every fox has a non-empty label", () => {
    for (const f of FOXES) {
      expect(f.label.trim().length).toBeGreaterThan(0);
    }
  });

  it("DEFAULT_CONFIG.foxId refers to a real fox", () => {
    expect(findFox(DEFAULT_CONFIG.foxId)).toBeDefined();
  });

  it("findFox returns undefined for unknown ids", () => {
    expect(findFox("not-a-fox")).toBeUndefined();
  });
});

describe("furs manifest", () => {
  it("all fur ids are unique", () => {
    const ids = FURS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every fur has a filter and swatch", () => {
    for (const f of FURS) {
      expect(f.filter.trim().length).toBeGreaterThan(0);
      expect(f.swatch).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it("DEFAULT_CONFIG.furId refers to a real fur", () => {
    expect(findFur(DEFAULT_CONFIG.furId)).toBeDefined();
  });

  it("findFur returns undefined for unknown ids", () => {
    expect(findFur("not-a-fur")).toBeUndefined();
  });
});

describe("scenes manifest", () => {
  it("all scene ids are unique", () => {
    const ids = SCENES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every scene has sky stops and a ground color", () => {
    for (const s of SCENES) {
      expect(s.sky).toHaveLength(2);
      expect(s.ground.trim().length).toBeGreaterThan(0);
    }
  });

  it("DEFAULT_CONFIG.sceneId refers to a real scene", () => {
    expect(findScene(DEFAULT_CONFIG.sceneId)).toBeDefined();
  });

  it("findScene returns undefined for unknown ids", () => {
    expect(findScene("not-a-scene")).toBeUndefined();
  });
});

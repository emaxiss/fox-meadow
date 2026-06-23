import { describe, it, expect } from "vitest";
import { FOXES, DEFAULT_CONFIG, findFox } from "./foxes";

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

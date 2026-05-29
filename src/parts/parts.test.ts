import { describe, it, expect } from "vitest";
import { SLOTS, VARIANTS, DEFAULT_CONFIG } from "./parts";

describe("parts manifest", () => {
  it("every slot has at least one variant", () => {
    for (const slot of SLOTS) {
      expect(VARIANTS[slot.id]?.length ?? 0).toBeGreaterThan(0);
    }
  });

  it("all variant srcs are unique", () => {
    const srcs = Object.values(VARIANTS).flat().map((v) => v.src);
    expect(new Set(srcs).size).toBe(srcs.length);
  });

  it("slot z-orders are unique", () => {
    const zs = SLOTS.map((s) => s.z);
    expect(new Set(zs).size).toBe(zs.length);
  });

  it("DEFAULT_CONFIG names a valid variant for every required slot", () => {
    for (const slot of SLOTS) {
      if (slot.kind === "required") {
        const chosen = DEFAULT_CONFIG[slot.id];
        const ids = VARIANTS[slot.id].map((v) => v.id);
        expect(ids).toContain(chosen);
      }
    }
  });
});

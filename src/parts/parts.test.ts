import { describe, expect, it } from "vitest";
import {
  DEFAULT_PARTS,
  MODULES,
  SLOT_OPTIONS,
  isValidOption,
  randomParts,
  sanitizeParts,
  findFurColor,
  findTailColor,
  findEarColor,
  findPawColor,
  describeParts,
  MATCH,
  type PartSlot,
} from "./parts";

const SLOTS = Object.keys(SLOT_OPTIONS) as PartSlot[];

describe("parts catalog", () => {
  it("every slot has at least 2 options with unique ids", () => {
    for (const slot of SLOTS) {
      const ids = SLOT_OPTIONS[slot].map((o) => o.id);
      expect(ids.length).toBeGreaterThanOrEqual(2);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("defaults are valid options for every slot", () => {
    for (const slot of SLOTS) {
      expect(isValidOption(slot, DEFAULT_PARTS[slot])).toBe(true);
    }
  });

  it("modules cover every slot exactly once", () => {
    const covered = MODULES.flatMap((m) => m.slots.map((s) => s.slot));
    expect(covered.sort()).toEqual([...SLOTS].sort());
  });
});

describe("sanitizeParts", () => {
  it("returns defaults for junk input", () => {
    expect(sanitizeParts(null)).toEqual(DEFAULT_PARTS);
    expect(sanitizeParts("nope")).toEqual(DEFAULT_PARTS);
    expect(sanitizeParts(42)).toEqual(DEFAULT_PARTS);
  });

  it("keeps valid ids and drops unknown ones", () => {
    const p = sanitizeParts({ body: "tall", eyes: "laser", name: "Rusty" });
    expect(p.body).toBe("tall");
    expect(p.eyes).toBe(DEFAULT_PARTS.eyes);
    expect(p.name).toBe("Rusty");
  });

  it("drops non-string values", () => {
    const p = sanitizeParts({ body: 7, name: ["x"] });
    expect(p.body).toBe(DEFAULT_PARTS.body);
    expect(p.name).toBe("");
  });
});

describe("randomParts", () => {
  it("produces valid options for every slot and keeps the name", () => {
    for (let i = 0; i < 20; i++) {
      const p = randomParts("Ziggy");
      expect(p.name).toBe("Ziggy");
      for (const slot of SLOTS) {
        expect(isValidOption(slot, p[slot])).toBe(true);
      }
    }
  });
});

describe("per-part colours", () => {
  it("match follows the main fur; explicit ids override it", () => {
    const base = { ...DEFAULT_PARTS, furColor: "ocean" };
    expect(findTailColor(base)).toEqual(findFurColor("ocean"));
    expect(findEarColor(base)).toEqual(findFurColor("ocean"));
    expect(findPawColor(base)).toBe(findFurColor("ocean").shade);
    const custom = { ...base, tailColor: "rose", earColor: "mint", pawColor: "snow" };
    expect(findTailColor(custom).id).toBe("rose");
    expect(findEarColor(custom).id).toBe("mint");
    expect(findPawColor(custom)).toBe("#FFFFFF");
    expect(DEFAULT_PARTS.tailColor).toBe(MATCH);
  });
});

it("describeParts lists every attribute with labels and colour swatches", () => {
  const d = describeParts({ ...DEFAULT_PARTS, furColor: "ocean", tailColor: "rose" });
  expect(d.body.map((c) => c.label)).toEqual(["Body", "Head", "Legs", "Tail", "Fur"]);
  expect(d.face.map((c) => c.label)).toEqual(["Eyes", "Ears", "Mouth", "Nose", "Blush"]);
  expect(d.colors.find((c) => c.label === "Fur")).toEqual({ label: "Fur", value: "Ocean", swatch: "#4E9AD6" });
  expect(d.colors.find((c) => c.label === "Tail")?.value).toBe("Rose");
  expect(d.colors.find((c) => c.label === "Ears")?.value).toBe("Match (Ocean)");
  expect(d.colors.every((c) => c.swatch)).toBe(true);
});

it("loads older foxes without wearables and sanitizes invalid accessory data", () => {
  expect(sanitizeParts({ name: "Old friend", furColor: "mint" })).toMatchObject({
    name: "Old friend", furColor: "mint", hat: "none", neckwear: "none", bodyAccessory: "none", accessoryColor: "rose",
  });
  expect(sanitizeParts({ hat: "missing", neckwear: 42, bodyAccessory: null, accessoryColor: "invalid" })).toEqual(DEFAULT_PARTS);
});

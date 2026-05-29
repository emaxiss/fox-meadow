import { describe, it, expect, beforeEach, vi } from "vitest";
import { useFoxStore, LS_KEY } from "./foxStore";
import { DEFAULT_CONFIG } from "../parts/parts";

function reset() {
  localStorage.clear();
  useFoxStore.setState({ config: { ...DEFAULT_CONFIG } });
}

describe("foxStore", () => {
  beforeEach(reset);

  it("starts from DEFAULT_CONFIG", () => {
    expect(useFoxStore.getState().config).toEqual(DEFAULT_CONFIG);
  });

  it("setVariant changes a required slot", () => {
    useFoxStore.getState().setVariant("head", "classic");
    expect(useFoxStore.getState().config.head).toBe("classic");
  });

  it("toggleBlush flips blush", () => {
    const before = useFoxStore.getState().config.blush;
    useFoxStore.getState().toggleBlush();
    expect(useFoxStore.getState().config.blush).toBe(!before);
  });

  it("setAccessory sets and clears optional slots", () => {
    useFoxStore.getState().setAccessory("neckAccessory", "bandana");
    expect(useFoxStore.getState().config.neckAccessory).toBe("bandana");
    useFoxStore.getState().setAccessory("neckAccessory", null);
    expect(useFoxStore.getState().config.neckAccessory).toBeNull();
  });

  it("setName updates the name", () => {
    useFoxStore.getState().setName("Rusty");
    expect(useFoxStore.getState().config.name).toBe("Rusty");
  });

  it("randomize picks valid variants for every required slot", () => {
    useFoxStore.getState().randomize();
    const c = useFoxStore.getState().config;
    expect(["classic"]).toContain(c.head);
    expect(["classic"]).toContain(c.ears);
  });

  it("save writes to localStorage and hydrate restores it", () => {
    useFoxStore.getState().setName("Rusty");
    useFoxStore.getState().save();
    expect(localStorage.getItem(LS_KEY)).toContain("Rusty");
    useFoxStore.setState({ config: { ...DEFAULT_CONFIG } });
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config.name).toBe("Rusty");
  });

  it("hydrate falls back to defaults for invalid stored variant", () => {
    localStorage.setItem(LS_KEY, JSON.stringify({ ...DEFAULT_CONFIG, head: "does-not-exist" }));
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config.head).toBe(DEFAULT_CONFIG.head);
  });

  it("hydrate with no stored data keeps defaults", () => {
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config).toEqual(DEFAULT_CONFIG);
  });

  it("hydrate with non-JSON garbage does not throw and keeps defaults", () => {
    localStorage.setItem(LS_KEY, "not json{{");
    expect(() => useFoxStore.getState().hydrate()).not.toThrow();
    expect(useFoxStore.getState().config).toEqual(DEFAULT_CONFIG);
  });

  it("hydrate with literal null JSON keeps defaults", () => {
    localStorage.setItem(LS_KEY, JSON.stringify(null));
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config).toEqual(DEFAULT_CONFIG);
  });

  it("hydrate with non-object JSON keeps defaults", () => {
    localStorage.setItem(LS_KEY, JSON.stringify(42));
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config).toEqual(DEFAULT_CONFIG);

    localStorage.setItem(LS_KEY, JSON.stringify("hello"));
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config).toEqual(DEFAULT_CONFIG);
  });

  it("hydrate falls back to defaults for wrong-typed fields", () => {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ blush: "yes", head: 123, neckAccessory: 5, ears: true }),
    );
    useFoxStore.getState().hydrate();
    const c = useFoxStore.getState().config;
    expect(c.blush).toBe(true);
    expect(c.head).toBe("classic");
    expect(c.neckAccessory).toBeNull();
    expect(c.ears).toBe("classic");
  });

  it("hydrate drops unknown keys", () => {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ ...DEFAULT_CONFIG, bogusKey: "x", anotherJunk: 99 }),
    );
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config).toEqual(DEFAULT_CONFIG);
  });

  it("hydrate accepts a valid optional accessory string", () => {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ ...DEFAULT_CONFIG, neckAccessory: "bandana" }),
    );
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config.neckAccessory).toBe("bandana");
  });

  it("hydrate rejects an invalid optional accessory string", () => {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ ...DEFAULT_CONFIG, neckAccessory: "does-not-exist" }),
    );
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config.neckAccessory).toBeNull();
  });

  it("save does not throw when localStorage.setItem throws", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(() => useFoxStore.getState().save()).not.toThrow();
    spy.mockRestore();
  });
});

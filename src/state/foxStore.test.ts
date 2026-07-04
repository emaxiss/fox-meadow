import { describe, it, expect, beforeEach, vi } from "vitest";
import { useFoxStore, LS_KEY } from "./foxStore";
import { DEFAULT_CONFIG, FOXES, FURS, SCENES } from "../foxes/foxes";

function reset() {
  localStorage.clear();
  useFoxStore.setState({ config: { ...DEFAULT_CONFIG } });
}

describe("foxStore", () => {
  beforeEach(reset);

  it("starts from DEFAULT_CONFIG", () => {
    expect(useFoxStore.getState().config).toEqual(DEFAULT_CONFIG);
  });

  it("selectFox sets a valid fox id", () => {
    const target = FOXES[FOXES.length - 1].id;
    useFoxStore.getState().selectFox(target);
    expect(useFoxStore.getState().config.foxId).toBe(target);
  });

  it("selectFox ignores unknown fox ids", () => {
    useFoxStore.getState().selectFox("not-a-fox");
    expect(useFoxStore.getState().config.foxId).toBe(DEFAULT_CONFIG.foxId);
  });

  it("setName updates the name", () => {
    useFoxStore.getState().setName("Rusty");
    expect(useFoxStore.getState().config.name).toBe("Rusty");
  });

  it("selectFur sets a valid fur id and ignores unknown ids", () => {
    const target = FURS[FURS.length - 1].id;
    useFoxStore.getState().selectFur(target);
    expect(useFoxStore.getState().config.furId).toBe(target);
    useFoxStore.getState().selectFur("not-a-fur");
    expect(useFoxStore.getState().config.furId).toBe(target);
  });

  it("selectScene sets a valid scene id and ignores unknown ids", () => {
    const target = SCENES[SCENES.length - 1].id;
    useFoxStore.getState().selectScene(target);
    expect(useFoxStore.getState().config.sceneId).toBe(target);
    useFoxStore.getState().selectScene("not-a-scene");
    expect(useFoxStore.getState().config.sceneId).toBe(target);
  });

  it("randomize picks valid fox, fur, and scene ids", () => {
    useFoxStore.getState().randomize();
    const { config } = useFoxStore.getState();
    expect(FOXES.map((f) => f.id)).toContain(config.foxId);
    expect(FURS.map((f) => f.id)).toContain(config.furId);
    expect(SCENES.map((s) => s.id)).toContain(config.sceneId);
  });

  it("save writes to localStorage and hydrate restores it", () => {
    useFoxStore.getState().setName("Rusty");
    const target = FOXES[FOXES.length - 1].id;
    useFoxStore.getState().selectFox(target);
    useFoxStore.getState().save();
    expect(localStorage.getItem(LS_KEY)).toContain("Rusty");
    useFoxStore.setState({ config: { ...DEFAULT_CONFIG } });
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config.name).toBe("Rusty");
    expect(useFoxStore.getState().config.foxId).toBe(target);
  });

  it("hydrate falls back to defaults for invalid stored foxId", () => {
    localStorage.setItem(LS_KEY, JSON.stringify({ foxId: "does-not-exist", name: "x" }));
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config.foxId).toBe(DEFAULT_CONFIG.foxId);
    expect(useFoxStore.getState().config.name).toBe("x");
  });

  it("hydrate falls back to defaults for invalid furId and sceneId", () => {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ furId: "does-not-exist", sceneId: "nope" }),
    );
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config.furId).toBe(DEFAULT_CONFIG.furId);
    expect(useFoxStore.getState().config.sceneId).toBe(DEFAULT_CONFIG.sceneId);
  });

  it("hydrate restores a legacy config without fur/scene fields", () => {
    localStorage.setItem(LS_KEY, JSON.stringify({ foxId: FOXES[1].id, name: "Old" }));
    useFoxStore.getState().hydrate();
    const { config } = useFoxStore.getState();
    expect(config.foxId).toBe(FOXES[1].id);
    expect(config.name).toBe("Old");
    expect(config.furId).toBe(DEFAULT_CONFIG.furId);
    expect(config.sceneId).toBe(DEFAULT_CONFIG.sceneId);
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
    localStorage.setItem(LS_KEY, JSON.stringify({ foxId: 123, name: 99 }));
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config).toEqual(DEFAULT_CONFIG);
  });

  it("hydrate drops unknown keys", () => {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ ...DEFAULT_CONFIG, bogusKey: "x", anotherJunk: 99 }),
    );
    useFoxStore.getState().hydrate();
    expect(useFoxStore.getState().config).toEqual(DEFAULT_CONFIG);
  });

  it("save does not throw when localStorage.setItem throws", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(() => useFoxStore.getState().save()).not.toThrow();
    spy.mockRestore();
  });
});

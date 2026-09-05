import { beforeEach, describe, expect, it } from "vitest";
import { usePartsStore, PARTS_LS_KEY } from "./partsStore";
import { DEFAULT_PARTS } from "../parts/parts";

beforeEach(() => {
  localStorage.clear();
  usePartsStore.setState({ parts: { ...DEFAULT_PARTS } });
});

describe("partsStore", () => {
  it("setPart updates a slot and ignores unknown ids", () => {
    usePartsStore.getState().setPart("body", "chunky");
    expect(usePartsStore.getState().parts.body).toBe("chunky");
    usePartsStore.getState().setPart("body", "banana");
    expect(usePartsStore.getState().parts.body).toBe("chunky");
  });

  it("save + hydrate round-trips through localStorage", () => {
    usePartsStore.getState().setPart("furColor", "berry");
    usePartsStore.getState().setName("Pixel");
    usePartsStore.getState().save();

    usePartsStore.setState({ parts: { ...DEFAULT_PARTS } });
    usePartsStore.getState().hydrate();

    expect(usePartsStore.getState().parts.furColor).toBe("berry");
    expect(usePartsStore.getState().parts.name).toBe("Pixel");
  });

  it("hydrate sanitizes corrupt storage", () => {
    localStorage.setItem(PARTS_LS_KEY, '{"body":"evil","name":"Ok"}');
    usePartsStore.getState().hydrate();
    expect(usePartsStore.getState().parts.body).toBe(DEFAULT_PARTS.body);
    expect(usePartsStore.getState().parts.name).toBe("Ok");
  });

  it("hydrate ignores unparseable storage", () => {
    localStorage.setItem(PARTS_LS_KEY, "{not json");
    usePartsStore.getState().hydrate();
    expect(usePartsStore.getState().parts).toEqual(DEFAULT_PARTS);
  });

  it("randomize keeps the name", () => {
    usePartsStore.getState().setName("Mango");
    usePartsStore.getState().randomize();
    expect(usePartsStore.getState().parts.name).toBe("Mango");
  });
});

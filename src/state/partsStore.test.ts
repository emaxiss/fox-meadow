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

describe("saved fox collection", () => {
  beforeEach(() => {
    usePartsStore.setState({ parts: { ...DEFAULT_PARTS }, saved: [], currentId: null });
  });

  it("every save adds a new fox, even after loading one, so nothing is overwritten", () => {
    const s = usePartsStore.getState();
    s.setName("Pixel");
    const first = s.save();
    expect(usePartsStore.getState().saved).toHaveLength(1);
    expect(usePartsStore.getState().currentId).toBe(first.id);

    usePartsStore.getState().setPart("body", "tall");
    const second = usePartsStore.getState().save();
    const saved = usePartsStore.getState().saved;
    expect(saved).toHaveLength(2);
    expect(second.id).not.toBe(first.id);
    expect(saved.map((f) => f.parts.body)).toEqual(["tall", DEFAULT_PARTS.body]);
  });

  it("newFox starts a separate entry on the next save", () => {
    usePartsStore.getState().save();
    usePartsStore.getState().newFox();
    expect(usePartsStore.getState().currentId).toBeNull();
    usePartsStore.getState().setName("Mango");
    usePartsStore.getState().save();
    expect(usePartsStore.getState().saved.map((f) => f.parts.name)).toEqual(["Mango", ""]);
  });

  it("loadFox restores parts, removeFox drops it and clears currentId", () => {
    usePartsStore.getState().setName("Pixel");
    const pixel = usePartsStore.getState().save();
    usePartsStore.getState().newFox();
    usePartsStore.getState().loadFox(pixel.id);
    expect(usePartsStore.getState().parts.name).toBe("Pixel");
    expect(usePartsStore.getState().currentId).toBe(pixel.id);
    usePartsStore.getState().removeFox(pixel.id);
    expect(usePartsStore.getState().saved).toHaveLength(0);
    expect(usePartsStore.getState().currentId).toBeNull();
  });

  it("hydrate restores the collection and the current id, sanitizing junk", () => {
    usePartsStore.getState().setName("Pixel");
    const pixel = usePartsStore.getState().save();
    localStorage.setItem(
      "create-your-own-fox:foxes",
      JSON.stringify([{ id: pixel.id, parts: { ...pixel.parts, body: "evil" }, savedAt: 1 }, "junk", { nope: 1 }]),
    );
    usePartsStore.setState({ parts: { ...DEFAULT_PARTS }, saved: [], currentId: null });
    usePartsStore.getState().hydrate();
    expect(usePartsStore.getState().saved).toHaveLength(1);
    expect(usePartsStore.getState().saved[0].parts.body).toBe(DEFAULT_PARTS.body);
    expect(usePartsStore.getState().currentId).toBe(pixel.id);
  });
});

it("saveDraft persists the draft without adding to the collection", () => {
  usePartsStore.setState({ parts: { ...DEFAULT_PARTS, name: "Draft" }, saved: [], currentId: null });
  usePartsStore.getState().saveDraft();
  expect(usePartsStore.getState().saved).toHaveLength(0);
  expect(JSON.parse(localStorage.getItem(PARTS_LS_KEY) ?? "{}").name).toBe("Draft");
});

it("recordBest keeps the highest run per fox", () => {
  usePartsStore.setState({ parts: { ...DEFAULT_PARTS }, saved: [], currentId: null });
  const fox = usePartsStore.getState().save();
  usePartsStore.getState().recordBest(fox.id, 42.7);
  usePartsStore.getState().recordBest(fox.id, 10);
  expect(usePartsStore.getState().saved[0].best).toBe(42);
  usePartsStore.getState().recordBest("nope", 99);
  expect(usePartsStore.getState().saved[0].best).toBe(42);
});

it("resetAll wipes the collection, the record and the draft, and persists that", () => {
  usePartsStore.getState().setName("Pixel");
  const fox = usePartsStore.getState().save();
  usePartsStore.getState().recordBest(fox.id, 120);
  usePartsStore.getState().resetAll();
  expect(usePartsStore.getState().saved).toEqual([]);
  expect(usePartsStore.getState().currentId).toBeNull();
  expect(usePartsStore.getState().parts).toEqual(DEFAULT_PARTS);
  usePartsStore.setState({ saved: [{ ...fox }], currentId: fox.id });
  usePartsStore.getState().hydrate();
  expect(usePartsStore.getState().saved).toEqual([]);
  expect(usePartsStore.getState().parts.name).toBe("");
});

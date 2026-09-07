import { beforeEach, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PartsBuilder } from "./PartsBuilder";
import { usePartsStore } from "../state/partsStore";
import { DEFAULT_PARTS } from "../parts/parts";

vi.mock("./Stage3D", () => ({ Stage3D: () => <div aria-label="3D preview" /> }));
beforeEach(() => {
  localStorage.clear();
  usePartsStore.setState({ parts: { ...DEFAULT_PARTS }, saved: [], currentId: null });
});

it("mixes accessories, saves the outfit, and removes one without changing the others", async () => {
  const user = userEvent.setup();
  render(<PartsBuilder />);
  await user.click(screen.getByRole("tab", { name: "Accessories" }));
  await user.click(screen.getByRole("radio", { name: "Party hat" }));
  await user.click(screen.getByRole("radio", { name: "Bow tie" }));
  await user.click(screen.getByRole("radio", { name: "Backpack" }));
  await user.click(within(screen.getByRole("radiogroup", { name: "Accessory color" })).getByRole("radio", { name: "Ocean" }));
  await user.click(screen.getByRole("button", { name: "Save my fox" }));
  const savedId = usePartsStore.getState().currentId!;
  act(() => {
    usePartsStore.getState().newFox();
    usePartsStore.getState().hydrate();
    usePartsStore.getState().loadFox(savedId);
  });
  expect(usePartsStore.getState().parts).toMatchObject({ hat: "party", neckwear: "bowtie", bodyAccessory: "backpack", accessoryColor: "ocean" });
  await user.click(within(screen.getByRole("radiogroup", { name: "Hats & bows" })).getByRole("radio", { name: "None" }));
  expect(usePartsStore.getState().parts).toMatchObject({ hat: "none", neckwear: "bowtie", bodyAccessory: "backpack" });
  expect(usePartsStore.getState().saved[0].parts.hat).toBe("party");
});

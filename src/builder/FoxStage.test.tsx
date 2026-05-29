import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { FoxStage } from "./FoxStage";
import { DEFAULT_CONFIG } from "../parts/parts";

describe("FoxStage", () => {
  it("renders one img per active layer (no accessories by default = 6 layers)", () => {
    const { container } = render(<FoxStage config={{ ...DEFAULT_CONFIG }} />);
    const imgs = container.querySelectorAll("img");
    expect(imgs.length).toBe(6);
  });

  it("omits blush layer when blush is off", () => {
    const { container } = render(
      <FoxStage config={{ ...DEFAULT_CONFIG, blush: false }} />,
    );
    expect(container.querySelectorAll("img").length).toBe(5);
  });

  it("adds accessory layers when set", () => {
    const { container } = render(
      <FoxStage config={{ ...DEFAULT_CONFIG, neckAccessory: "bandana", bodyAccessory: "satchel" }} />,
    );
    expect(container.querySelectorAll("img").length).toBe(8);
  });

  it("renders layers sorted by ascending z-order", () => {
    const { container } = render(
      <FoxStage config={{ ...DEFAULT_CONFIG, neckAccessory: "bandana" }} />,
    );
    const zs = Array.from(container.querySelectorAll("img")).map((el) =>
      Number((el as HTMLElement).style.zIndex),
    );
    const sorted = [...zs].sort((a, b) => a - b);
    expect(zs).toEqual(sorted);
  });
});

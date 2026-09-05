import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { FoxStage } from "./FoxStage";
import { FOXES, FURS, DEFAULT_CONFIG, findFur, type FoxConfig } from "../foxes/foxes";

function config(overrides: Partial<FoxConfig> = {}): FoxConfig {
  return { ...DEFAULT_CONFIG, ...overrides };
}

describe("FoxStage", () => {
  it("renders the selected fox image", () => {
    render(<FoxStage config={DEFAULT_CONFIG} />);
    const img = screen.getByRole("img") as HTMLImageElement;
    expect(img.src).toContain(FOXES[0].src);
  });

  it("renders the last fox when its id is selected", () => {
    const last = FOXES[FOXES.length - 1];
    render(<FoxStage config={config({ foxId: last.id })} />);
    const img = screen.getByRole("img") as HTMLImageElement;
    expect(img.src).toContain(last.src);
  });

  it("does not render an image when foxId is unknown", () => {
    render(<FoxStage config={config({ foxId: "ghost-fox" })} />);
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("shows the fox name when provided", () => {
    render(<FoxStage config={config({ name: "Rusty" })} />);
    expect(screen.getByText("Rusty")).toBeInTheDocument();
  });

  it("does not render the name element when name is whitespace only", () => {
    const { container } = render(<FoxStage config={config({ name: "   " })} />);
    expect(container.querySelector(".fox-stage-name")).toBeNull();
  });

  it("applies the selected fur filter to the fox image", () => {
    const fur = FURS[FURS.length - 1];
    render(<FoxStage config={config({ furId: fur.id })} />);
    const img = screen.getByRole("img") as HTMLImageElement;
    expect(img.style.filter).toBe(fur.filter);
  });

  it("applies no filter for the classic fur", () => {
    expect(findFur(DEFAULT_CONFIG.furId)?.filter).toBe("none");
    render(<FoxStage config={DEFAULT_CONFIG} />);
    const img = screen.getByRole("img") as HTMLImageElement;
    expect(img.style.filter).toBe("");
  });
});

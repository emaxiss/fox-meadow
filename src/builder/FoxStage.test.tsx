import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { FoxStage } from "./FoxStage";
import { FOXES, DEFAULT_CONFIG } from "../foxes/foxes";

describe("FoxStage", () => {
  it("renders the selected fox image", () => {
    render(<FoxStage config={DEFAULT_CONFIG} />);
    const img = screen.getByRole("img") as HTMLImageElement;
    expect(img.src).toContain(FOXES[0].src);
  });

  it("renders the last fox when its id is selected", () => {
    const last = FOXES[FOXES.length - 1];
    render(<FoxStage config={{ foxId: last.id, name: "" }} />);
    const img = screen.getByRole("img") as HTMLImageElement;
    expect(img.src).toContain(last.src);
  });

  it("does not render an image when foxId is unknown", () => {
    render(<FoxStage config={{ foxId: "ghost-fox", name: "" }} />);
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("shows the fox name when provided", () => {
    render(<FoxStage config={{ foxId: FOXES[0].id, name: "Rusty" }} />);
    expect(screen.getByText("Rusty")).toBeInTheDocument();
  });

  it("does not render the name element when name is whitespace only", () => {
    const { container } = render(
      <FoxStage config={{ foxId: FOXES[0].id, name: "   " }} />,
    );
    expect(container.querySelector(".fox-stage-name")).toBeNull();
  });
});

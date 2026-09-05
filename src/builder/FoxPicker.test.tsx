import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FoxPicker } from "./FoxPicker";
import { FOXES } from "../foxes/foxes";

describe("FoxPicker", () => {
  it("renders one radio per fox", () => {
    render(<FoxPicker selectedId={FOXES[0].id} onSelect={() => {}} />);
    expect(screen.getAllByRole("radio")).toHaveLength(FOXES.length);
  });

  it("marks only the selected fox aria-checked", () => {
    render(<FoxPicker selectedId={FOXES[1].id} onSelect={() => {}} />);
    const checked = screen
      .getAllByRole("radio")
      .filter((r) => r.getAttribute("aria-checked") === "true");
    expect(checked).toHaveLength(1);
    expect(checked[0]).toHaveAttribute("aria-label", FOXES[1].label);
  });

  it("calls onSelect with the clicked fox id", async () => {
    const onSelect = vi.fn();
    render(<FoxPicker selectedId={FOXES[0].id} onSelect={onSelect} />);
    const target = FOXES[2];
    await userEvent.click(screen.getByRole("radio", { name: target.label }));
    expect(onSelect).toHaveBeenCalledWith(target.id);
  });
});

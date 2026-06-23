import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NameField } from "./NameField";

describe("NameField", () => {
  it("shows the current value", () => {
    render(<NameField value="Rusty" onChange={() => {}} />);
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("Rusty");
  });

  it("calls onChange as the user types", async () => {
    const onChange = vi.fn();
    render(<NameField value="" onChange={onChange} />);
    await userEvent.type(screen.getByRole("textbox"), "R");
    expect(onChange).toHaveBeenCalledWith("R");
  });
});

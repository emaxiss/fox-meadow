import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SurpriseButton } from "./SurpriseButton";

describe("SurpriseButton", () => {
  it("calls onClick when clicked", async () => {
    const onClick = vi.fn();
    render(<SurpriseButton onClick={onClick} />);
    await userEvent.click(screen.getByRole("button", { name: /surprise me/i }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

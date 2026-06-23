import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Builder } from "./Builder";
import { useFoxStore, LS_KEY } from "../state/foxStore";
import { DEFAULT_CONFIG, FOXES } from "../foxes/foxes";

beforeEach(() => {
  localStorage.clear();
  useFoxStore.setState({ config: { ...DEFAULT_CONFIG } });
});

describe("Builder", () => {
  it("renders the title and a fox image", () => {
    render(<Builder />);
    expect(screen.getByRole("heading", { name: /create your own fox/i })).toBeInTheDocument();
    expect(screen.getAllByRole("img").length).toBeGreaterThan(0);
  });

  it("clicking a fox card updates the store", async () => {
    render(<Builder />);
    const target = FOXES[FOXES.length - 1];
    await userEvent.click(screen.getByRole("radio", { name: target.label }));
    expect(useFoxStore.getState().config.foxId).toBe(target.id);
  });

  it("typing in the name field updates the store", async () => {
    render(<Builder />);
    await userEvent.type(screen.getByRole("textbox"), "R");
    expect(useFoxStore.getState().config.name).toBe("R");
  });

  it("Save persists the current config to localStorage", async () => {
    useFoxStore.getState().setName("Stored");
    render(<Builder />);
    await userEvent.click(screen.getByRole("button", { name: /save my fox/i }));
    expect(localStorage.getItem(LS_KEY)).toContain("Stored");
  });

  it("hydrates from localStorage on mount", () => {
    const target = FOXES[FOXES.length - 1];
    localStorage.setItem(LS_KEY, JSON.stringify({ foxId: target.id, name: "Loaded" }));
    render(<Builder />);
    expect(useFoxStore.getState().config.foxId).toBe(target.id);
    expect(useFoxStore.getState().config.name).toBe("Loaded");
  });
});

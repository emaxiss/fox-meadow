import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Lobby } from "./Lobby";
import { usePartsStore } from "../state/partsStore";
import { DEFAULT_PARTS } from "../parts/parts";
import { LOBBY_MUSIC_KEY, setLobbyMusicOn } from "../runner/sound";

vi.mock("../builder/Stage3D", () => ({ Stage3D: () => <div data-testid="stage" /> }));

beforeEach(() => {
  localStorage.clear();
  setLobbyMusicOn(true);
  usePartsStore.setState({ parts: { ...DEFAULT_PARTS }, saved: [], currentId: null });
});

function renderLobby() {
  const handlers = {
    onPlay: vi.fn(),
    onExplore: vi.fn(),
    onCustomize: vi.fn(),
    onGallery: vi.fn(),
    onSettings: vi.fn(),
  };
  render(<Lobby {...handlers} />);
  return handlers;
}

describe("Lobby", () => {
  it("shows the current fox and every destination", async () => {
    usePartsStore.getState().setName("Pixel");
    const h = renderLobby();
    expect(screen.getByRole("heading", { name: "Pixel" })).toBeInTheDocument();
    expect(screen.getByTestId("stage")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^play/i }));
    await userEvent.click(screen.getByRole("button", { name: /^explore/i }));
    await userEvent.click(screen.getByRole("button", { name: /customize/i }));
    await userEvent.click(screen.getByRole("button", { name: /my foxes/i }));
    await userEvent.click(screen.getByRole("button", { name: /settings/i }));
    for (const fn of Object.values(h)) expect(fn).toHaveBeenCalledTimes(1);
  });

  it("reports the saved fox's best run and counts the collection", () => {
    const fox = usePartsStore.getState().save();
    usePartsStore.getState().recordBest(fox.id, 240);
    renderLobby();
    expect(screen.getByText(/best run 240 m/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /my foxes\s*1/i })).toBeInTheDocument();
  });

  it("has a music toggle that remembers itself", async () => {
    renderLobby();
    const btn = screen.getByRole("button", { name: /lobby music off/i });
    expect(btn).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(btn);
    expect(screen.getByRole("button", { name: /lobby music on/i })).toHaveAttribute("aria-pressed", "false");
    expect(localStorage.getItem(LOBBY_MUSIC_KEY)).toBe("0");
  });

  it("falls back to a friendly name and status for a fresh fox", () => {
    renderLobby();
    expect(screen.getByRole("heading", { name: /your fox/i })).toBeInTheDocument();
    expect(screen.getByText(/your first fox/i)).toBeInTheDocument();
  });
});

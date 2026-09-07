import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Settings } from "./Settings";
import { usePartsStore } from "../state/partsStore";
import { DEFAULT_PARTS } from "../parts/parts";
import { SFX_KEY, MEADOW_MUSIC_KEY, isSfxOn, setMeadowMusicOn, setSfxOn } from "../runner/sound";

beforeEach(() => {
  localStorage.clear();
  setSfxOn(true);
  setMeadowMusicOn(true);
  usePartsStore.setState({ parts: { ...DEFAULT_PARTS }, saved: [], currentId: null });
});

describe("Settings", () => {
  it("flips a switch and remembers it", async () => {
    render(<Settings onBack={() => {}} />);
    const sfx = screen.getByRole("switch", { name: /sound effects/i });
    expect(sfx).toHaveAttribute("aria-checked", "true");
    await userEvent.click(sfx);
    expect(sfx).toHaveAttribute("aria-checked", "false");
    expect(isSfxOn()).toBe(false);
    expect(localStorage.getItem(SFX_KEY)).toBe("0");
    await userEvent.click(screen.getByRole("switch", { name: /meadow music/i }));
    expect(localStorage.getItem(MEADOW_MUSIC_KEY)).toBe("0");
  });

  it("goes back to the lobby", async () => {
    const onBack = vi.fn();
    render(<Settings onBack={onBack} />);
    await userEvent.click(screen.getByRole("button", { name: /lobby/i }));
    expect(onBack).toHaveBeenCalled();
  });

  it("start fresh is disabled with nothing saved, and wipes everything after confirming", async () => {
    const { unmount } = render(<Settings onBack={() => {}} />);
    expect(screen.getByRole("button", { name: /start fresh/i })).toBeDisabled();
    unmount();

    usePartsStore.getState().setName("Pixel");
    const fox = usePartsStore.getState().save();
    usePartsStore.getState().recordBest(fox.id, 90);
    render(<Settings onBack={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: /start fresh/i }));
    await userEvent.click(screen.getByRole("button", { name: /yes, start fresh/i }));
    const s = usePartsStore.getState();
    expect(s.saved).toEqual([]);
    expect(s.currentId).toBeNull();
    expect(s.parts).toEqual(DEFAULT_PARTS);
  });
});

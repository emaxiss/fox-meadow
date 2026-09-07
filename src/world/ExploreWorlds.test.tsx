import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ExploreWorlds } from "./ExploreWorlds";
import { DEFAULT_PARTS } from "../parts/parts";
import type { WorldSceneProps } from "./WorldScene";

vi.mock("./WorldScene", () => ({ WorldScene: ({level,collected,onPickup,onComplete}: WorldSceneProps) => <div>
  <output data-testid="layout">{level.biome}:{level.seed}</output>
  <button onPointerDown={e => e.stopPropagation()} onClick={() => {level.acorns.forEach(a=>collected.current.add(a.id));onPickup(collected.current.size);onComplete();}}>Find everything</button>
</div> }));
vi.mock("../runner/sound", () => ({ MEADOW_TUNE:[], ensureAudio:vi.fn(),isMeadowMusicOn:()=>false,setMeadowMusicOn:vi.fn(),music:{start:vi.fn(),stop:vi.fn()} }));

it("selects either world, completes, resets the layout and counters, and returns home", async () => {
  const user=userEvent.setup(), onExit=vi.fn();
  render(<ExploreWorlds parts={DEFAULT_PARTS} onExit={onExit} />);
  for(const biome of ["meadow","snow"]) {
    await user.click(screen.getByRole("button",{name:new RegExp(`Explore the ${biome}`)}));
    const first=screen.getByTestId("layout").textContent;
    expect(first).toMatch(new RegExp(`^${biome}:`));
    await user.click(screen.getByRole("button",{name:"Find everything"}));
    expect(screen.getByText("All 36 treasures found!")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow","36");
    await user.click(screen.getByRole("button",{name:"Explore a new layout"}));
    expect(screen.getByTestId("layout").textContent).not.toEqual(first);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow","0");
    expect(screen.queryByText("All 36 treasures found!")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button",{name:/Worlds/}));
    expect(screen.getByRole("heading",{name:"Where shall we wander?"})).toBeInTheDocument();
  }
  await user.click(screen.getByRole("button",{name:/Home/}));
  expect(onExit).toHaveBeenCalledOnce();
});

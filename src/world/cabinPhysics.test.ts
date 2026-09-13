import { describe, expect, it } from "vitest";
import { CABIN_CLOSED_SOLIDS, CABIN_OPEN_SOLIDS, CABIN_SPAWN, generateCabin } from "./cabin";
import { grounded, stepPlayer, type PlayerState } from "./world";
import { CHEST_APPROACH, createCabinStory, stepCabinStory, TREASURE_CHEST } from "./cabinResidents";
const closed = { ...generateCabin(5, "meadow"), solids: CABIN_CLOSED_SOLIDS };
const open = { ...closed, solids: CABIN_OPEN_SOLIDS };
const idle = { dx: 0, dz: 0, run: false };

describe("cabin furniture platforms", () => {
  for (const dt of [1 / 120, 1 / 60, 1 / 20]) {
    it(`lands, stays, jumps again and falls off every surface at ${Math.round(1 / dt)} fps`, () => {
      for (const solid of CABIN_CLOSED_SOLIDS) {
        // Use the exact visual surface, including pillows and chair backs.
        let p: PlayerState = { ...CABIN_SPAWN, x: solid.x, z: solid.z, y: 7, vy: -1 };
        for (let i = 0; i < 3 / dt; i++) p = stepPlayer(p, idle, dt, closed);
        const highest = Math.max(...CABIN_CLOSED_SOLIDS.filter(s => Math.abs(s.x - p.x) <= s.w / 2 && Math.abs(s.z - p.z) <= s.d / 2).map(s => s.h));
        expect(p.y, JSON.stringify(solid)).toBeCloseTo(highest);
        expect(grounded(p)).toBe(true);
        p = stepPlayer(p, { ...idle, jump: true }, dt, closed);
        expect(p.y).toBeGreaterThan(highest);
        const vy = p.vy;
        p = stepPlayer(p, { ...idle, jump: true }, dt, closed);
        expect(p.vy).toBeLessThan(vy); // No midair second jump.
      }
      let p: PlayerState = { ...CABIN_SPAWN, x: -7, z: 3, y: 2.15, ground: 2.15 };
      for (let i = 0; i < 1.5 / dt; i++) p = stepPlayer(p, { ...idle, dx: 1 }, dt, closed);
      expect(p.y).toBe(0); expect(p.ground).toBe(0);
    });
    it(`can jump from the floor onto the table, beds, chair and closed chest at ${Math.round(1 / dt)} fps`, () => {
      for (const target of [
        { x: -7, z: 3, w: 4.2, h: 2.15 },
        { x: 9, z: 2, w: 4.5, h: 1.49 },
        { x: 8, z: -6.4, w: 2.4, h: 1.55 },
        { x: -10, z: -10, w: 4.6, h: 2.27 },
      ]) {
        const startX = target.x + target.w / 2 + .8;
        let p = { ...CABIN_SPAWN, x: startX, z: target.z };
        for (let i = 0; i < .5 / dt; i++) p = stepPlayer(p, { ...idle, dx: -1 }, dt, closed);
        expect(p.x).toBeGreaterThanOrEqual(target.x + target.w / 2 + .59);
        p = stepPlayer(p, { ...idle, jump: true, dx: -1 }, dt, closed);
        for (let i = 0; i < 1.5 / dt; i++) {
          p = stepPlayer(p, { ...idle, dx: p.x > target.x + .1 ? -1 : 0 }, dt, closed);
        }
        expect(p.y, JSON.stringify(target)).toBeCloseTo(target.h);
        expect(p.ground).toBeCloseTo(target.h);
      }
    });
  }
  it("can reach the tall bookshelf by jumping from the reading chair", () => {
    let p: PlayerState = { ...CABIN_SPAWN, x: 8, z: -6.4, y: 1.55, ground: 1.55 };
    for (let i = 0; i < 120; i++) {
      const dx = 10.5 - p.x, dz = -10 - p.z, d = Math.hypot(dx, dz);
      p = stepPlayer(p, { dx: d > .2 ? dx / d : 0, dz: d > .2 ? dz / d : 0, run: true, jump: i === 0 }, 1 / 60, closed);
    }
    expect(p.y).toBeCloseTo(3.725);
  });
  it("has a hollow open chest that the fox can enter and jump out of", () => {
    let p: PlayerState = { ...CABIN_SPAWN, x: TREASURE_CHEST.x, z: TREASURE_CHEST.z, y: 3 };
    for (let i = 0; i < 120; i++) p = stepPlayer(p, idle, 1 / 60, open);
    expect(p.y).toBeCloseTo(.36);
    p = stepPlayer(p, { ...idle, jump: true, dz: -1 }, 1 / 60, open);
    for (let i = 0; i < 120; i++) p = stepPlayer(p, { ...idle, dz: -1 }, 1 / 60, open);
    expect(p.y).toBe(0); expect(p.z).toBeLessThan(-12);
  });
});

describe("chest valuables", () => {
  it("requires an opened chest and a separate grab, awards once, and preserves the chase", () => {
    const story = createCabinStory(1); story.keyFound = true;
    const fox = { ...CHEST_APPROACH, y: 0 };
    const unlocked = stepCabinStory(story, fox, .02, closed, true);
    expect(unlocked.story.valuablesTaken).toBe(false);
    const taken = stepCabinStory(unlocked.story, fox, .02, closed, true);
    expect(taken.events).toContain("valuables"); expect(taken.story.valuablesTaken).toBe(true);
    const again = stepCabinStory(taken.story, fox, .02, closed, true);
    expect(again.events).not.toContain("valuables");
    expect(again.story.chestOpen).toBe(true);
    expect(story.valuablesTaken).toBe(false); // Pure state update.
    expect(createCabinStory(2).valuablesTaken).toBe(false);
  });
  it("also grabs by jumping into the open chest, but never through the closed lid or from afar", () => {
    const story = createCabinStory(1), onChest = { ...TREASURE_CHEST, y: 2.27 };
    expect(stepCabinStory(story, onChest, .02, closed).story.valuablesTaken).toBe(false);
    story.chestOpen = true;
    expect(stepCabinStory(story, CABIN_SPAWN, .02, open, true).story.valuablesTaken).toBe(false);
    expect(stepCabinStory(story, { ...onChest, y: 4 }, .02, open, true).story.valuablesTaken).toBe(false);
    expect(stepCabinStory(story, onChest, .02, open).events).toContain("valuables");
  });
});

import { describe, it, expect } from "vitest";
import { CABIN_FURNITURE, CABIN_SPAWN, generateCabin, outsideSolid } from "./cabin";
import { CHEST_APPROACH, KEY_HIDING_PLACES, createCabinStory, stepCabinStory, type CabinStory } from "./cabinResidents";
import { residentCanStand, clearResidentSegment } from "./residentNavigation";
const level = generateCabin(7, "meadow");
function simulate(story: CabinStory, fox = { x: 0, z: -10.5, y: 0 }, seconds = 30) {
  const events: string[] = [], modes = [new Set<string>(), new Set<string>(), new Set<string>()];
  for (let i = 0; i < seconds * 60; i++) {
    const result = stepCabinStory(story, fox, 1 / 60, level);
    story = result.story;
    events.push(...result.events);
    story.residents.forEach(r => { modes[r.id].add(r.mode); if(r.area === "cabin") expect(residentCanStand(r, level), JSON.stringify(r)).toBe(true); });
    if (events.includes("caught"))
      break;
  }
  return { story, events, modes };
}
describe("cabin residents and locked chest", () => {
  it("has three residents, initially two indoors and one outdoors", () => {
    const initial = createCabinStory(1);
    expect(initial.residents).toHaveLength(3);
    expect(initial.residents.filter(r=>r.area === "cabin")).toHaveLength(2);
    const result = simulate(initial, undefined, 120);
    for (const modes of result.modes.slice(0,2)) {
      expect(modes.has("walking")).toBe(true);
      expect(modes.has("sitting")).toBe(true);
      expect(modes.has("chasing")).toBe(false);
    }
    expect(result.events).not.toContain("caught");
  });
  it("takes sitting breaks on each indoor resident’s stool during random walks", () => {
    let story = createCabinStory(3);
    const returns = [0, 0];
    for (let frame = 0; frame < 240 * 60; frame++) {
      const next = stepCabinStory(story, CABIN_SPAWN, 1 / 60, level).story;
      next.residents.forEach((r, i) => {
        if (r.mode === "sitting" && story.residents[i].mode === "walking") returns[i]++;
      });
      story = next;
    }
    expect(returns.every(count => count >= 1)).toBe(true);
  });
  it("pets on contact and never turns repeated contact into pursuit", () => {
    let story = createCabinStory(1);
    let pets = 0;
    for (let i = 0; i < 1800; i++) {
      const r = story.residents[0], fox = { x: r.x + 1.3, z: r.z, y: 0 };
      const result = stepCabinStory(story, fox, 1 / 60, level);
      story = result.story;
      pets += result.events.filter(e => e === "pet").length;
      expect(result.events).not.toContain("caught");
      expect(story.residents.every(r => r.mode !== "chasing")).toBe(true);
    }
    expect(pets).toBeGreaterThan(3);
  });
  it("keeps the chest locked until the key is collected and interaction is close and grounded", () => {
    let story = createCabinStory(2);
    const locked = stepCabinStory(story, { ...CHEST_APPROACH, y: 0 }, .02, level, true);
    expect(locked.events).toContain("locked");
    expect(locked.story.chestOpen).toBe(false);
    const key = stepCabinStory(story, { ...story.key, y: 0 }, .02, level);
    story = key.story;
    expect(key.events).toContain("key");
    expect(story.chestOpen).toBe(false);
    expect(simulate(story).events).not.toContain("caught");
    expect(stepCabinStory(story, { ...CABIN_SPAWN }, .02, level, true).story.chestOpen).toBe(false);
    expect(stepCabinStory(story, { ...CHEST_APPROACH, y: 2 }, .02, level, true).story.chestOpen).toBe(false);
    const opened = stepCabinStory(story, { ...CHEST_APPROACH, y: 0 }, .02, level, true);
    expect(opened.events).toContain("opened");
    expect(opened.story.residents.filter(r=>r.area === "cabin").every(r => r.mode === "startled")).toBe(true);
    expect(opened.story.residents[2].mode).toBe("walking");
    expect(stepCabinStory(opened.story, { ...CHEST_APPROACH, y: 0 }, .02, level, true).events).not.toContain("opened");
  });
  it("both residents can pursue around furniture and catch a grounded fox throughout the room", () => {
    for (const target of [CHEST_APPROACH, { x: -12.3, z: 5 }, { x: 12.3, z: 6.5 }, { x: 5, z: 15 }, { x: 0, z: -13 }, { x: -4, z: 4 }])
      for (const id of [0, 1, 2]) {
        const story = createCabinStory(1);
        story.chestOpen = true;
        // Isolate each resident to prove the other isn't masking a stuck pursuer.
        story.residents = story.residents.filter(r => r.id === id);
        if(id === 2) Object.assign(story.residents[0], {area:"cabin",x:-10.4,z:3});
        const result = simulate(story, { ...target, y: 0 }, 40);
        expect(result.events, `resident ${id} to ${JSON.stringify(target)} ended ${JSON.stringify(result.story.residents)}`).toContain("caught");
      }
  });
  it("respects elevated foxes and the short re-entry grace period", () => {
    const story = createCabinStory(2);
    story.chestOpen = true;
    story.grace = 2;
    const r = story.residents[0];
    expect(stepCabinStory(story, { ...r, y: 0 }, .05, level).events).not.toContain("caught");
    expect(simulate({ ...story, grace: 0 }, { x: 0, z: 0, y: 2 }, 8).events).not.toContain("caught");
  });
  it("hides the key in reachable floor space, reproducibly, with a fresh closed chest", () => {
    expect(createCabinStory(1)).toEqual(createCabinStory(1));
    const points = [];
    for (let x = -13; x <= 13; x += .5)
      for (let z = -14; z <= 16; z += .5)
        if (CABIN_FURNITURE.every(s => outsideSolid({ x, z }, s, .65)))
          points.push({ x, z });
    const remaining = new Map(points.map(p => [`${p.x},${p.z}`, p])), queue = [{ x: 0, z: -10.5 }];
    remaining.delete("0,-10.5");
    for (let i = 0; i < queue.length; i++)
      for (const [dx, dz] of [[.5, 0], [-.5, 0], [0, .5], [0, -.5]]) {
        const p = { x: queue[i].x + dx, z: queue[i].z + dz }, key = `${p.x},${p.z}`;
        if (remaining.has(key)) {
          remaining.delete(key);
          queue.push(p);
        }
      }
    for (const key of KEY_HIDING_PLACES) {
      expect(CABIN_FURNITURE.every(s => outsideSolid(key, s, .6)), JSON.stringify(key)).toBe(true);
      expect(queue.some(p => Math.hypot(p.x - key.x, p.z - key.z) < .7)).toBe(true);
    }
    const keys = new Set(Array.from({ length: 100 }, (_, i) => JSON.stringify(createCabinStory(i).key)));
    expect(keys.size).toBe(KEY_HIDING_PLACES.length);
  });
  it("rejects segments that cross furniture, including parallel segments inside a box", () => {
    const solid = [{ x: 0, z: 0, w: 2, d: 2, h: 2 }];
    expect(clearResidentSegment({ x: -3, z: 0 }, { x: 3, z: 0 }, solid)).toBe(false);
    expect(clearResidentSegment({ x: 0, z: -3 }, { x: 0, z: 3 }, solid)).toBe(false);
    expect(clearResidentSegment({ x: -3, z: 2 }, { x: 3, z: 2 }, solid)).toBe(true);
  });
});
